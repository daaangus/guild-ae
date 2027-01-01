// Two members use the tools at the same time, against the local test database.
//   node test/two-members.js <chrome>    (test/fake-server.js must be running, with empty data tables)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const report=(w,a,d,units='Fighters\t200\t140\t2.8\t2.6\t0\nCruiser\t20\t17\t33.6\t31.2\t2.6',du='Heavy Cruiser\t10\t4\t76.8\t62.4\t5.2')=>`Battle Report\nLocation: C38:45:82:10\nDate: ${w}\nAttack Force: ${a}\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\n${units}\nDefensive Force: ${d}\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\n${du}\n`;
(async()=>{sql("update categories set sleep=true");fs.rmSync(DOWN,{force:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR);
const open=async(i,w=1280)=>{const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  await p.goto('http://localhost:8123/tools.html');
  // the first visit asks for a player name, and won't open the tools without one
  await p.waitForSelector('#gname');await p.click('#gname button[type=submit]');assert(await p.getByText('Fill in your player name on Cosmos').isVisible());assert(!await p.evaluate(()=>window.AEN));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:`/tmp/shots/name-${w}.png`});
  const R=n=>p.locator('.names-row').nth(n);assert.deepEqual(await R(0).locator('option').allTextContents(),['Cosmos','Altair']);
  // the plus adds the other server, a server can't be picked twice, and a line can be removed
  await p.click('.names-add');assert.equal(await R(1).locator('select').inputValue(),'Altair');assert(!await p.isVisible('.names-add'));assert(await R(1).locator('option').first().isDisabled());
  await R(0).locator('input').fill('x');await p.click('#gname button[type=submit]');assert(await p.getByText('or remove that line').isVisible());await p.screenshot({path:`/tmp/shots/name2-${w}.png`});
  if(i!==4){await R(1).locator('button').click();assert(await p.isVisible('.names-add'))}else await R(1).locator('input').fill('[ABC] Second Name');
  if(i===3){fs.writeFileSync(DOWN,'');await p.click('#gname button[type=submit]');await p.getByText('wasn\u2019t saved').waitFor();fs.rmSync(DOWN)}
  await R(0).locator('input').fill('[ABC] Member '+i);await p.click('#gname button[type=submit]');await p.click('#gtech button[type=button]');await up(p);if(i===4)assert.deepEqual(await p.evaluate(()=>GUILD.names()),{Cosmos:'Member 4',Altair:'Second Name'});return p};
const paste=async(p,tab,sel,text)=>{await p.evaluate(([tab,sel,text])=>{location.hash=tab;const e=document.querySelector(sel);e.value=text;e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true}))},[tab,sel,text]);await p.waitForTimeout(100)};
const settle=p=>p.waitForTimeout(2200),again=async p=>{await settle(p);await p.reload();await up(p);await p.waitForTimeout(300)};
const tech=async p=>{await p.evaluate(()=>{location.hash='tech-reader'});await p.waitForTimeout(200);return p.textContent('#tab-tech')};
const A=await open(3),B=await open(4,390);
// different reports at the same moment, plus a report naming the same player on both sides
await Promise.all([paste(A,'tech-reader','#tech-rep',report('2026-12-27 18:22:01','[ABC] Only From A','[XYZ] Shared Target')),
  paste(B,'tech-reader','#tech-rep',report('2026-12-28 10:00:00','[ABC] Only From B','[XYZ] Shared Target','Fighters\t10\t1\t3\t2.6\t0','Photon Turrets\t5\t1\t132\t112\t8.4'))]);
await Promise.all([settle(A),settle(B)]);await Promise.all([again(A),again(B)]);
for(const p of [A,B]){const t=await tech(p);for(const n of ['Only From A','Only From B','Shared Target'])assert(t.includes(n),'missing '+n)}
const T=JSON.parse(sql("select data from records where coll='tech' and id like '%shared target'"));assert(Object.values(T.t).some(x=>x.w.startsWith('2026-12-27'))&&Object.values(T.t).some(x=>x.w.startsWith('2026-12-28')),'one report replaced the other');
assert.equal(sql("select count(*) from records where coll='battlereports'"),'2');assert.equal(sql("select count(*) from records where coll='techcheck' and id like '%'"),'4');
console.log('ok  tech reports from two members at once are all kept, and both see them');
// private: a timer, an attack plan, own empire page and own base page
await A.evaluate(()=>{location.hash='events'});await A.waitForTimeout(200);
await A.evaluate(()=>{const v=(i,x)=>{document.getElementById(i).value=x};v('ev-manN','SECRET timer');v('ev-manT','5:30:00');document.getElementById('ev-manN').form.requestSubmit()});await settle(A);
await A.evaluate(async()=>{const d=await claude.use('db'),r=d.doc('data/users/x/events');const v=(await r.get()).data()||{servers:{}};v.servers.Cosmos=v.servers.Cosmos||{};
  Object.assign(v.servers.Cosmos,{plans:[{id:'p1',name:'SECRET plan',target:'C38:11:11:11',rows:[]}],emp:{raw:'SECRET home\tC38:22:22:22\t100',at:Date.now()},bonus:{'C38:33:33:33':{jg:'5',wh:'',lc:''}}});await r.set(v);
  const t=d.doc('data/users/x/targets'),w=(await t.get()).data()||{servers:{}};w.servers.Cosmos=w.servers.Cosmos||{};Object.assign(w.servers.Cosmos,{mark:{'C38:44:44:44':'SECRET'},bi:{'C38:22:22:22':{at:Date.now(),name:'SECRET base',owner:'Me'},'C38:44:44:44':{at:Date.now(),name:'Enemy base',owner:'Foe'}}});await t.set(w)});
await A.reload();await up(A);await settle(A);
assert.equal(sql("select count(*) from records where data::text like '%SECRET%' or data::text like '%C38:22:22:22%'"),'0');assert.notEqual(sql("select count(*) from private_records where data::text like '%SECRET%'"),'0');
await again(B);const seen=await B.evaluate(()=>JSON.stringify(localStorage)+document.body.textContent);assert(!seen.includes('SECRET'),'B can see something private');
assert(seen.includes('Enemy base'));assert(seen.includes('C38:33:33:33'));
console.log('ok  timers, plans, own Empire and base pages stay private; enemy bases and jump gates are shared');
// rankings and galaxies pasted together
const rank=l=>'Rank\tPlayer\tLevel\n'+l.map((n,i)=>`${i+1}\t${n}\t${30-i}.50`).join('\n');
await Promise.all([paste(A,'target-finder','#tf-in',rank(['[ABC] Rank One','[ABC] Rank Two'])),paste(B,'target-finder','#tf-in',rank(['[XYZ] Rank Three','[XYZ] Rank Four']))]);
await Promise.all([again(A),again(B)]);
for(const p of [A,B]){const m=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('ae-targets-1')).servers.Cosmos.lv.m).length);assert.equal(m,4,'rankings lost: '+m)}
await A.evaluate(()=>claude.use('db').then(d=>d.collection('data/users/x/lists/days').doc('2026-12-30').set({ev:[[1798600000000,'[ABC] X',0,5,1]]})));
await B.evaluate(()=>claude.use('db').then(d=>d.collection('data/users/x/lists/days').doc('2026-12-30').set({ev:[[1798610000000,'[ABC] Y',0,5,1]]})));
await again(A);assert.equal(await A.evaluate(()=>claude.use('db').then(d=>d.doc('data/users/x/lists/days/2026-12-30').get()).then(s=>s.data().ev.length)),2);
// a galaxy page that lists the member's own fleet: guildmates get everyone else's
const gal=await A.evaluate(async()=>{const d=await claude.use('db');await d.doc('data/users/x/lists/tfgals/Cosmos-C38').set({v:1,srv:'Cosmos',gal:'C38',G:{f:{at:Date.now(),l:[['C38:01:01:01','Mine','[ABC] Member 3',99,0,0],['C38:02:02:02','Theirs','[XYZ] Foe',55,0,0]]}}});return (await d.doc('data/users/x/lists/tfgals/Cosmos-C38').get()).data().G.f.l.length});
assert.equal(gal,2);await settle(A);const G=sql("select data from records where coll='tfgal'");assert(G.includes('Foe')&&!G.includes('Member 3'),'own fleet was shared');
assert.equal(await A.evaluate(()=>JSON.parse(localStorage['ae-targets-1']).servers.Cosmos.me),'Member 3');
console.log('ok  first visit asks for a name, and own fleets in a galaxy page are not shared');
console.log('ok  rankings and ticker days from two members are combined');
// deleting: your own yes, someone else's only for an officer
const del=(p,n)=>p.evaluate(async n=>{location.hash='tech-reader';await new Promise(r=>setTimeout(r,200));const f=()=>[...document.querySelectorAll('#tab-tech [data-del]')].find(x=>x.dataset.del===n.toLowerCase());f().click();f().click()},n);
await del(B,'Only From A');await settle(B);assert.equal(sql("select deleted from records where coll='tech' and id like '%only from a'"),'f');assert(await B.getByText('have permission to delete').count());
await del(B,'Only From B');await settle(B);assert.equal(sql("select deleted from records where coll='tech' and id like '%only from b'"),'t');
const O=await open(2);await del(O,'Only From A');await settle(O);assert.equal(sql("select deleted from records where coll='tech' and id like '%only from a'"),'t');
console.log('ok  members delete their own, officers delete anything');
// the database goes away while saving
fs.writeFileSync(DOWN,'');await paste(A,'tech-reader','#tech-rep',report('2026-12-29 10:00:00','[ABC] While Down','[XYZ] Shared Target'));await settle(A);await A.waitForTimeout(3000);
assert(await A.getByText('Not saved to the guild yet').count());fs.rmSync(DOWN);await A.reload();await up(A);await settle(A);
assert.equal(sql("select count(*) from records where coll='tech' and id like '%while down'"),'1');assert((await tech(A)).includes('While Down'));
console.log('ok  a save that fails is kept and goes through later');
// a hostile name can't run code
await paste(A,'tech-reader','#tech-rep',report('2026-12-29 11:00:00','[ABC] <img src=x onerror=window.bad=1>','[XYZ] Shared Target'));await settle(A);
sql(`insert into records(coll,id,data) values('tech','Cosmos|<img src=x onerror=window.bad=1>','{"srv":"Cosmos","key":"<img src=x onerror=window.bad=1>","name":"<img src=x onerror=window.bad=1>","t":{"Laser":{"lv":5,"w":"2026-12-29"}}}') on conflict do nothing`);
await again(B);for(const h of ['tech-reader','player-profiles','names','home','target-finder']){await B.evaluate(h=>{location.hash=h},h);await B.waitForTimeout(200);assert(!await B.evaluate(()=>window.bad||document.querySelector('img[onerror]')))}
console.log('ok  code hidden in a player name does not run');
// told about new data; signing out clears this browser
await B.evaluate(()=>claude.use('db').then(d=>d.doc('data/users/x/lists/days/2026-12-29').set({ev:[[1798500000000,'[ABC] Z',0,5,1]]})));
await A.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await A.waitForTimeout(600);assert(await A.getByText('A guildmate added new data').count());
await B.click('#acct-b');await B.getByRole('menuitem',{name:'Sign out'}).click();await B.waitForSelector('#v-login:not([hidden])');assert.equal(await B.evaluate(()=>Object.keys(localStorage).filter(k=>/^(ae-|cosmos|guild)/.test(k)).length),0);
const P=await br.newContext().then(c=>c.newPage());await P.goto('http://localhost:8123/tools.html');await P.waitForURL(x=>!x.pathname.includes('tools'));
console.log('ok  new data notice, sign out, and no way in without signing in');
for(const p of [A,B,O])assert.deepEqual(p.errs,[]);
console.log('two members passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,600),(e.stack.match(/two-members.js:\d+/)||[])[0]);process.exit(1)});
