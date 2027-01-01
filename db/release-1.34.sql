-- Release 1.34: categories can have the 'notes' permission, for the patch notes on the About page. Run it after release-1.31.sql and before the new page goes live; the page that is live now keeps working.
-- Nobody but the owner has it until the owner ticks it. No saved data is changed. If any part fails, nothing is changed. It is safe to run again.
begin;

-- Copies of the members and the categories as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_34 as table public.members;
alter table backup.members_before_release_1_34 enable row level security;
create table if not exists backup.categories_before_release_1_34 as table public.categories;
alter table backup.categories_before_release_1_34 enable row level security;

-- 10. PATCH NOTES: who sees them on the About page ------------------------------
-- The notes are a file of the page, so the page alone shows or hides them. It says nothing about rank: it never decides who can give a category, act on someone or reset a password.
alter table public.categories drop constraint if exists categories_perms_check;
alter table public.categories add constraint categories_perms_check check (cardinality(perms) > 0 and perms <@ array['tools','invasion','notes','members','names','delete','approve','assign','reset','groups']);
create or replace function public.perms_of(who uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.role = 'owner' then array['tools','invasion','sleep','notes','members','names','delete','approve','assign','reset','groups']
    when m.role in ('member','admin','officer') then (select c.perms || case when c.sleep then array['sleep'] else '{}' end from public.categories c where c.id = coalesce(m.category, m.role)) end
    from public.members m where m.user_id = who), '{}')
$$;
create or replace function public.outranks(p text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() = 'owner' or (not 'sleep' = any (q) and q <@ m and not m <@ q and ('assign' = any (m) or q <@ array['tools','invasion']))
    from (select array_remove(public.perms_of(auth.uid()), 'notes') m, array_remove(p, 'notes') q) x
$$;
create or replace function public.reset_password(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(6), 'hex'); mine text[] := array_remove(public.perms_of(auth.uid()), 'notes'); theirs text[] := array_remove(public.perms_of(target), 'notes');
begin
  if not public.can('reset') then raise exception 'You don''t have permission to do that'; end if;
  if target = auth.uid() or not exists (select 1 from public.members where user_id = target and signin in ('username','email') and role not in ('owner','removed')) then
    raise exception 'That person has no password'; end if;
  if public.my_role() is distinct from 'owner' and (not (theirs <@ mine) or mine <@ theirs
     or not (public.group_servers(target) <@ public.group_servers(auth.uid()))) then
    raise exception 'Only the owner can reset that password: that person can do or see something you can''t'; end if;
  update auth.users set encrypted_password = extensions.crypt(t, extensions.gen_salt('bf', 10)),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"new_password": true}'::jsonb, updated_at = now() where id = target;
  delete from auth.sessions where user_id = target;
  return t;
end $$;
commit;

-- What you should see: each category, and no for all of them the first time
select name as category, case when 'notes' = any (perms) then 'yes' else 'no' end as patch_notes from public.categories order by pos, name;
