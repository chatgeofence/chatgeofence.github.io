-- A run is a frozen copy. Only the creator can list or revoke invitations.
-- The coordinates of a phone never enter this database.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.walks (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  definition jsonb not null,
  state jsonb not null,
  activity jsonb not null default '[]',
  expires timestamptz not null default (now() + interval '24 hours')
);
create index walks_owner on private.walks(owner,expires);
create table private.roles (
  invite uuid primary key default gen_random_uuid(),
  walk uuid not null references private.walks on delete cascade,
  actor jsonb not null,
  occupied text[] not null default '{}'
);
create index roles_walk on private.roles(walk);
revoke all on private.walks, private.roles from public,anon,authenticated;
alter table private.walks enable row level security;
alter table private.roles enable row level security;

create function public.walk_list() returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',w.id, 'name',w.definition->>'name', 'expires',w.expires,
    'roles',(select jsonb_agg(jsonb_build_object('name',actor->>'name','invite',invite) order by actor->>'name')
      from private.roles where walk=w.id)
  ) order by w.expires desc),'[]'::jsonb)
  from private.walks w where owner=auth.uid() and expires>now();
$$;
create function public.walk_end(run_id uuid) returns void language sql security definer set search_path = '' as $$
  delete from private.walks where owner=auth.uid() and id=run_id;
$$;
create function public.walk_start(project jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  run_id uuid;
  initial jsonb;
begin
  if auth.uid() is null or project is null or (project->>'version') is distinct from '1'
    or octet_length(project::text)>500000
    or coalesce(jsonb_array_length(project->'zones'),0) not between 1 and 100
    or coalesce(jsonb_array_length(project->'people'),0) not between 1 and 24
    or coalesce(jsonb_array_length(project->'rules'),-1) not between 0 and 250
    then raise exception 'Use 1–100 geofences and 1–24 participants in a project under 500 KB.'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if (select count(*) from private.walks where owner=auth.uid() and expires>now())>=10 then
    raise exception 'End a previous walk test first.'; end if;
  select jsonb_object_agg(z->>'id',jsonb_build_object('active',z->'active','vars',z->'vars','name',z->>'name'))
    into initial from jsonb_array_elements(project->'zones') z;
  insert into private.walks(owner,definition,state) values (auth.uid(),project - 'people',initial) returning id into run_id;
  insert into private.roles(walk,actor) select run_id,jsonb_build_object('name',a->>'name','team',a->>'team')
    from jsonb_array_elements(project->'people') a;
  return run_id;
end;
$$;

-- The invitation is a bearer capability for one role. A phone reports only which
-- zones it is in. Locking the shared run serializes transitions from two phones.
create function public.walk_step(ticket uuid, inside_ids text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  w private.walks%rowtype;
  a private.roles%rowtype;
  next_state jsonb;
  z jsonb; r jsonb; zones jsonb;
  k text; dest text; event_type text; action_text text; value_text text;
  now_in boolean;
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'This invitation is invalid or the walk test has ended.'; end if;
  select * into strict a from private.roles where invite=ticket and walk=w.id;
  next_state:=w.state;
  if inside_ids is not null and inside_ids is distinct from a.occupied then
    if cardinality(inside_ids)>100 or array_position(inside_ids,null) is not null
       or exists(select 1 from unnest(inside_ids) as i where not (w.state ? i)) then
      raise exception 'Invalid geofence list.'; end if;
    for z in select * from jsonb_array_elements(w.definition->'zones') loop
      k:=z->>'id';
      now_in:=k=any(inside_ids);
      if (w.state->k->'active') is distinct from 'true'::jsonb or now_in=(k=any(a.occupied)) then continue; end if;
      event_type:=case when now_in then 'enter' else 'exit' end;
      w.activity:=jsonb_build_array(left(a.actor->>'name',80)||case when now_in then ' entered ' else ' left ' end||left(z->>'name',80))||w.activity;
      for r in select * from jsonb_array_elements(w.definition->'rules') loop
        dest:=r->>'to';
        if (r->>'from') is distinct from k or (r->>'on') is distinct from event_type
          or not (next_state ? dest) or (coalesce(r->>'team','')<>'' and (r->>'team') is distinct from (a.actor->>'team')) then continue; end if;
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
        w.activity:=jsonb_build_array(action_text)||w.activity;
      end loop;
    end loop;
    select coalesce(jsonb_agg(v order by n),'[]'::jsonb) into w.activity
      from jsonb_array_elements(w.activity) with ordinality as t(v,n) where n<=30;
    update private.walks set state=next_state,activity=w.activity where id=w.id;
    update private.roles set occupied=inside_ids where invite=ticket;
  end if;
  select jsonb_agg(jsonb_build_object('id',b->>'id','name',b->>'name','points',b->'points','color',b->>'color','active',next_state->(b->>'id')->'active'))
    into zones from jsonb_array_elements(w.definition->'zones') b;
  return jsonb_build_object('name',w.definition->>'name','participant',a.actor->>'name','expires',w.expires,
    'zones',zones,'activity',w.activity);
end;
$$;
revoke all on function public.walk_start(jsonb),public.walk_end(uuid),public.walk_list(),public.walk_step(uuid,text[]) from public,anon,authenticated;
grant execute on function public.walk_start(jsonb),public.walk_end(uuid),public.walk_list() to authenticated;
grant execute on function public.walk_step(uuid,text[]) to anon,authenticated;

create extension if not exists pg_cron;
select cron.schedule('expire-walk-tests','17 * * * *',$job$delete from private.walks where expires<=now()$job$);
