#!/bin/bash
# Categories and their permissions, and the move from release 1.22.  test/categories.sh <setup.sql as it was in release 1.22> [another release's script] [before|after]
# Makes its own database, guildcats, so runs with different last words can go side by side. Each line: who, expected (ok / no / exact value), SQL.
# 1 owner, 2 officer, 3 member, 4 member, 5 waiting, 6 admin, 7 password account, member, 8 removed. All but 5 and 8 are in the Cosmos group; 2 and 4 also in Altair.
export PGOPTIONS="-c client_min_messages=warning"; DB=guildcats$3; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
is(){ out=$($P -c "$1" 2>&1); check "$2" $? "$out" "$1"; }
psql -qAtX -d postgres -c "drop database if exists $DB" -c "create database $DB"
sed '/^create role/d' test/fake-supabase.sql | $P -f - && $P -f "$1" >/dev/null || exit 1
$P <<S
insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,6) n;
insert into auth.users(id,raw_user_meta_data) values('$(u 8)','{"full_name":"P8"}');
insert into auth.users(id,email,encrypted_password,raw_app_meta_data) values('$(u 7)','p7x@guild-ae.invalid','x','{"provider":"email"}');
update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' when 'P6' then 'admin' when 'P5' then 'pending' when 'P8' then 'removed' else 'member' end;
insert into groups(name,servers) values('C','{Cosmos}'),('A','{Altair}');
insert into group_members select g.id,m.user_id from groups g, members m where m.role in ('member','admin','officer') and (g.name='C' or m.name in ('P2','P4'));
insert into records(coll,id,data) values('tech','Cosmos|vega','{"srv":"Cosmos"}'),('tech','Altair|cedar','{"srv":"Altair"}');
update records set data=data||'{"n":2}';
insert into private_records(user_id,coll,id,data) select user_id,'doc',x,'{"mine":1}' from members, unnest(array['invasion','targets']) x where role<>'pending';
S
[ "$3" = before ] && { $P -f "${FAKE_PUSH:-test/fake-push.sql}" && sed '/^create extension/d' "$2" | $P -f - >/dev/null; check ok $? "" "$2 first"; }
all="select md5(string_agg(coll||id||data::text||updated_at::text,'' order by coll,id)) from records"; was=$($P -c "$all")
out=$($P -f db/release-1.23.sql 2>&1); check "Admin|1|tools, invasion, members, names, delete
Member|3|tools, invasion
Officer|1|tools, invasion, members, names, delete, approve
Owner|1|everything" $? "$out" "release-1.23.sql"
$P -f db/release-1.23.sql >/dev/null 2>&1; check ok $? "" "second run"
[ "$3" = after ] && { $P -f "${FAKE_PUSH:-test/fake-push.sql}" && sed '/^create extension/d' "$2" | $P -f - >/dev/null; check ok $? "" "$2 after"; }
is "$all" "$was"; is "select count(*) from backup.members_before_release_1_23" 8
R="insert into records(coll,id,data) values"; N="'{\"srv\":\"Cosmos\",\"kind\":\"player\"}'"
# nobody gains or loses anything on the day it goes in
for w in 1 2 4; do t $w 2 "select count(*) from records"; done; for w in 3 6 7; do t $w 1 "select count(*) from records"; done; for w in 5 8; do t $w 0 "select count(*) from records"; done
for w in 1 2 6; do t $w 8 "select count(*) from members"; done; for w in 3 5 8; do t $w 1 "select count(*) from members"; done
for w in 1 2; do t $w 2 "select count(*) from record_history"; done; t 6 1 "select count(*) from record_history"; t 3 0 "select count(*) from record_history"
t 6 ok "$R('rename','Cosmos|a',$N)"; t 3 no "$R('rename','Cosmos|b',$N)"; t 3 no "update records set deleted=true where id='Cosmos|vega'"; t 6 ok "update records set deleted=true where id='Cosmos|vega'"; t 6 ok "update records set deleted=false where id='Cosmos|vega'"
t 3 2 "select count(*) from private_records"; t 5 0 "select count(*) from private_records"
t 2 ok "select set_role('$(u 5)','member')"; t 2 ok "select set_role('$(u 5)','removed')"; t 2 ok "select set_role('$(u 8)','member')"; t 2 ok "select set_role('$(u 8)','removed')"
t 2 no "select set_role('$(u 6)','removed')"; t 2 no "select set_role('$(u 3)','admin')"; t 2 no "select set_role('$(u 8)','admin')"; t 6 no "select set_role('$(u 3)','removed')"; t 3 no "select set_role('$(u 5)','member')"
t 2 no "select set_role('$(u 1)','removed')"; t 1 no "select set_role('$(u 1)','member')"; for x in owner pending nothing; do t 1 no "select set_role('$(u 3)','$x')"; done; t 1 no "select set_role('$(u 3)',null)"
t 2 no "select reset_password('$(u 7)')"; t 1 ok "select reset_password('$(u 7)')"; t 2 no "select set_group((select id from groups where name='A'),'$(u 3)',true)"
# only the owner makes categories
new(){ $P 2>&1 <<< "set role authenticated; set request.uid='$(u 1)'; select save_category(null,'$1','{$2}')"; }
for w in 2 3 6; do t $w no "select save_category(null,'Mine','{tools}')"; t $w no "select save_category('member','Member','{tools,assign}')"; t $w no "select drop_category('member')"; t $w no "insert into categories(name,perms) values('x','{tools}')"; t $w no "update categories set perms='{tools}'"; t $w no "update members set category='officer'"; done
t 1 no "select save_category(null,'X','{fly}')"; t 1 no "select save_category(null,'X','{}')"; t 1 no "select save_category(null,'X',null)"; t 1 no "select save_category(null,' ','{tools}')"; t 1 no "select save_category(null,'MEMBER','{tools}')"; t 1 no "select save_category(null,'owner','{tools}')"; t 1 no "select save_category('none','X','{tools}')"; t 1 no "select drop_category('officer')"
# the Invasion report by itself
I=$(new 'Invasion only' invasion); t 1 ok "select set_role('$(u 3)','$I')"
t 3 0 "select count(*) from records"; t 3 0 "select count(*) from record_history"; t 3 no "$R('tech','Cosmos|x','{\"srv\":\"Cosmos\"}')"; t 3 "" "update records set data='{\"srv\":\"Cosmos\"}' where id='Cosmos|vega' returning id"; t 3 1 "select count(*) from members"; t 3 "Invasion only" "select string_agg(name,',') from categories"
t 3 ok "update private_records set data='{\"mine\":2}' where id='invasion'"; t 3 2 "select data->>'mine' from private_records where id='invasion'"; is "select role from members where name='P3'" member
t 3 "t|f" "select can('invasion'),can('tools')"; t 1 no "select drop_category('$I')"
# and everything but the Invasion report. What was saved comes back with the permission.
T=$(new 'No invasion' tools); t 1 ok "select set_role('$(u 3)','$T')"; t 3 1 "select count(*) from records where coll='tech'"; t 3 targets "select string_agg(id,',') from private_records"; t 3 no "insert into private_records(coll,id) values('doc2','invasion')"; t 3 "" "delete from private_records where id='invasion' returning id"
t 1 ok "select save_category('$T','No invasion','{tools,invasion}')"; t 3 2 "select data->>'mine' from private_records where id='invasion'"
# each permission alone, with what it needs
a(){ C=$(new "$1" "$2"); t 1 ok "select set_role('$(u 3)','$C')"; is "select array_to_string(perms,',') from categories where id='$C'" "$3"; }
a names names names,tools; t 3 ok "$R('rename','Cosmos|c',$N)"; t 3 1 "select count(*) from members"; t 3 no "update records set deleted=true where id='Cosmos|a'"
a delete delete delete,tools; t 3 ok "update records set deleted=true where id='Cosmos|vega'"; t 3 no "$R('rename','Cosmos|d',$N)"; t 3 no "update records set deleted=true where id='Cosmos|a'"
a members members members; t 3 8 "select count(*) from members"; t 3 0 "select count(*) from records"; t 3 no "select set_role('$(u 5)','member')"
a approve approve,tools,invasion approve,invasion,members,tools; t 3 ok "select set_role('$(u 5)','$I')"; t 3 no "select set_role('$(u 5)','member')"; t 3 ok "select set_role('$(u 5)','removed')"; t 3 no "select set_role('$(u 5)','admin')"; t 3 no "select set_role('$(u 6)','removed')"; t 3 no "select set_role('$(u 2)','removed')"
a approve2 approve approve,members; t 3 no "select set_role('$(u 5)','member')"; t 3 no "select set_role('$(u 5)','$I')"; t 3 ok "select set_role('$(u 5)','removed')"
a assign assign,tools,invasion,names assign,invasion,members,names,tools; t 3 ok "select set_role('$(u 4)','$I')"; t 3 ok "select set_role('$(u 4)','member')"; t 3 no "select set_role('$(u 4)','$C')"; t 3 no "select set_role('$(u 4)','officer')"; t 3 no "select set_role('$(u 4)','removed')"; t 3 no "select set_role('$(u 5)','member')"; t 3 no "select set_role('$(u 6)','member')"; t 3 no "select set_role('$(u 3)','officer')"
a reset reset,tools,invasion invasion,members,reset,tools; t 3 ok "select reset_password('$(u 7)')"; t 3 no "select reset_password('$(u 2)')"; $P -c "insert into group_members select id,'$(u 7)' from groups where name='A'"; t 3 no "select reset_password('$(u 7)')"
$P -c "update members set role='officer' where user_id='$(u 7)'"; t 3 no "select reset_password('$(u 7)')"; $P -c "update members set role='member' where user_id='$(u 7)'"
a groups groups groups,members; G(){ $P -c "select id from groups where name='$1'"; }
t 3 ok "select set_group('$(G C)','$(u 4)',false)"; t 3 ok "select set_group('$(G C)','$(u 4)',true)"; t 3 no "select set_group('$(G A)','$(u 3)',true)"; t 3 no "select save_group('$(G C)','C','{Cosmos,Altair}')"; t 3 no "select save_group('$(G A)','A','{Cosmos}')"; t 3 no "select save_group(null,'B','{Altair}')"; t 3 no "select drop_group('$(G A)')"; t 3 ok "select save_group(null,'B','{Cosmos}')"; t 3 ok "select drop_group('$(G B)')"; t 3 no "select check_group(null,'{}')"
# a change to a category counts at once, for the three that were there before too; someone removed keeps nothing
t 1 ok "select save_category('member','Pilots','{invasion}')"; t 4 0 "select count(*) from records"; t 1 ok "select save_category('member','Member','{tools,invasion}')"; t 4 2 "select count(*) from records where coll='tech'"
t 1 ok "select set_role('$(u 3)','removed')"; t 3 f "select can('members')"; is "select category is null from members where name='P3'" t; t 1 ok "select drop_category('$C')"
for f in "perms_of('$(u 2)')" "outranks('{tools}')" "group_servers('$(u 2)')"; do t 4 no "select $f"; done; for x in members groups group_members records private_records; do t 2 no "select 1 from backup.${x}_before_release_1_23"; done
[ -n "$3" ] && { t 1 ok "select set_role('$(u 3)','$I')"; t 3 ok "select save_alerts('[]')"; t 5 no "select save_alerts('[]')"; }
echo "passed $pass, failed $bad"; [ $bad = 0 ]
