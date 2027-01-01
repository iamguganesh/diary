create table public.planner_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check(kind in ('water','quick','reminder','countdown','shopping','habit','idea','health','pressure')),
  data jsonb not null check(jsonb_typeof(data)='object'),
  created_at timestamptz not null default now()
);
create index planner_by_owner on public.planner_entries(owner_id,kind,created_at desc);
alter table public.planner_entries enable row level security;
revoke all on public.planner_entries from public,anon,authenticated;
grant select,insert(kind,data),update(data),delete on public.planner_entries to authenticated;
create policy own_entries on public.planner_entries for all to authenticated
using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy private_health on public.planner_entries as restrictive for all to authenticated
using (kind not in ('health','pressure') or (select diary_private.is_open()))
with check (kind not in ('health','pressure') or (select diary_private.is_open()));
