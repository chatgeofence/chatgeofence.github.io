-- Limit personal storage to the copies listed in Studio. Never evict an older version.
create function private.check_capacity() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.owner::text));
  if (select count(*) from public.projects where owner=new.owner)>=100 then
    raise exception 'You have 100 copies. Export and remove an old copy before saving another.';
  end if;
  return new;
end;
$$;
revoke all on function private.check_capacity() from public,anon,authenticated;
create trigger check_capacity before insert on public.projects for each row execute function private.check_capacity();
