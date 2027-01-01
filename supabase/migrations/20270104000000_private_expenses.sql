alter table public.planner_entries drop constraint planner_entries_kind_check,
  add constraint planner_entries_kind_check check (kind in
    ('water','quick','reminder','countdown','shopping','habit','idea','health','pressure','expense'));
create policy private_expenses on public.planner_entries as restrictive for all to authenticated
  using (kind <> 'expense' or (select diary_private.is_open()))
  with check (kind <> 'expense' or (select diary_private.is_open()));
