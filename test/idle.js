// Idle construction and research on Events: shown as overdue, ignored by a switch each in Settings, and a question when one is dismissed.
//   node build/preview.js <folder>, serve it on 8200, then node test/idle.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const row=(n,l,c,p,r)=>`${n}\t${l}\t60 / 60\t${c}\n${p}\n${r}\n`,run=(n,t)=>`${n} (0)\n${t}`;
// Alpha: all idle, research cell empty. Beta: construction about to run out, research runs. Gamma: all running
const empire='Server: Cosmos\nBase\tLocation\tEconomy\tConstruction\tProduction\tResearch\n'+row('Alpha','C10:22:33:10',' (0)\n-',' (0)\n-','')+row('Beta','C10:22:33:20',run('Shipyards','0:30:00'),run('Fighters','9:00:00'),run('Laser','8:00:00'))+row('Gamma','C10:22:33:30',run('Labs','9:00:00'),run('Fighters','9:00:00'),run('Armour','8:00:00'));
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,390].map(async w=>{
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.clock.install();
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  const wait=async(ms=4000)=>{await p.clock.runFor(ms);await p.waitForTimeout(150)},shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})},need=()=>p.locator('#ev-need').innerText(),ask=p.locator('#idle-ask');
  const drop=async t=>{await p.locator('#ev-need li',{hasText:t}).locator('[data-dk]').click();await wait()},fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),n=()=>p.locator('#ev-srv [data-s=Cosmos]').getAttribute('data-n');
  const settings=async()=>{await p.evaluate(()=>{location.hash='my-settings'});await p.locator('#idle-con').waitFor();await wait(300)},events=async()=>{await p.click('#modes [data-mode=act]');await wait()};
  await events();for(let i=0;i<20&&await p.locator('#ev-need [data-dk]').count();i++){await p.locator('#ev-need [data-dk]').first().click();await wait(50);if(await p.locator('#idle-ask').count())await p.keyboard.press('Escape')} // the sample guild's own timers
  await p.evaluate(t=>{const e=document.getElementById('ev-in');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},empire);await wait();
  let t=await need();for(const s of ['Construction has nothing building at 1 base','Production has nothing building at 1 base','Research has nothing running at 1 base'])assert(t.includes(s),s+' in '+t);
  assert.equal(await p.locator('#ev-need li.late',{hasText:'Idle'}).count(),3);assert.equal(await n(),'3');
  // production has no question
  await drop('Production has nothing');assert.equal(await ask.count(),0);assert.equal(await n(),'2');
  // only this one: it stays dismissed, nothing else changes, and the question comes again
  await drop('Construction has nothing');assert(await ask.isVisible());assert.match(await ask.innerText(),/Ignore all idle construction\?[^]*Don’t ask again[^]*change this later in Settings/);await shot('idle-ask');await fits();
  await ask.getByRole('button',{name:'Only dismiss this one'}).click();await wait();assert(!/Construction has nothing/.test(await need()));assert.equal(await p.evaluate(()=>GUILD.idleOff('con')),false);
  // ignore all research: gone for good, construction isn't touched
  await drop('Research has nothing');await ask.getByRole('button',{name:'Ignore all idle research'}).click();await wait();assert.deepEqual(await p.evaluate(()=>['con','res'].map(GUILD.idleOff)),[false,true]);assert.equal(await p.locator('#ev-srv [data-s=Cosmos]').getAttribute('data-w'),'due');
  // a timer that runs out after the paste is no idle base: it turns red, and dismissing it asks nothing
  await p.clock.fastForward(40*6e4);await wait(6000);assert.match(await need(),/Shipyards at Beta, and that queue is now empty/);assert.equal(await n(),'1');
  await drop('Shipyards at Beta');assert.equal(await ask.count(),0);assert.equal(await n(),null);
  // Escape only dismisses, bringing one back asks nothing, and "Don't ask again" is kept
  await p.click('#ev-showdis');await wait(300);await drop('Shipyards at Beta');const idle='Construction has nothing';
  await drop(idle);assert.equal(await ask.count(),0,'bringing one back asks nothing');await drop(idle);await p.keyboard.press('Escape');await wait();assert.equal(await ask.count(),0);
  await drop(idle);await drop(idle);await p.check('#idle-quiet');await ask.getByRole('button',{name:'Only dismiss this one'}).click();await wait(300);
  await drop(idle);await drop(idle);assert.equal(await ask.count(),0,'not asked again');await drop(idle);
  // Settings shows all that, and each switch works by itself
  await settings();const on=i=>p.locator('#idle-'+i).isChecked();assert.deepEqual([await on('con'),await on('a-con'),await on('res'),await on('a-res')],[false,false,true,true]);assert(await p.locator('#idle-a-res').isDisabled());await p.locator('#mt-idle').scrollIntoViewIfNeeded();await shot('idle-settings');await fits();
  await p.check('#idle-con');await p.uncheck('#idle-res');await wait(300);assert.match(await p.locator('#mt-idle [role=status]').innerText(),/Idle research shows on Events again/);assert.deepEqual(await p.evaluate(()=>['con','res'].map(GUILD.idleOff)),[true,false]);
  await events();t=await need();assert(!/Construction has nothing/.test(t),t);
  // ignored, and still the timer that ran out is there, red and counted
  assert.match(t,/Shipyards at Beta, and that queue is now empty/);assert.equal(await p.locator('#ev-need li',{hasText:'Shipyards at Beta'}).getAttribute('class'),'late');await p.click('#ev-showdis');await wait(300);await p.evaluate(()=>scrollTo(0,0));await shot('idle-ran-out');
  // what runs keeps its timer
  assert.match(await p.locator('#ev-rows').innerText(),/Labs at Gamma/);assert.deepEqual(errs,[]);await c.close();console.log('ok',w)}));
await br.close();console.log('idle passed')})().catch(e=>{console.error('FAILED',e.stack.slice(0,1500));process.exit(1)});
