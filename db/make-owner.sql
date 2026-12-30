-- Run this once, after you have signed in to the page yourself.
-- It only works while there is no owner and exactly one person has signed in.
do $$
declare n int;
begin
  if exists (select 1 from public.members where role = 'owner') then raise exception 'There is already an owner.'; end if;
  select count(*) into n from public.members;
  if n <> 1 then raise exception 'Expected exactly one sign-in, found %. Ask Claude before going on.', n; end if;
  update public.members set role = 'owner', changed_at = now();
end $$;
select name, role from public.members;
