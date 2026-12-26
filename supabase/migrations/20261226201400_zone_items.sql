-- Attachments live in a private Storage bucket, one namespace per author.
-- The storage service also enforces the 499999-byte limit and a MIME allowlist.
create function private.item_capacity() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  folder text := auth.uid()::text || '/';
begin
  perform pg_advisory_xact_lock(hashtext(folder));
  return (select count(*) from storage.objects where bucket_id='zone-items' and name like folder || '%') < 100;
end;
$$;
revoke all on function private.item_capacity() from public,anon,authenticated;
grant execute on function private.item_capacity() to authenticated;
create policy "Read own attachments" on storage.objects for select to authenticated using (
  bucket_id='zone-items' and split_part(name,'/',1)=(select auth.uid())::text
);
create policy "Upload own attachments" on storage.objects for insert to authenticated with check (
  bucket_id='zone-items' and split_part(name,'/',1)=(select auth.uid())::text
  and name ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}$' and (select private.item_capacity())
);
create policy "Remove own attachments" on storage.objects for delete to authenticated using (
  bucket_id='zone-items' and split_part(name,'/',1)=(select auth.uid())::text
);

-- Only check the caller's own bucket folder. Importing a JSON file grants no access.
create function private.owns_attachment(file_id text, bytes integer) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from storage.objects where bucket_id='zone-items'
    and name=auth.uid()::text || '/' || file_id and (metadata->>'size')::bigint=bytes);
$$;
revoke all on function private.owns_attachment(text,integer) from public,anon,authenticated;
grant execute on function private.owns_attachment(text,integer) to geofence_runtime;

alter table private.roles
  add column visited text[] not null default '{}',
  add column awarded text[] not null default '{}',
  add column score integer not null default 0,
  add column last_sample timestamptz;
alter table private.walks add column notes jsonb not null default '[]';
create trigger bump_notes before update of notes on private.walks for each row execute function private.bump_revision();
grant create on schema private to geofence_runtime;

-- Project items are part of the frozen walk definition. Only role IDs, never
-- invitations, can be used for addressing. Missing access rules fail closed.
create or replace function private.walk_start(project jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare
  run_id uuid;
  initial jsonb;
  host uuid := private.walk_owner();
  z jsonb; i jsonb; f jsonb;
  item_ids text[] := '{}';
  role_ids text[];
begin
  if host is null or project is null or (project->>'version') is distinct from '1'
    or octet_length(project::text)>500000
    or coalesce(jsonb_array_length(project->'zones'),0) not between 1 and 100
    or coalesce(jsonb_array_length(project->'people'),0) not between 1 and 24
    or coalesce(jsonb_array_length(project->'rules'),-1) not between 0 and 250
    then raise exception 'Use 1–100 geofences and 1–24 participants in a project under 500 KB.'; end if;
  perform pg_advisory_xact_lock(hashtext(host::text));
  if (select count(*) from private.walks where owner=host and expires>now())>=10 then
    raise exception 'End a previous walk test first.'; end if;
  select jsonb_object_agg(b->>'id',jsonb_build_object('active',b->'active','vars',b->'vars','name',b->>'name'))
    into initial from jsonb_array_elements(project->'zones') b;
  select array_agg(distinct a->>'id') into role_ids from jsonb_array_elements(project->'people') a;
  if cardinality(role_ids)<>jsonb_array_length(project->'people') or array_position(role_ids,null) is not null
    or (select count(*) from jsonb_object_keys(initial))<>jsonb_array_length(project->'zones')
    then raise exception 'Check participant and zone IDs.'; end if;
  for z in select * from jsonb_array_elements(project->'zones') loop
    if jsonb_array_length(z->'items')>25 then raise exception 'Use up to 25 items per zone.'; end if;
    for i in select * from jsonb_array_elements(z->'items') loop
      if coalesce(i->>'id','') !~ '^[A-Za-z0-9_-]{1,64}$' or i->>'id'=any(item_ids)
        or cardinality(item_ids)>=250
        or jsonb_typeof(i->'audience') is distinct from 'array'
        or jsonb_typeof(i->'visits') is distinct from 'array'
        or exists(select 1 from jsonb_array_elements_text(i->'audience') r where r is null or r<>all(role_ids))
        or exists(select 1 from jsonb_array_elements_text(i->'visits') v where v is null or v=z->>'id' or not (initial ? v))
        or jsonb_typeof(i->'note') is distinct from 'string' or length(i->>'note')>500
        or jsonb_typeof(i->'link') is distinct from 'string' or length(i->>'link')>500
        or (i->>'link'<>'' and i->>'link' !~ '^https://[^[:space:]]+$')
        or coalesce(i->>'points','') !~ '^(0|[1-9][0-9]{0,3})$'
        then raise exception 'Check item content, visibility and points. Use up to 250 items.'; end if;
      item_ids:=array_append(item_ids,i->>'id');
      f:=i->'file';
      if f is not null and f <> 'null'::jsonb then
        if coalesce(f->>'id','') !~ '^[a-f0-9-]{36}$' or coalesce(f->>'size','') !~ '^[1-9][0-9]{0,5}$'
          or (f->>'size')::integer>=500000 or length(coalesce(f->>'name','')) not between 1 and 120
          or not private.owns_attachment(f->>'id',(f->>'size')::integer)
          then raise exception 'An attachment is missing or belongs to another account. Reattach it before starting.'; end if;
      elsif trim(i->>'note')='' and i->>'link'='' then raise exception 'An item is empty.'; end if;
    end loop;
  end loop;
  insert into private.walks(owner,definition,state) values (host,project - 'people',initial) returning id into run_id;
  insert into private.roles(walk,actor) select run_id,jsonb_build_object('id',a->>'id','name',a->>'name','team',a->>'team')
    from jsonb_array_elements(project->'people') a;
  return run_id;
end;
$$;

-- Single access check shared by Player reads, awarding points and file downloads.
create function private.visible_items(w private.walks, a private.roles)
returns table(zone_id text, item jsonb) language sql stable security invoker set search_path='' as $$
  with all_items as (
    select z->>'id' as location, i as body from jsonb_array_elements(w.definition->'zones') z
      cross join lateral jsonb_array_elements(z->'items') i
    union all
    select n->>'zone',n from jsonb_array_elements(w.notes) n
  )
  select location,body from all_items
    where w.id=a.walk and w.expires>now() and a.last_sample>now()-interval '25 seconds'
      and location=any(a.occupied) and w.state->location->'active'='true'::jsonb
      and (body->'audience'='[]'::jsonb or body->'audience' ? (a.actor->>'id'))
      and to_jsonb(a.visited) @> (body->'visits');
$$;

create or replace function private.sync_walk(ticket uuid, inside_ids text[], known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype;
  a private.roles%rowtype;
  response jsonb;
  payload jsonb := '[]';
  peers jsonb;
  v record;
  pts integer;
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'This invitation is invalid or the walk test has ended.'; end if;
  select * into strict a from private.roles where invite=ticket;
  if known=w.revision then
    if inside_ids is null then return jsonb_build_object('unchanged',true); end if;
    if inside_ids=a.occupied and a.last_sample>now()-interval '25 seconds' then
      if a.last_sample<now()-interval '10 seconds' then update private.roles set last_sample=now() where invite=ticket; end if;
      return jsonb_build_object('unchanged',true);
    end if;
  end if;
  response:=private.walk_step(ticket,inside_ids);
  select * into strict w from private.walks where id=a.walk;
  if inside_ids is not null then
    a.occupied:=inside_ids;
    a.last_sample:=now();
    select array(select distinct k from unnest(a.visited||inside_ids) k
      where k=any(a.visited) or w.state->k->'active'='true'::jsonb) into a.visited;
    for v in select * from private.visible_items(w,a) loop
      pts:=(v.item->>'points')::integer;
      if pts>0 and not (v.item->>'id'=any(a.awarded)) then
        a.awarded:=array_append(a.awarded,v.item->>'id');
        a.score:=a.score+pts;
      end if;
      -- Do not return recipients, prerequisites, storage keys or arbitrary author JSON.
      payload:=payload||jsonb_build_array(jsonb_build_object(
        'zone',v.zone_id,'id',v.item->>'id','note',v.item->>'note','link',v.item->>'link',
        'points',pts,'author',v.item->>'author',
        'file',case when v.item->'file'->>'id' is not null then
          jsonb_build_object('name',v.item->'file'->>'name','size',(v.item->'file'->>'size')::integer) end));
    end loop;
    update private.roles set visited=a.visited,awarded=a.awarded,score=a.score,last_sample=a.last_sample where invite=ticket;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',actor->>'id','name',actor->>'name') order by actor->>'name'),'[]')
    into peers from private.roles where walk=w.id and actor->>'id' is not null;
  return response||jsonb_build_object('revision',w.revision,'items',payload,'score',a.score,'peers',peers);
end;
$$;

-- Participants can post short notes and links for this walk only. They cannot
-- create rewards or files, impersonate another author, or edit the project.
create function private.leave_note(ticket uuid, place text, message text, url text, recipients text[], required_visits text[])
returns void language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype;
  a private.roles%rowtype;
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  select * into a from private.roles where invite=ticket and walk=w.id;
  if a.actor->>'id' is null or a.last_sample is null or a.last_sample<=now()-interval '25 seconds'
    or place is null or not (place=any(a.occupied)) or w.state->place->'active' is distinct from 'true'::jsonb
    then raise exception 'Start location and enter an active zone to leave a note.'; end if;
  if message is null or url is null or length(message)>500 or length(url)>500 or (trim(message)='' and url='')
    or (url<>'' and url !~ '^https://[^[:space:]]+$')
    or recipients is null or cardinality(recipients)>24 or required_visits is null or cardinality(required_visits)>100
    or coalesce(array_ndims(recipients),1)>1 or coalesce(array_ndims(required_visits),1)>1
    or exists(select 1 from unnest(recipients) r where not exists(
      select 1 from private.roles where walk=w.id and actor->>'id'=r))
    or exists(select 1 from unnest(required_visits) k where k is null or k=place or not (w.state ? k))
    then raise exception 'Check the note, HTTPS link and visibility.'; end if;
  if jsonb_array_length(w.notes)>=100 or (select count(*) from jsonb_array_elements(w.notes) n
    where n->>'by'=a.actor->>'id')>=20 then raise exception 'This walk has reached its note limit.'; end if;
  update private.walks set notes=notes||jsonb_build_array(jsonb_build_object(
    'id',gen_random_uuid(),'zone',place,'note',trim(message),'link',url,'points',0,
    'audience',recipients,'visits',required_visits,'author',a.actor->>'name','by',a.actor->>'id'))
    where id=w.id;
end;
$$;
create function public.leave_note(ticket uuid, place text, message text, url text, recipients text[], required_visits text[])
returns void language sql security invoker set search_path='' as $$
  select private.leave_note(ticket,place,message,url,recipients,required_visits);
$$;

-- Only the download function can request the object's path. It is derived
-- from the walk owner and the checked snapshot, never a client-supplied path.
create function private.walk_file(ticket uuid, item_id text) returns text
language sql stable security definer set search_path='' as $$
  select w.owner::text || '/' || (v.item->'file'->>'id')
    from private.roles a join private.walks w on w.id=a.walk
    cross join lateral private.visible_items(w,a) v
    where a.invite=ticket and v.item->>'id'=item_id limit 1;
$$;
create function public.walk_file(ticket uuid, item_id text) returns text
language sql stable security invoker set search_path='' as $$
  select private.walk_file(ticket,item_id);
$$;

alter function private.visible_items(private.walks,private.roles) owner to geofence_runtime;
alter function private.leave_note(uuid,text,text,text,text[],text[]) owner to geofence_runtime;
alter function private.walk_file(uuid,text) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on function private.visible_items(private.walks,private.roles),
  private.leave_note(uuid,text,text,text,text[],text[]),public.leave_note(uuid,text,text,text,text[],text[]),
  private.walk_file(uuid,text),public.walk_file(uuid,text) from public,anon,authenticated;
grant execute on function private.leave_note(uuid,text,text,text,text[],text[]),
  public.leave_note(uuid,text,text,text,text[],text[]) to anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.walk_file(uuid,text),public.walk_file(uuid,text) to service_role;
