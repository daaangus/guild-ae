// The Groups tab and limited members against the local test database, set up as for test/two-members.js.
//   node test/groups-live.js <chrome>    (test/fake-server.js must be running; users 1 owner, 2 officer, 3 and 4 members)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const was=sql("select string_agg(g.name||' '||m.user_id,',') from groups g join group_members m on m.group_id=g.id");
sql("delete from groups; delete from records; delete from private_records");
for(let i=1;i<5;i++)sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Player ${i}"},"Altair":{"me":"Alt ${i}"}}}'),('${u(i)}','doc','techasked','{}')`);
sql(`insert into records(coll,id,data) values('tech','Cosmos|vega','{"srv":"Cosmos","key":"vega","name":"Vega","t":{"Laser":{"lv":12,"w":"2026-12-01 10:00"}}}'),('tech','Altair|cedar','{"srv":"Altair","key":"cedar","name":"Cedar","t":{"Laser":{"lv":13,"w":"2026-12-01 10:00"}}}')`);
const open=async i=>{const c=await br.newContext({viewport:{width:1280,height:850}}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html');return p};
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR),again=async p=>{await p.reload();await up(p)};
// what this browser holds: the copy kept between visits, whole
const kept=p=>p.evaluate(()=>new Promise(r=>{const q=indexedDB.open('guild-ae',1);q.onsuccess=()=>{const g=q.result.transaction('rows').objectStore('rows').getAll();g.onsuccess=()=>{q.result.close();r(g.result.map(x=>x.id).sort().join())}}})),buttons=p=>p.evaluate(()=>[...new Set([...document.querySelectorAll('#srvbar button')].map(b=>b.dataset.s||b.dataset.v))].sort().join());
const A=await open(3);await A.getByText('One step left').waitFor();assert.equal(await A.evaluate(()=>window.AEN),undefined);
const O=await open(1);await up(O);assert.equal(await kept(O),'Altair|cedar,Cosmos|vega');await O.evaluate(()=>{location.hash='groups'});await O.waitForSelector('.gr-new');
const make=async(n,s)=>{await O.click('.gr-new');await O.fill('.gr-form [type=text]',n);await O.check(`.gr-form [value=${s}]`);await O.click('.gr-form .go');await O.getByRole('heading',{name:n,exact:true}).waitFor()};
await make('Cosmos guild','Cosmos');await make('Altair guild','Altair');
await O.click('.gr-new');await O.fill('.gr-form [type=text]','altair GUILD');await O.check('.gr-form [value=Altair]');await O.click('.gr-form .go');await O.getByText('already a group with that name').waitFor();
const card=n=>O.locator('.gr-card',{has:O.getByRole('heading',{name:n,exact:true})}),put=async(n,g)=>{await card(g).locator('select').selectOption({label:n});await O.getByRole('button',{name:`Take ${n} out of ${g}`}).waitFor()};
await put('P3','Cosmos guild');await put('P3','Altair guild');await put('P2','Cosmos guild');await put('P4','Altair guild');
console.log('ok  the owner makes groups and fills them');
await A.getByRole('button',{name:'Check again'}).click();await up(A);assert.equal(await kept(A),'Altair|cedar,Cosmos|vega');assert.equal(await buttons(A),'Altair,Cosmos');
await O.getByRole('button',{name:'Take P3 out of Altair guild'}).click();await O.getByRole('button',{name:'Take P3 out of Altair guild'}).waitFor({state:'detached'});
await again(A);assert.equal(await kept(A),'Cosmos|vega');assert.equal(await buttons(A),'Cosmos');
console.log('ok  someone taken out of a group loses that data from their browser too');
// a page from the other server is refused by the page, and by the database when the page is out of date
await A.evaluate(()=>claude.use('db').then(d=>d.doc('data/users/x/lists/landings/l1').set({loc:'A40:01:02:03',t:Date.now(),scout:'S'})));assert(await A.getByText('not in a group for').first().isVisible());assert.equal(sql("select count(*) from records where coll='landings'"),'0');
await A.evaluate(()=>claude.use('db').then(d=>d.doc('data/users/x/lists/landings/l2').set({loc:'C40:01:02:03',t:Date.now(),scout:'S'})));assert.equal(sql("select server from records where id='l2'"),'Cosmos');
// name corrections: an officer in Cosmos only, then the owner, on names from each server
const F=await open(2);await up(F);const fix=async(p,f,t)=>{await p.evaluate(()=>{location.hash='names'});await p.evaluate(([f,t])=>{const i=document.querySelectorAll('#nm-form input');i[0].value=f;i[1].value=t;document.getElementById('nm-form').requestSubmit()},[f,t]);await p.waitForTimeout(700)};
await fix(F,'Vega','Vega Two');assert.equal(sql("select id||' '||server from records where coll='rename'"),'Cosmos|player|vega Cosmos');
await again(O);await fix(O,'Cedar','Cedar Two');await fix(O,'Unknown One','Unknown Two');assert.equal(sql("select string_agg(id||' '||server,',' order by id collate \"C\") from records where coll='rename' and not deleted"),'Altair|player|cedar Altair,Cosmos|player|vega Cosmos,player|unknown one None');
await again(F);assert.equal(await F.evaluate(()=>AEN.canon('Vega')+AEN.canon('Cedar')),'Vega TwoCedar');const B=await open(4);await up(B);assert.equal(await B.evaluate(()=>AEN.canon('Vega')+AEN.canon('Cedar')),'VegaCedar Two');assert.equal(await buttons(B),'Altair');
console.log('ok  name corrections stay with their server');
for(const p of [A,O,F,B])assert.deepEqual(p.errs,[]);
sql("delete from groups; insert into groups(name,servers) values('All','{Cosmos,Altair}'); insert into group_members select g.id,m.user_id from groups g,members m where m.role in ('member','admin','officer'); delete from records; delete from private_records");
console.log('groups live passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
