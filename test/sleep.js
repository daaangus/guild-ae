// Bedtime and wake time: set on the Account page, used by the Events list, which shows them in a box with a link there.
//   node test/sleep.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),saved=i=>JSON.parse(sql(`select data from private_records where id='eventsPrefs' and user_id='${u(i)}'`)||'null');
const until=async f=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
(async()=>{fs.rmSync(DOWN,{force:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
for(const [w,i] of [[1280,3],[390,4]]){
  sql(`delete from private_records where user_id='${u(i)}'`);
  const c=await br.newContext({viewport:{width:w,height:850},timezoneId:'America/New_York'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.clock.install({time:new Date('2027-01-05T18:00:00-05:00')});
  const exp=Math.floor(Date.now()/1e3)+9e6,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  await p.goto('http://localhost:8123/tools.html');await p.locator('#gname input').first().fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await up(p);
  const rows=p.locator('#ev-rows'),box=p.locator('#ev-sleep'),flat=t=>t.replace(/\s+/g,' ').trim(),bed=p.locator('#mt-bed'),wake=p.locator('#mt-wake'),go=p.locator('#mt-sleep [type=submit]'),shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`,fullPage:true})};
  const today=()=>p.evaluate(()=>{location.hash='events'}),fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),lists=async(...n)=>{const t=await rows.innerText();assert.deepEqual(['Early','Night','Late'].filter(x=>t.includes(x)),n,t)};
  await today();await p.locator('#ev-srv [data-s=Cosmos]').click();
  await p.evaluate(()=>{const e=document.getElementById('ev-in');e.value='Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\n'+[['Early',2],['Night',9],['Late',20]].map(([n,h],k)=>[n,'Port (C10:22:33:1'+k+')','Harbor (C10:23:33:1'+k+')',h+':10:00','6,000'].join('\t')).join('\n')+'\n';e.dispatchEvent(new Event('input',{bubbles:true}))});
  await until(async()=>(await rows.innerText()).includes('Early'));
  // the panel is gone. Nothing is set and nothing made up: everything shows, with a link
  assert.equal(await p.locator('#ev-setP,#ev-bed,#ev-wake').count(),0);await lists('Early','Night','Late');assert.equal(saved(i),null);await fits();await shot('today-none');
  assert.equal(await box.innerText().then(flat),'Bedtime not set Wake time not set Set in account settings');await box.getByRole('link').click();await bed.waitFor();await until(()=>bed.evaluate(e=>e===document.activeElement));
  assert(await p.locator('#mt-sleep').evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}));assert(await go.isDisabled());assert.deepEqual([await bed.locator('option:checked').innerText(),await wake.locator('option:checked').innerText()],['Not set','Not set']);await shot('account-none');await fits();
  // bedtime alone: up to bedtime, and the link asks for the wake time
  await bed.selectOption('23:00');await go.click();await p.getByText('Your sleep times are saved.').waitFor();await until(()=>saved(i)&&saved(i).bed==='23:00');await today();await lists('Early');
  await shot('today-bed');assert.equal(await box.innerText().then(flat),'Bedtime 11:00 PM Wake time not set Set in account settings');await box.getByRole('link').click();await until(()=>wake.evaluate(e=>e===document.activeElement));
  // both: up to the wake time. A change not saved yet outlives a look elsewhere
  await wake.selectOption('07:00');await p.evaluate(()=>{location.hash='home'});await p.waitForTimeout(100);await p.evaluate(()=>{location.hash='account'});assert.equal(await wake.inputValue(),'07:00');
  await go.click();await until(()=>saved(i).wake==='07:00');await shot('account');await today();await lists('Early','Night');assert.equal(await box.innerText().then(flat),'Bedtime 11:00 PM Wake time 7:00 AM Change in account settings');assert.match(await rows.innerText(),/1 more finishes after you wake up/);await shot('today-both');
  // a reload keeps them, and so does a change of player name, which reloads the page with a time still being typed
  await p.reload();await up(p);await today();await lists('Early','Night');await p.evaluate(()=>{location.hash='account'});assert.deepEqual([await bed.inputValue(),await wake.inputValue()],['23:00','07:00']);
  await wake.selectOption('08:30');const N=p.locator('#mt-name-Cosmos');await N.fill('Orion2');await Promise.all([p.waitForNavigation(),N.press('Enter')]);await up(p);assert.equal(await wake.inputValue(),'08:30');assert.equal(saved(i).wake,'07:00');
  // no connection: it says so, and the change arrives later
  fs.writeFileSync(DOWN,'');await go.click();await p.getByText('Not saved to the guild database yet').waitFor();fs.rmSync(DOWN);await p.evaluate(()=>dispatchEvent(new Event('online')));await until(()=>saved(i).wake==='08:30');
  // cleared again: the link is back
  await bed.selectOption('');await go.click();await until(()=>saved(i).bed==='');await today();assert.equal(await box.innerText().then(flat),'Bedtime not set Wake time 8:30 AM Set in account settings');await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));assert(!await box.isVisible());
  // times from before this change, saved by the old panel, are simply there
  sql(`update private_records set data='{"bed":"22:10","wake":"06:45","at":1}' where id='eventsPrefs' and user_id='${u(i)}'`);await p.reload();await up(p);await p.evaluate(()=>{location.hash='account'});assert.deepEqual([await bed.inputValue(),await wake.inputValue()],['22:10','06:45']);await today();await lists('Early','Night');
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
// nobody else can read them
assert.equal(execFileSync('psql',['-qAtX','-d','guild'],{input:`set role authenticated; set request.uid='${u(3)}'; select count(*) from private_records where user_id<>'${u(3)}';`}).toString().trim(),'0');
console.log('sleep passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/sleep.js:\d+/)||[])[0]);process.exit(1)});
