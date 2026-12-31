create table public.diary_items (
owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
id text not null check(length(id) between 1 and 100),
kind text not null check(kind in ('note','todo')),
text text not null check(octet_length(text)<=4000000),
made bigint not null,
date date,
done boolean not null default false,
photo text check(photo ~ '^[a-f0-9-]{36}[.]jpg$'),
primary key (owner_id,id),
check(kind='todo' or date is not null)
);
alter table public.diary_items enable row level security;
revoke all on public.diary_items from public, anon, authenticated;
grant select,insert,update,delete on public.diary_items to authenticated;
create policy diary_own_items on public.diary_items for all to authenticated using ((select auth.uid()) = owner_id and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and coalesce((select auth.jwt()->>'email'),'') <> '') with check ((select auth.uid()) = owner_id and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and coalesce((select auth.jwt()->>'email'),'') <> '');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('diary-photos','diary-photos',false,8388608,array['image/jpeg']);
create policy diary_read on storage.objects for select to authenticated using ((select auth.uid())::text = (storage.foldername(name))[1] and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and coalesce((select auth.jwt()->>'email'),'') <> '' and bucket_id='diary-photos');
create policy diary_upload on storage.objects for insert to authenticated with check ((select auth.uid())::text = (storage.foldername(name))[1] and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and coalesce((select auth.jwt()->>'email'),'') <> '' and bucket_id='diary-photos');
create policy diary_remove on storage.objects for delete to authenticated using ((select auth.uid())::text = (storage.foldername(name))[1] and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and coalesce((select auth.jwt()->>'email'),'') <> '' and bucket_id='diary-photos');
