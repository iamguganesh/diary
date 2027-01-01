alter table public.diary_items add column photo_story text check (char_length(photo_story) <= 12000);
