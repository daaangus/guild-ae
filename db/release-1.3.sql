-- Release 1.3: push notifications. Paste the whole file into Supabase > SQL Editor and press Run.
-- First deploy the sender: Edge Functions > a function named guild-alerts with the code in db/guild-alerts.js, "Verify JWT" switched off.
-- It only adds things, so the page that is live now keeps working. If any part fails, nothing is changed. It is safe to run again.
begin;

-- Copies of the members and all saved data as they are now, where the page can't reach them
create schema if not exists backup;
create table if not exists backup.members_before_release_1_3 as table public.members;
create table if not exists backup.records_before_release_1_3 as table public.records;
create table if not exists backup.private_records_before_release_1_3 as table public.private_records;
alter table backup.members_before_release_1_3 enable row level security;
alter table backup.records_before_release_1_3 enable row level security;
alter table backup.private_records_before_release_1_3 enable row level security;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 6. ALERTS: each member's timers, sent to their own devices ------------------
-- What the sender needs. The page can't read this schema. The sender makes the two keys itself, the first time it is called.
create schema if not exists push;
revoke all on schema push from public;
create table if not exists push.config (
  one boolean primary key default true check (one),
  token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  sender text not null, page text not null,
  public_key text, private_key jsonb
);
alter table push.config enable row level security;
insert into push.config(sender, page) values ('https://cjitrcgaslmvyahbbskv.supabase.co/functions/v1/guild-alerts', 'https://daaangus.github.io/guild-ae/') on conflict do nothing;

-- The devices a member turned alerts on for. Only the push services of Apple, Google, Mozilla and Microsoft are accepted as addresses.
create table if not exists public.alert_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.members(user_id) on delete cascade,
  endpoint text not null unique check (length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|google\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  label text not null check (length(label) between 1 and 40),
  created_at timestamptz not null default now()
);
create index if not exists alert_devices_user on public.alert_devices (user_id);
-- The timers to send. fire_at is when the alert goes out, ends_at when the timer is up.
create table if not exists public.alerts (
  user_id uuid not null references public.members(user_id) on delete cascade,
  id text not null check (length(id) between 1 and 200),
  title text not null check (length(title) between 1 and 200), body text not null default '' check (length(body) <= 300),
  ends_at timestamptz not null, lead int not null default 0 check (lead between 0 and 1440), fire_at timestamptz not null,
  zone text check (length(zone) <= 60), -- the time zone the member picked, if any
  sent_at timestamptz, tries int not null default 0, held_until timestamptz, problem text,
  primary key (user_id, id)
);
create index if not exists alerts_due on public.alerts (fire_at) where sent_at is null;

alter table public.alert_devices enable row level security;
alter table public.alerts        enable row level security;
revoke all on public.alert_devices, public.alerts from anon, authenticated;
grant select, delete on public.alert_devices to authenticated;
grant select on public.alerts to authenticated;
drop policy if exists "own devices" on public.alert_devices;
create policy "own devices" on public.alert_devices for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "remove own devices" on public.alert_devices;
create policy "remove own devices" on public.alert_devices for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "own alerts" on public.alerts;
create policy "own alerts" on public.alerts for select to authenticated using (user_id = (select auth.uid()));

-- the key a browser needs to turn alerts on; empty until the sender has been called once
create or replace function public.alert_key() returns text
language sql stable security definer set search_path = '' as $$ select public_key from push.config where public.is_approved() $$;

-- A device belongs to whoever turned alerts on there last. Ten devices at most: the oldest goes first.
create or replace function public.save_device(endpoint text, p256dh text, auth text, label text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not public.is_approved() then raise exception 'Only guild members can do that'; end if;
  insert into public.alert_devices as d (user_id, endpoint, p256dh, auth, label) values (me, $1, $2, $3, $4)
    on conflict on constraint alert_devices_endpoint_key do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label, created_at = now();
  delete from public.alert_devices where user_id = me and id not in (select x.id from public.alert_devices x where x.user_id = me order by x.created_at desc limit 10);
end $$;

-- The member's whole list of coming timers, [{id, title, body, at, lead, zone}], at in ms and lead in minutes. It replaces the list before it.
-- A timer that was already sent is not sent again when its time only moved a little, as it does when the same game page is pasted twice.
create or replace function public.save_alerts(list jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not public.is_approved() then raise exception 'Only guild members can do that'; end if;
  if jsonb_typeof(list) is distinct from 'array' or jsonb_array_length(list) > 300 then raise exception 'That isn''t a list of timers'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text));
  delete from public.alerts where user_id = me and id <> 'test' and (ends_at < now() - interval '1 day' or (sent_at is null and id not in (select x ->> 'id' from jsonb_array_elements(list) x where x ->> 'id' is not null)));
  insert into public.alerts as a (user_id, id, title, body, zone, ends_at, lead, fire_at)
    select distinct on (n.id) me, n.id, n.title, n.body, n.zone, n.e, n.lead, case when n.e - n.lead * interval '1 minute' > now() then n.e - n.lead * interval '1 minute' else n.e end
    from (select x ->> 'id' id, left(x ->> 'title', 200) title, left(coalesce(x ->> 'body', ''), 300) body, left(x ->> 'zone', 60) zone, to_timestamp((x ->> 'at')::numeric / 1000) e, coalesce((x ->> 'lead')::int, 0) lead from jsonb_array_elements(list) x) n
    where n.id <> 'test' and n.e > now() order by n.id, n.e
  on conflict (user_id, id) do update set title = excluded.title, body = excluded.body, zone = excluded.zone, ends_at = excluded.ends_at, lead = excluded.lead,
    -- nothing about the time changed: leave it as it was, also when it is just about to go out
    fire_at = case when a.ends_at = excluded.ends_at and a.lead = excluded.lead then a.fire_at else excluded.fire_at end,
    sent_at = case when abs(extract(epoch from excluded.ends_at - a.ends_at)) < 120 then a.sent_at end,
    tries = case when abs(extract(epoch from excluded.ends_at - a.ends_at)) < 120 then a.tries else 0 end,
    held_until = case when abs(extract(epoch from excluded.ends_at - a.ends_at)) < 120 then a.held_until end, problem = null;
end $$;

-- ---- for the sender only. It proves itself with the token that push.tick() passes along.
create or replace function public.take_alerts(pass text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c push.config; got jsonb;
begin
  select * into c from push.config; if c.token is distinct from pass then raise exception 'Not the sender'; end if;
  if c.public_key is null then return jsonb_build_object('need_keys', true); end if;
  with due as (select a.user_id, a.id from public.alerts a join public.members m on m.user_id = a.user_id and m.role in ('member','admin','officer','owner')
      where a.sent_at is null and a.fire_at <= now() and a.ends_at > now() - interval '10 minutes' and a.tries < 3 and coalesce(a.held_until, '-infinity') < now()
        and exists (select 1 from public.alert_devices d where d.user_id = a.user_id)
      order by a.fire_at limit 100 for update of a skip locked),
    held as (update public.alerts a set tries = a.tries + 1, held_until = now() + interval '90 seconds' from due where a.user_id = due.user_id and a.id = due.id returning a.*)
  select coalesce(jsonb_agg(jsonb_build_object('user_id', h.user_id, 'id', h.id, 'title', h.title, 'body', h.body, 'zone', h.zone, 'at', round(extract(epoch from h.ends_at) * 1000),
    'devices', (select jsonb_agg(jsonb_build_object('id', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth)) from public.alert_devices d where d.user_id = h.user_id))), '[]') into got from held h;
  return jsonb_build_object('page', c.page, 'public_key', c.public_key, 'private_key', c.private_key, 'alerts', got);
end $$;
-- results: [{user_id, id, sent, problem}]; gone: devices the push service no longer knows
create or replace function public.alerts_done(pass text, results jsonb, gone uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from push.config where token = pass) then raise exception 'Not the sender'; end if;
  update public.alerts a set sent_at = case when (r ->> 'sent')::boolean then now() end, problem = r ->> 'problem'
    from jsonb_array_elements(results) r where a.user_id = (r ->> 'user_id')::uuid and a.id = r ->> 'id' and a.held_until is not null;
  delete from public.alert_devices where id = any (gone);
end $$;
create or replace function public.alert_keys(pass text, pub text, priv jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from push.config where token = pass) then raise exception 'Not the sender'; end if;
  update push.config set public_key = pub, private_key = priv where public_key is null;
end $$;

-- Every minute: call the sender, but only when something is due or it has no keys yet
create or replace function push.tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.alerts where ends_at < now() - interval '2 days';
  perform net.http_post(url := c.sender, body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'x-guild-token', c.token), timeout_milliseconds := 20000)
    from push.config c where c.public_key is null or exists (select 1 from public.alerts a where a.sent_at is null and a.fire_at <= now() and a.ends_at > now() - interval '10 minutes'
      and a.tries < 3 and coalesce(a.held_until, '-infinity') < now() and exists (select 1 from public.alert_devices d where d.user_id = a.user_id));
end $$;
-- a test alert, sent right away; one every 20 seconds at most
create or replace function public.test_alert() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not public.is_approved() then raise exception 'Only guild members can do that'; end if;
  if exists (select 1 from public.alerts where user_id = me and id = 'test' and ends_at > now() - interval '20 seconds') then raise exception 'Wait a few seconds before the next test'; end if;
  delete from public.alerts where user_id = me and id = 'test';
  insert into public.alerts(user_id, id, title, body, ends_at, fire_at) values (me, 'test', 'Test alert', 'Alerts work on this device.', now(), now());
  perform push.tick();
end $$;

revoke execute on function public.alert_key(), public.save_device(text, text, text, text), public.save_alerts(jsonb), public.test_alert(),
  public.take_alerts(text), public.alerts_done(text, jsonb, uuid[]), public.alert_keys(text, text, jsonb), push.tick() from public, anon, authenticated;
grant execute on function public.alert_key(), public.save_device(text, text, text, text), public.save_alerts(jsonb), public.test_alert() to authenticated;
grant execute on function public.take_alerts(text), public.alerts_done(text, jsonb, uuid[]), public.alert_keys(text, text, jsonb) to service_role;

select cron.schedule('guild-alerts', '* * * * *', 'select push.tick()');
-- the schedule keeps a line for every run: throw away the old ones
select cron.schedule('guild-alerts-tidy', '17 4 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);
select push.tick();
commit;

select 'Alerts are set up. Next: turn them on on the Account page and press Send a test.' as done;
