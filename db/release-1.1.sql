-- Release 1.1: usernames in place of emails, and no Discord emails kept. Paste the whole file into Supabase > SQL Editor and press Run.
-- Run db/release-1.sql before it. It erases the emails saved from Discord sign-ins, for good and with no copy. Nothing else about anyone's account, level or guild data is changed. If any part fails, nothing is changed. It is safe to run again.
begin;

-- A copy of the member list as it is now, where the page can't reach it
create schema if not exists backup;
create table if not exists backup.members_before_release_1_1 as table public.members;

-- New password accounts: a username, never a real email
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

commit;
-- "email" under signin marks an account made with an email before this change. It keeps working.
select m.name, m.role, m.signin,
  case when u.email is null and not coalesce(u.raw_user_meta_data ? 'email', false)
    and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'discord' and i.identity_data ? 'email') then 'no email saved'
  when u.email like '%@guild-ae.invalid' then 'username only' else 'email saved' end as email
from public.members m join auth.users u on u.id = m.user_id order by m.signin, m.name;
