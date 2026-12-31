alter table public.diary_items
  drop constraint diary_items_kind_check,
  add constraint diary_items_kind_check check (kind in ('note','todo','list','chat')),
  add column chat_title text check (length(chat_title)<=160),
  add constraint diary_chat_date_required check (kind <> 'chat' or date is not null);

