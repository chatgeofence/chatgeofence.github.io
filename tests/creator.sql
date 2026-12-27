-- Every record created here belongs to a rolled-back test transaction.
begin;
do $check$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  pass uuid:=gen_random_uuid(); extra uuid:=gen_random_uuid();
  snap uuid:=gen_random_uuid(); live uuid; ticket uuid; publication uuid;
  now_data jsonb;
  doc jsonb:='{"name":"Pilot route","version":1,"people":[{"id":"a","name":"Walker","team":"","vars":{},"at":[0,0]}],"zones":[{"id":"z","active":true,"name":"House","vars":{},"points":[[0,0],[0,1],[1,0]]}],"rules":[]}';
begin
  insert into auth.users(id) values (a),(b);
  insert into public.projects(id,owner,definition) values(snap,a,doc);
  insert into private.publish_passes(id,owner,source,reference)
    values(pass,a,'pilot',pass::text),(extra,a,'pilot',extra::text);
  set local role anon;
  perform public.submit_interest('pilot','example@example.org','Pilot',true);
  perform public.submit_interest('pilot','example@example.org','Duplicate',true);
  begin perform public.creator_dashboard(); raise exception 'Anonymous access'; exception when insufficient_privilege then null; end;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if public.creator_dashboard()->'passes'<>'[]'::jsonb then raise exception 'Shared balance'; end if;
  begin
    perform public.redeem_pass(pass,snap);
    raise exception 'Cross-account purchase';
  exception when others then if sqlerrm not like '%fresh publishing pass%' then raise; end if; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  live:=public.walk_start(doc);
  if jsonb_array_length(public.walk_list())<>1 then raise exception 'Walk failed'; end if;
  perform public.walk_end(live);
  publication:=public.redeem_pass(pass,snap,now()+interval '1 hour');
  now_data:=public.creator_dashboard();
  if now_data#>>'{publications,0,status}'<>'Scheduled' or public.walk_list()<>'[]'::jsonb then raise exception 'Schedule failed'; end if;
  ticket:=(now_data#>>'{publications,0,roles,0,invite}')::uuid;
  live:=(now_data#>>'{publications,0,run}')::uuid;
  if ticket is null or live is null then raise exception 'No invitations'; end if;
  begin perform public.walk_step(ticket); raise exception 'Premature entry';
  exception when others then if sqlerrm not like '%not started%' then raise; end if; end;
  begin perform public.redeem_pass(pass,snap); raise exception 'Pass used twice';
  exception when others then if sqlerrm not like '%fresh publishing pass%' then raise; end if; end;
  perform public.redeem_pass(extra,null,null,publication);
  reset role;
  if not exists(select 1 from private.publications p join private.walks w on p.run=w.id and p.expires=w.expires where p.id=publication and p.expires-p.starts=interval '1440 hours') then raise exception 'Duration mismatch'; end if;
  update private.publications set starts=now()-interval '1 minute' where id=publication;
  set local role anon;
  perform public.walk_step(ticket,array['z']);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if public.creator_dashboard()->'publications'<>'[]'::jsonb then raise exception 'Cross-account QR access'; end if;
  perform public.walk_end(live);
  perform set_config('request.jwt.claim.sub',a::text,true);
  if public.creator_dashboard()#>>'{publications,0,status}'<>'Live' then raise exception 'Live status failed'; end if;
  perform public.walk_end(live);
  if public.creator_dashboard()#>>'{publications,0,status}'<>'Ended' then raise exception 'Ending failed'; end if;
  reset role;
  if exists(select 1 from private.roles where invite=ticket) then raise exception 'Invite retained'; end if;
  pass:=gen_random_uuid();
  insert into private.publish_passes(id,owner,source,reference) values(pass,a,'pilot',pass::text);
  set local role authenticated;
  publication:=public.redeem_pass(pass,snap);
  now_data:=public.creator_dashboard();
  select (item->>'run')::uuid, (item#>>'{roles,0,invite}')::uuid into strict live,ticket
    from jsonb_array_elements(now_data->'publications') item where item->>'id'=publication::text;
  reset role;
  update private.publications set starts=now()-interval '31 days',expires=now()-interval '1 day' where id=publication;
  update private.walks set expires=now()-interval '1 day' where id=live;
  set local role authenticated;
  if not exists (select 1 from jsonb_array_elements(public.creator_dashboard()->'publications') item
    where item->>'id'=publication::text and item->>'status'='Expired' and item->'roles'='[]'::jsonb)
    then raise exception 'Expired link retained'; end if;
  set local role anon;
  begin
    if public.walk_step(ticket) is not null then raise exception 'Expired player'; end if;
  exception when others then if sqlerrm='Expired player' then raise; end if; end;
  reset role;
end;
$check$;
rollback;
