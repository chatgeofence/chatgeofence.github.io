-- Only aggregate counters. Do not store addresses, IPs or coordinates.
create table private.address_budget (
  provider text primary key,
  last_call timestamptz not null,
  day_utc date not null,
  calls integer not null
);
alter table private.address_budget enable row level security;
revoke all on private.address_budget from public, anon, authenticated;

-- A shared limit across edge regions, including visitors without accounts.
create function public.reserve_address_search(source text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  quota integer := case source when 'census' then 1500 when 'photon' then 60 end;
begin
  if quota is null then return false; end if;
  insert into private.address_budget as b(provider,last_call,day_utc,calls)
    values(source,now(),today,1)
  on conflict (provider) do update
    set last_call=now(),day_utc=today,calls=case when b.day_utc=today then b.calls+1 else 1 end
    where b.last_call <= now() - interval '1 second' and (b.day_utc<>today or b.calls<quota);
  return found;
end;
$$;
revoke all on function public.reserve_address_search(text) from public,anon,authenticated;
grant execute on function public.reserve_address_search(text) to service_role;
