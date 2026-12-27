-- Optional cutover, intentionally outside migrations. Do not apply until
-- custom SMTP, email confirmation and the exact return URL are configured.
-- Replacing this before-create hook leaves existing login identities unchanged.
begin;
create or replace function public.check_studio_name(event jsonb) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  address text := lower(trim(coalesce(event->'user'->>'email','')));
begin
  if length(address)>254 or address !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]{2,}$'
    or address like '%.invalid' then
    return jsonb_build_object('error',jsonb_build_object('http_code',400,'message','Use a working email address.'));
  end if;
  return '{}'::jsonb;
end;
$$;
revoke all on function public.check_studio_name(jsonb) from public, anon, authenticated;
grant execute on function public.check_studio_name(jsonb) to supabase_auth_admin;
do $test$
begin
 if public.check_studio_name('{"user":{"email":"old@studio.invalid"}}'::jsonb)->'error' is null
    or public.check_studio_name('{"user":{"email":"author@example.org"}}'::jsonb)<>'{}'::jsonb then
    raise exception 'Registration validation failed';
 end if;
end;
$test$;
commit;
