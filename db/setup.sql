-- Astro Empires guild tools: database setup for Supabase.
-- Paste the whole file into Supabase > SQL Editor and press Run. It is safe to run again.

-- 1. MEMBERS ---------------------------------------------------------------
create table if not exists public.members (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  name        text not null default 'New member',
  role        text not null default 'pending'
              constraint members_role_check check (role in ('pending','member','admin','officer','owner','removed')),
  created_at  timestamptz not null default now(),
  changed_by  uuid,
  changed_at  timestamptz
);

-- adds the admin level where the table was made before it existed
alter table public.members drop constraint if exists members_role_check;
alter table public.members add constraint members_role_check
  check (role in ('pending','member','admin','officer','owner','removed'));

-- how each person signs in: 'discord', 'username', or 'email' for password accounts made before usernames. Email addresses stay out of this table, because members can read it.
alter table public.members add column if not exists signin text;

-- Everyone who signs in starts as "pending" and can see nothing.
create or replace function public.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare how text := new.raw_app_meta_data ->> 'provider'; uname text; typed text := new.raw_user_meta_data ->> 'username';
begin
  -- Password accounts are usernames. The page turns "Kite" into kite@guild-ae.invalid, an address that can never exist; a real one is refused.
  if how = 'email' then
    uname := substring(new.email from '^([a-z0-9][a-z0-9_-]{2,19})@guild-ae[.]invalid$');
    if uname is null then raise exception 'Password accounts need a username, not an email'; end if;
    insert into public.members(user_id, name, signin)
      values (new.id, case when lower(typed) = uname then typed else uname end, 'username') on conflict (user_id) do nothing;
    return new;
  end if;
  if new.email like '%@guild-ae.invalid' then raise exception 'That address belongs to a username'; end if;
  insert into public.members(user_id, name, signin) values (new.id, left(coalesce(
    nullif(new.raw_user_meta_data #>> '{custom_claims,global_name}', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''), 'New member'), 60), how)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists guild_on_signup on auth.users;
create trigger guild_on_signup after insert on auth.users
  for each row execute function public.on_signup();

-- One person, one way in. With "Confirm email" off, Supabase joins a Discord sign-in to any account with the same email,
-- even an email Discord never checked, so a stranger could get into a member's account. This stops the join, and stops
-- anyone from moving an account to or from a username's address. Accounts that were joined before this stay as they are.
create or replace function public.guard_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email and (coalesce(new.email, '') like '%@guild-ae.invalid' or coalesce(old.email, '') like '%@guild-ae.invalid') then
    raise exception 'A username cannot be changed'; end if;
  if exists (select 1 from auth.identities a join auth.identities b on b.user_id = a.user_id and b.created_at < a.created_at
             where a.user_id = new.id and a.created_at > now() - interval '1 minute') then
    raise exception 'This account already has another way to sign in'; end if;
  return new;
end $$;
revoke execute on function public.guard_account() from public, anon, authenticated;
drop trigger if exists guild_guard on auth.users;
create trigger guild_guard before update of email, raw_app_meta_data on auth.users
  for each row execute function public.guard_account();

-- Discord always passes the person's email along, and nobody here needs it. It is never written to the account, and the copies
-- Supabase makes beside it are erased in the same step. Discord sign-in finds people by their Discord id, so it keeps working.
create or replace function public.drop_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_app_meta_data ->> 'provider' = 'discord' then
    new.email := null; new.raw_user_meta_data := new.raw_user_meta_data - 'email';
  end if;
  return new;
end $$;
create or replace function public.drop_email_copies() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update auth.identities set identity_data = identity_data - 'email' where user_id = new.id and provider = 'discord' and identity_data ? 'email';
  if new.raw_app_meta_data ->> 'provider' = 'discord' then
    update auth.audit_log_entries set payload = (payload::jsonb - 'actor_username')::json
      where payload ->> 'actor_id' = new.id::text and payload ->> 'actor_username' like '%@%';
  end if;
  return null;
exception when others then
  raise warning 'drop_email_copies: %', sqlerrm; return null; -- never keep someone from signing in
end $$;
revoke execute on function public.drop_email(), public.drop_email_copies() from public, anon, authenticated;
drop trigger if exists guild_no_email on auth.users;
create trigger guild_no_email before insert or update on auth.users
  for each row execute function public.drop_email();
drop trigger if exists guild_no_email_copies on auth.users;
create trigger guild_no_email_copies after insert or update on auth.users
  for each row execute function public.drop_email_copies();
-- and the ones saved before this
update auth.identities set identity_data = identity_data - 'email' where provider = 'discord' and identity_data ? 'email';
update auth.audit_log_entries a set payload = (a.payload::jsonb - 'actor_username')::json from auth.users u
  where a.payload ->> 'actor_id' = u.id::text and u.raw_app_meta_data ->> 'provider' = 'discord' and a.payload ->> 'actor_username' like '%@%';
update auth.users set email = null where raw_app_meta_data ->> 'provider' = 'discord' and (email is not null or raw_user_meta_data ? 'email');

-- Anyone who signed in before this file was run
insert into public.members(user_id, name)
  select id, left(coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), 'New member'), 60) from auth.users
  on conflict (user_id) do nothing;
update public.members m set signin = u.raw_app_meta_data ->> 'provider' from auth.users u where u.id = m.user_id and m.signin is null;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.members where user_id = auth.uid() $$;
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(public.my_role() in ('member','admin','officer','owner'), false) $$;
-- officers, admins and the owner: they can delete what others added and read earlier versions
create or replace function public.is_officer() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(public.my_role() in ('admin','officer','owner'), false) $$;

-- The only way to change a role from the page. Officers approve and remove members; only the owner gives or takes away officer and admin.
create or replace function public.set_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare me text := public.my_role(); was text;
begin
  select role into was from public.members where user_id = target for update;
  if was is null then raise exception 'No such member'; end if;
  if me is null or me not in ('officer','owner') then raise exception 'Only officers can do that'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if was = 'owner' or new_role not in ('member','admin','officer','removed') then raise exception 'Not allowed'; end if;
  if me = 'officer' and (was in ('officer','admin') or new_role in ('officer','admin')) then
    raise exception 'Only the owner can change officers and admins'; end if;
  -- Emails aren't checked, so someone could have made a password account with a guildmate's address before that guildmate
  -- joined with Discord, and the two become one account. Letting it in ends the password and every open sign-in; Discord still works.
  if was in ('pending','removed') and new_role <> 'removed'
     and exists (select 1 from auth.identities where user_id = target and provider <> 'email')
     and exists (select 1 from auth.users where id = target and coalesce(encrypted_password, '') <> '') then
    update auth.users set encrypted_password = '' where id = target;
    delete from auth.sessions where user_id = target;
    update public.members set signin = 'discord' where user_id = target;
  end if;
  update public.members set role = new_role, changed_by = auth.uid(), changed_at = now() where user_id = target;
end $$;

-- For someone with a password account who forgot their password. Only the owner can, and the page then asks them to choose a new one.
create or replace function public.reset_password(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(6), 'hex');
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if target = auth.uid() or not exists (select 1 from public.members where user_id = target and signin in ('username','email') and role not in ('owner','removed')) then
    raise exception 'That person has no password'; end if;
  update auth.users set encrypted_password = extensions.crypt(t, extensions.gen_salt('bf', 10)),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"new_password": true}'::jsonb, updated_at = now() where id = target;
  delete from auth.sessions where user_id = target;
  return t;
end $$;

-- 2. SHARED DATA: one row per player, report, landing and so on --------------
create table if not exists public.records (
  coll        text not null check (length(coll) between 1 and 60),
  id          text not null check (length(id) between 1 and 300),
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) < 2000000),
  deleted     boolean not null default false,
  added_by    uuid, added_at   timestamptz not null default now(),
  updated_by  uuid, updated_at timestamptz not null default now(),
  primary key (coll, id)
);
create index if not exists records_updated on public.records (updated_at);

-- What a row held before each change, so officers can restore it.
create table if not exists public.record_history (
  n bigint generated always as identity primary key,
  coll text not null, id text not null, data jsonb, deleted boolean,
  updated_by uuid, updated_at timestamptz, replaced_at timestamptz not null default now()
);
create index if not exists record_history_row on public.record_history (coll, id, n desc);

-- The database, not the page, writes who and when.
create or replace function public.stamp_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.coll = 'rename' and auth.uid() is not null and not public.is_officer() then
    raise exception 'Only officers and admins can change names'; end if;
  if tg_op = 'UPDATE' then
    if new.coll <> old.coll or new.id <> old.id then raise exception 'A record cannot be renamed'; end if;
    if new.deleted and not old.deleted and auth.uid() is not null
       and old.added_by is distinct from auth.uid() and not public.is_officer() then
      raise exception 'Only officers can delete what someone else added'; end if;
    new.added_by := old.added_by; new.added_at := old.added_at;
    if new.data is distinct from old.data or new.deleted <> old.deleted then
      insert into public.record_history(coll,id,data,deleted,updated_by,updated_at)
        values (old.coll,old.id,old.data,old.deleted,old.updated_by,old.updated_at);
    end if;
  else
    new.added_by := coalesce(auth.uid(), new.added_by); new.added_at := now();
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists stamp on public.records;
create trigger stamp before insert or update on public.records
  for each row execute function public.stamp_record();

-- History is kept for 30 days, so it can't fill the free plan.
create or replace function public.trim_history() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.record_history where replaced_at < now() - interval '30 days';
  return null;
end $$;
drop trigger if exists trim on public.record_history;
create trigger trim after insert on public.record_history
  for each statement execute function public.trim_history();
create index if not exists record_history_age on public.record_history (replaced_at);

-- 3. PRIVATE DATA: your own Empire and Fleets pages, and your settings --------
create table if not exists public.private_records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  coll text not null check (length(coll) between 1 and 60),
  id   text not null check (length(id) between 1 and 300),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, coll, id)
);
create or replace function public.stamp_private() returns trigger
language plpgsql set search_path = '' as
$$ begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists stamp on public.private_records;
create trigger stamp before insert or update on public.private_records
  for each row execute function public.stamp_private();

-- 4. WHO CAN DO WHAT ---------------------------------------------------------
alter table public.members         enable row level security;
alter table public.records         enable row level security;
alter table public.record_history  enable row level security;
alter table public.private_records enable row level security;

revoke all on public.members, public.records, public.record_history, public.private_records from anon, authenticated;
grant select on public.members, public.records, public.record_history to authenticated;
grant insert, update on public.records to authenticated;
grant select, insert, update, delete on public.private_records to authenticated;

drop policy if exists "see members" on public.members;
create policy "see members" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_approved()));

drop policy if exists "read shared" on public.records;
create policy "read shared" on public.records for select to authenticated using ((select public.is_approved()));
drop policy if exists "add shared" on public.records;
create policy "add shared" on public.records for insert to authenticated with check ((select public.is_approved()));
drop policy if exists "change shared" on public.records;
create policy "change shared" on public.records for update to authenticated
  using ((select public.is_approved())) with check ((select public.is_approved()));

drop policy if exists "officers read history" on public.record_history;
create policy "officers read history" on public.record_history for select to authenticated using ((select public.is_officer()));

drop policy if exists "only mine" on public.private_records;
create policy "only mine" on public.private_records for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_approved()))
  with check (user_id = (select auth.uid()) and (select public.is_approved()));

revoke execute on function public.on_signup(), public.stamp_record(), public.stamp_private(), public.trim_history(),
  public.my_role(), public.is_approved(), public.is_officer(), public.set_role(uuid, text), public.reset_password(uuid) from public, anon, authenticated;
grant execute on function public.my_role(), public.is_approved(), public.is_officer(), public.set_role(uuid, text), public.reset_password(uuid) to authenticated;

-- 5. GROUPS: who sees which server -------------------------------------------
-- A group opens one or both servers to the people in it. Someone in no group sees no guild data. The owner always sees everything.
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 40),
  servers text[] not null check (cardinality(servers) > 0 and servers <@ array['Cosmos','Altair'])
);
create unique index if not exists groups_name on public.groups (lower(name));
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id  uuid not null references public.members(user_id) on delete cascade,
  primary key (group_id, user_id)
);

-- The labels this person may see. 'Any' is a name correction seen on both servers, 'None' something whose server is unknown:
-- only people who see every server get those.
create or replace function public.my_servers() returns text[]
language sql stable security definer set search_path = '' as $$
  with s as (select case when public.my_role() = 'owner' then array['Altair','Cosmos'] when public.is_approved() then
    (select coalesce(array_agg(distinct x), '{}') from public.group_members m join public.groups g on g.id = m.group_id, unnest(g.servers) x where m.user_id = auth.uid())
    else '{}'::text[] end as l)
  select l || case when cardinality(l) > 0 then array['Any'] else '{}' end || case when cardinality(l) > 1 then array['None'] else '{}' end from s
$$;

-- The server an item belongs to: the one it names, and the one its location is on. 'Mixed' when they disagree, 'None' when it has neither.
create or replace function public.record_server(coll text, id text, data jsonb) returns text
language sql immutable set search_path = '' as $$
  select case when count(distinct x) = 0 then 'None' when count(distinct x) > 1 or min(x) not in ('Cosmos','Altair','Any') then 'Mixed'
    when min(x) = 'Any' and coll <> 'rename' then 'Mixed' else min(x) end
  from (select data ->> 'srv' union all select case when coll = 'days' then 'Cosmos' end
    union all select case l when 'C' then 'Cosmos' when 'A' then 'Altair' else l end
      from substring(coalesce(data ->> 'loc', data ->> 'gal', case when coll in ('warps','killed','landings') then id end) from '^([A-Z])[0-9]{2}(?:[^0-9]|$)') l) v(x)
  where x is not null
$$;

alter table public.records add column if not exists server text not null default 'None';
alter table public.record_history add column if not exists server text not null default 'None';

-- The database, not the page, writes who, when and which server.
create or replace function public.stamp_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.coll = 'rename' and auth.uid() is not null and not public.is_officer() then
    raise exception 'Only officers and admins can change names'; end if;
  new.server := public.record_server(new.coll, new.id, new.data);
  if new.server = 'Mixed' then raise exception 'That says it is from one server, but its location is on another'; end if;
  if tg_op = 'UPDATE' then
    if new.coll <> old.coll or new.id <> old.id then raise exception 'A record cannot be renamed'; end if;
    if new.server = 'None' then new.server := old.server; end if;
    if new.server <> old.server and old.server <> 'None' then raise exception 'A record cannot move to another server'; end if;
    if new.deleted and not old.deleted and auth.uid() is not null
       and old.added_by is distinct from auth.uid() and not public.is_officer() then
      raise exception 'Only officers can delete what someone else added'; end if;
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

-- Only the owner makes groups and puts people in them.
create or replace function public.save_group(gid uuid, new_name text, new_servers text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s text[]; done uuid;
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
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
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  delete from public.groups where id = gid;
end $$;
create or replace function public.set_group(gid uuid, target uuid, inside boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if not inside then delete from public.group_members where group_id = gid and user_id = target; return; end if;
  if not exists (select 1 from public.members where user_id = target and role in ('member','admin','officer')) then raise exception 'Approve that person first'; end if;
  insert into public.group_members(group_id, user_id) values (gid, target) on conflict do nothing;
end $$;
-- Someone who is removed also leaves their groups, so adding them back gives nothing away.
create or replace function public.leave_groups() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.group_members where user_id = new.user_id; return null; end $$;
drop trigger if exists leave_groups on public.members;
create trigger leave_groups after update of role on public.members
  for each row when (new.role in ('removed','pending')) execute function public.leave_groups();

alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
revoke all on public.groups, public.group_members from anon, authenticated;
grant select on public.groups, public.group_members to authenticated;
drop policy if exists "see groups" on public.groups;
create policy "see groups" on public.groups for select to authenticated using ((select public.is_officer())
  or id in (select group_id from public.group_members where user_id = (select auth.uid())));
drop policy if exists "see who is in" on public.group_members;
create policy "see who is in" on public.group_members for select to authenticated using (user_id = (select auth.uid()) or (select public.is_officer()));

-- Shared data and its earlier versions: only the servers of your groups. The member list: only for those who open the Admin page.
drop policy if exists "read shared" on public.records;
create policy "read shared" on public.records for select to authenticated using (server = any ((select public.my_servers())::text[]));
drop policy if exists "add shared" on public.records;
create policy "add shared" on public.records for insert to authenticated with check (server = any ((select public.my_servers())::text[]));
drop policy if exists "change shared" on public.records;
create policy "change shared" on public.records for update to authenticated
  using (server = any ((select public.my_servers())::text[])) with check (server = any ((select public.my_servers())::text[]));
drop policy if exists "officers read history" on public.record_history;
create policy "officers read history" on public.record_history for select to authenticated
  using ((select public.is_officer()) and server = any ((select public.my_servers())::text[]));
drop policy if exists "see members" on public.members;
create policy "see members" on public.members for select to authenticated using (user_id = (select auth.uid()) or (select public.is_officer()));

revoke execute on function public.my_servers(), public.record_server(text, text, jsonb), public.stamp_record(), public.leave_groups(),
  public.save_group(uuid, text, text[]), public.drop_group(uuid), public.set_group(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.my_servers(), public.save_group(uuid, text, text[]), public.drop_group(uuid), public.set_group(uuid, uuid, boolean) to authenticated;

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

-- 9. CATEGORY ORDER: the order the owner puts the categories in, for every list of them --------
-- Empty until the owner first moves one, and for categories made later: those come last.
alter table public.categories add column if not exists pos integer;
grant select (pos) on public.categories to authenticated;
create or replace function public.order_categories(ids text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  update public.categories c set pos = array_position(ids, c.id) where true;
end $$;
revoke execute on function public.order_categories(text[]) from public, anon, authenticated;
grant execute on function public.order_categories(text[]) to authenticated;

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

-- 11. BETA TESTERS: who sees features that are still being tried out ----------------
-- Given by the owner to one member at a time, apart from their category. It isn't in perms_of, so it says nothing about rank.
alter table public.members add column if not exists beta boolean not null default false;
create or replace function public.is_beta() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid() and (role = 'owner' or beta and role in ('member','admin','officer')))
$$;
create or replace function public.set_beta(target uuid, enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  update public.members set beta = coalesce(enabled, false) where user_id = target and role in ('member','admin','officer');
  if not found then raise exception 'Approve that person first'; end if;
end $$;
-- Someone who is removed stops being one, and leaves their groups as before.
create or replace function public.leave_groups() returns trigger
language plpgsql security definer set search_path = '' as $$
begin delete from public.group_members where user_id = new.user_id; update public.members set beta = false where user_id = new.user_id and beta; return null; end $$;

drop policy if exists "read shared" on public.records;
create policy "read shared" on public.records for select to authenticated
  using (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))) and (coll <> 'blob' or (select public.is_beta())));
drop policy if exists "add shared" on public.records;
create policy "add shared" on public.records for insert to authenticated
  with check (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))) and (coll <> 'blob' or (select public.is_beta())));
drop policy if exists "change shared" on public.records;
create policy "change shared" on public.records for update to authenticated
  using (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))) and (coll <> 'blob' or (select public.is_beta())))
  with check (server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))) and (coll <> 'blob' or (select public.is_beta())));
drop policy if exists "read history" on public.record_history;
create policy "read history" on public.record_history for select to authenticated
  using ((select public.can('delete')) and server = any ((select public.my_servers())::text[]) and (coll <> 'days' or (select public.can('sleep'))) and (coll <> 'blob' or (select public.is_beta())));

revoke execute on function public.is_beta(), public.set_beta(uuid, boolean) from public, anon, authenticated;
grant execute on function public.is_beta(), public.set_beta(uuid, boolean) to authenticated;
