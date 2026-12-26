-- Give the API small, explicit entry points. Privileged functions live outside
-- the exposed schema and execute as a role limited to these two runtime tables.
create role geofence_runtime nologin noinherit;
grant geofence_runtime to postgres;
grant usage,create on schema private to geofence_runtime;
grant usage on schema auth to geofence_runtime;
grant execute on function auth.uid() to geofence_runtime;
grant select,insert,update,delete on private.walks,private.roles to geofence_runtime;
create policy "Runtime session management" on private.walks for all to geofence_runtime using (true) with check (true);
create policy "Runtime role management" on private.roles for all to geofence_runtime using (true) with check (true);

alter function public.walk_list() set schema private;
alter function public.walk_start(jsonb) set schema private;
alter function public.walk_end(uuid) set schema private;
alter function public.walk_step(uuid,text[]) set schema private;
alter function private.walk_list() owner to geofence_runtime;
alter function private.walk_start(jsonb) owner to geofence_runtime;
alter function private.walk_end(uuid) owner to geofence_runtime;
alter function private.walk_step(uuid,text[]) owner to geofence_runtime;

-- An unchanged poll should send only a revision marker rather than a map.
alter table private.walks add column revision bigint not null default 1;
create function private.bump_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  new.revision=old.revision+1;
  return new;
end;
$$;
create trigger bump before update of state,activity on private.walks for each row execute function private.bump_revision();
create function private.sync_walk(ticket uuid, inside_ids text[], known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  current_version bigint;
  response jsonb;
begin
  select w.revision into current_version from private.walks w join private.roles a on a.walk=w.id
    where a.invite=ticket and w.expires>now();
  if current_version is null then raise exception 'This invitation is invalid or the walk test has ended.'; end if;
  if inside_ids is null and known=current_version then return jsonb_build_object('unchanged',true); end if;
  response:=private.walk_step(ticket,inside_ids);
  select w.revision into current_version from private.walks w join private.roles a on a.walk=w.id where a.invite=ticket;
  return response||jsonb_build_object('revision',current_version);
end;
$$;
alter function private.sync_walk(uuid,text[],bigint) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on all functions in schema private from public,anon,authenticated;
grant usage on schema private to anon,authenticated;
grant execute on function private.sync_walk(uuid,text[],bigint) to anon,authenticated;
grant execute on function private.walk_list(),private.walk_start(jsonb),private.walk_end(uuid) to authenticated;

create function public.walk_list() returns jsonb language sql security invoker set search_path='' as $$
  select private.walk_list();
$$;
create function public.walk_end(run_id uuid) returns void language sql security invoker set search_path='' as $$
  select private.walk_end(run_id);
$$;
create function public.walk_start(project jsonb) returns uuid language sql security invoker set search_path='' as $$
  select private.walk_start(project);
$$;
create function public.walk_step(ticket uuid,inside_ids text[] default null,known bigint default null) returns jsonb
language sql security invoker set search_path='' as $$
  select private.sync_walk(ticket,inside_ids,known);
$$;
revoke all on function public.walk_list(),public.walk_start(jsonb),public.walk_end(uuid),public.walk_step(uuid,text[],bigint) from public,anon,authenticated;
grant execute on function public.walk_list(),public.walk_start(jsonb),public.walk_end(uuid) to authenticated;
grant execute on function public.walk_step(uuid,text[],bigint) to anon,authenticated;
