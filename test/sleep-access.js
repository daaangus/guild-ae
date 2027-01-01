// Sleep data only for those with the permission: nobody else sees a word of it, gets any of it, or loads the code for it.
//   node test/sleep-access.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 1 owner, 2 officer, 3 and 4 members, in a group for both servers.
//   And a preview: node build/preview.js <folder>, served on port 8200)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),lit=v=>"'"+JSON.stringify(v).replace(/'/g,"''")+"'";
const WORDS=/asleep|sleep|awake|ticker|time zones\b|when they|certainty/i,OWN=['ev-sleep','mt-sleep'];
// every word on the page and in its labels and tips, hidden or not, without the member's own bedtime and wake time
const words=p=>p.evaluate(own=>{const d=document.body.cloneNode(true);for(const e of d.querySelectorAll(own.map(x=>'#'+x).join()+',script,style,#pvw'))e.remove();return d.innerText+'\n'+[...d.querySelectorAll('*')].flatMap(e=>['title','aria-label','placeholder','href','id'].map(a=>e.getAttribute(a)||'')).filter(Boolean).join('\n')},OWN);
const clean=async(p,at)=>{const t=await words(p),m=t.match(WORDS);assert(!m,at+': '+(m&&t.slice(Math.max(0,m.index-80),m.index+60)))};
const TABS=['home','player-profiles','tech-reader','target-finder','blobwatch','events','invasion','my-settings'],go=async(p,h)=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(150)};
const TICK='[SMP] Sample Vega\t-120 (2.0% of fleet)\n',GAME='[ABC] Player One vs. [DEF] Player Two losses: 0 / 840';
const paste=async(p,t)=>{await p.fill('#gpaste',t);await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(900);return p.innerText('#gpp')};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
// 1. the real page against the database rules
sql("delete from records where coll='days' or id='Cosmos|vega'; update categories set sleep=false; delete from private_records where id='targets'");
const day=864e5,now=Date.now();for(let d=1;d<=20;d++)sql(`insert into records(coll,id,data,added_by,updated_by) values('days','d${d}|x',${lit({day:new Date(now-d*day).toISOString().slice(0,10),ev:[0,2,4,6,8,10,12,14].map(h=>[Math.floor(now/day-d)*day+(h+d%2)*36e5,'[SMP] Vega',7,50+h,2])})},'${u(1)}','${u(1)}')`);
sql(`insert into records(coll,id,data,added_by,updated_by) values('tech','Cosmos|vega',${lit({srv:'Cosmos',key:'vega',name:'[SMP] Vega',t:{Laser:{lv:12,w:'2026-12-20 12:00'}}})},'${u(1)}','${u(1)}')`);
for(const i of [1,3])for(const [id,d] of [['targets',{servers:{Cosmos:{me:'Orion'}}}],['techasked',{}]])sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','${id}',${lit(d)}) on conflict(user_id,coll,id) do update set data=excluded.data`);
const open=async i=>{const c=await br.newContext({viewport:{width:1280,height:850}}),p=await c.newPage();p.errs=[];p.got=[];p.on('pageerror',e=>p.errs.push(e.stack));p.on('request',r=>p.got.push(r.url()));
  const exp=Math.floor(now/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html');await up(p);return p};
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
const again=async p=>{p.got.length=0;await p.reload();await up(p)},loaded=p=>['03.js','04.js'].filter(f=>p.got.some(x=>x.split('?')[0].endsWith('/tools/'+f))).length;
const cached=p=>p.evaluate(()=>new Promise(r=>{const q=indexedDB.open('guild-ae',1);q.onsuccess=()=>{const g=q.result.transaction('rows').objectStore('rows').getAll();g.onsuccess=()=>{q.result.close();r([g.result.filter(x=>x.coll==='days').length,g.result.length])}}}));
const m=await open(3),profile=async p=>{await go(p,'player-profiles');await p.evaluate(()=>AEPP.open(AEPP.find('Vega')));await p.waitForTimeout(200);return p.innerText('#pp-out')};
const without=async at=>{assert.equal(loaded(m),0,at);assert.equal((await cached(m))[0],0,at);assert((await cached(m))[1]>0);assert(/Laser/.test(await profile(m)));await clean(m,at);assert.equal(await m.evaluate(()=>!!(window.AETZ||window.CORE)||GUILD.can('sleep')),false);await go(m,'time-zones');assert.notEqual(await m.evaluate(()=>AEN.tab),'tz')};
await without('at first');
for(const t of [TICK,GAME]){const s=await paste(m,t);assert(/couldn\u2019t tell what that page is/.test(s),s);assert(!WORDS.test(s)&&!/Sleep/.test(s),s)}
// even a save from the browser's console goes nowhere
await m.evaluate(()=>claude.use('db').then(d=>d.collection('data/users/x/lists/days').doc('2026-12-30').set({ev:[[1,'X',0,1,1]]})));assert.equal(sql("select count(*) from records where coll='days'"),'20');
// given: everything is there after a reload, although those items are older than what this browser already had
sql("update categories set sleep=true where id='member'");await again(m);assert.equal(loaded(m),2);assert.equal((await cached(m))[0],20);assert(/Likely asleep from about/.test(await profile(m)));await go(m,'time-zones');assert.equal(await m.evaluate(()=>location.hash),'#time-zones');assert(await m.isVisible('#tab-tz'));
const s=await paste(m,GAME);assert(/Sleep Profile/.test(s),s);await m.waitForTimeout(600);assert.equal(sql("select count(*) from records where coll='days'"),'21');
// taken away: gone after a reload, also from this browser
sql("update categories set sleep=false where id='member'");await again(m);await without('taken away');assert.deepEqual(m.errs,[]);
// the owner has it, and ticks it for a category on the Categories tab
const o=await open(1);assert(/Likely asleep from about/.test(await profile(o)));await go(o,'categories');const card=n=>o.locator('.gr-card',{has:o.getByRole('heading',{name:n,exact:true})});await card('Member').getByRole('button',{name:'Edit'}).click();assert(!await o.isChecked('[value=sleep]'));await o.check('[value=sleep]');await o.click('.gr-form .go');await card('Member').getByText('Sleep data').waitFor();assert.equal(sql("select sleep::text||perms::text from categories where id='member'"),'true{invasion,tools}');
await card('Member').getByRole('button',{name:'Edit'}).click();assert(await o.isChecked('[value=sleep]'));await o.uncheck('[value=sleep]');await o.click('.gr-form .go');await card('Member').getByText('Sleep data').waitFor({state:'detached'});for(let i=0;i<50&&sql("select sleep from categories where id='member'")!=='f';i++)await o.waitForTimeout(100);assert.equal(sql("select sleep from categories where id='member'"),'f');assert.deepEqual(o.errs,[]);
sql("delete from records where coll='days' or id='Cosmos|vega'; delete from private_records where id='targets'");console.log('ok  database');
// 2. every page of the preview, with its sample data
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}}),errs=[];p.on('pageerror',e=>errs.push(e.stack));p.setDefaultTimeout(8000);
  const as=async n=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await p.waitForSelector('#acct-b')},shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`,fullPage:true})},fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const look=async()=>{await go(p,'player-profiles');await p.evaluate(()=>AEPP.open(AEPP.find('Sample Vega')));await p.waitForTimeout(200)},attack=async()=>{await p.evaluate(()=>AEMODE.openPlan('Cosmos','hit'));await p.waitForTimeout(500)};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await look();assert(/Likely asleep from about/.test(await p.innerText('#pp-out')));await shot('profile-with');await go(p,'categories');await p.waitForSelector('.ct-can');await shot('categories');await p.locator('.gr-card',{has:p.getByRole('heading',{name:'Trusted',exact:true})}).getByRole('button',{name:'Edit'}).click();await fits();await shot('category-edit');
  await attack();assert(/When they sleep/.test(await p.innerText('#ev-pp')));await shot('attack-with');
  for(const n of ['Sample helper (admin)','Sample captain (officer)','Sample pilot (member)']){await as(n);for(const h of TABS){await go(p,h);await clean(p,n+' '+h);await fits()}
    await look();await clean(p,n+' profile');await fits();await shot('profile-without');for(const h of ['members','names']){await go(p,h);await p.waitForTimeout(200);await clean(p,n+' '+h)}
    for(const v of ['map','thr','list']){await go(p,'target-finder');await p.evaluate(v=>document.querySelector(`#tf-view [data-view=${v}]`).click(),v);await p.waitForTimeout(150);await clean(p,n+' '+v)}
    if(w>1000){await go(p,'target-finder');const who=p.locator('#tab-tf').getByText('Sample Vega').first();if(await who.count()){await who.hover();await p.waitForTimeout(600);await clean(p,n+' tip')}}}
  // an attack of their own, with a base owner and threats to tell about
  await go(p,'home');await attack();assert(/Threats/.test(await p.innerText('#ev-pp')));await clean(p,'attack');await shot('attack-without');
  await as('Sample scout (trusted)');await look();assert(/Likely asleep from about/.test(await p.innerText('#pp-out')));await go(p,'time-zones');assert(await p.isVisible('#tab-tz'));await fits();
  assert.deepEqual(errs,[]);await p.close()}
console.log('sleep access passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,1200),(e.stack.match(/sleep-access.js:\d+/g)||[]).join());process.exit(1)});
