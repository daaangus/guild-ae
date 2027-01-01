-- Release 1.42: beta testers. Run it right before the new page goes live. From then on only the owner and beta testers can read or add Blobwatch readings (coll 'blob').
-- Nobody but the owner is one until the owner ticks it on the Members tab. No saved data is changed. If any part fails, nothing is changed. It is safe to run again, and testers stay testers.
begin;

-- Copies of the members and all saved data as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_42 as table public.members;
alter table backup.members_before_release_1_42 enable row level security;
create table if not exists backup.records_before_release_1_42 as table public.records;
alter table backup.records_before_release_1_42 enable row level security;
create table if not exists backup.private_records_before_release_1_42 as table public.private_records;
alter table backup.private_records_before_release_1_42 enable row level security;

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
commit;

-- What you should see: how many members are beta testers (0 the first time), and how many shared and private rows were copied
select (select count(*) from public.members where beta) as beta_testers, (select count(*) from backup.records_before_release_1_42) as shared_copied, (select count(*) from backup.private_records_before_release_1_42) as private_copied;
