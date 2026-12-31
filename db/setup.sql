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
