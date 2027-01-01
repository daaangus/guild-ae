#!/bin/bash
# Who can read and add sleep data, and the move from release 1.25.  test/sleep-access.sh <setup.sql as it was in release 1.25>
# Makes its own database, guildsleep. Each line: who, expected (ok / no / exact value), SQL.
# 1 owner, 2 officer, 3 and 4 members, 5 waiting, 6 admin, 7 password account, member
export PGOPTIONS="-c client_min_messages=warning"; DB=guildsleep; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
is(){ out=$($P -c "$1" 2>&1); check "$2" $? "$out" "$1"; }
psql -qAtX -d postgres -c "drop database if exists $DB" -c "create database $DB"
sed '/^create role/d' test/fake-supabase.sql | $P -f - && $P -f "$1" >/dev/null || exit 1
$P <<S
insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,6) n;
insert into auth.users(id,email,encrypted_password,raw_app_meta_data) values('$(u 7)','p7x@guild-ae.invalid','x','{"provider":"email"}');
update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' when 'P6' then 'admin' when 'P5' then 'pending' else 'member' end;
insert into groups(name,servers) values('C','{Cosmos}');
insert into group_members select g.id,m.user_id from groups g, members m where m.role in ('member','admin','officer');
insert into records(coll,id,data) values('tech','Cosmos|vega','{"srv":"Cosmos"}'),('days','d1|x','{"day":"d1","ev":[[1,"Vega",0]]}'),('days','d2|x','{"day":"d2","ev":[]}');
update records set data=data||'{"n":2}';
S
all="select md5(string_agg(coll||id||data::text||updated_at::text,'' order by coll,id)) from records"; was=$($P -c "$all")
for n in first second; do out=$($P -f db/release-1.26.sql 2>&1); check "Admin|no
Member|no
Officer|no" $? "$out" "release-1.26.sql, $n run"; done
is "$all" "$was"; is "select count(*) from backup.records_before_release_1_26" 3; t 1 no "select 1 from backup.records_before_release_1_26"
D="insert into records(coll,id,data) values('days','d3|$RANDOM','{\"day\":\"d3\",\"ev\":[]}')"; N="select count(*) from records where coll='days'"; H="select count(*) from record_history where coll='days'"
shut(){ t $1 0 "$N"; t $1 1 "select count(*) from records"; t $1 no "$D"; t $1 0 "$H"; t $1 "" "update records set data='{}' where coll='days' returning id"; t $1 f "select can('sleep')"; t $1 "{}" "select sleep_categories()"; t $1 no "select sleep from categories"; t $1 no "select * from categories"; t $1 f "select bool_or('sleep' = any(perms)) from categories"; }
t 1 2 "$N"; t 1 2 "$H"; t 1 t "select can('sleep')"; for w in 2 3 6; do shut $w; done; t 5 0 "$N"; t 5 no "$D"
# everything else is as it was
t 3 ok "insert into records(coll,id,data) values('tech','Cosmos|x','{\"srv\":\"Cosmos\"}')"; t 2 1 "select count(*) from record_history"; t 2 ok "select set_role('$(u 5)','member')"; t 2 ok "select set_role('$(u 5)','removed')"; $P -c "delete from records where id='Cosmos|x'"
# a category with it: it comes with the guild tools, and only the owner puts people in or takes them out
T=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u 1)'; select save_category(null,'Trusted','{invasion,sleep}')"); is "select perms::text||sleep from categories where id='$T'" "{invasion,tools}true"
t 2 no "select save_category(null,'X','{tools,sleep}')"; t 2 no "select set_role('$(u 5)','$T')"; t 1 ok "select set_role('$(u 3)','$T')"; t 2 no "select set_role('$(u 3)','removed')"
t 3 2 "$N"; t 3 ok "$D"; t 3 t "select can('sleep')"; t 3 "{$T}" "select sleep_categories()"; t 3 0 "$H"; shut 2 ; t 1 "{$T}" "select sleep_categories()"; t 2 4 "select count(*) from categories"
# nor through someone else's password
t 1 ok "select save_category('admin','Admin','{tools,invasion,members,names,delete,assign,reset,approve}')"; t 1 ok "select set_role('$(u 7)','$T')"; t 6 no "select reset_password('$(u 7)')"; t 6 no "select set_role('$(u 7)','member')"; t 6 no "select set_role('$(u 4)','$T')"; t 6 ok "select set_role('$(u 4)','member')"; t 1 ok "select set_role('$(u 7)','member')"; t 6 ok "select reset_password('$(u 7)')"
# an assigner who has it still can't hand it on
t 1 ok "select save_category('admin','Admin','{tools,invasion,members,names,delete,assign,reset,approve,sleep}')"; t 6 3 "$N"; t 6 2 "$H"; t 6 no "select set_role('$(u 4)','$T')"; t 6 "{admin}" "select sleep_categories()"
# taking it away counts at once, and a page that doesn't know it takes it away too
t 1 ok "select save_category('$T','Trusted','{tools,invasion}')"; shut 3; t 1 ok "select save_category('admin','Admin','{tools,invasion,members,names,delete}')"; t 6 0 "$N"; t 1 ok "select drop_category(null)"
# the whole setup gives the same as the move, once the later releases are in too
for r in 1.31 1.34 1.42; do $P -f db/release-$r.sql >/dev/null 2>&1; check ok $? "" release-$r.sql; done
psql -qAtX -d postgres -c "drop database if exists ${DB}2" -c "create database ${DB}2"; Q="psql -qAtX -v ON_ERROR_STOP=1 -d ${DB}2"; sed '/^create role/d' test/fake-supabase.sql | $Q -f - ; $Q -f db/setup.sql >/dev/null; check ok $? "" setup.sql; $Q -f db/setup.sql >/dev/null; check ok $? "" "setup.sql again"
S="select md5(string_agg(x,'' order by x)) from (select pg_get_functiondef(oid) x from pg_proc where pronamespace='public'::regnamespace union all select tablename||policyname||coalesce(qual,'')||coalesce(with_check,'') from pg_policies) y"; is "$S" "$($Q -c "$S")"
echo "passed $pass, failed $bad"; [ $bad = 0 ]
