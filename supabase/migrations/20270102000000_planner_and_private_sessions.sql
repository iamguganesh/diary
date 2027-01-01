alter table public.diary_items add column photo_group text check(length(photo_group)<=100);
create schema diary_private;
revoke all on schema diary_private from public, anon, authenticated;
grant usage on schema diary_private to authenticated;
create table diary_private.locks (
  owner_id uuid primary key references auth.users on delete cascade,
  verifier text not null, failures int not null default 0, retry_at timestamptz
);
create table diary_private.grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  sid uuid not null references auth.sessions on delete cascade,
  expires timestamptz not null default now()+interval '12 hours'
);
revoke all on diary_private.locks, diary_private.grants from public,anon,authenticated;
alter table diary_private.locks enable row level security;
alter table diary_private.grants enable row level security;
create function diary_private.try_unlock(passcode text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); s uuid:=(auth.jwt()->>'session_id')::uuid;
  l diary_private.locks%rowtype; result uuid;
begin
  select * into l from diary_private.locks where owner_id=u for update;
  if not found or l.retry_at>now() or not exists(select 1 from auth.sessions where id=s and user_id=u) then return null; end if;
  if passcode is null or octet_length(passcode)>72 or extensions.crypt(passcode,l.verifier)<>l.verifier then
    update diary_private.locks set failures=(failures+1)%5,
      retry_at=case when failures>=4 then now()+interval '5 minutes' else null end where owner_id=u;
    return null;
  end if;
  update diary_private.locks set failures=0,retry_at=null where owner_id=u;
  delete from diary_private.grants where expires<=now();
  insert into diary_private.grants(owner_id,sid) values(u,s) returning id into result;
  return result;
end $$;
create function public.unlock_diary(passcode text) returns uuid
language sql security invoker set search_path='' as $$ select diary_private.try_unlock(passcode) $$;
create function diary_private.is_open() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from diary_private.grants where owner_id=auth.uid()
   and sid::text=auth.jwt()->>'session_id' and expires>now()
   and id::text=nullif(current_setting('request.headers',true),'')::jsonb->>'x-diary-unlock')
$$;
create function diary_private.close_diary() returns void language sql security definer set search_path='' as $$
 delete from diary_private.grants where owner_id=auth.uid()
   and sid::text=auth.jwt()->>'session_id'
   and id::text=nullif(current_setting('request.headers',true),'')::jsonb->>'x-diary-unlock'
$$;
create function public.lock_diary() returns void language sql security invoker set search_path='' as $$ select diary_private.close_diary() $$;
revoke execute on all functions in schema diary_private from public,anon;
grant execute on all functions in schema diary_private to authenticated;
revoke execute on function public.unlock_diary(text),public.lock_diary() from public,anon;
grant execute on function public.unlock_diary(text),public.lock_diary() to authenticated;
create policy diary_gate on public.diary_items as restrictive for all to authenticated using (kind='todo' or (select diary_private.is_open())) with check (kind='todo' or (select diary_private.is_open()));
create policy diary_photo_gate on storage.objects as restrictive for all to authenticated using (bucket_id<>'diary-photos' or (select diary_private.is_open())) with check (bucket_id<>'diary-photos' or (select diary_private.is_open()));
