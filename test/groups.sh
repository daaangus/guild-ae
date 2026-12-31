#!/bin/bash
# Who sees which server, and the move from release 1.1.  test/groups.sh <setup.sql as it was in release 1.1>
# Makes its own database, guildgroups. Each line: who, expected (ok / no / exact value), SQL. 1 owner, 2 officer in both, 3 Cosmos, 4 Altair, 5 no group, 6 admin in Cosmos, 7 waiting
export PGOPTIONS="-c client_min_messages=warning"; DB=guildgroups; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
is(){ out=$($P -c "$1" 2>&1); check "$2" $? "$out" "$1"; }
psql -qAtX -d postgres -c "drop database if exists $DB" -c "create database $DB"
sed '/^create role/d' test/fake-supabase.sql | $P -f - && $P -f "$1" >/dev/null || exit 1
$P <<S
insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,7) n;
update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' when 'P6' then 'admin' when 'P7' then 'pending' else 'member' end;
insert into records(coll,id,data) values
 ('tech','Cosmos|vega','{"srv":"Cosmos","name":"[SMP] Vega"}'),('tech','Altair|cedar','{"srv":"Altair","name":"[OAK] Cedar"}'),('tech','Altair|both','{"srv":"Altair","name":"Both"}'),
 ('tfgal','Altair-A40-b','{"srv":"Altair","gal":"A40","kind":"b","d":{}}'),('battlereports','r1','{"srv":"Altair","loc":"A40:01:02:03"}'),
 ('tflv','Cosmos|x','{"srv":"Cosmos","m":{"both":["Both",1,2]}}'),('days','d|x','{"day":"d","ev":[[1,"Ticker Man",0]]}'),('warps','C12-kite','{"gal":"C12"}'),('killed','A11-kite','{"at":1}'),('landings','l1','{"loc":"A40:01:02:03","t":1}'),
 ('rename','player|vega','{"kind":"player","from":"Vega","to":"Vega2"}'),('rename','player|old cedar','{"kind":"player","from":"Old Cedar","to":"Cedar"}'),('rename','player|both','{"kind":"player","from":"Both","to":"B"}'),
 ('rename','guild|oak','{"kind":"guild","from":"OAK","to":"OK"}'),('rename','player|nobody','{"kind":"player","from":"Nobody","to":"N"}'),('rename','player|ticker man','{"kind":"player","from":"Ticker Man","to":"T"}');
update records set data=data||'{"n":2}' where id='Altair|cedar';
S
was=$($P -c "select md5(string_agg(coll||id||data::text||updated_at::text,'' order by coll,id)) from records")
[ -n "$2" ] && { $P -f "$2" 2>&1 | tail -1; }
out=$($P -f db/release-1.2.sql 2>&1); check "Group: Altair guild|5
Group: Cosmos guild|5
Saved for: Altair|8
Saved for: Any|1
Saved for: Cosmos|6
Saved for: None|1" $? "$out" "release-1.2.sql"
is "select md5(string_agg(coll||id||data::text||updated_at::text,'' order by coll,id)) from records" "$was"
is "select string_agg(id||'='||server,' ' order by id collate \"C\") from records where coll='rename'" "guild|oak=Altair player|both=Any player|nobody=None player|old cedar=Altair player|ticker man=Cosmos player|vega=Cosmos"
is "select server from record_history" Altair
# nobody loses anything on the day it goes in
for w in 1 2 3 4 5 6; do t $w 16 "select count(*) from records"; done; t 7 0 "select count(*) from records"
is "select count(*) from group_members" 10
G(){ $P -c "select id from groups where name='$1'"; }; C=$(G 'Cosmos guild'); A=$(G 'Altair guild')
for x in "$A 3" "$A 5" "$C 5" "$C 4" "$A 6"; do set -- $x; t 1 ok "select set_group('$1','$(u $2)',false)"; done
out=$($P -f db/release-1.2.sql 2>&1); check ok $? "" "second run"; is "select count(*) from group_members" 5
# reading
t 3 "Any,Cosmos" "select string_agg(distinct server,',' order by server) from records"; t 4 "Altair,Any" "select string_agg(distinct server,',' order by server) from records"
t 6 "Any,Cosmos" "select string_agg(distinct server,',' order by server) from records"; t 5 0 "select count(*) from records"; t 2 16 "select count(*) from records"; t 1 16 "select count(*) from records"
t 6 0 "select count(*) from record_history"; t 2 1 "select count(*) from record_history"; t 3 0 "select count(*) from record_history"
t 3 "" "select data from records where id='Altair|cedar'"; for x in members_before_release_1_2 records_before_release_1_2; do t 2 no "select 1 from backup.$x"; done
# saving
R="insert into records(coll,id,data) values"
t 3 ok "$R ('tech','Cosmos|n','{\"srv\":\"Cosmos\"}')"; t 3 no "$R ('tech','Altair|n','{\"srv\":\"Altair\"}')"; t 5 no "$R ('tech','Cosmos|m','{\"srv\":\"Cosmos\"}')"
t 3 no "$R ('battlereports','r2','{\"srv\":\"Cosmos\",\"loc\":\"A40:01:02:03\"}')"; t 3 no "$R ('landings','l2','{\"loc\":\"A40:01:02:03\"}')"; t 3 ok "$R ('landings','l3','{\"loc\":\"C40:01:02:03\"}')"
t 2 no "$R ('landings','l4','{\"loc\":\"B40:01:02:03\"}')"; t 2 no "$R ('tech','q','{}')"; t 3 no "$R ('tech','Any','{\"srv\":\"Any\"}')"; t 3 no "insert into records(coll,id,data,server) values('tech','Altair|z','{\"srv\":\"Altair\"}','Cosmos')"
t 4 no "$R ('days','d|y','{\"day\":\"d\"}')"; t 3 ok "$R ('days','d|y','{\"day\":\"d\"}')"
t 3 "" "update records set data='{\"srv\":\"Altair\",\"x\":1}' where id='Altair|cedar' returning id"; t 6 "" "update records set deleted=true where id='Altair|cedar' returning id"; is "select data->>'n' from records where id='Altair|cedar'" 2
t 2 no "update records set data='{\"srv\":\"Altair\"}' where id='Cosmos|vega'"; t 3 ok "update records set data='{\"srv\":\"Cosmos\",\"n\":3}' where id='Cosmos|vega'"; t 3 Cosmos "update records set data='{}',deleted=true where id='Cosmos|n' returning server"
t 3 "" "$R ('tech','Altair|cedar','{\"srv\":\"Cosmos\"}') on conflict(coll,id) do nothing returning id"
t 3 no "$R ('tech','Altair|cedar','{\"srv\":\"Cosmos\"}') on conflict(coll,id) do update set data=excluded.data"
# name corrections
t 6 ok "$R ('rename','Cosmos|player|k','{\"srv\":\"Cosmos\",\"kind\":\"player\"}')"; t 6 no "$R ('rename','Altair|player|k','{\"srv\":\"Altair\",\"kind\":\"player\"}')"; t 6 no "$R ('rename','player|k','{\"kind\":\"player\"}')"; t 2 ok "$R ('rename','player|k','{\"kind\":\"player\"}')"; t 6 0 "select count(*) from records where id='player|k'"
t 3 no "$R ('rename','Cosmos|player|j','{\"srv\":\"Cosmos\"}')"
# who can manage and see groups
for w in 2 3 6; do t $w no "select set_group('$A','$(u 3)',true)"; t $w no "select save_group(null,'Mine','{Altair}')"; t $w no "select drop_group('$C')"; t $w no "insert into group_members values('$A','$(u $w)')"; t $w no "update groups set servers='{Altair,Cosmos}'"; done
t 1 no "select set_group('$A','$(u 7)',true)"; t 1 no "select save_group(null,'altair guild','{Altair}')"; t 1 no "select save_group(null,'X','{}')"; t 1 no "select save_group(null,'X','{Beta}')"; t 1 no "select save_group(null,' ','{Altair}')"
t 3 "Cosmos guild" "select string_agg(name,',') from groups"; t 3 1 "select count(*) from group_members"; t 3 1 "select count(*) from members"; t 6 7 "select count(*) from members"; t 5 0 "select count(*) from groups"; t 7 0 "select count(*) from groups"
# changes count at once
t 1 ok "select set_group('$A','$(u 3)',true)"; t 3 "Altair,Any,Cosmos,None" "select string_agg(distinct server,',' order by server) from records"
t 1 ok "select save_group('$C','Cosmos crew','{Altair}')"; t 6 "Altair,Any" "select string_agg(distinct server,',' order by server) from records"; t 1 ok "select drop_group('$C')"; t 6 0 "select count(*) from records"
t 2 ok "select set_role('$(u 3)','removed')"; t 3 0 "select count(*) from records"; t 2 ok "select set_role('$(u 3)','member')"; t 3 0 "select count(*) from records"
echo "passed $pass, failed $bad"; [ $bad = 0 ]
