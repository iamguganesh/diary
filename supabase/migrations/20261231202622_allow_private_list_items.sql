alter table public.diary_items
  drop constraint diary_items_kind_check,
  drop constraint diary_items_check,
  add constraint diary_items_kind_check check (kind in ('note','todo','list')),
  add constraint diary_note_date_required check (kind <> 'note' or date is not null);

