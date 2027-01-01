// Guild tag changes noticed in what people paste, and the list of them on the Name changes tab.
//   node test/nameflags.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 1 owner, 2 officer, 3 and 4 members, in a group for both servers)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DAY=864e5,NOW=Date.now();
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const until=async f=>{for(let i=0;i<80;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const rec=(coll,id,d)=>sql(`insert into records(coll,id,data) values('${coll}','${id}','${JSON.stringify(d)}') on conflict(coll,id) do update set data=excluded.data`);
const flags=()=>sql("select string_agg(id||' '||(data->>'from')||'>'||(data->>'to')||coalesce(' no='||(data->>'no'),'')||' '||server,', ' order by id collate \"C\") from records where coll='nameflag' and data->>'from'<>data->>'to'");
const rank=(srv,l)=>`Server: ${srv}\nRank\tPlayer\tLevel\n`+l.map((n,i)=>`${i+1}\t${n}\t${(40-i).toFixed(2)}\n`).join('');
(async()=>{sql("update categories set sleep=true");const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),all=[];
const open=async(i,w=1280)=>{const c=await br.newContext({viewport:{width:w,height:900}}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];all.push(p);p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(NOW/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html');await up(p);return p};
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
const paste=async(p,t)=>{await p.evaluate(t=>{const e=document.getElementById('gpaste');e.value=t;e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}))},t);await p.waitForTimeout(900)};
sql("delete from records; delete from private_records");
for(let i=1;i<5;i++)sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Player ${i}"},"Altair":{"me":"Alt ${i}"}}}'),('${u(i)}','doc','techasked','{}')`);
// what the guild knows: Ann, Bob and Cy in OLD, Dee and Eve in KEEP, Fay without a tag. Ann of Altair is someone else
const old=NOW-3*DAY,m=Object.fromEntries(['[OLD] Ann','[OLD] Bob','[OLD] Cy','[KEEP] Dee','[KEEP] Eve','Fay'].map((n,i)=>[n.replace(/\[.*\] /,'').toLowerCase(),[n,30+i,old,null,old]]));
rec('tflv','Cosmos|x',{srv:'Cosmos',m});rec('tflv','Altair|x',{srv:'Altair',m:{ann:['[ALT] Ann',30,old,null,old]}});
// a plain member pastes the ranking: a whole guild has a new tag, Dee moved, Eve lost the tag, Fay gained one
const M=await open(3);await paste(M,rank('Cosmos',['[NEW] Ann','[NEW] Bob','[NEW] Cy','[NEW] Dee','Eve','[KEEP] Fay']));
await until(()=>flags()==='Cosmos|ann OLD>NEW Cosmos, Cosmos|bob OLD>NEW Cosmos, Cosmos|cy OLD>NEW Cosmos, Cosmos|dee KEEP>NEW Cosmos');console.log('ok  tag changes are noticed, on their own server; a missing or first tag is not one');
await paste(M,rank('Cosmos',['[NEW] Ann','[NEW] Bob','[NEW] Cy','[NEW] Dee']));assert.equal(flags().split(', ').length,4);
// the same through a galaxy page and battle ticker rows. Old rows are history
const tick=l=>M.evaluate(l=>claude.use('db').then(d=>d.doc('data/users/x/lists/days/'+l[0]).set({ev:l[1]})),l);
await tick(['2026-01-01',[[NOW-9*DAY,'[ANCIENT] Ann','t1',5,5,'[ANCIENT] Bob',1]]]);assert(!/ANCIENT/.test(flags()));
await tick(['2026-01-02',[[Date.now(),'[KEEP] Dee','t2',5,5,'[TWO] Fay',1]]]);await until(()=>/fay KEEP>TWO/.test(flags()));assert(!/dee/.test(flags()),'a tag that went back leaves nothing: '+flags());
await M.evaluate(()=>claude.use('db').then(d=>d.doc('data/users/x/lists/tfgals/Cosmos-C01').set({v:1,srv:'Cosmos',gal:'C01',G:{b:{at:Date.now(),l:[['C01:01:01:01','Base','[THREE] Fay','',50]]}}})));await until(()=>/fay TWO>THREE/.test(flags()));
console.log('ok  galaxy pages and the ticker count too, old battles don\u2019t, and a tag that goes back is dropped');
assert.equal(await M.evaluate(()=>GUILD.flagCount()),0);
// an officer looks
for(const w of [1280,390]){const O=await open(2,w);await O.evaluate(()=>{location.hash='names'});const box=O.locator('#nf-box');await box.getByText('[OLD] to [NEW]').waitFor();
  assert.match(await box.innerText(),/3 players on Cosmos, first seen .*Ann, Bob, Cy\. Nobody has been seen with \[OLD\] since\./);assert.equal(await O.evaluate(()=>GUILD.flagCount()),1);
  await box.locator('summary').click();await box.getByText('[TWO] to [THREE]').waitFor();assert(await O.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await O.screenshot({path:`${shots}/tag-changes-${w}.png`,fullPage:true});
  // say no, change your mind, and clear the small ones
  await box.getByRole('button',{name:'Not a rename, [OLD] to [NEW] on Cosmos'}).click();await box.getByText('is marked as not a rename').waitFor();await until(()=>/ann OLD>NEW no=1/.test(flags()));await until(async()=>await box.getByText('3 players').count()===0);
  await box.getByRole('button',{name:'Undo'}).click();await box.getByText('3 players').waitFor();await until(()=>/ann OLD>NEW no=0/.test(flags()));
  if(w===390){await box.getByRole('button',{name:'Clear these'}).click();await until(()=>/fay TWO>THREE no=1/.test(flags()));await until(async()=>await box.locator('summary').count()===0);
    await box.getByRole('button',{name:'Guild renamed, [OLD] to [NEW] on Cosmos'}).click();await until(()=>sql("select count(*) from records where coll='rename' and data->>'from'='OLD' and data->>'to'='NEW'")==='1');
    await until(async()=>await box.getByText('3 players').count()===0);assert.equal(await O.evaluate(()=>AEN.canon('[OLD] Ann')+GUILD.flagCount()),'[NEW] Ann0');
    // deleting the name change brings the question back
    await O.locator('#nm-list [data-del]').click();await box.getByText('3 players').waitFor()}}
console.log('ok  an officer can confirm, dismiss, undo and clear them');
// someone who sees Altair only gets none of it
sql(`create table if not exists gm_was as select * from group_members; delete from group_members where user_id='${u(4)}'; insert into groups(name,servers) values('Only Altair','{Altair}') on conflict do nothing; insert into group_members(group_id,user_id) select id,'${u(4)}' from groups where name='Only Altair'`);
try{const A=await open(4);assert.equal(await A.evaluate(()=>GUILD.tagFlags().length),0);await A.evaluate(()=>{location.hash='names'});await A.waitForTimeout(300);assert(await A.locator('#tab-names').isHidden())}
finally{sql(`delete from group_members where user_id='${u(4)}'; insert into group_members select * from gm_was where user_id='${u(4)}'; drop table gm_was; delete from groups where name='Only Altair'`)}
for(const p of all)assert.deepEqual(p.errs,[]);sql("delete from records; delete from private_records");
console.log('nameflags passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
