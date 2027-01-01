-- what db/release-1.3.sql needs from Supabase: the scheduler and the caller. Calls are only written down; test/fake-server.js and test/alerts-db.js run the sender.
do $$ begin create role service_role bypassrls; exception when duplicate_object then null; end $$;
grant usage on schema public to service_role;
create schema if not exists cron; create table if not exists cron.job(name text primary key, schedule text, command text); create table if not exists cron.job_run_details(end_time timestamptz);
create or replace function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c) on conflict (name) do update set schedule = s, command = c; select 1::bigint $$;
create schema if not exists net; create table if not exists net.calls(id serial, url text, headers jsonb);
create or replace function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.calls(url, headers) values ($1, $3); select 1::bigint $$;
