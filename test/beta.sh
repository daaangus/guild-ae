#!/bin/bash
# Beta testers, and the move from release 1.4.  test/beta.sh <setup.sql as it was in release 1.4>     Makes its own databases, guildbeta and guildbeta2.
# 1 owner, 2 officer, 3 and 4 members, 5 waiting
export PGOPTIONS="-c client_min_messages=warning"; DB=guildbeta; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
make(){ psql -qAtX -d postgres -c "drop database if exists $1" -c "create database $1"; sed '/^create role/d' test/fake-supabase.sql | psql -qAtX -d $1 -f - && psql -qAtX -v ON_ERROR_STOP=1 -d $1 -f "$2" >/dev/null || exit 1; }
make $DB "$1"
$P <<S
insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,5) n;
update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' when 'P5' then 'pending' else 'member' end;
insert into groups(name,servers) values('C','{Cosmos}'); insert into group_members select g.id,m.user_id from groups g, members m where m.role in ('member','officer');
insert into records(coll,id,data) values('tech','Cosmos|x','{"srv":"Cosmos"}'),('blob','Cosmos|C01:1|1','{"srv":"Cosmos"}'),('blob','Altair|A01:1|1','{"srv":"Altair"}'); update records set data=data||'{"n":2}';
S
N="select count(*) from records where coll='blob'"; H="select count(*) from record_history where coll='blob'"; add(){ echo "insert into records(coll,id,data) values('blob','Cosmos|C01:2|$RANDOM','{\"srv\":\"Cosmos\"}')"; }
all="select md5(string_agg(r::text,'' order by coll,id)) from records r"; was=$($P -c "$all"); ms="select md5(string_agg(user_id::text||role,'' order by user_id)) from members"; wm=$($P -c "$ms")
t 3 1 "$N"
for n in 1 2; do out=$($P -f db/release-1.42.sql 2>&1); check "0|3|0" $? "$out" "release-1.42.sql, run $n"; done
check "$was$wm" 0 "$($P -c "$all")$($P -c "$ms")" "nothing else changed"; t 1 no "select 1 from backup.members_before_release_1_42"; t 1 no "select 1 from backup.records_before_release_1_42"
shut(){ t $1 0 "$N"; t $1 no "$(add)"; t $1 "" "update records set data='{}' where coll='blob' returning id"; t $1 0 "$H"; t $1 f "select is_beta()"; }
t 1 2 "$N"; t 1 t "select is_beta()"; for w in 2 3 4 5; do shut $w; done; t 3 1 "select count(*) from records"
# only the owner gives it, and nobody can write it themselves
t 2 no "select set_beta('$(u 2)',true)"; t 3 no "select set_beta('$(u 3)',true)"; t 3 no "update members set beta=true"; t 1 no "select set_beta('$(u 5)',true)"; t 1 no "select set_beta('$(u 1)',false)"
t 1 ok "select set_beta('$(u 3)',true)"; t 3 1 "$N"; t 3 ok "$(add)"; t 3 t "select is_beta()"; t 3 0 "$H"; shut 4; shut 2
t 1 ok "select set_beta('$(u 2)',true)"; t 2 2 "$N"; t 2 1 "$H"
# it says nothing about rank: an officer still can or can't act on a member as before; it stays through a change of category and a second run
t 1 ok "select set_beta('$(u 2)',false)"; t 2 no "select set_role('$(u 3)','admin')"; t 1 ok "select set_role('$(u 3)','admin')"; t 3 t "select is_beta()"; t 1 ok "select set_role('$(u 3)','member')"
out=$($P -f db/release-1.42.sql 2>&1); check "1|3|0" $? "$out" "run again with a tester"
# removing someone ends it, also once they are back
t 2 ok "select set_role('$(u 3)','removed')"; t 3 f "select is_beta()"; t 2 ok "select set_role('$(u 3)','member')"; t 3 f "select is_beta()"; $P -c "insert into group_members select id,'$(u 3)' from groups"; shut 3
# the whole setup gives the same as the move
make ${DB}2 db/setup.sql; Q="psql -qAtX -v ON_ERROR_STOP=1 -d ${DB}2"; $Q -f db/setup.sql >/dev/null; check ok $? "" "setup.sql again"
S="select md5(string_agg(x,'' order by x)) from (select pg_get_functiondef(oid) x from pg_proc where pronamespace='public'::regnamespace union all select tablename||policyname||coalesce(qual,'')||coalesce(with_check,'') from pg_policies) y"; check "$($P -c "$S")" 0 "$($Q -c "$S")" "same as setup.sql"
echo "passed $pass, failed $bad"; [ $bad = 0 ]
