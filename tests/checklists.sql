-- Synthetic walk and role links exist only for this transaction.
begin;
do $test$
declare
  owner_id uuid:=gen_random_uuid(); run_id uuid; driver uuid; receiver uuid; outsider uuid;
  doc jsonb:='{"version":1,"name":"Coffee transfer","zones":[
    {"id":"store","name":"Store","points":[[0,0],[0,1],[1,0]],"active":true,"vars":{},
     "checklist":{"title":"Delivery","audience":["driver","staff"],"rows":[
       {"id":"trip","label":"Arrived","quantity":1,"onEntry":"driver"},
       {"id":"cups","label":"Paper cups","quantity":3,"onEntry":""}]}},
    {"id":"empty","name":"Empty","points":[[0,0],[0,1],[1,0]],"active":true,"vars":{},
     "checklist":{"title":"Supplies","rows":[]}},
    {"id":"locked","name":"Closed","points":[[0,0],[0,1],[1,0]],"active":false,"vars":{},
     "checklist":{"title":"Closed","rows":[]}}
  ],"people":[{"id":"driver","name":"Driver","team":"","vars":{},"at":[0,0],"visibility":{"scope":"none"}},
    {"id":"staff","name":"Staff","team":"","vars":{},"at":[0,0]},
    {"id":"other","name":"Other","team":"","vars":{},"at":[0,0]}],"rules":[]}';
  snapshot jsonb; v bigint; x jsonb;
  send jsonb:='{"kind":"add","id":"nonce","label":"Milk","quantity":4,"checked":true,"onEntry":"staff"}';
begin
  insert into auth.users(id) values(owner_id);
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  begin
    perform public.walk_start(jsonb_set(doc,'{zones,0,checklist,rows,0,onEntry}','"bogus"'));
    raise exception 'Invalid role accepted';
  exception when others then if sqlerrm not like '%automatic assignments%' then raise; end if; end;
  run_id:=public.walk_start(doc);
  reset role;
  select invite into driver from private.roles where walk=run_id and actor->>'id'='driver';
  select invite into receiver from private.roles where walk=run_id and actor->>'id'='staff';
  select invite into outsider from private.roles where walk=run_id and actor->>'id'='other';
  set local role anon;
  perform set_config('request.jwt.claim.sub','',true);
  snapshot:=public.walk_step(driver);
  if snapshot ? 'checklists' then raise exception 'List exposed without location';end if;
  snapshot:=public.walk_step(outsider,array['store','locked']);
  if snapshot->'checklists'<>'[]'::jsonb then raise exception 'List leaked';end if;
  begin
    perform public.walk_checklist(outsider,'store',send); raise exception 'Outside edit accepted';
  exception when others then if sqlerrm not like 'Enter this geofence%' then raise; end if; end;
  snapshot:=public.walk_step(receiver,array['store','empty']);
  v:=(snapshot->>'revision')::bigint;
  if snapshot#>'{checklists,0,rows,0,checked}' is distinct from 'false'::jsonb
    or snapshot#>'{checklists,1,rows}' is distinct from '[]'::jsonb or snapshot->'checklists' is null
    or snapshot#>>'{checklists,0,rows,0,participant}' is not null or (snapshot->'checklists')::text like '%driver%' then
    raise exception 'Incorrect recipient projection';end if;
  snapshot:=public.walk_step(driver,array['store']);
  if snapshot#>'{checklists,0,rows,0,checked}' is distinct from 'true'::jsonb
    or snapshot#>'{checklists,0,rows,1,checked}' is distinct from 'false'::jsonb then raise exception 'Wrong auto row';end if;
  snapshot:=public.walk_step(receiver,array['store','empty'],v);
  if snapshot#>'{checklists,0,rows,0,checked}' is distinct from 'true'::jsonb then raise exception 'Other device missed arrival';end if;
  x:=public.walk_checklist(receiver,'store','{"kind":"set","id":"trip","checked":false,"version":1}');
  if x#>'{rows,0,checked}' is distinct from 'false'::jsonb then raise exception 'Undo failed';end if;
  begin
    perform public.walk_checklist(receiver,'store','{"kind":"set","id":"trip","checked":true,"version":1}');
    raise exception 'Stale write accepted';
  exception when others then if sqlerrm not like 'This row changed%' then raise;end if;end;
  x:=public.walk_checklist(receiver,'store','{"kind":"set","id":"cups","checked":true,"version":0}');
  perform public.walk_checklist(receiver,'store',send);
  x:=public.walk_checklist(receiver,'store',send);
  if jsonb_array_length(x->'rows')<>3 or x#>'{rows,2,automatic}' is distinct from 'false'::jsonb then raise exception 'Invalid duplicate or assignment'; end if;
  snapshot:=public.walk_step(driver,array['store']);
  if snapshot#>'{checklists,0,rows,0,checked}' is distinct from 'false'::jsonb
   or snapshot#>'{checklists,0,rows,1,checked}' is distinct from 'true'::jsonb then raise exception 'Undo overwritten or manual check lost';end if;
  perform public.walk_step(driver,null);
  begin
    perform public.walk_checklist(driver,'store',send); raise exception 'Paused edit accepted';
  exception when others then if sqlerrm not like 'Enter this geofence%' then raise;end if;end;
  perform public.walk_step(driver,'{}'::text[]);
  begin
    perform public.walk_checklist(driver,'store',send); raise exception 'Exit edit accepted';
  exception when others then if sqlerrm not like 'Enter this geofence%' then raise;end if;end;
  snapshot:=public.walk_step(driver,array['store']);
  if snapshot#>'{checklists,0,rows,0,checked}' is distinct from 'true'::jsonb then raise exception 'Re-entry failed';end if;
  reset role;
  update private.roles set last_sample=now()-interval '1 minute' where invite=driver;
  set local role anon;
  begin
    perform public.walk_checklist(driver,'store',send); raise exception 'Stale location accepted';
  exception when others then if sqlerrm not like 'Enter this geofence%' then raise;end if;end;
end;
$test$;
rollback;
