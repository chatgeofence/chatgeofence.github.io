-- The managed auth schema does not grant usage to custom database roles.
-- Expose just the verified caller ID, with no access to the Auth tables.
create function private.walk_owner() returns uuid language sql stable security definer set search_path='' as $$
  select auth.uid();
$$;
revoke all on function private.walk_owner() from public,anon,authenticated;
grant execute on function private.walk_owner() to geofence_runtime;
do $$
declare routine regprocedure;
begin
  foreach routine in array array['private.walk_list()'::regprocedure,'private.walk_start(jsonb)'::regprocedure,'private.walk_end(uuid)'::regprocedure]
  loop
    execute replace(pg_get_functiondef(routine),'auth.uid()', 'private.walk_owner()');
  end loop;
end;
$$;
