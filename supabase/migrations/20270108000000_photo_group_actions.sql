alter table public.diary_items add column photo_ungrouped boolean not null default false;

-- Validate the whole selection before changing anything. Existing owner and diary-lock policies apply.
create function public.change_photo_group(operation text, members jsonb, group_name text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  u uuid:=auth.uid();
  r public.diary_items%rowtype;
  expected jsonb;
  files text[]:='{}';
  seen integer:=0;
begin
  if u is null or not diary_private.is_open() then raise exception 'Locked'; end if;
  if operation is null or operation not in ('assign','ungroup','delete') or
     coalesce(jsonb_array_length(members),0)=0 then raise exception 'Invalid selection'; end if;
  if operation='assign' and coalesce(length(btrim(group_name)),0) not between 1 and 100 then
    raise exception 'Invalid name';
  end if;
  for r in select * from public.diary_items where owner_id=u and kind='note' and photo is not null
    and id in (select x->>'id' from jsonb_array_elements(members) x) order by id for update
  loop
    select x into expected from jsonb_array_elements(members) x where x->>'id'=r.id;
    if expected is distinct from jsonb_build_object('id',r.id,'photo',r.photo,'attached',r.text<>'',
      'name',r.photo_group,'start',coalesce(r.photo_date,r.date),
      'finish',case when r.photo_date is null then r.end_date else r.photo_end_date end,
      'loose',r.photo_ungrouped) then raise exception 'Selection changed'; end if;
    seen:=seen+1;
    if operation='delete' and r.text='' then
      delete from public.diary_items where owner_id=u and id=r.id;
      files:=array_append(files,r.photo);
    else
      update public.diary_items set photo_group=case when operation='assign' then btrim(group_name) end,
        photo_ungrouped=operation<>'assign' where owner_id=u and id=r.id;
    end if;
  end loop;
  if seen<>jsonb_array_length(members) then raise exception 'Selection changed'; end if;
  return jsonb_build_object('files',array(select distinct f from unnest(files) f where not exists
    (select 1 from public.diary_items where owner_id=u and photo=f)));
end $$;
revoke all on function public.change_photo_group(text,jsonb,text) from public,anon;
grant execute on function public.change_photo_group(text,jsonb,text) to authenticated;
