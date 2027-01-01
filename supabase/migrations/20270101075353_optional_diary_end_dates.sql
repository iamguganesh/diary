alter table public.diary_items
  add column end_date date,
  add column photo_end_date date,
  add constraint diary_dates_in_order check (end_date is null or (date is not null and end_date >= date)),
  add constraint diary_photo_dates_in_order check (photo_end_date is null or (photo_date is not null and photo_end_date >= photo_date));

