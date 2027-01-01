create table diary_private.daily_goals (
  owner_id uuid primary key references auth.users on delete cascade,
  steps integer check(steps between 1 and 200000),
  water integer check(water between 1 and 50000),
  sleep numeric check(sleep>0 and sleep<=24)
);
alter table diary_private.daily_goals enable row level security;
revoke all on diary_private.daily_goals from public,anon,authenticated;

create function public.daily_goals(settings jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
  if u is null or not diary_private.is_open() then raise exception 'Locked'; end if;
  if settings is not null then
    insert into diary_private.daily_goals(owner_id,steps,water,sleep)
      values(u,(settings->>'steps')::integer,(settings->>'water')::integer,(settings->>'sleep')::numeric)
      on conflict(owner_id) do update set steps=excluded.steps,water=excluded.water,sleep=excluded.sleep;
    if settings->>'steps' is not null then
      update diary_private.activity_devices set goal=(settings->>'steps')::integer where owner_id=u;
    end if;
  end if;
  return coalesce((select to_jsonb(g)-'owner_id' from diary_private.daily_goals g where owner_id=u),'{}'::jsonb);
end $$;
revoke all on function public.daily_goals(jsonb) from public,anon;
grant execute on function public.daily_goals(jsonb) to authenticated;
