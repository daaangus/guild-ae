#!/bin/bash
# The patch notes permission.  test/notes.sh <setup.sql as it was in release 1.33>     Makes its own database, guildnotes.
# 1 owner, 2 in a category that can assign and reset (no notes), 3 member, 4 password account, member, 5 officer
export PGOPTIONS="-c client_min_messages=warning"; DB=guildnotes; P="psql -qAtX -v ON_ERROR_STOP=1 -d $DB"; pass=0; bad=0; cd "$(dirname "$0")/.."
u(){ echo "00000000-0000-0000-0000-00000000000$1"; }
check(){ case "$1" in ok) [ $2 = 0 ];; no) [ $2 != 0 ];; *) [ "$1" = "$3" ];; esac && pass=$((pass+1)) || { bad=$((bad+1)); echo "FAIL want=$1 got=$3 :: $4"; }; }
t(){ out=$($P 2>&1 <<< "set role authenticated; set request.uid='$(u $1)'; $3"); check "$2" $? "$out" "[$1] $3"; }
for S in "$1" db/setup.sql; do
  psql -qAtX -d postgres -c "drop database if exists $DB" -c "create database $DB"; sed '/^create role/d' test/fake-supabase.sql | $P -f - && $P -f "$S" >/dev/null || exit 1
  $P -c "insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from unnest(array[1,2,3,5]) n" \
     -c "insert into auth.users(id,email,encrypted_password,raw_app_meta_data) values('$(u 4)','p4x@guild-ae.invalid','x','{\"provider\":\"email\"}')" \
     -c "insert into categories(id,name,perms) values('lead','Lead','{tools,invasion,members,assign,reset}')" \
     -c "update members set role=case right(user_id::text,1) when '1' then 'owner' when '5' then 'officer' else 'member' end, category=case right(user_id::text,1) when '2' then 'lead' end"
  A="select string_agg(id||name||perms::text||sleep||coalesce(pos,0),',' order by id) from categories"; M="select string_agg(m::text,',' order by user_id) from members m"; was=$($P -c "$A" -c "$M")
  [ "$S" = "$1" ] && t 1 no "select save_category('member','Member','{tools,invasion,notes}')"
  for n in 1 2; do out=$($P -f db/release-1.34.sql 2>&1); check "Admin|no
Lead|no
Member|no
Officer|no" $? "$out" "release-1.34.sql, run $n"; done
  [ "$was" = "$($P -c "$A" -c "$M")" ]; check ok $? "" "nothing else changed"
  t 1 t "select can('notes')"; t 3 f "select can('notes')"; t 3 no "select save_category('member','Member','{tools,notes}')"
  t 1 ok "select save_category('member','Member','{tools,invasion,notes}')"; t 3 t "select can('notes')"; t 2 f "select can('notes')"; t 1 no "select save_category('member','Member','{tools,nonsense}')"
  t 1 ok "select save_category(null,'Readers','{notes}')"
  # members having it takes nothing from someone who doesn't: they can still change their category and reset their password
  t 2 ok "select set_role('$(u 3)',(select id from categories where name='Readers'))"; t 2 ok "select set_role('$(u 3)','member')"; t 2 ok "select reset_password('$(u 4)')"
  # and having it gives nobody more: the same permissions plus the notes are still a tie, with sleep data still the owner's alone
  t 1 ok "select save_category('lead','Lead','{tools,invasion,members,assign,reset,notes}')"; $P -c "insert into categories(id,name,perms) values('lead2','Lead 2','{tools,invasion,members,assign,reset}')"
  t 2 no "select set_role('$(u 3)','lead2')"; t 2 no "select set_role('$(u 3)','officer')"; t 2 no "select set_role('$(u 5)','member')"
  t 1 ok "select save_category('member','Member','{tools,invasion,notes,sleep}')"; t 3 t "select can('sleep') and can('notes')"; t 2 no "select set_role('$(u 3)','admin')"; t 2 no "select reset_password('$(u 4)')"
  $P -f db/release-1.34.sql >/dev/null; check ok $? "" "run again"; t 3 t "select can('notes')"; t 2 no "select 1 from backup.categories_before_release_1_34"
done
echo "passed $pass, failed $bad"; [ $bad = 0 ]
