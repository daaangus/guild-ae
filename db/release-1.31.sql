-- Release 1.31: the owner can put the categories in an order. Run it after release-1.26.sql and before the new page goes live; the page that is live now keeps working.
-- It adds one empty column and one function. No saved data is changed. If any part fails, nothing is changed. It is safe to run again, and keeps the order.
begin;

-- A copy of the categories as they are now, where the page can't reach it
create schema if not exists backup;
create table if not exists backup.categories_before_release_1_31 as table public.categories;
alter table backup.categories_before_release_1_31 enable row level security;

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
commit;

-- What you should see: each category, with no place yet the first time
select name as category, coalesce(pos::text, 'not moved yet') as place from public.categories order by pos, name;
