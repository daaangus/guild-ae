-- Release 1.1: usernames in place of emails. Paste the whole file into Supabase > SQL Editor and press Run, before the new page goes live.
-- Run db/release-1.sql before it. No account, level or guild data is changed. If any part fails, nothing is changed. It is safe to run again.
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
-- "email" in the last column marks an account made with an email before this change. It keeps working.
select name, role, signin from public.members order by signin, name;
