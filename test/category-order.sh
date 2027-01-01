#!/bin/bash
# The order of the categories.  test/category-order.sh <setup.sql as it was in release 1.26>     Makes its own database, guildorder. 1 is the owner, 2 an officer, 3 a member.
export PGOPTIONS="-c client_min_messages=warning"; DB=guildorder; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
for S in "$1" db/setup.sql; do
  psql -qAtX -d postgres -c "drop database if exists $DB" -c "create database $DB"; sed '/^create role/d' test/fake-supabase.sql | $P -f - && $P -f "$S" >/dev/null || exit 1
  $P -c "insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,3) n" -c "update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' else 'member' end"
  was=$($P -c "select string_agg(id||name||perms::text||sleep,',' order by id) from categories")
  for n in 1 2; do out=$($P -f db/release-1.31.sql 2>&1); check "Admin|not moved yet
Member|not moved yet
Officer|not moved yet" $? "$out" "release-1.31.sql, run $n"; done
  [ "$was" = "$($P -c "select string_agg(id||name||perms::text||sleep,',' order by id) from categories")" ]; check ok $? "" "nothing else changed"
  L="select string_agg(name,',' order by pos,name) from categories"
  t 1 ok "select order_categories('{member,officer,admin}')"; t 1 "Member,Officer,Admin" "$L"; t 2 "Member,Officer,Admin" "$L"
  for w in 2 3; do t $w no "select order_categories('{admin,officer,member}')"; t $w no "update categories set pos=1"; done; t 1 no "update categories set pos=1"; t 2 no "select sleep from categories"
  t 1 ok "select save_category(null,'Allies','{tools}')"; t 1 "Member,Officer,Admin,Allies" "$L"; t 1 ok "select save_category('admin','Admin','{tools,invasion,members,names,delete}')"; t 1 "Member,Officer,Admin,Allies" "$L"
  $P -f db/release-1.31.sql >/dev/null; check ok $? "" "run again"; t 1 "Member,Officer,Admin,Allies" "$L"
  t 2 no "select 1 from backup.categories_before_release_1_31"
done
echo "passed $pass, failed $bad"; [ $bad = 0 ]
