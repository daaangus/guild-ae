-- Release 1.23: categories with their own permissions. Paste the whole file into Supabase > SQL Editor and press Run.
-- Run it before the new page goes live; the page that is live now keeps working. Everyone keeps the level they have, and each level can do what it could before.
-- If any part fails, nothing is changed. It is safe to run again, and it doesn't matter whether release 1.3's script runs before or after it.
begin;

-- Copies of the members, the groups and all saved data as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_23 as table public.members;
alter table backup.members_before_release_1_23 enable row level security;
create table if not exists backup.groups_before_release_1_23 as table public.groups;
alter table backup.groups_before_release_1_23 enable row level security;
create table if not exists backup.group_members_before_release_1_23 as table public.group_members;
alter table backup.group_members_before_release_1_23 enable row level security;
create table if not exists backup.records_before_release_1_23 as table public.records;
alter table backup.records_before_release_1_23 enable row level security;
create table if not exists backup.private_records_before_release_1_23 as table public.private_records;
alter table backup.private_records_before_release_1_23 enable row level security;

-- 7. CATEGORIES: what each person can do -------------------------------------
-- The owner makes these and ticks what each allows. A person has one category; the owner always has everything. Groups still decide which server.
-- tools: see and add guild data. invasion: the Invasion report. members: see the member list. names: edit name changes. delete: delete what others added and
-- read earlier versions. approve: let people in, turn them away, remove them. assign: move people between categories. reset: reset passwords. groups: manage groups.
create table if not exists public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null check (length(name) between 1 and 40),
  perms text[] not null check (cardinality(perms) > 0 and perms <@ array['tools','invasion','members','names','delete','approve','assign','reset','groups'])
);
create unique index if not exists categories_name on public.categories (lower(name));
-- the three levels from before, with what they could do before
insert into public.categories(id, name, perms) values
  ('officer', 'Officer', '{tools,invasion,members,names,delete,approve}'), ('admin', 'Admin', '{tools,invasion,members,names,delete}'), ('member', 'Member', '{tools,invasion}')
  on conflict (id) do nothing;
-- Empty for the owner and for the three levels above, whose id is the role. Someone in any other category has the role 'member' and the category here.
alter table public.members add column if not exists category text references public.categories(id);

create or replace function public.perms_of(who uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.role = 'owner' then array['tools','invasion','members','names','delete','approve','assign','reset','groups']
    when m.role in ('member','admin','officer') then (select c.perms from public.categories c where c.id = coalesce(m.category, m.role)) end
    from public.members m where m.user_id = who), '{}')
$$;
create or replace function public.can(what text) returns boolean
language sql stable security definer set search_path = '' as $$ select what = any (public.perms_of(auth.uid())) $$;
-- Nobody but the owner can give, take away or act on a category that allows as much as their own. Without 'assign' it also can't have any admin permission.
create or replace function public.outranks(p text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() = 'owner' or (p <@ m and not m <@ p and ('assign' = any (m) or p <@ array['tools','invasion'])) from (select public.perms_of(auth.uid()) m) x
$$;

-- the servers of someone's groups, whatever their category
create or replace function public.group_servers(who uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select case (select role from public.members where user_id = who) when 'owner' then array['Altair','Cosmos'] else
    (select coalesce(array_agg(distinct x), '{}') from public.group_members m join public.groups g on g.id = m.group_id, unnest(g.servers) x where m.user_id = who) end
$$;
-- shared data needs the 'tools' permission and a group
create or replace function public.my_servers() returns text[]
language sql stable security definer set search_path = '' as $$
  with s as (select case when public.can('tools') then public.group_servers(auth.uid()) else '{}'::text[] end as l)
  select l || case when cardinality(l) > 0 then array['Any'] else '{}' end || case when cardinality(l) > 1 then array['None'] else '{}' end from s
$$;

create or replace function public.stamp_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.coll = 'rename' and auth.uid() is not null and not public.can('names') then
    raise exception 'You don''t have permission to change names'; end if;
  new.server := public.record_server(new.coll, new.id, new.data);
  if new.server = 'Mixed' then raise exception 'That says it is from one server, but its location is on another'; end if;
  if tg_op = 'UPDATE' then
    if new.coll <> old.coll or new.id <> old.id then raise exception 'A record cannot be renamed'; end if;
    if new.server = 'None' then new.server := old.server; end if;
    if new.server <> old.server and old.server <> 'None' then raise exception 'A record cannot move to another server'; end if;
    if new.deleted and not old.deleted and auth.uid() is not null
       and old.added_by is distinct from auth.uid() and not public.can('delete') then
      raise exception 'You don''t have permission to delete what someone else added'; end if;
    new.added_by := old.added_by; new.added_at := old.added_at;
    if new.data is distinct from old.data or new.deleted <> old.deleted then
      insert into public.record_history(coll,id,data,deleted,updated_by,updated_at,server)
        values (old.coll,old.id,old.data,old.deleted,old.updated_by,old.updated_at,old.server);
    end if;
  else
    if new.server = 'None' and new.coll <> 'rename' and auth.uid() is not null then raise exception 'That doesn''t say which server it is from'; end if;
    new.added_by := coalesce(auth.uid(), new.added_by); new.added_at := now();
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := clock_timestamp();
  return new;
end $$;

-- The only way to change what someone is. new_role: 'removed', or a category's id.
create or replace function public.set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare was text; gives text[]; inside boolean;
begin
  if not (public.can('approve') or public.can('assign')) then raise exception 'You don''t have permission to do that'; end if;
  select role into was from public.members where user_id = target for update;
  if was is null then raise exception 'No such member'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own category'; end if;
  if was = 'owner' then raise exception 'Not allowed'; end if;
  inside := was not in ('pending','removed');
  if new_role is distinct from 'removed' then
    select perms into gives from public.categories where id = new_role for share;
    if gives is null then raise exception 'No such category'; end if;
  end if;
  if not public.can(case when inside and new_role <> 'removed' then 'assign' else 'approve' end) then raise exception 'You don''t have permission to do that'; end if;
  if not public.outranks(public.perms_of(target)) or not public.outranks(coalesce(gives, '{}')) then
    raise exception 'Only the owner can change that: it allows as much as your own category, or more than you can give'; end if;
  -- Emails aren't checked, so someone could have made a password account with a guildmate's address before that guildmate
  -- joined with Discord, and the two become one account. Letting it in ends the password and every open sign-in; Discord still works.
  if not inside and new_role <> 'removed'
     and exists (select 1 from auth.identities where user_id = target and provider <> 'email')
     and exists (select 1 from auth.users where id = target and coalesce(encrypted_password, '') <> '') then
    update auth.users set encrypted_password = '' where id = target;
    delete from auth.sessions where user_id = target;
    update public.members set signin = 'discord' where user_id = target;
  end if;
  update public.members set role = case when new_role in ('removed','member','admin','officer') then new_role else 'member' end,
    category = case when new_role in ('removed','member','admin','officer') then null else new_role end, changed_by = auth.uid(), changed_at = now() where user_id = target;
end $$;

-- Whoever resets a password could sign in as that person, so not for someone who can do or see something they can't.
create or replace function public.reset_password(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(6), 'hex');
begin
  if not public.can('reset') then raise exception 'You don''t have permission to do that'; end if;
  if target = auth.uid() or not exists (select 1 from public.members where user_id = target and signin in ('username','email') and role not in ('owner','removed')) then
    raise exception 'That person has no password'; end if;
  if public.my_role() is distinct from 'owner' and (not (public.perms_of(target) <@ public.perms_of(auth.uid())) or public.perms_of(auth.uid()) <@ public.perms_of(target)
     or not (public.group_servers(target) <@ public.group_servers(auth.uid()))) then
    raise exception 'Only the owner can reset that password: that person can do or see something you can''t'; end if;
  update auth.users set encrypted_password = extensions.crypt(t, extensions.gen_salt('bf', 10)),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"new_password": true}'::jsonb, updated_at = now() where id = target;
  delete from auth.sessions where user_id = target;
  return t;
end $$;

-- Groups: with the 'groups' permission, but only for servers you are in a group for yourself, so nobody can open a server to themselves.
create or replace function public.check_group(gid uuid, s text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can('groups') then raise exception 'You don''t have permission to do that'; end if;
  if not (coalesce(s, '{}') || coalesce((select servers from public.groups where id = gid), '{}') <@ public.group_servers(auth.uid())) then
    raise exception 'You can only manage groups for servers you see yourself'; end if;
end $$;
create or replace function public.save_group(gid uuid, new_name text, new_servers text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s text[]; done uuid;
begin
  perform public.check_group(gid, new_servers);
  select array_agg(distinct x order by x) into s from unnest(new_servers) x;
  if exists (select 1 from public.groups where lower(name) = lower(trim(new_name)) and id is distinct from gid) then raise exception 'There is already a group with that name'; end if;
  if gid is null then insert into public.groups(name, servers) values (trim(new_name), s) returning id into done;
  else update public.groups set name = trim(new_name), servers = s where id = gid returning id into done; end if;
  if done is null then raise exception 'No such group'; end if;
  return done;
end $$;
create or replace function public.drop_group(gid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.check_group(gid, '{}');
  delete from public.groups where id = gid;
end $$;
create or replace function public.set_group(gid uuid, target uuid, inside boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.check_group(gid, '{}');
  if not inside then delete from public.group_members where group_id = gid and user_id = target; return; end if;
  if not exists (select 1 from public.members where user_id = target and role in ('member','admin','officer')) then raise exception 'Approve that person first'; end if;
  insert into public.group_members(group_id, user_id) values (gid, target) on conflict do nothing;
end $$;

-- Only the owner makes and changes categories. What a permission can't work without comes with it.
create or replace function public.save_category(cid text, new_name text, new_perms text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare p text[] := new_perms; n text := trim(new_name); done text;
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if p && array['approve','assign','reset','groups'] then p := p || array['members']; end if;
  if p && array['names','delete'] then p := p || array['tools']; end if;
  select array_agg(distinct x order by x) into p from unnest(p) x;
  if lower(n) in ('owner','waiting','removed') or exists (select 1 from public.categories where lower(name) = lower(n) and id is distinct from cid) then raise exception 'That name is already used'; end if;
  if cid is null then insert into public.categories(name, perms) values (n, p) returning id into done;
  else update public.categories set name = n, perms = p where id = cid returning id into done; end if;
  if done is null then raise exception 'No such category'; end if;
  return done;
end $$;
create or replace function public.drop_category(cid text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if cid in ('member','admin','officer') then raise exception 'That category can be changed but not deleted'; end if;
  perform 1 from public.categories where id = cid for update;
  if exists (select 1 from public.members where category = cid) then raise exception 'Move the people in it to another category first'; end if;
  delete from public.categories where id = cid;
end $$;

alter table public.categories enable row level security;
revoke all on public.categories from anon, authenticated;
grant select on public.categories to authenticated;
drop policy if exists "see categories" on public.categories;
create policy "see categories" on public.categories for select to authenticated using ((select public.can('members'))
  or id = (select coalesce(m.category, m.role) from public.members m where m.user_id = (select auth.uid())));
drop policy if exists "see groups" on public.groups;
create policy "see groups" on public.groups for select to authenticated using ((select public.can('members'))
  or id in (select group_id from public.group_members where user_id = (select auth.uid())));
drop policy if exists "see who is in" on public.group_members;
create policy "see who is in" on public.group_members for select to authenticated using (user_id = (select auth.uid()) or (select public.can('members')));
drop policy if exists "see members" on public.members;
create policy "see members" on public.members for select to authenticated using (user_id = (select auth.uid()) or (select public.can('members')));
drop policy if exists "officers read history" on public.record_history;
drop policy if exists "read history" on public.record_history;
create policy "read history" on public.record_history for select to authenticated
  using ((select public.can('delete')) and server = any ((select public.my_servers())::text[]));
-- a member's own Invasion report is one private item; it stays saved, but out of reach, while their category doesn't allow it
drop policy if exists "only mine" on public.private_records;
create policy "only mine" on public.private_records for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()) and (id <> 'invasion' or (select public.can('invasion'))))
  with check (user_id = (select auth.uid()) and (select public.is_approved()) and (id <> 'invasion' or (select public.can('invasion'))));
-- nothing asks for the old level any more
drop function if exists public.is_officer();

revoke execute on function public.perms_of(uuid), public.can(text), public.outranks(text[]), public.group_servers(uuid), public.check_group(uuid, text[]),
  public.save_category(text, text, text[]), public.drop_category(text) from public, anon, authenticated;
grant execute on function public.can(text), public.save_category(text, text, text[]), public.drop_category(text) to authenticated;
commit;

-- What you should see: each category with how many people are in it, and the owner
select c.name as category, count(m.user_id) as people, array_to_string(c.perms, ', ') as allows from public.categories c
  left join public.members m on m.role in ('member','admin','officer') and coalesce(m.category, m.role) = c.id group by c.id, c.name, c.perms
union all select 'Owner', count(*), 'everything' from public.members where role = 'owner' order by 1;
