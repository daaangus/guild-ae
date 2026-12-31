-- Lets people sign in with an email and password too. Paste the whole file into Supabase > SQL Editor and press Run.
-- Run db/admin-role.sql before it. Nobody's level changes and no guild data is touched. It is safe to run again.
begin;

do $$ begin
  if position('admin' in (select pg_get_constraintdef(oid) from pg_constraint where conname = 'members_role_check' and conrelid = 'public.members'::regclass)) = 0
  then raise exception 'Run admin-role.sql first.'; end if;
end $$;

-- 1. A copy of the member list as it is now, where the page can't reach it
create schema if not exists backup;
create table if not exists backup.members_before_email as table public.members;

-- 2. How each person signs in
-- how each person signs in: 'discord' or 'email'. Email addresses stay out of this table, because members can read it.
alter table public.members add column if not exists signin text;
update public.members m set signin = u.raw_app_meta_data ->> 'provider' from auth.users u where u.id = m.user_id and m.signin is null;
create or replace function public.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members(user_id, name, signin) values (new.id, left(coalesce(
    nullif(new.raw_user_meta_data #>> '{custom_claims,global_name}', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''), 'New member'), 60), new.raw_app_meta_data ->> 'provider')
  on conflict (user_id) do nothing;
  return new;
end $$;

-- 3. Approving, and temporary passwords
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

-- For someone with an email account who forgot their password. Only the owner can, and the page then asks them to choose a new one.
create or replace function public.reset_password(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(6), 'hex');
begin
  if public.my_role() is distinct from 'owner' then raise exception 'Only the owner can do that'; end if;
  if target = auth.uid() or not exists (select 1 from public.members where user_id = target and signin = 'email' and role not in ('owner','removed')) then
    raise exception 'That person has no email account'; end if;
  update auth.users set encrypted_password = extensions.crypt(t, extensions.gen_salt('bf', 10)),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"new_password": true}'::jsonb, updated_at = now() where id = target;
  delete from auth.sessions where user_id = target;
  return t;
end $$;
revoke execute on function public.reset_password(uuid) from public, anon, authenticated;
grant execute on function public.reset_password(uuid) to authenticated;

commit;
select name, role, signin from public.members order by name;
