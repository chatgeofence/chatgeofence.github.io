-- The optional design travels with project JSON. Store the frozen walk
-- design separately so the logo does not count against the 500 KB rules
-- budget or get sent to phones in every activity update.
create function private.valid_appearance(s jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare
  logo text; image_bytes bytea; field text;
begin
  if s is null then return true; end if;
  if jsonb_typeof(s)<>'object' or octet_length(s::text)>402000 then return false; end if;
  if s-array['title','font','size','background','color','accent','logo']<>'{}'::jsonb
     or jsonb_typeof(s->'size') is distinct from 'number' or (s->>'size') !~ '^(2[0-9]|3[0-9]|4[0-4])$'
     then return false; end if;
  foreach field in array array['title','font','background','color','accent','logo'] loop
    if jsonb_typeof(s->field) is distinct from 'string' then return false; end if;
  end loop;
  if length(s->>'title')>80 or s->>'font' not in ('inter','fredoka','bitter','barlow','mono')
    or s->>'background' !~ '^#[a-fA-F0-9]{6}$' or s->>'color' !~ '^#[a-fA-F0-9]{6}$'
    or s->>'accent' !~ '^#[a-fA-F0-9]{6}$' then return false; end if;
  logo:=s->>'logo';
  if logo='' then return true; end if;
  if length(logo) not between 82 and 400022 or (length(logo)-22)%4<>0
    or logo !~ '^data:image/png;base64,[a-zA-Z0-9+/]+={0,2}$' then return false; end if;
  image_bytes:=decode(substr(logo,23),'base64');
  return substring(image_bytes from 1 for 24)=decode('89504e470d0a1a0a0000000d494844520000010000000100','hex')
    and substring(image_bytes from octet_length(image_bytes)-11)=decode('0000000049454e44ae426082','hex');
end;
$$;
revoke all on function private.valid_appearance(jsonb) from public,anon,authenticated;
grant execute on function private.valid_appearance(jsonb) to authenticated,geofence_runtime;

alter table public.projects add constraint project_appearance
  check (private.valid_appearance(definition->'appearance')) not valid;
create table private.walk_styles(
  walk uuid primary key references private.walks(id) on delete cascade,
  appearance jsonb not null check (private.valid_appearance(appearance))
);
alter table private.walk_styles enable row level security;
revoke all on private.walk_styles from public,anon,authenticated;
grant select,insert on private.walk_styles to geofence_runtime;
create policy "Read walk style" on private.walk_styles for select to geofence_runtime using (true);
create policy "Freeze walk style" on private.walk_styles for insert to geofence_runtime with check (true);

grant create on schema private to geofence_runtime;
create function private.start_styled_walk(project jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  run_id uuid;
begin
  run_id:=private.walk_start(project-'appearance');
  if project ? 'appearance' then
    insert into private.walk_styles(walk,appearance) values(run_id,project->'appearance');
  end if;
  return run_id;
end;
$$;

create function private.styled_step(ticket uuid, inside_ids text[], known bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  response jsonb;
  style jsonb;
begin
  -- sync_walk authenticates the ticket and locks the unexpired walk.
  response:=private.sync_walk(ticket,inside_ids,known);
  if inside_ids is null and known is null then
    select s.appearance into style from private.roles r join private.walk_styles s on s.walk=r.walk
      where r.invite=ticket;
    if found then return response||jsonb_build_object('appearance',style); end if;
  end if;
  return response;
end;
$$;

alter function private.start_styled_walk(jsonb) owner to geofence_runtime;
alter function private.styled_step(uuid,text[],bigint) owner to geofence_runtime;
revoke create on schema private from geofence_runtime;
revoke all on function private.start_styled_walk(jsonb),private.styled_step(uuid,text[],bigint),
  private.walk_start(jsonb),private.sync_walk(uuid,text[],bigint) from public,anon,authenticated;
grant execute on function private.start_styled_walk(jsonb) to authenticated;
grant execute on function private.styled_step(uuid,text[],bigint) to anon,authenticated;
create or replace function public.walk_start(project jsonb) returns uuid language sql security invoker set search_path='' as $$
  select private.start_styled_walk(project);
$$;
create or replace function public.walk_step(ticket uuid,inside_ids text[] default null,known bigint default null) returns jsonb
language sql security invoker set search_path='' as $$
  select private.styled_step(ticket,inside_ids,known);
$$;
