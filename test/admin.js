// The Admin page as each level sees it, against the local test database.
//   node test/admin.js <chrome>    (test/fake-server.js must be running; user 1 is the owner, 2 to 5 have signed in)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),role=i=>sql(`select role from members where user_id='${u(i)}'`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
sql("update members set role=case name when 'P1' then 'owner' when 'P2' then 'officer' when 'P3' then 'admin' when 'P4' then 'member' else 'pending' end; delete from records where coll='rename'");
for(let i=1;i<5;i++)sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Player ${i}"}}}') on conflict(user_id,coll,id) do update set data=excluded.data; insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','techasked','{}') on conflict do nothing`);
const open=async(i,w,at='tools.html')=>{const c=await br.newContext({viewport:{width:w,height:800}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  await p.goto('http://localhost:8123/'+at);await p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));return p};
const rail=p=>p.locator('#rail a>span:first-child').allTextContents(),row=(p,n)=>p.locator('#mb-list .row',{hasText:n}),acts=(p,n)=>row(p,n).locator('button').allTextContents();
const picks=(p,n)=>row(p,n).locator('select').evaluateAll(l=>l.flatMap(s=>[s.value,...[...s.options].map(o=>o.textContent)])),choose=(p,n,r)=>row(p,n).locator('select').selectOption(r);
const press=async(p,n,t)=>{await row(p,n).getByRole('button',{name:t,exact:true}).click()};
const until=async f=>{for(let i=0;i<50;i++){if(f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
for(const w of [1280,390])for(const i of [1,2,3]){
  const p=await open(i,w);assert(!(await rail(p)).includes('Name changes'));
  assert.equal(await p.locator('#acct-b b').isVisible(),i<3);
  await p.click('#acct-b');assert.deepEqual((await p.getByRole('menuitem').allTextContents()).map(t=>t.replace(/\d+ waiting|v[\d.]+$/,'')),['Settings','Admin','About','Sign out']);
  await p.getByRole('menuitem',{name:/Admin/}).click();await p.waitForSelector('#mb-list .row');
  assert.deepEqual(await rail(p),i===1?['Members','Permissions','Data Access','Name changes']:['Members','Name changes']);assert.equal(await p.textContent('#rail [aria-current=page]>span'),'Members');assert.equal(await p.locator('#modes [aria-current]').count(),0);
  assert.deepEqual(await acts(p,'P5'),i<3?['Approve','Turn away']:[]);
  assert.deepEqual(await acts(p,'P4'),i===1?['Remove']:i===2?['Remove']:[]);
  assert.deepEqual(await acts(p,'P3'),i===1?['Remove']:[]);for(const [n,r] of [['P2','officer'],['P3','admin'],['P4','member']])assert.deepEqual(await picks(p,n),i===1?[r,'Officer','Admin','Member']:[]);assert.deepEqual(await picks(p,'P1'),[]);assert.deepEqual(await picks(p,'P5'),i===1?['member','Officer','Admin','Member']:[]);assert.deepEqual(await acts(p,'P1'),[]);
  assert.equal(await p.getByText('Waiting for approval').isVisible(),i<3);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:`/tmp/shots/admin-${i}-${w}.png`});
  await p.locator('#rail a',{hasText:'Name changes'}).click();assert(await p.isVisible('#nm-form'));assert.equal(await p.textContent('#rail [aria-current=page]>span'),'Name changes');await p.screenshot({path:`/tmp/shots/names-${i}-${w}.png`});
  await p.locator('#modes button',{hasText:'Scout'}).click();assert((await rail(p)).includes('Target finder'));
  assert.deepEqual(p.errs,[]);await p.context().close()}
console.log('ok  owner, officer and admin each see the Admin page with the right buttons');
// a member has no way in
for(const at of ['tools.html#members','tools.html#names','#members']){const p=await open(4,1280,at);assert(await p.isVisible('#tab-home'));assert(!await p.isVisible('#tab-members'));assert(!await p.isVisible('#tab-names'));await p.evaluate(()=>{location.hash='names'});await p.waitForTimeout(100);assert(!await p.isVisible('#tab-names'));await p.click('#acct-b');assert.deepEqual((await p.getByRole('menuitem').allTextContents()).map(t=>t.replace(/v[\d.]+$/,'')),['Settings','About','Sign out']);await p.context().close()}
console.log('ok  members have no Admin link or page');
// a name change by an admin counts for members too
const A=await open(3,1280,'tools.html#names');await A.fill('#nm-old','Old Bob');await A.fill('#nm-new','New Bob');await A.click('#nm-add');await until(()=>sql("select count(*) from records where coll='rename'")==='1');
let m=await open(4,1280);assert.equal(await m.evaluate(()=>AEN.canon('Old Bob')),'New Bob');await m.context().close();
console.log('ok  name changes still work for every member');
// the owner and an officer change people, and the list and badge follow
const O=await open(1,1280,'#members');await O.waitForSelector('#mb-list .row');await choose(O,'P4','admin');await until(()=>role(4)==='admin');await row(O,'P4').getByText('Admin, Discord, first').waitFor();
assert.equal(await O.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Category for P4');await choose(O,'P4','officer');await until(()=>role(4)==='officer');await row(O,'P4').getByText('Officer, Discord').waitFor();await choose(O,'P4','member');await until(()=>role(4)==='member');
const F=await open(2,390,'tools.html#members');await F.waitForSelector('#mb-list .row');await press(F,'P5','Approve');await until(()=>role(5)==='member');await F.waitForFunction(()=>document.querySelector('#acct-b b').hidden);
await press(F,'P5','Remove');await row(F,'P5').getByText('Press again').click();await until(()=>role(5)==='removed');await F.getByText('Add back').waitFor();
// a change the database refuses is said, and one from someone who just lost the level closes the page
sql(`update members set role='admin' where user_id='${u(5)}'`);await F.getByText('Add back').click();await F.getByText('have permission to do that').waitFor();
sql(`update members set role='member' where user_id='${u(2)}'`);await F.locator('#rail a',{hasText:'Name'}).click();await F.locator('#rail a',{hasText:'Members'}).click();await F.waitForFunction(()=>window.AEN&&AEN.tab==='home'&&document.getElementById('acct-b'));
sql("update members set role=case name when 'P2' then 'officer' when 'P5' then 'pending' else 'member' end where role<>'owner'");
for(const p of [A,O,F])assert.deepEqual(p.errs,[]);
console.log('admin passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,700),(e.stack.match(/admin.js:\d+/)||[])[0]);process.exit(1)});
