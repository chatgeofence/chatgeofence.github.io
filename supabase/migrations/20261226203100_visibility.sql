-- Every read and move is evaluated in the context of a single invitation.
-- Use one wall-clock minute in the saved IANA zone across a transaction.
grant create on schema private to geofence_runtime;
alter table private.walks add column timed boolean not null default false;

create function private.schedule_open(s jsonb, stamp timestamptz) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare
  local_time timestamp;
  wall text; t text; starts text; stops text; dow integer;
begin
  if s is null then return true; end if;
  if jsonb_typeof(s) is distinct from 'object' or length(coalesce(s->>'zone','')) not between 1 and 80
    or coalesce(s->>'repeat','') not in ('once','daily','weekly')
    or jsonb_typeof(s->'alert') is distinct from 'boolean'
    then raise exception 'Check the visibility schedule.'; end if;
  local_time:=timezone(s->>'zone',stamp);
  wall:=to_char(local_time,'YYYY-MM-DD"T"HH24:MI');
  starts:=s->>'start'; stops:=s->>'end';
  if starts is null or stops is null or (starts<>'' and to_char(nullif(starts,'')::timestamp,'YYYY-MM-DD"T"HH24:MI')<>starts)
    or (stops<>'' and to_char(nullif(stops,'')::timestamp,'YYYY-MM-DD"T"HH24:MI')<>stops)
    or (starts<>'' and stops<>'' and stops<=starts)
    or (s->>'repeat'='once' and starts='' and stops='')
    then raise exception 'Check schedule dates.'; end if;
  if s->>'repeat'<>'once' then
    if coalesce(s->>'from','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(s->>'until','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or s->>'from'=s->>'until'
       or (s->>'repeat'='weekly' and (coalesce(jsonb_array_length(s->'days'),0) not between 1 and 7
         or not ('[0,1,2,3,4,5,6]'::jsonb @> (s->'days'))))
       then raise exception 'Check schedule times and weekdays.'; end if;
  end if;
  if wall<starts or (stops<>'' and wall>=stops) then return false; end if;
  if s->>'repeat'='once' then return true; end if;
  starts:=s->>'from'; stops:=s->>'until'; t:=right(wall,5);
  dow:=extract(dow from local_time)::integer;
  if starts>stops then
    if t>=stops and t<starts then return false; end if;
    if t<stops then dow:=(dow+6)%7; end if;
  elsif t<starts or t>=stops then return false; end if;
  return s->>'repeat'='daily' or (s->'days') @> jsonb_build_array(dow);
end;
$$;

create function private.can_see(e jsonb, state jsonb, viewer jsonb) returns boolean
language plpgsql stable security invoker set search_path='' as $$
declare
  v jsonb:=e->'visibility';
  c jsonb:=v->'condition';
  value text; wanted text:=c->>'value';
begin
  if e is null or viewer is null then return false; end if;
  if v->>'scope'='none' or (v->>'scope'='selected' and coalesce(e->'audience','[]')='[]')
    or (coalesce(e->'audience','[]')<>'[]' and ((e->'audience') ? (viewer->>'id')) is not true)
    then return false; end if;
  if private.schedule_open(v->'schedule',now()) is not true then return false; end if;
  if c is null then return true; end if;
  case c->>'source'
    when 'zone' then value:=state->(c->>'zone')->'vars'->>(c->>'key');
    when 'player' then value:=viewer->'vars'->>(c->>'key');
    when 'team' then value:=viewer->>'team';
    else return false;
  end case;
  if value is null then return false; end if;
  if c->>'op'='set' then return value<>''; end if;
  if wanted is null then return false; end if;
  if c->>'op'='is' then return value=wanted; end if;
  if c->>'op'='not' then return value<>wanted; end if;
  if value !~ '^-?[0-9]{1,15}(\.[0-9]{1,8})?$' or wanted !~ '^-?[0-9]{1,15}(\.[0-9]{1,8})?$' then return false; end if;
  if c->>'op'='gte' then return value::numeric>=wanted::numeric; end if;
  if c->>'op'='lte' then return value::numeric<=wanted::numeric; end if;
  return false;
end;
$$;

-- Preserve the existing snapshot bounds, ownership and attachment checks.
alter function private.walk_start(jsonb) rename to start_snapshot;
revoke all on function private.start_snapshot(jsonb) from public,anon,authenticated;
create function private.walk_start(project jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  run_id uuid:=private.start_snapshot(project);
  entity jsonb; v jsonb; has_clock boolean:=false;
begin
  for entity in
    select value from jsonb_array_elements((project->'zones')||(project->'people')||(project->'rules'))
    union all select i from jsonb_array_elements(project->'zones') z cross join lateral jsonb_array_elements(z->'items') i
  loop
    v:=entity->'visibility';
    if (v is not null and jsonb_typeof(v)<>'object') or coalesce(v->>'scope','all') not in ('all','selected','none')
      or (v->>'scope'='selected' and coalesce(jsonb_array_length(entity->'audience'),0)=0)
      or exists(select 1 from jsonb_array_elements_text(entity->'audience') r where not exists(
          select 1 from private.roles a where a.walk=run_id and a.actor->>'id'=r))
      or (v->'condition'->>'source'='zone' and not exists(select 1 from jsonb_array_elements(project->'zones') z
          where z->>'id'=v->'condition'->>'zone'))
      then raise exception 'Check visibility and participant references.'; end if;
    if v ? 'schedule' then
      perform private.schedule_open(v->'schedule',now());
      has_clock:=true;
    end if;
  end loop;
  update private.roles r set actor=r.actor||jsonb_build_object('vars',p->'vars','visibility',coalesce(p->'visibility','{}'),
    'audience',coalesce(p->'audience','[]')) from jsonb_array_elements(project->'people') p
    where r.walk=run_id and r.actor->>'id'=p->>'id';
  if has_clock then update private.walks set timed=true where id=run_id; end if;
  return run_id;
end;
$$;

create function private.zone_ids(w private.walks, viewer jsonb) returns text[]
language sql stable security invoker set search_path='' as $$
  select array(select z->>'id' from jsonb_array_elements(w.definition->'zones') z
    where private.can_see(z,w.state,viewer));
$$;

create function private.peer_ids(w private.walks, viewer jsonb) returns text[]
language sql stable security invoker set search_path='' as $$
  select array(select actor->>'id' from private.roles where walk=w.id and actor->>'id' is not null
    and (actor->>'id'=viewer->>'id' or private.can_see(actor,w.state,viewer)));
$$;

create or replace function private.visible_items(w private.walks, a private.roles)
returns table(zone_id text, item jsonb) language sql stable security invoker set search_path='' as $$
  with all_items as (
    select z->>'id' as location, i as body from jsonb_array_elements(w.definition->'zones') z
      cross join lateral jsonb_array_elements(z->'items') i
    union all
    select n->>'zone',n from jsonb_array_elements(w.notes) n
      where n->>'by'=any(private.peer_ids(w,a.actor))
  )
  select location,body from all_items
    where w.id=a.walk and w.expires>now() and a.last_sample>now()-interval '25 seconds'
      and location=any(a.occupied) and w.state->location->'active'='true'::jsonb
      and location=any(private.zone_ids(w,a.actor)) and private.can_see(body,w.state,a.actor)
      and to_jsonb(a.visited) @> (body->'visits');
$$;

-- Clock windows must change on quiet walks too. A timed snapshot uses one
-- revision per wall-clock minute, even with no new activity from any phone.
create function private.walk_revision(w private.walks) returns bigint
language sql stable security invoker set search_path='' as $$
  select case when w.timed then w.revision*100000000 + floor(extract(epoch from now())/60)::bigint else w.revision end;
$$;

create or replace function private.sync_walk(ticket uuid, inside_ids text[], known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype; a private.roles%rowtype;
  allowed text[]; accepted text[]; role_ids text[]; rule_ids text[];
  next_state jsonb; z jsonb; r jsonb;
  k text; dest text; event_type text; action_text text; value_text text;
  now_in boolean;
  payload jsonb:='[]'; projections jsonb; peers jsonb; lines jsonb; events jsonb;
  v record; pts integer;
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'This invitation is invalid or the walk test has ended.'; end if;
  select * into strict a from private.roles where invite=ticket;
  if known=private.walk_revision(w) then
    if inside_ids is null then return jsonb_build_object('unchanged',true); end if;
    if inside_ids=a.occupied and a.last_sample>now()-interval '25 seconds' then
      if a.last_sample<now()-interval '10 seconds' then update private.roles set last_sample=now() where invite=ticket; end if;
      return jsonb_build_object('unchanged',true);
    end if;
  end if;
  allowed:=private.zone_ids(w,a.actor);
  if inside_ids is not null then
    if cardinality(inside_ids)>100 or coalesce(array_ndims(inside_ids),1)>1 then raise exception 'Check geofence list.'; end if;
    -- Unknown and hidden IDs behave identically. Hiding a zone is not an exit.
    accepted:=array(select loc from unnest(allowed) loc where loc=any(inside_ids));
  end if;
  next_state:=w.state;
  if accepted is not null and accepted is distinct from a.occupied then
    for z in select * from jsonb_array_elements(w.definition->'zones') loop
      k:=z->>'id';
      if not k=any(allowed) then continue; end if;
      now_in:=k=any(accepted);
      if (w.state->k->'active') is distinct from 'true'::jsonb or now_in=(k=any(a.occupied)) then continue; end if;
      event_type:=case when now_in then 'enter' else 'exit' end;
      w.activity:=jsonb_build_array(jsonb_build_object('actor',a.actor->>'id','zone',k,'text',left(a.actor->>'name',80)||case when now_in then ' entered ' else ' left ' end||left(z->>'name',80)))||w.activity;
      for r in select * from jsonb_array_elements(w.definition->'rules') loop
        dest:=r->>'to';
        if (r->>'from') is distinct from k or (r->>'on') is distinct from event_type
          or not (next_state ? dest) or (coalesce(r->>'team','')<>'' and (r->>'team') is distinct from (a.actor->>'team')) then continue; end if;
        if not private.can_see(r,w.state,a.actor) then continue; end if;
        if coalesce(r->>'requires','')<>'' and (w.state->k->'vars'->>(r->>'requires')) is distinct from (r->>'equals') then continue; end if;
        action_text:=left(w.state->dest->>'name',80);
        case r->>'action'
          when 'copy' then
            value_text:=w.state->k->'vars'->>(r->>'read');
            if value_text is null or (r->>'write') is null then continue; end if;
            next_state:=jsonb_set(next_state,array[dest,'vars',r->>'write'],to_jsonb(left(value_text,500)));
            action_text:=action_text||' · '||left(r->>'write',64)||' = '||left(value_text,500);
          when 'message' then action_text:=action_text||' · '||left(r->>'text',500);
          when 'activate','deactivate' then
            next_state:=jsonb_set(next_state,array[dest,'active'],to_jsonb((r->>'action')='activate'));
            action_text:=action_text||case when r->>'action'='activate' then ' activated' else ' deactivated' end;
          else continue;
        end case;
        w.activity:=jsonb_build_array(jsonb_build_object('actor',a.actor->>'id','zone',k,'rule',r->>'id','text',action_text))||w.activity;
      end loop;
    end loop;
    select coalesce(jsonb_agg(val order by n),'[]'::jsonb) into w.activity
      from jsonb_array_elements(w.activity) with ordinality as t(val,n) where n<=30;
    update private.walks set state=next_state,activity=w.activity where id=w.id returning * into w;
    allowed:=private.zone_ids(w,a.actor);
  end if;
  role_ids:=private.peer_ids(w,a.actor);
  if accepted is not null then
    a.occupied:=array(select loc from unnest(accepted) loc where loc=any(allowed));
    a.last_sample:=now();
    select array(select distinct loc from unnest(a.visited||a.occupied) loc
      where loc=any(a.visited) or w.state->loc->'active'='true'::jsonb) into a.visited;
    for v in select * from private.visible_items(w,a) loop
      pts:=(v.item->>'points')::integer;
      if pts>0 and not (v.item->>'id'=any(a.awarded)) then
        a.awarded:=array_append(a.awarded,v.item->>'id');
        a.score:=a.score+pts;
      end if;
      payload:=payload||jsonb_build_array(jsonb_build_object(
        'zone',v.zone_id,'id',v.item->>'id','note',v.item->>'note','link',v.item->>'link',
        'points',pts,'author',case when v.item ? 'by' then v.item->>'author' end,
        'alert',v.item#>'{visibility,schedule,alert}',
        'file',case when v.item->'file'->>'id' is not null then
          jsonb_build_object('name',v.item->'file'->>'name','size',(v.item->'file'->>'size')::integer) end));
    end loop;
    update private.roles set occupied=a.occupied,visited=a.visited,awarded=a.awarded,score=a.score,last_sample=a.last_sample where invite=ticket;
  end if;

  -- Only emit public fields. Relationships, authors and event history are
  -- filtered again for the current viewer on every projection.
  select coalesce(jsonb_agg(jsonb_build_object('id',b->>'id','name',b->>'name','points',b->'points','color',b->>'color',
    'active',w.state->(b->>'id')->'active','alert',b#>'{visibility,schedule,alert}')),'[]')
    into projections from jsonb_array_elements(w.definition->'zones') b where b->>'id'=any(allowed);
  select coalesce(jsonb_agg(jsonb_build_object('id',actor->>'id','name',actor->>'name',
    'alert',actor#>'{visibility,schedule,alert}') order by actor->>'name'),'[]')
    into peers from private.roles where walk=w.id and actor->>'id'=any(role_ids);
  select coalesce(array_agg(b->>'id'),'{}'::text[]),
    coalesce(jsonb_agg(jsonb_build_object('id',b->>'id','from',b->>'from','to',b->>'to',
      'alert',b#>'{visibility,schedule,alert}','line',b#>'{visibility,line}'))
      filter(where b#>'{visibility,line}'='true'::jsonb or b#>'{visibility,schedule,alert}'='true'::jsonb),'[]')
    into rule_ids,lines from jsonb_array_elements(w.definition->'rules') b
    where b->>'from'=any(allowed) and b->>'to'=any(allowed) and private.can_see(b,w.state,a.actor);
  select coalesce(jsonb_agg(case when jsonb_typeof(ev)='string' then ev else ev->'text' end order by n),'[]')
    into events from jsonb_array_elements(w.activity) with ordinality as t(ev,n)
    where jsonb_typeof(ev)='string' or
      ((ev->>'actor'=any(role_ids) or (ev->>'actor' is null and a.actor->>'id' is null))
       and ev->>'zone'=any(allowed) and (not (ev ? 'rule') or ev->>'rule'=any(rule_ids)));
  return jsonb_build_object('name',w.definition->>'name','participant',a.actor->>'name','expires',w.expires,
    'zones',projections,'activity',events,'revision',private.walk_revision(w),'items',payload,'score',a.score,
    'peers',peers,'rules',lines);
end;
$$;

-- Keep the existing six-argument note API for already-open players. Both
-- paths require a visible location, recipients and prerequisites.
alter function private.leave_note(uuid,text,text,text,text[],text[]) rename to store_note;
revoke all on function private.store_note(uuid,text,text,text,text[],text[]) from public,anon,authenticated;
create function private.post_walk_note(ticket uuid, place text, message text, url text, recipients text[], required_visits text[], schedule jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype; a private.roles%rowtype; allowed text[];
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'This invitation is invalid or the walk test has ended.'; end if;
  select * into strict a from private.roles where invite=ticket;
  allowed:=private.zone_ids(w,a.actor);
  if not place=any(allowed) or not required_visits<@allowed or not recipients<@private.peer_ids(w,a.actor)
    then raise exception 'Check the current zone, participants and visits.'; end if;
  perform private.store_note(ticket,place,message,url,recipients,required_visits);
  if schedule is not null then
    if octet_length(schedule::text)>1024 then raise exception 'Check the schedule.'; end if;
    perform private.schedule_open(schedule,now());
    update private.walks set timed=true,notes=jsonb_set(notes,array['-1','visibility'],jsonb_build_object('schedule',schedule)) where id=w.id;
  end if;
end;
$$;

create or replace function public.walk_start(project jsonb) returns uuid language sql security invoker set search_path='' as $$
  select private.walk_start(project);
$$;
create or replace function public.leave_note(ticket uuid, place text, message text, url text, recipients text[], required_visits text[])
returns void language sql security invoker set search_path='' as $$
  select private.post_walk_note(ticket,place,message,url,recipients,required_visits,null);
$$;
create function public.post_walk_note(ticket uuid, place text, message text, url text, recipients text[], required_visits text[], schedule jsonb)
returns void language sql security invoker set search_path='' as $$
  select private.post_walk_note(ticket,place,message,url,recipients,required_visits,schedule);
$$;

alter function private.schedule_open(jsonb,timestamptz) owner to geofence_runtime;
alter function private.can_see(jsonb,jsonb,jsonb) owner to geofence_runtime;
alter function private.walk_start(jsonb) owner to geofence_runtime;
alter function private.zone_ids(private.walks,jsonb) owner to geofence_runtime;
alter function private.peer_ids(private.walks,jsonb) owner to geofence_runtime;
alter function private.walk_revision(private.walks) owner to geofence_runtime;
alter function private.post_walk_note(uuid,text,text,text,text[],text[],jsonb) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on function private.schedule_open(jsonb,timestamptz),private.can_see(jsonb,jsonb,jsonb),
  private.walk_start(jsonb),private.zone_ids(private.walks,jsonb),private.peer_ids(private.walks,jsonb),
  private.walk_revision(private.walks),private.post_walk_note(uuid,text,text,text,text[],text[],jsonb),
  public.post_walk_note(uuid,text,text,text,text[],text[],jsonb) from public,anon,authenticated;
grant execute on function private.walk_start(jsonb) to authenticated;
grant execute on function private.post_walk_note(uuid,text,text,text,text[],text[],jsonb),
  public.post_walk_note(uuid,text,text,text,text[],text[],jsonb) to anon,authenticated;
