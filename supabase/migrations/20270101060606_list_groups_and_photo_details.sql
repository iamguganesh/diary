alter table public.diary_items
  drop constraint diary_items_kind_check,
  add constraint diary_items_kind_check check (kind in ('note','todo','list','chat','list_group')),
  add column list_id text,
  add column photo_title text check (length(photo_title)<=160),
  add column photo_subtitle text check (length(photo_subtitle)<=500),
  add column photo_date date;

