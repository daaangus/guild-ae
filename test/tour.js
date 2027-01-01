// The short tour for new members: who gets it, its three cards, skipping it, and seeing it again.
//   node test/tour.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 3 and 4 are members, in a group for both servers)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),until=async f=>{for(let i=0;i<80;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const saved=i=>sql(`select data from private_records where id='tour' and user_id='${u(i)}'`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const [w,h,touch] of [[1280,850,false],[320,640,false],[390,844,true]]){
  sql(`delete from private_records where user_id in('${u(3)}','${u(4)}')`);const all=[];
  const open=async(i,at='')=>{const c=await br.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];all.push(p);p.on('pageerror',e=>p.errs.push(e.message));
    const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
    await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html'+at);return p};
  const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
  const first=async p=>{await p.locator('#gname input').first().fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await up(p)};
  // the card says what it should, over its page, with its menu button ringed and nothing covered or cut off
  const card=async(p,n,name,item,mode)=>{await p.locator('#tour h2',{hasText:name}).waitFor();assert.equal(await p.innerText('#tour small'),`Quick tour, ${n} of 3`);assert.equal(await p.evaluate(()=>document.activeElement.id),'tour-h');
    await until(()=>p.evaluate(i=>document.querySelector('#rail [aria-current=page]')?.dataset.i===i,item));assert.equal(await p.evaluate(m=>getComputedStyle(document.querySelector(`#modes [data-mode=${m}]`)).outlineStyle,mode),'solid');
    const r=await p.locator('#tour').boundingBox(),m=await p.locator('#modes').boundingBox();assert(r.x>=0&&r.x+r.width<=w&&r.y>=0&&r.y+r.height<=h,JSON.stringify(r));assert(await p.evaluate(()=>{const t=document.getElementById('tour');return t.scrollHeight<=t.clientHeight}),'the card scrolls');assert(r.y+r.height<=m.y||r.y>=m.y+m.height,'covers the menus');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(!/sleep|asleep|awake/i.test(await p.innerText('#tour')));assert(!await p.isVisible('#al-ask'));if(shots)await p.screenshot({path:`${shots}/tour-${n}-${w}.png`})};
  const p=await open(3),press=t=>p.locator('#tour').getByRole('button',{name:t}).click();await first(p);
  await card(p,1,'Target finder','tf','scout');assert.equal(await p.locator('#tour button').count(),2);await press('Next');await card(p,2,'Attack planner','plan','plan');await press('Back');await card(p,1,'Target finder','tf','scout');await press('Next');
  // a reload in the middle starts it again
  await until(()=>/due/.test(saved(3)));await p.reload();await up(p);await card(p,1,'Target finder','tf','scout');await press('Next');await press('Next');await card(p,3,'Execute','today','act');assert(/paste your messages too[^]*battle reports[^]*Invasion report/.test(await p.innerText('#tour')));assert(/Empire > Events, Empire > Fleets and Fleets pages/.test(await p.innerText('#tour')));
  await press('Done');assert.equal(await p.locator('#tour').count(),0);await until(()=>p.isVisible('#tab-home'));await until(()=>/"at"/.test(saved(3))&&!/due/.test(saved(3)));
  await p.reload();await up(p);await p.waitForTimeout(400);assert.equal(await p.locator('#tour').count(),0);
  // the button on the Settings page; Escape ends it there
  await p.evaluate(()=>{location.hash='my-settings'});await p.click('#tour-again');await card(p,1,'Target finder','tf','scout');await p.keyboard.press('Escape');assert.equal(await p.locator('#tour').count(),0);await until(()=>p.isVisible('#tab-me'));
  // someone who walks away in the middle stays where they went
  await p.click('#tour-again');await p.click('#modes [data-mode=home]');await p.evaluate(()=>{location.hash='battle-history'});await p.evaluate(()=>AEMODE.go(AEMODE.byId('tech')));await press('Skip tour');await p.waitForTimeout(200);assert(await p.isVisible('#tab-tech'));
  // skipping it counts as seen
  const s=await open(4);await first(s);await s.locator('#tour').getByRole('button',{name:'Skip tour'}).click();await until(()=>/"at"/.test(saved(4)));await s.reload();await up(s);await s.waitForTimeout(400);assert.equal(await s.locator('#tour').count(),0);
  // opening another page during the tour counts too, so a reload there stays there
  sql(`update private_records set data='{"due":1}' where user_id='${u(4)}' and id='tour'`);await s.reload();await up(s);await card(s,1,'Target finder','tf','scout');await s.click('#modes [data-mode=home]');assert(await s.isVisible('#tour'));await until(()=>/"at"/.test(saved(4)));await s.reload();await up(s);await s.waitForTimeout(400);assert.equal(await s.locator('#tour').count(),0);assert(await s.isVisible('#tab-home'));
  // members who already gave their name never get it by themselves
  sql(`delete from private_records where user_id='${u(4)}' and id='tour'`);const q=await open(4,'#events');await up(q);await q.waitForTimeout(400);assert.equal(await q.locator('#tour').count(),0);assert.equal(saved(4),'');
  for(const x of all){assert.deepEqual(x.errs,[]);await x.context().close()}console.log('ok',w)}
// a category with only the Invasion report: no questions, no tour and no button
sql(`insert into categories(id,name,perms) values('tourcat','Tour cat','{invasion}') on conflict do nothing; update members set category='tourcat' where user_id='${u(4)}'; delete from private_records where user_id='${u(4)}'`);
try{const c=await br.newContext(),p=await c.newPage(),exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(4),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(4)}};
  await c.addInitScript(v=>localStorage.setItem('sb-localhost-auth-token',v),JSON.stringify(s));await p.goto('http://localhost:8123/tools.html#my-settings');await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.waitForTimeout(400);assert.equal(await p.locator('#tour').count(),0);assert(!await p.isVisible('#tour-again'));
}finally{sql(`update members set category=null where user_id='${u(4)}'; delete from categories where id='tourcat'`)}
console.log('tour passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
