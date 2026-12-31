-- Release 1.2: groups that decide who sees which server. Paste the whole file into Supabase > SQL Editor and press Run.
-- Run it before the new page goes live; the page that is live now keeps working. Everyone already in the guild starts in both groups,
-- so nobody loses anything until the owner takes them out. If any part fails, nothing is changed. It is safe to run again.
begin;

-- Copies of the members and the guild data as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_2 as table public.members;
create table if not exists backup.records_before_release_1_2 as table public.records;
alter table backup.members_before_release_1_2 enable row level security;
alter table backup.records_before_release_1_2 enable row level security;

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

-- Everything already saved gets its server. This doesn't count as a change, so nothing looks new to anyone.
alter table public.records disable trigger stamp;
update public.records set server = s from (select coll c, id i, replace(public.record_server(coll, id, data), 'Mixed', 'None') s from public.records) x
  where coll = c and id = i and server = 'None' and s <> 'None';
-- Name corrections never said which server they are for: look for either name in what is saved for each server
with seen as (
  select distinct srv, lower(trim(regexp_replace(n, '\[[^]]*\]', '', 'g'))) name, lower(substring(n from '\[([^]]+)\]')) tag from (
    select data ->> 'srv' srv, data ->> 'name' n from public.records where coll = 'tech' and not deleted
    union all select data ->> 'srv', e.value ->> 0 from public.records, jsonb_each(case when jsonb_typeof(data -> 'm') = 'object' then data -> 'm' else '{}' end) e where coll = 'tflv' and not deleted
    union all select 'Cosmos', e.value ->> 1 from public.records, jsonb_array_elements(case when jsonb_typeof(data -> 'ev') = 'array' then data -> 'ev' else '[]' end) e where coll = 'days' and not deleted) q
  where n is not null and srv in ('Cosmos','Altair'))
update public.records r set server = case when x.n > 1 then 'Any' else x.s end from (
  select r.id i, count(distinct s.srv) n, min(s.srv) s from public.records r join seen s
    on (case when r.data ->> 'kind' = 'guild' then s.tag else s.name end) in (lower(r.data ->> 'from'), lower(r.data ->> 'to')) where r.coll = 'rename' group by r.id) x
  where r.coll = 'rename' and r.id = x.i and r.server = 'None';
alter table public.records enable trigger stamp;
update public.record_history h set server = r.server from public.records r where r.coll = h.coll and r.id = h.id and h.server = 'None' and r.server <> 'None';

-- With no groups yet, everyone already in goes into both. Once there are groups, running this again leaves them alone.
do $$
begin
  if not exists (select 1 from public.groups) then
    insert into public.groups(name, servers) values ('Cosmos guild', '{Cosmos}'), ('Altair guild', '{Altair}');
    insert into public.group_members(group_id, user_id) select g.id, m.user_id from public.groups g, public.members m where m.role in ('member','admin','officer');
  end if;
end $$;
commit;

-- What you should see: each group with its people, then each server label with how many saved items have it. "None" is seen only by people in both servers.
select 'Group: ' || g.name as what, count(m.user_id) as how_many from public.groups g left join public.group_members m on m.group_id = g.id group by g.name
union all select 'Saved for: ' || server, count(*) from public.records where not deleted group by server order by 1;
