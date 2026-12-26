-- Storage's basic list API omits custom file names. Keep RLS in force
-- while projecting just the fields the signed-in author's library needs.
create function public.item_files() returns table(id text,name text,size integer)
language sql stable security invoker set search_path='' as $$
  select split_part(o.name,'/',2),coalesce(left(o.user_metadata->>'filename',120),split_part(o.name,'/',2)),
    (o.metadata->>'size')::integer
  from storage.objects o
  where o.bucket_id='zone-items' and split_part(o.name,'/',1)=(select auth.uid())::text
  order by o.created_at desc limit 100;
$$;
revoke all on function public.item_files() from public,anon,authenticated;
grant execute on function public.item_files() to authenticated;
