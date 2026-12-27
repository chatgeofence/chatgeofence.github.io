-- Chat belongs to a single walk and room. Never store messages in project
-- copies, exported JSON or the shared activity log.
grant create on schema private to geofence_runtime;
alter table private.roles add column chat_tracking boolean not null default false;
alter table private.walks add column has_chats boolean not null default false;
create table private.chat_messages (
  walk uuid not null references private.walks(id) on delete cascade,
  channel text not null,
  id uuid not null default gen_random_uuid(),
  sender text not null,
  origin text,
  message text not null check (length(message) between 1 and 500),
  sent timestamptz not null default clock_timestamp(),
  nonce uuid not null,
  primary key(walk,channel,id),
  unique(walk,sender,nonce)
);
create index chat_recent on private.chat_messages(walk,channel,sent desc,id desc);
create index chat_sender on private.chat_messages(walk,sender,sent desc);
alter table private.chat_messages enable row level security;
revoke all on private.chat_messages from public,anon,authenticated;
grant select,insert,delete on private.chat_messages to geofence_runtime;
create policy "Runtime chat access" on private.chat_messages for all to geofence_runtime using(true) with check(true);

create function private.chat_definitions(project jsonb) returns setof jsonb
language sql immutable security invoker set search_path='' as $$
  select r||'{"chatScope":"pair"}'::jsonb from jsonb_array_elements(project->'rules') r where r->>'action'='chat'
  union all select c from jsonb_array_elements(project->'chats') c;
$$;

create or replace function private.start_styled_walk(project jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  run_id uuid;
  r jsonb;
  ids text[]:='{}';
  people text[]; zones text[]; has_schedule boolean:=false;
begin
  run_id:=private.walk_start(project-'appearance');
  if project ? 'appearance' then
    insert into private.walk_styles(walk,appearance) values(run_id,project->'appearance');
  end if;
  if jsonb_array_length(project->'chats')>250 then raise exception 'Use up to 250 standalone rooms.'; end if;
  people:=array(select actor->>'id' from private.roles where walk=run_id);
  zones:=array(select z->>'id' from jsonb_array_elements(project->'zones') z);
  for r in select * from private.chat_definitions(project) loop
    if (r->>'action') is distinct from 'chat' or coalesce(r->>'id','') !~ '^[A-Za-z0-9_-]{1,64}$'
      or r->>'id'=any(ids) or coalesce(r->>'chatScope','') not in ('map','zone','pair')
      or coalesce(r->>'chatDirection','both') not in ('both','forward')
      or (r->>'chatScope'<>'map' and not coalesce(r->>'from'=any(zones),false))
      or (r->>'chatScope'='pair' and (not coalesce(r->>'to'=any(zones),false) or r->>'from'=r->>'to'))
      or (r->>'chatScope'<>'pair' and coalesce(r->>'requires','')<>'')
      or coalesce(r->'visibility'->>'scope','all') not in ('all','selected','none')
      or (r->'visibility'->>'scope'='selected' and coalesce(jsonb_array_length(r->'audience'),0)=0)
      or (r ? 'chatWriters' and jsonb_array_length(r->'chatWriters')=0)
      or exists(select 1 from jsonb_array_elements_text(r->'chatWriters') k where k is null or k<>all(people))
      or exists(select 1 from jsonb_array_elements_text(r->'audience') k where k is null or k<>all(people))
      or exists(select 1 from jsonb_array_elements_text(r->'visits') k where k is null or k<>all(zones))
      or length(r->>'chatTitle')>500 or length(r->>'chatGuide')>500
      then raise exception 'Check chat room settings, participants and geofences.'; end if;
    if r#>'{visibility,schedule}' is not null then
      perform private.schedule_open(r#>'{visibility,schedule}',now());
      has_schedule:=true;
    end if;
    ids:=array_append(ids,r->>'id');
  end loop;
  if cardinality(ids)>0 then
    update private.walks set has_chats=true,timed=timed or has_schedule where id=run_id;
  end if;
  return run_id;
end;
$$;

-- The only authority for discovery, reading and writing. The sender and
-- origin come from the invitation's last accepted membership report.
create function private.open_rooms(w private.walks,a private.roles)
returns table(link jsonb,origin text,can_send boolean)
language plpgsql stable security invoker set search_path='' as $$
declare
  allowed text[];
  r jsonb;
  src text; dest text; scope text;
begin
  if not w.has_chats or w.id is distinct from a.walk or w.expires<=now() or a.actor->>'id' is null then return; end if;
  allowed:=private.zone_ids(w,a.actor);
  for r in select * from private.chat_definitions(w.definition) loop
    if not private.can_see(r,w.state,a.actor)
      or (coalesce(r->>'team','')<>'' and r->>'team' is distinct from a.actor->>'team')
      or not (to_jsonb(a.visited) @> coalesce(r->'visits','[]'::jsonb)) then continue; end if;
    scope:=r->>'chatScope';src:=r->>'from';dest:=r->>'to';
    origin:=null;
    if scope<>'map' then
      if not a.chat_tracking or a.last_sample is null or a.last_sample<=now()-interval '25 seconds'
        or not (src=any(allowed)) or w.state->src->'active' is distinct from 'true'::jsonb then continue; end if;
      if scope='pair' and (not (dest=any(allowed)) or w.state->dest->'active' is distinct from 'true'::jsonb
        or (coalesce(r->>'requires','')<>'' and w.state->src->'vars'->>(r->>'requires') is distinct from r->>'equals'))
        then continue; end if;
      if src=any(a.occupied) then origin:=src;
      elsif scope='pair' and dest=any(a.occupied) then origin:=dest;
      else continue; end if;
    end if;
    link:=r;
    can_send:=(scope<>'pair' or origin=src or coalesce(r->>'chatDirection','both')='both')
      and (not (r ? 'chatWriters') or (r->'chatWriters') ? (a.actor->>'id'));
    return next;
  end loop;
end;
$$;

-- Keep routine polling inexpensive. Send room summaries only. Retrieve text
-- on demand through walk_chat, which rechecks access even for an open panel.
create or replace function private.styled_step(ticket uuid, inside_ids text[], known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  response jsonb; style jsonb;
  w private.walks%rowtype; a private.roles%rowtype;
  peers text[]; routes jsonb; rooms jsonb:='[]'; channel record; r jsonb;
  newest uuid;
begin
  if known is not null and exists(select 1 from private.roles a1 join private.walks w1 on w1.id=a1.walk
    where a1.invite=ticket and w1.has_chats and a1.chat_tracking is distinct from (inside_ids is not null))
    then known:=null; end if;
  response:=private.sync_walk(ticket,inside_ids,known);
  if response ? 'unchanged' then return response; end if;
  select * into strict a from private.roles where invite=ticket;
  if inside_ids is null and known is null then
    select s.appearance into style from private.walk_styles s where s.walk=a.walk;
    if found then response:=response||jsonb_build_object('appearance',style); end if;
  end if;
  select * into strict w from private.walks where id=a.walk;
  if not w.has_chats then return response; end if;
  if a.chat_tracking is distinct from (inside_ids is not null) then
    a.chat_tracking:=inside_ids is not null;
    update private.roles set chat_tracking=a.chat_tracking where invite=ticket;
  end if;
  peers:=private.peer_ids(w,a.actor);
  select coalesce(jsonb_agg(b),'[]') into routes from jsonb_array_elements(response->'rules') b
    where not exists(select 1 from jsonb_array_elements(w.definition->'rules') k
      where k->>'id'=b->>'id' and k->>'action'='chat');
  for channel in select * from private.open_rooms(w,a) loop
    r:=channel.link;
    select m.id into newest from private.chat_messages m where m.walk=w.id
      and m.channel=r->>'id' and m.sender=any(peers) order by m.sent desc,m.id desc limit 1;
    rooms:=rooms||jsonb_build_array(jsonb_build_object(
      'id',r->>'id','scope',r->>'chatScope','title',r->>'chatTitle','guide',r->>'chatGuide',
      'canSend',channel.can_send,'both',coalesce(r->>'chatDirection','both')='both',
      'origin',channel.origin,'last',newest,'alert',r#>'{visibility,schedule,alert}',
      'from',case when r->>'chatScope'<>'map' then r->>'from' end,
      'to',case when r->>'chatScope'='pair' then r->>'to' end));
    if r->>'chatScope'='pair' and r#>'{visibility,line}'='true'::jsonb then
      routes:=routes||jsonb_build_array(jsonb_build_object('id',r->>'id','from',r->>'from','to',r->>'to',
        'line',true,'chat',true,'both',coalesce(r->>'chatDirection','both')='both'));
    end if;
  end loop;
  return response||jsonb_build_object('chats',rooms,'rules',routes);
end;
$$;

create function private.walk_chat(ticket uuid, room_id text, body text, request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  w private.walks%rowtype; a private.roles%rowtype;
  room record; peers text[]; result jsonb;
begin
  select * into w from private.walks where id=(select walk from private.roles where invite=ticket)
    and expires>now() for update;
  if not found then raise exception 'Chat unavailable.'; end if;
  select * into strict a from private.roles where invite=ticket;
  select * into room from private.open_rooms(w,a) where link->>'id'=room_id;
  if not found then raise exception 'This room is unavailable.'; end if;
  if body is not null then
    if room.can_send is not true then raise exception 'This room is read only for you.'; end if;
    if request_id is null or body !~ '[^[:space:]]' or length(body)>500
      then raise exception 'Use 1–500 characters.'; end if;
    if not exists(select 1 from private.chat_messages where walk=w.id and sender=a.actor->>'id' and nonce=request_id) then
      if (select count(*) from private.chat_messages where walk=w.id and sender=a.actor->>'id'
          and sent>now()-interval '10 seconds')>=10 then raise exception 'Slow down and try again in a few seconds.'; end if;
      insert into private.chat_messages(walk,channel,sender,origin,message,nonce)
        values (w.id,room_id,a.actor->>'id',room.origin,btrim(body),request_id);
      delete from private.chat_messages where walk=w.id and channel=room_id and id in
        (select m.id from private.chat_messages m where m.walk=w.id and m.channel=room_id
          order by m.sent desc,m.id desc offset 30);
      update private.walks set revision=revision+1 where id=w.id;
    end if;
  end if;
  peers:=private.peer_ids(w,a.actor);
  select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',r.actor->>'name',
      'mine',m.sender=a.actor->>'id','origin',m.origin,'message',m.message,'sent',m.sent)
      order by m.sent,m.id),'[]') into result
    from private.chat_messages m join private.roles r on r.walk=m.walk and r.actor->>'id'=m.sender
    where m.walk=w.id and m.channel=room_id and m.sender=any(peers);
  return result;
end;
$$;

create function public.walk_chat(ticket uuid,room_id text,body text default null,request_id uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
  select private.walk_chat(ticket,room_id,body,request_id);
$$;
alter function private.chat_definitions(jsonb) owner to geofence_runtime;
alter function private.open_rooms(private.walks,private.roles) owner to geofence_runtime;
alter function private.walk_chat(uuid,text,text,uuid) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on function private.chat_definitions(jsonb),private.open_rooms(private.walks,private.roles),
  private.walk_chat(uuid,text,text,uuid),public.walk_chat(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function private.walk_chat(uuid,text,text,uuid),public.walk_chat(uuid,text,text,uuid) to anon,authenticated;
