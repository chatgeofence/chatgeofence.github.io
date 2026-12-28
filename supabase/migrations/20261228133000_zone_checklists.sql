-- Checklist designs live in project JSON. Mutable rows belong only to this run.
grant create on schema private to geofence_runtime;
alter table private.walks add column checklists jsonb not null default '{}';
alter table private.roles add column open_lists text[] not null default '{}',
  add column list_tracking boolean not null default false;

create function private.valid_list_row(r jsonb) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(r)='object' and jsonb_typeof(r->'id')='string'
    and r->>'id' ~ '^[a-zA-Z0-9_-]{1,64}$'
    and jsonb_typeof(r->'label')='string' and length(r->>'label') between 1 and 100
    and r->>'label' ~ '[^[:space:]]'
    and jsonb_typeof(r->'quantity')='number' and r->>'quantity' ~ '^[1-9][0-9]{0,3}$',false)
$$;

alter function private.start_styled_walk(jsonb) rename to start_before_lists;
revoke all on function private.start_before_lists(jsonb) from public,anon,authenticated;
create function private.start_styled_walk(project jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  run_id uuid := private.start_before_lists(project);
  design jsonb; z jsonb; entry jsonb; rows_json jsonb; tables jsonb:='{}';
  actor_ids text[]; seen text[]; row_count int:=0; timed_list boolean:=false;
begin
  actor_ids:=array(select actor->>'id' from private.roles where walk=run_id);
  for z in select value from jsonb_array_elements(project->'zones') where value ? 'checklist' loop
    design:=z->'checklist';
    if jsonb_typeof(design) is distinct from 'object' or jsonb_typeof(design->'title') is distinct from 'string'
      or length(design->>'title')>64 or design->>'title' !~ '[^[:space:]]'
      or jsonb_typeof(design->'rows') is distinct from 'array' or jsonb_array_length(design->'rows')>50
      or coalesce(design#>>'{visibility,scope}','all') not in ('all','none','selected')
      or (design#>>'{visibility,scope}'='selected' and coalesce(jsonb_array_length(design->'audience'),0)=0)
      or exists(select from jsonb_array_elements_text(design->'audience') p where p is null or p<>all(actor_ids))
    then raise exception 'Check the checklist title, rows and participants.'; end if;
    if design#>'{visibility,schedule}' is not null then
      perform private.schedule_open(design#>'{visibility,schedule}',now());
      timed_list:=true;
    end if;
    rows_json:='[]';seen:='{}';
    for entry in select value from jsonb_array_elements(design->'rows') loop
      row_count:=row_count+1;
      if row_count>250 or not private.valid_list_row(entry) or entry->>'id'=any(seen)
        or jsonb_typeof(entry->'onEntry') is distinct from 'string'
        or (entry->>'onEntry'<>'' and (entry->>'onEntry'<>all(actor_ids) or
           (jsonb_array_length(design->'audience')>0 and not ((design->'audience') ? (entry->>'onEntry')))))
      then raise exception 'Check row names, quantities and automatic assignments.'; end if;
      seen:=array_append(seen,entry->>'id');
      rows_json:=rows_json||jsonb_build_array(jsonb_build_object('id',entry->'id','label',entry->'label',
        'quantity',entry->'quantity','onEntry',entry->'onEntry','checked',false,'version',0));
    end loop;
    tables:=tables||jsonb_build_object(z->>'id',rows_json);
  end loop;
  if tables<>'{}' then
    update private.walks set checklists=tables,timed=timed or timed_list where id=run_id;
  end if;
  return run_id;
end;
$$;

-- A list may narrow the zone audience. A list can never grant access to a hidden zone.
create function private.list_allowed(w private.walks,a private.roles,z jsonb) returns boolean
language sql stable security invoker set search_path='' as $$
  select coalesce((w.checklists ? (z->>'id')) and z->>'id'=any(a.occupied)
    and w.state->(z->>'id')->'active'='true'::jsonb
    and private.can_see(z,w.state,a.actor)
    and private.can_see(z->'checklist',w.state,a.actor),false)
$$;

-- Only return participant names that are visible to the viewer. Never return
-- role IDs, invitation tokens, private conditions or the organizer's design.
create function private.list_view(w private.walks,a private.roles,z jsonb) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('zone',z->>'id','title',z#>>'{checklist,title}',
    'alert',z#>'{checklist,visibility,schedule,alert}',
    'rows',coalesce(jsonb_agg((entry-'onEntry')||jsonb_build_object(
      'automatic',entry->>'onEntry'<>'','participant',p.actor->>'name') order by n),'[]'))
  from jsonb_array_elements(w.checklists->(z->>'id')) with ordinality as t(entry,n)
  left join private.roles p on p.walk=w.id and p.actor->>'id'=entry->>'onEntry'
    and p.actor->>'id'=any(private.peer_ids(w,a.actor))
$$;

-- The existing step function locks the walk, validates the invitation, updates
-- occupancy and evaluates existing rules before a checklist can appear.
create function private.list_step(ticket uuid,inside_ids text[],known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype; a private.roles%rowtype; z jsonb; response jsonb;
  opened text[]:='{}'; output jsonb:='[]'; k text; before_rows jsonb; new_rows jsonb;
  changed boolean:=false;
begin
  response:=private.styled_step(ticket,inside_ids,known);
  if response ? 'unchanged' then return response; end if;
  select * into strict a from private.roles where invite=ticket;
  select * into strict w from private.walks where id=a.walk;
  if w.checklists='{}' then return response; end if;
  if inside_ids is null then
    if a.list_tracking then update private.roles set list_tracking=false where invite=ticket; end if;
    return response;
  end if;
  for z in select value from jsonb_array_elements(w.definition->'zones') loop
    if not private.list_allowed(w,a,z) then continue; end if;
    k:=z->>'id';
    opened:=array_append(opened,k);
    -- A manual undo stays undone until a new entry, including across reloads.
    if not k=any(a.open_lists) then
      before_rows:=w.checklists->k;
      select coalesce(jsonb_agg(case when entry->>'onEntry'=a.actor->>'id' and entry->'checked'='false'::jsonb
        then entry||jsonb_build_object('checked',true,'version',(entry->>'version')::int+1)
        else entry end order by n),'[]') into new_rows
        from jsonb_array_elements(before_rows) with ordinality as t(entry,n);
      if new_rows<>before_rows then
        w.checklists:=jsonb_set(w.checklists,array[k],new_rows);
        changed:=true;
      end if;
    end if;
    output:=output||jsonb_build_array(private.list_view(w,a,z));
  end loop;
  if a.open_lists is distinct from opened or not a.list_tracking then
    update private.roles set open_lists=opened,list_tracking=true where invite=ticket;
  end if;
  if changed then
    update private.walks set checklists=w.checklists,revision=revision+1 where id=w.id returning * into w;
    response:=response||jsonb_build_object('revision',private.walk_revision(w));
  end if;
  return response||jsonb_build_object('checklists',output);
end;
$$;

create function private.walk_checklist(ticket uuid,place text,action jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype; a private.roles%rowtype; z jsonb; entries jsonb; old_row jsonb; idx int;
  row_id text:=action->>'id';
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'This experience has ended or the link is invalid.'; end if;
  select * into strict a from private.roles where invite=ticket;
  select value into z from jsonb_array_elements(w.definition->'zones') where value->>'id'=place;
  if not a.list_tracking or not coalesce(a.last_sample>now()-interval '25 seconds',false)
    or not coalesce(place=any(a.open_lists),false) or not private.list_allowed(w,a,z)
    then raise exception 'Enter this geofence with location on to update its checklist.'; end if;
  if octet_length(action::text)>2048 or coalesce(row_id,'') !~ '^[a-zA-Z0-9_-]{1,64}$'
    or jsonb_typeof(action->'checked') is distinct from 'boolean'
    then raise exception 'Check this row and try again.'; end if;
  entries:=w.checklists->place;
  select entry,n-1 into old_row,idx from jsonb_array_elements(entries) with ordinality as t(entry,n)
    where entry->>'id'=row_id;
  if action->>'kind'='add' then
    if not private.valid_list_row(action) then raise exception 'Enter an item and quantity.'; end if;
    if old_row is not null then
      if old_row->>'label'=action->>'label' and old_row->'quantity'=action->'quantity'
        then return private.list_view(w,a,z); end if;
      raise exception 'This row already exists.';
    end if;
    if jsonb_array_length(entries)>=50 then raise exception 'This checklist is full.'; end if;
    entries:=entries||jsonb_build_array(jsonb_build_object('id',row_id,'quantity',action->'quantity',
      'label',btrim(action->>'label'),'onEntry','','checked',action->'checked','version',0));
  elsif action->>'kind'='set' then
    if old_row is null or old_row->'version' is distinct from action->'version'
      then raise exception 'This row changed. Review it and try again.'; end if;
    entries:=jsonb_set(entries,array[idx::text],old_row||jsonb_build_object(
      'checked',action->'checked','version',(old_row->>'version')::int+1));
  else raise exception 'Unknown checklist action.';
  end if;
  update private.walks set checklists=jsonb_set(checklists,array[place],entries),revision=revision+1
    where id=w.id returning * into w;
  return private.list_view(w,a,z);
end;
$$;

alter function private.start_styled_walk(jsonb) owner to geofence_runtime;
alter function private.list_step(uuid,text[],bigint) owner to geofence_runtime;
alter function private.valid_list_row(jsonb) owner to geofence_runtime;
alter function private.list_allowed(private.walks,private.roles,jsonb) owner to geofence_runtime;
alter function private.list_view(private.walks,private.roles,jsonb) owner to geofence_runtime;
alter function private.walk_checklist(uuid,text,jsonb) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on function private.list_step(uuid,text[],bigint),private.valid_list_row(jsonb),
  private.list_allowed(private.walks,private.roles,jsonb),private.list_view(private.walks,private.roles,jsonb),
  private.walk_checklist(uuid,text,jsonb),private.start_styled_walk(jsonb) from public,anon,authenticated;
grant execute on function private.start_styled_walk(jsonb) to authenticated;
grant execute on function private.list_step(uuid,text[],bigint),private.walk_checklist(uuid,text,jsonb) to anon,authenticated;
create or replace function public.walk_start(project jsonb) returns uuid language sql security invoker set search_path='' as $$
  select private.start_styled_walk(project);
$$;
create or replace function public.walk_step(ticket uuid,inside_ids text[] default null,known bigint default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.list_step(private.active_ticket(ticket),inside_ids,known);
$$;
create function public.walk_checklist(ticket uuid,place text,action jsonb)
returns jsonb language sql security invoker set search_path='' as $$
  select private.walk_checklist(private.active_ticket(ticket),place,action);
$$;
revoke all on function public.walk_checklist(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.walk_checklist(uuid,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
