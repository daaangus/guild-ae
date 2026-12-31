#!/bin/bash
# Each line: who, expected (ok / no / exact value), SQL
P="psql -qAtX -d guild"; pass=0; bad=0
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
t(){ local who=$1 want=$2 sql=$3 role=authenticated id=""; [ $who = anon ] && role=anon || id=$(u $who)
 out=$($P -v ON_ERROR_STOP=1 2>&1 <<S
set role $role; set request.uid='$id';
$sql
S
); rc=$?; case $want in ok) [ $rc = 0 ];; no) [ $rc != 0 ];; *) [ "$out" = "$want" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL [$who] want=$want got=$out :: $sql"; }; }
R="insert into records(coll,id,data) values"
UP="on conflict(coll,id) do update set data=excluded.data,deleted=excluded.deleted;"
# 1 owner, 2 officer, 3 and 4 members, 5 pending; 4 is an admin for a while
t 5 pending "select my_role();"
t 3 no "select set_role('$(u 5)','member');"
t 1 ok "select set_role('$(u 2)','officer');"; t 2 ok "select set_role('$(u 3)','member');"; t 2 ok "select set_role('$(u 4)','member');"
t 2 no "select set_role('$(u 4)','officer');"; t 2 no "select set_role('$(u 1)','removed');"; t 1 no "select set_role('$(u 1)','member');"; t 1 no "select set_role('$(u 3)','owner');"
t 3 no "update members set role='owner';"
# everyone is in a group for both servers here; test/groups.sh covers who sees which server
IN="insert into groups(name,servers) values('All','{Cosmos,Altair}') on conflict do nothing; insert into group_members select g.id,m.user_id from groups g,members m where g.name='All' and m.role in ('member','admin','officer') on conflict do nothing;"
$P -c "$IN"
t 3 ok "$R ('tech','a','{\"srv\":\"Cosmos\",\"v\":1}');"
t 4 1 "select count(*) from records;"; t 5 0 "select count(*) from records;"; t anon no "select count(*) from records;"
t 5 no "$R ('tech','x','{\"srv\":\"Cosmos\"}');"; t anon no "$R ('tech','x','{\"srv\":\"Cosmos\"}');"; t anon no "select my_role();"
t 4 ok "$R ('tech','a','{\"srv\":\"Cosmos\",\"v\":2}') $UP"
t 4 no "update records set deleted=true where id='a';"; t 4 no "delete from records;"
t 4 "$(u 3)|$(u 4)|2" "select added_by,updated_by,data->>'v' from records where id='a';"
t 4 ok "update records set added_by='$(u 4)' where id='a';"; t 4 "$(u 3)" "select added_by from records where id='a';"
t 4 no "update records set id='b' where id='a';"
t 4 0 "select count(*) from record_history;"; t 2 1 "select count(*) from record_history;"
t 3 ok "update records set deleted=true where id='a';"; t 2 ok "update records set deleted=false where id='a';"; t 2 ok "update records set deleted=true where id='a';"
t 3 ok "insert into private_records(coll,id,data) values('events','x','{\"fleet\":9}');"
t 3 1 "select count(*) from private_records;"
for w in 1 2 4 5; do t $w 0 "select count(*) from private_records;"; done; t anon no "select count(*) from private_records;"
t 4 no "insert into private_records(user_id,coll,id) values('$(u 3)','events','y');"
t 4 ok "update private_records set data='{}'; delete from private_records;"; t 3 9 "select data->>'fleet' from private_records;"
t 5 1 "select count(*) from members;"; t 4 1 "select count(*) from members;"; t 2 5 "select count(*) from members;"; t anon no "select count(*) from members;"
t 1 ok "select set_role('$(u 4)','removed');"; t 4 0 "select count(*) from records;"; t 4 1 "select count(*) from members;"; t 4 no "$R ('tech','z','{\"srv\":\"Cosmos\"}');"
t 2 ok "select set_role('$(u 4)','member');"; t 4 0 "select count(*) from records;"; $P -c "$IN"
# the admin level: sees members, deletes what others added, changes nobody
t 2 no "select set_role('$(u 4)','admin');"; t 1 ok "select set_role('$(u 4)','admin');"
t 4 5 "select count(*) from members;"; t 4 ok "select 1 from record_history limit 1;"
t 3 ok "$R ('tech','adm','{\"srv\":\"Cosmos\"}');"; t 4 ok "update records set deleted=true where id='adm';"
t 3 no "$R ('rename','x','{}');"; t 4 ok "$R ('rename','x','{\"a\":1}');"; t 3 no "$R ('rename','x','{}') $UP"; t 3 no "update records set deleted=true where id='x';"; t 3 1 "select count(*) from records where coll='rename';"
for r in member admin officer removed; do t 4 no "select set_role('$(u 5)','$r');"; t 4 no "select set_role('$(u 3)','$r');"; t 4 no "select set_role('$(u 2)','$r');"; t 4 no "select set_role('$(u 4)','$r');"; done
for r in member officer removed; do t 2 no "select set_role('$(u 4)','$r');"; done
t 2 no "select set_role('$(u 3)','admin');"; t 1 no "select set_role('$(u 3)','boss');"; t 4 no "select count(*) from backup.members_before_admin;"
t 1 ok "select set_role('$(u 4)','officer');"; t 1 ok "select set_role('$(u 4)','admin');"; t 1 ok "select set_role('$(u 4)','member');"
t 3 no "select on_signup();"
# accounts made with an email before usernames: 6 is one, 7 is one that a Discord sign-in later joined
S="$P -v ON_ERROR_STOP=1"
$S -c "alter table auth.users disable trigger guild_on_signup; insert into auth.users(id,email,encrypted_password,raw_user_meta_data,raw_app_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, n||'@test.invalid', extensions.crypt('old password',extensions.gen_salt('bf')), json_build_object('full_name','E'||n)::jsonb, '{\"provider\":\"email\"}' from generate_series(6,7) n; insert into members(user_id,name,signin) select id,'E'||left(email,1),'email' from auth.users where email like '%test.invalid'; alter table auth.users enable trigger guild_on_signup; insert into auth.identities(user_id,provider,created_at) select id,'email',now()-interval '1 day' from auth.users where email like '%test.invalid'; insert into auth.identities(user_id,provider,created_at) values('$(u 7)','discord',now()-interval '1 hour'); insert into auth.sessions(user_id) select id from auth.users where email is not null;"
t 6 "E6|pending|email" "select name,role,signin from members where user_id='$(u 6)';"; t 6 0 "select count(*) from records;"; t 6 no "select set_role('$(u 6)','member');"
t 6 no "$R ('tech','q','{\"srv\":\"Cosmos\"}');"; t 6 1 "select count(*) from members;"; t 6 no "update members set signin='discord';"; t 6 no "select email from auth.users;"
for w in 2 3 5 6; do t $w no "select reset_password('$(u 6)');"; done; t anon no "select reset_password('$(u 6)');"
t 1 no "select reset_password('$(u 3)');"; t 1 no "select reset_password('$(u 1)');"
t 2 ok "select set_role('$(u 6)','member');"; t 2 ok "select set_role('$(u 7)','member');"
is(){ [ "$($P -c "$1")" = "$2" ] && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL $1 want=$2"; }; }
is "select encrypted_password=extensions.crypt('old password',encrypted_password) from auth.users where id='$(u 6)'" t; is "select count(*) from auth.sessions where user_id='$(u 6)'" 1
is "select encrypted_password='' from auth.users where id='$(u 7)'" t; is "select count(*) from auth.sessions where user_id='$(u 7)'" 0; is "select signin from members where user_id='$(u 7)'" discord
t 1 ok "select reset_password('$(u 6)');"; is "select encrypted_password=extensions.crypt('old password',encrypted_password) from auth.users where id='$(u 6)'" f; is "select count(*) from auth.sessions where user_id='$(u 6)'" 0
t 6 no "select count(*) from backup.members_before_email;"; t 6 no "select count(*) from backup.members_before_release_1_1;"
# usernames: only the made-up address is accepted, the name follows it, and nothing can join or move the account
make(){ echo "insert into auth.users(id,email,encrypted_password,raw_user_meta_data,raw_app_meta_data) values('$(u $1)','$2','x','{\"username\":\"$3\"}','{\"provider\":\"$4\"}');"; }
sup(){ $S -c "$2" >/dev/null 2>&1; rc=$?; [ $1 = $([ $rc = 0 ] && echo ok || echo no) ] && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 $2"; }; }
for m in real@example.com x@guild-ae.invalid 'a b c@guild-ae.invalid' kite@guild-ae.invalid.com kite@guild-aexinvalid twentyonecharacters99@guild-ae.invalid; do sup no "$(make 8 "$m" Kite email)"; done
sup ok "$(make 8 kite@guild-ae.invalid Kite discord)"; is "select count(*) from auth.users where email like '%@guild-ae.invalid'" 0; $S -c "delete from auth.users where id='$(u 8)'"
sup ok "$(make 8 kite@guild-ae.invalid KiTe email)"; sup ok "$(make 9 nova@guild-ae.invalid 'The Owner' email)"; sup no "insert into auth.users(email,raw_app_meta_data) values('kite@guild-ae.invalid','{\"provider\":\"email\"}')"
is "select string_agg(name||' '||role||' '||signin,',' order by name) from members where signin='username'" "KiTe pending username,nova pending username"
$S -c "insert into auth.identities(user_id,provider) values('$(u 8)','email')"; sup ok "update auth.users set raw_app_meta_data=raw_app_meta_data where id='$(u 8)'"
JOIN="update auth.users set raw_app_meta_data='{}' where id="
sup no "begin; insert into auth.identities(user_id,provider) values('$(u 8)','discord'); $JOIN'$(u 8)'; commit"
$S -c "insert into auth.identities(user_id,provider,created_at) values('$(u 3)','discord',now()-interval '1 day')"; sup no "begin; insert into auth.identities(user_id,provider) values('$(u 3)','discord'); $JOIN'$(u 3)'; commit"
is "select count(*) from auth.identities where user_id in ('$(u 8)','$(u 3)')" 2
sup ok "update auth.users set raw_app_meta_data=raw_app_meta_data where id in ('$(u 3)','$(u 6)','$(u 7)')"
sup no "update auth.users set email='me@example.com' where id='$(u 8)'"; sup no "update auth.users set email='orion@guild-ae.invalid' where id='$(u 6)'"; sup ok "update auth.users set email='new@example.com' where id='$(u 6)'"
# Discord emails: gone at the first sign-in and at every later one, in each place Supabase keeps them
left(){ is "select count(*) from auth.users u where raw_app_meta_data->>'provider'='discord' and (email is not null or raw_user_meta_data ? 'email' or exists(select 1 from auth.identities i where i.user_id=u.id and i.email is not null) or exists(select 1 from auth.audit_log_entries a where a.payload->>'actor_id'=u.id::text and a.payload->>'actor_username' like '%@%'))" 0; }
D=00000000-0000-0000-0000-0000000000a1; M='{"email":"d1@example.com","full_name":"D1","sub":"77"}'
LOG="insert into auth.audit_log_entries(payload) values('{\"actor_id\":\"$D\",\"actor_username\":\"d1@example.com\",\"action\":\"login\"}')"
sup ok "begin; insert into auth.users(id,email,raw_user_meta_data) values('$D','d1@example.com','$M'); insert into auth.identities(user_id,provider,identity_data) values('$D','discord','$M'); $LOG; update auth.users set raw_user_meta_data='$M' where id='$D'; commit"
left; is "select name||' '||role||' '||signin from members where user_id='$D'" "D1 pending discord"
sup ok "begin; update auth.identities set identity_data='$M' where user_id='$D'; $LOG; update auth.users set raw_user_meta_data='$M', raw_app_meta_data=raw_app_meta_data where id='$D'; commit"; left
is "select identity_data->>'sub' from auth.identities where user_id='$D'" 77; is "select count(*) from auth.audit_log_entries where payload->>'action'='login'" 2
is "select email from auth.users where id='$(u 8)'" kite@guild-ae.invalid; is "select email from auth.users where id='$(u 6)'" new@example.com
sup ok "alter table auth.users disable trigger guild_no_email_copies; update auth.identities set identity_data='$M' where user_id='$D'; insert into auth.identities(user_id,provider,identity_data) values('$D','broken','$M')"
$S -c "alter table auth.users enable trigger guild_no_email_copies; delete from auth.identities where provider='broken'; alter table auth.audit_log_entries rename to gone"
sup ok "update auth.users set raw_user_meta_data='$M' where id='$D'"; $S -c "alter table auth.gone rename to audit_log_entries; update auth.users set raw_user_meta_data='$M' where id='$D'"; left
t 1 ok "select reset_password('$(u 8)');"; t 2 no "select reset_password('$(u 8)');"
echo "passed $pass, failed $bad"; [ $bad = 0 ]
