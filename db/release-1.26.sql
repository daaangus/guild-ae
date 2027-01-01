-- Release 1.26: sleep data only for categories that allow it. Run it before the new page goes live; the page that is live now keeps working.
-- From then on only the owner sees sleep data, until the owner ticks it for a category. No saved data is changed.
-- If any part fails, nothing is changed. It is safe to run again, and a category keeps what it was given.
begin;

-- Copies of the members, the categories and all shared data as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_26 as table public.members;
alter table backup.members_before_release_1_26 enable row level security;
create table if not exists backup.categories_before_release_1_26 as table public.categories;
alter table backup.categories_before_release_1_26 enable row level security;
create table if not exists backup.records_before_release_1_26 as table public.records;
alter table backup.records_before_release_1_26 enable row level security;
create table if not exists backup.record_history_before_release_1_26 as table public.record_history;
alter table backup.record_history_before_release_1_26 enable row level security;

-- 8. SLEEP DATA: only for those the owner trusts with it -----------------------
-- The combat ticker (coll 'days') holds when players were active, and the page works out from it when they sleep. Only a category with this on can read or add it.
-- It is off for everyone but the owner until the owner turns it on. It isn't in perms and can't be read from the table, so nobody else learns that it exists.
alter table public.categories add column if not exists sleep boolean not null default false;
revoke all on public.categories from anon, authenticated;
grant select (id, name, perms) on public.categories to authenticated;

create or replace function public.perms_of(who uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.role = 'owner' then array['tools','invasion','sleep','members','names','delete','approve','assign','reset','groups']
    when m.role in ('member','admin','officer') then (select c.perms || case when c.sleep then array['sleep'] else '{}' end from public.categories c where c.id = coalesce(m.category, m.role)) end
    from public.members m where m.user_id = who), '{}')
$$;
-- As before, and only the owner can give or take away a category with sleep data, or act on someone in one.
create or replace function public.outranks(p text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() = 'owner' or (not 'sleep' = any (p) and p <@ m and not m <@ p and ('assign' = any (m) or p <@ array['tools','invasion'])) from (select public.perms_of(auth.uid()) m) x
$$;
-- The categories with sleep data: all of them for the owner, at most their own for anyone else
create or replace function public.sleep_categories() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(c.id), '{}') from public.categories c where c.sleep and (public.my_role() = 'owner'
    or c.id = (select coalesce(m.category, m.role) from public.members m where m.user_id = auth.uid() and m.role in ('member','admin','officer')))
$$;

-- The same function as before; 'sleep' goes in its own column
create or replace function public.save_category(cid text, new_name text, new_perms text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare p text[] := array_remove(new_perms, 'sleep'); n text := trim(new_name); z boolean := coalesce('sleep' = any (new_perms), false); done text;
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if p && array['approve','assign','reset','groups'] then p := p || array['members']; end if;
  if z or p && array['names','delete'] then p := p || array['tools']; end if;
  select array_agg(distinct x order by x) into p from unnest(p) x;
  if lower(n) in ('owner','waiting','removed') or exists (select 1 from public.categories where lower(name) = lower(n) and id is distinct from cid) then raise exception 'That name is already used'; end if;
  if cid is null then insert into public.categories(name, perms, sleep) values (n, p, z) returning id into done;
  else update public.categories set name = n, perms = p, sleep = z where id = cid returning id into done; end if;
  if done is null then raise exception 'No such category'; end if;
  return done;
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
    select perms || case when sleep then array['sleep'] else '{}' end into gives from public.categories where id = new_role for share;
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

drop policy if exists "read shared" on public.records;
create policy "read shared" on public.records for select to authenticated using (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))));
drop policy if exists "add shared" on public.records;
create policy "add shared" on public.records for insert to authenticated with check (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))));
drop policy if exists "change shared" on public.records;
create policy "change shared" on public.records for update to authenticated
  using (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep')))) with check (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))));
drop policy if exists "read history" on public.record_history;
create policy "read history" on public.record_history for select to authenticated
  using ((select public.can('delete')) and server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))));

revoke execute on function public.sleep_categories() from public, anon, authenticated;
grant execute on function public.sleep_categories() to authenticated;
commit;

-- What you should see: each category, and no for all of them the first time
select name as category, case when sleep then 'yes' else 'no' end as sleep_data from public.categories order by 1;
