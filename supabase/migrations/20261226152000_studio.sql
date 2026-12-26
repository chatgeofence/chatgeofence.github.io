-- Accounts are usernames. No real email addresses are accepted at registration.
create function public.check_studio_name(event jsonb) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
begin
  if coalesce(event->'user'->>'email', '') !~ '^[a-z0-9][a-z0-9_-]{2,29}@studio\.invalid$' then
    return jsonb_build_object('error',jsonb_build_object('http_code',400,'message','Choose a valid Studio username.'));
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.check_studio_name(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.check_studio_name(jsonb) to supabase_auth_admin;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  definition jsonb not null check (
    jsonb_typeof(definition) = 'object' and (definition->>'version') = '1'
    and octet_length(definition::text) <= 3000000
    and length(definition->>'name') between 1 and 500
  ),
  title text generated always as (definition->>'name') stored
);
create index projects_owner_date on public.projects(owner,created_at desc);
alter table public.projects enable row level security;
revoke all on public.projects from public, anon, authenticated;
grant select, delete, insert(definition) on public.projects to authenticated;
create policy "Read my copies" on public.projects for select to authenticated using (owner = (select auth.uid()));
create policy "Save my copies" on public.projects for insert to authenticated with check (owner = (select auth.uid()));
create policy "Remove my copies" on public.projects for delete to authenticated using (owner = (select auth.uid()));
