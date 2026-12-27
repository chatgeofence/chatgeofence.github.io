-- The public API never returns the list of email addresses or accepts grants.
create table private.launch_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  creator uuid references auth.users on delete cascade,
  kind text not null check (kind in ('pilot','feedback')),
  email text not null,
  message text not null,
  consent_version text not null default '2026-12-27'
);
create unique index one_pilot_request on private.launch_requests(email) where kind='pilot';
create index launch_time on private.launch_requests(created_at);
alter table private.launch_requests enable row level security;
revoke all on private.launch_requests from public,anon,authenticated;
grant insert,select on private.launch_requests to geofence_runtime;
create policy "Collect requests" on private.launch_requests for insert to geofence_runtime with check(true);
create policy "Request volume" on private.launch_requests for select to geofence_runtime using(true);
grant create on schema private to geofence_runtime;

create function private.submit_interest(kind text, email text, message text, consent boolean) returns void
language plpgsql security definer set search_path='' as $$
declare
  addr text:=lower(trim(coalesce(email,'')));
  msg text:=trim(coalesce(message,''));
begin
  if consent is not true or kind is null or kind not in ('pilot','feedback')
    or length(addr)>254 or addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]{2,}$'
    or length(msg)>900 or (kind='feedback' and length(msg)<3)
  then raise exception 'Enter an email and check the form.'; end if;
  perform pg_advisory_xact_lock(hashtext('studio.launch_requests'));
  if (select count(*) from private.launch_requests where created_at > now()-interval '1 hour')>=120
    or (select count(*) from private.launch_requests where created_at > now()-interval '1 day')>=600
    then raise exception 'Please try later or contact us directly.'; end if;
  if (select count(*) from private.launch_requests r where r.email=addr and created_at>now()-interval '1 hour')<4 then
    insert into private.launch_requests(creator,kind,email,message)
      values(private.walk_owner(),kind,addr,msg) on conflict do nothing;
  end if;
end;
$$;
alter function private.submit_interest(text,text,text,boolean) owner to geofence_runtime;
create function public.submit_interest(kind text, email text, message text, consent boolean)
returns void language sql security invoker set search_path='' as $$
  select private.submit_interest(kind,email,message,consent);
$$;
revoke all on function private.submit_interest(text,text,text,boolean),public.submit_interest(text,text,text,boolean) from public,anon,authenticated;
grant execute on function private.submit_interest(text,text,text,boolean),public.submit_interest(text,text,text,boolean) to anon,authenticated;

-- The archive records dates and titles. It contains no invite tokens, messages or GPS samples.
create table private.publications (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null,
  snapshot uuid references public.projects on delete set null,
  run uuid unique references private.walks on delete set null,
  starts timestamptz not null,
  expires timestamptz not null check(expires>starts),
  ended timestamptz
);
create index publications_owner on private.publications(owner,expires desc);
create table private.publish_passes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  source text not null check(source in ('pilot','checkout')),
  reference text not null unique check(length(reference) between 1 and 255),
  issued timestamptz not null default now(),
  used timestamptz,
  publication uuid references private.publications on delete cascade,
  check ((used is null)=(publication is null))
);
create index passes_owner on private.publish_passes(owner,used);
alter table private.publish_passes enable row level security;
alter table private.publications enable row level security;
revoke all on private.publish_passes,private.publications from public,anon,authenticated;
grant select,update(used,publication) on private.publish_passes to geofence_runtime;
grant select,insert,update(ended,expires) on private.publications to geofence_runtime;
create policy "Redeem owned pass" on private.publish_passes to geofence_runtime
  using(owner=private.walk_owner()) with check(owner=private.walk_owner());
create policy "Manage own publications" on private.publications to geofence_runtime
  using(owner=private.walk_owner()) with check(owner=private.walk_owner());
grant usage on schema public to geofence_runtime;
grant select(id,owner,definition,title) on public.projects to geofence_runtime;
create policy "Publish own copy" on public.projects for select to geofence_runtime using(owner=private.walk_owner());

-- Use a separate, minimal read function to check activation independently of the
-- visitor's account. It never returns project data and works for anonymous phones.
create function private.active_ticket(ticket uuid) returns uuid
language plpgsql stable security definer set search_path='' as $$
begin
  if exists(select 1 from private.roles r join private.publications p on p.run=r.walk
    where r.invite=ticket and p.starts>now()) then
    raise exception 'This experience has not started yet.';
  end if;
  return ticket;
end;
$$;
revoke all on function private.active_ticket(uuid) from public,anon,authenticated;
grant execute on function private.active_ticket(uuid) to anon,authenticated,service_role;
create or replace function public.walk_step(ticket uuid,inside_ids text[] default null,known bigint default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.styled_step(private.active_ticket(ticket),inside_ids,known);
$$;
create or replace function public.leave_note(ticket uuid,place text,message text,url text,recipients text[],required_visits text[])
returns void language sql security invoker set search_path='' as $$
  select private.post_walk_note(private.active_ticket(ticket),place,message,url,recipients,required_visits,null);
$$;
create or replace function public.post_walk_note(ticket uuid,place text,message text,url text,recipients text[],required_visits text[],schedule jsonb)
returns void language sql security invoker set search_path='' as $$
  select private.post_walk_note(private.active_ticket(ticket),place,message,url,recipients,required_visits,schedule);
$$;
create or replace function public.walk_chat(ticket uuid,room_id text,body text default null,request_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.walk_chat(private.active_ticket(ticket),room_id,body,request_id);
$$;
create or replace function public.walk_file(ticket uuid,item_id text)
returns text language sql stable security invoker set search_path='' as $$
  select private.walk_file(private.active_ticket(ticket),item_id);
$$;

-- A single transaction consumes a server-issued pass. Its owner and duration
-- are never supplied by the browser. References uniquely identify fulfillment.
create function private.redeem_pass(pass_id uuid,copy_id uuid,start_time timestamptz,extend_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  creator uuid:=private.walk_owner();
  activation timestamptz:=greatest(now(),coalesce(start_time,now()));
  deadline timestamptz;
  live_id uuid;
  pub uuid;
  doc jsonb;
begin
  if creator is null or (copy_id is null)=(extend_id is null)
    then raise exception 'Choose one saved project or publication.'; end if;
  perform pg_advisory_xact_lock(hashtext(creator::text));
  perform 1 from private.publish_passes where id=pass_id and owner=creator and used is null for update;
  if not found then raise exception 'A fresh publishing pass is required.'; end if;
  if copy_id is not null then
    if activation>now()+interval '90 days' then raise exception 'Choose a start within 90 days.'; end if;
    select definition into doc from public.projects where id=copy_id and owner=creator;
    if doc is null then raise exception 'Save a copy first.'; end if;
    live_id:=private.start_styled_walk(doc);
    deadline:=activation+interval '720 hours';
    insert into private.publications(owner,title,snapshot,run,starts,expires)
      values(creator,doc->>'name',copy_id,live_id,activation,deadline) returning id into pub;
  else
    update private.publications set expires=expires+interval '720 hours'
      where id=extend_id and owner=creator and expires>now() and run is not null and ended is null
      returning id,run,expires into pub,live_id,deadline;
    if not found then raise exception 'This publication is no longer active.'; end if;
  end if;
  update private.walks set expires=deadline,revision=revision+1 where id=live_id and owner=creator;
  if not found then raise exception 'Could not activate the project.'; end if;
  update private.publish_passes set publication=pub,used=now() where id=pass_id and owner=creator;
  return pub;
end;
$$;
create function private.creator_dashboard() returns jsonb language sql stable security definer set search_path='' as $$
  with runs as (select value as item from jsonb_array_elements(private.walk_list()))
  select jsonb_build_object(
    'passes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'source',source) order by issued)
      from private.publish_passes where owner=private.walk_owner() and used is null),'[]'::jsonb),
    'publications',coalesce((select jsonb_agg(jsonb_build_object(
      'id',p.id,'name',p.title,'snapshot',p.snapshot,'run',p.run,'starts',p.starts,'expires',p.expires,
      'status',case when p.ended is not null then 'Ended' when p.expires<=now() or p.run is null then 'Expired'
        when p.starts>now() then 'Scheduled' else 'Live' end,
      'roles',coalesce(r.item->'roles','[]'::jsonb)) order by p.expires desc)
      from private.publications p left join runs r on r.item->>'id'=p.run::text
      where p.owner=private.walk_owner()),'[]'::jsonb),
    'history',coalesce((select jsonb_agg(jsonb_build_object('source',g.source,'issued',g.issued,'used',g.used,'title',p.title)
      order by g.issued desc) from private.publish_passes g left join private.publications p on p.id=g.publication
      where g.owner=private.walk_owner()),'[]'::jsonb)
  );
$$;
create function private.test_list() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(item),'[]'::jsonb) from jsonb_array_elements(private.walk_list()) item
    where not exists(select 1 from private.publications p where p.run=(item->>'id')::uuid);
$$;
create function private.creator_end(run_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtext(private.walk_owner()::text));
  update private.publications set ended=now()
    where run=run_id and owner=private.walk_owner() and expires>now();
  perform private.walk_end(run_id);
end;
$$;
alter function private.redeem_pass(uuid,uuid,timestamptz,uuid) owner to geofence_runtime;
alter function private.creator_dashboard() owner to geofence_runtime;
alter function private.test_list() owner to geofence_runtime;
alter function private.creator_end(uuid) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;

create function public.redeem_pass(pass_id uuid,copy_id uuid default null,start_time timestamptz default null,extend_id uuid default null)
returns uuid language sql security invoker set search_path='' as $$
  select private.redeem_pass(pass_id,copy_id,start_time,extend_id);
$$;
create function public.creator_dashboard() returns jsonb language sql security invoker set search_path='' as $$
  select private.creator_dashboard();
$$;
create or replace function public.walk_list() returns jsonb language sql security invoker set search_path='' as $$
  select private.test_list();
$$;
create or replace function public.walk_end(run_id uuid) returns void language sql security invoker set search_path='' as $$
  select private.creator_end(run_id);
$$;
revoke all on function private.redeem_pass(uuid,uuid,timestamptz,uuid),public.redeem_pass(uuid,uuid,timestamptz,uuid),
  private.creator_dashboard(),public.creator_dashboard(),private.test_list(),private.creator_end(uuid),
  private.walk_list(),private.walk_end(uuid) from public,anon,authenticated;
grant execute on function private.redeem_pass(uuid,uuid,timestamptz,uuid),public.redeem_pass(uuid,uuid,timestamptz,uuid),
  private.creator_dashboard(),public.creator_dashboard(),private.test_list(),private.creator_end(uuid) to authenticated;
