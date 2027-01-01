create table diary_private.activity_devices(
  owner_id uuid primary key references auth.users on delete cascade,
  token_hash bytea unique not null,
  goal integer not null default 6000 check(goal between 1 and 200000)
);
create table diary_private.activity_days(
  owner_id uuid references auth.users on delete cascade,
  day date not null,
  steps integer check(steps between 0 and 500000),
  meters integer check(meters between 0 and 1000000),
  kcal integer check(kcal between 0 and 50000),
  synced timestamptz not null default now(),
  primary key(owner_id,day)
);
alter table diary_private.activity_devices enable row level security;
alter table diary_private.activity_days enable row level security;
revoke all on diary_private.activity_devices,diary_private.activity_days from public,anon,authenticated;

create function public.activity_settings(action text, target integer default null, remove_day date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); secret text;
begin
  if u is null or not diary_private.is_open() then raise exception 'Locked'; end if;
  case action
    when 'pair' then
      secret:=gen_random_uuid()::text;
      insert into diary_private.activity_devices(owner_id,token_hash) values(u,sha256(convert_to(secret,'UTF8')))
        on conflict(owner_id) do update set token_hash=excluded.token_hash;
    when 'disconnect' then delete from diary_private.activity_devices where owner_id=u;
    when 'goal' then update diary_private.activity_devices set goal=target where owner_id=u;
    when 'delete' then delete from diary_private.activity_days where owner_id=u and day=remove_day;
    when 'read' then null;
    else raise exception 'Invalid action';
  end case;
  return jsonb_build_object('code',secret,'goal',(select goal from diary_private.activity_devices where owner_id=u),
    'days',(select coalesce(jsonb_agg(to_jsonb(d)-'owner_id' order by day desc),'[]') from diary_private.activity_days d where owner_id=u));
end $$;
revoke all on function public.activity_settings(text,integer,date) from public,anon;
grant execute on function public.activity_settings(text,integer,date) to authenticated;

-- A device credential only permits writing recent daily totals, never reading them.
create function public.send_activity(device_key text, totals jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid; r record;
begin
  select owner_id into u from diary_private.activity_devices
    where token_hash=sha256(convert_to(device_key,'UTF8')) for share;
  if u is null then raise exception 'Unpaired'; end if;
  if jsonb_array_length(totals) not between 1 and 7 then raise exception 'Invalid batch'; end if;
  for r in select * from jsonb_to_recordset(totals) as x(day date,steps int,meters int,kcal int) loop
    if r.day not between current_date-7 and current_date+1 or coalesce(r.steps,r.meters,r.kcal) is null then
      raise exception 'Invalid day';
    end if;
    insert into diary_private.activity_days(owner_id,day,steps,meters,kcal) values(u,r.day,r.steps,r.meters,r.kcal)
      on conflict(owner_id,day) do update set steps=excluded.steps,meters=excluded.meters,kcal=excluded.kcal,synced=now();
  end loop;
end $$;
revoke all on function public.send_activity(text,jsonb) from public;
grant execute on function public.send_activity(text,jsonb) to anon,authenticated;
