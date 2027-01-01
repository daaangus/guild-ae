// The guild box on the Settings page: filled in from pasted pages, set by hand, and back again.
//   node test/guild.js <chrome>    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),lit=v=>"'"+JSON.stringify(v).replace(/'/g,"''")+"'",doc=(i,id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','${id}',${lit(d)}) on conflict(user_id,coll,id) do update set data=excluded.data`);
const typed=(i,s)=>JSON.parse(sql(`select data from private_records where id='myguild-${s}' and user_id='${u(i)}'`)||'null'),until=async f=>{for(let i=0;i<80;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const lv=(who,at)=>sql(`delete from records where id='Cosmos|guildtest'`)+sql(`insert into records(coll,id,data,added_by,updated_by) values('tflv','Cosmos|guildtest',${lit({srv:'Cosmos',m:{orion:[who,20,at,900,at]}})},'${u(2)}','${u(2)}')`);
(async()=>{fs.rmSync(DOWN,{force:true});fs.mkdirSync('/tmp/shots',{recursive:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),now=Date.now(),D=864e5;
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b')&&window.GUILD.guild);
for(const [w,i] of [[1280,3],[390,4],[320,4]]){
  sql(`delete from private_records where user_id='${u(i)}'`);lv('[ABC] Orion',now-2*D);doc(i,'techasked',{at:1});
  // Altair's tag is known only from the member's own base, which is in no shared item
  doc(i,'targets',{servers:{Cosmos:{me:'Orion'},Altair:{me:'Vega',bi:{'A10:20:30:40':{owner:'[OAK] Vega',at:now-3*D,fl:[]}}}}});
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  const exp=Math.floor(now/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  await p.goto('http://localhost:8123/tools.html#account');await up(p);await p.evaluate(()=>{location.hash='account'});
  const card=s=>p.locator(`.mt-srv[data-s=${s}] .mt-guild`),box=s=>card(s).locator('input'),go=s=>card(s).locator('[type=submit]'),auto=s=>card(s).getByRole('button',{name:'Fill in automatically'}),C='Cosmos',A='Altair';
  await box(C).waitFor();assert.deepEqual([await box(C).inputValue(),await box(A).inputValue()],['ABC','OAK']);await card(C).getByText('Filled in from pasted pages').waitFor();assert(await go(C).isDisabled());assert.equal(await auto(C).count(),0);assert.equal(typed(i,C),null);
  await p.screenshot({path:`/tmp/shots/guild-${w}.png`,fullPage:true});
  // typed wins, brackets are taken off, and it stays through a reload and a newer paste
  await box(C).fill(' [XYZ] ');await go(C).click();await until(()=>(typed(i,C)||{}).g==='XYZ');await p.getByText('Your guild on Cosmos is now XYZ.').waitFor();await card(C).getByText('Pasted pages last showed you in ABC').waitFor();assert.equal(await box(A).inputValue(),'OAK');
  await p.screenshot({path:`/tmp/shots/guild-typed-${w}.png`,fullPage:true});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  lv('[NEW] Orion',now-D);await p.reload();await up(p);await box(C).waitFor();assert.equal(await box(C).inputValue(),'XYZ');await card(C).getByText('last showed you in NEW').waitFor();
  // back to automatic takes the newest tag; it is private to the member
  await auto(C).click();assert.equal(await box(C).inputValue(),'NEW');await until(()=>JSON.stringify(typed(i,C))==='{}');assert.equal(sql("select count(*) from records where data::text like '%XYZ%'"),'0');
  // emptied means no guild, and stays that way
  await box(C).fill('');await go(C).click();await until(()=>(typed(i,C)||{}).g==='');await p.reload();await up(p);await box(C).waitFor();assert.equal(await box(C).inputValue(),'');await card(C).getByText('Set by you to no guild').waitFor();await auto(C).click();
  // a guildmate's newer page updates the open box, unless something is being typed there
  const poll=()=>p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));lv('[LIVE] Orion',now-D/2);await p.locator('#mt-guild-Cosmos').blur();await poll();await until(async()=>await box(C).inputValue()==='LIVE');
  await box(C).fill('Dra');lv('[LATE] Orion',now-D/4);await poll();await p.waitForTimeout(1200);assert.equal(await box(C).inputValue(),'Dra');
  // a typed tag not saved yet lives through saving a player name; an account that is removed takes its typed guild along
  await box(A).fill('ELM');await go(A).click();await until(()=>(typed(i,A)||{}).g==='ELM');
  await box(C).fill('Draft');const nm=p.locator('.mt-srv[data-s=Altair] form:not(.mt-tech,.mt-guild)');await nm.locator('input').fill('');await Promise.all([p.waitForNavigation(),nm.locator('button').click()]);await up(p);await box(C).waitFor();
  assert.equal(await box(C).inputValue(),'Draft');assert(!await go(C).isDisabled());assert.equal(await card(A).count(),0);assert.deepEqual(typed(i,A),{});assert.equal(typed(i,C).g,undefined);
  // a guild renamed on the Name changes tab shows its new tag
  assert.equal(await p.evaluate(()=>{const f=AEN.tag;AEN.tag=t=>t==='LATE'?'FRESH':f(t);const g=GUILD.guild('Cosmos').g;AEN.tag=f;return g}),'FRESH');
  // offline: it says so, and the tag gets there later
  fs.writeFileSync(DOWN,'');await go(C).click();await p.locator('.mt-srv').getByText('It keeps trying').waitFor();fs.rmSync(DOWN);await p.evaluate(()=>dispatchEvent(new Event('online')));await until(()=>(typed(i,C)||{}).g==='Draft');
  // a name nobody has pasted: empty, and typing works
  const cn=p.locator('.mt-srv[data-s=Cosmos] form:not(.mt-tech,.mt-guild)');await auto(C).click();await cn.locator('input').fill('Nobody Here');await Promise.all([p.waitForNavigation(),cn.locator('button').click()]);await up(p);await box(C).waitFor();assert.equal(await box(C).inputValue(),'');await card(C).getByText('No pasted page shows your name').waitFor();
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
sql(`delete from records where id='Cosmos|guildtest'`);for(const i of [3,4])sql(`delete from private_records where user_id='${u(i)}'`);
console.log('guild passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/guild.js:\d+/)||[])[0]);process.exit(1)});
