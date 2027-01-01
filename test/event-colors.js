// Timers are red once overdue, yellow within the next hour and have no color before that. The counts on the server buttons and Execute follow.
//   node build/preview.js <folder>, serve it on 8200, then node test/event-colors.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,390].map(async w=>{
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.clock.install();
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  const wait=async(ms=4000)=>{await p.clock.runFor(ms);await p.waitForTimeout(150)},shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  const count=()=>p.evaluate(()=>{const s={};for(const b of document.querySelectorAll('#ev-srv [data-s]'))s[b.dataset.s]=(b.dataset.n||'')+(b.dataset.w||'');const a=document.getElementById('act-n');s.act=a.hidden?'':a.textContent+(a.classList.contains('due')?'due':'late');return s});
  const color=t=>p.locator('#ev-need li',{hasText:t}).evaluate(e=>e.className+'|'+getComputedStyle(e).borderLeftColor+'|'+getComputedStyle(e.querySelector('.cd')).color);
  const add=async(n,t)=>{await p.fill('#ev-manN',n);await p.fill('#ev-manT',t);await p.click('#ev-man [type=submit]');await wait()};
  const clear=async()=>{for(const s of ['Cosmos','Altair']){await p.click(`#ev-srv [data-s=${s}]`);await wait(500);for(let i=0;i<60&&await p.locator('#ev-need [data-dk]').count();i++){await p.locator('#ev-need [data-dk]').first().click();await wait(50);if(await p.locator('#idle-ask').count())await p.keyboard.press('Escape')}}await wait()};
  await p.click('#modes [data-mode=act]');await wait();await shot('colors-sample');
  // every item in the sample guild has the color its time calls for, and nothing else is colored
  const bad=await p.evaluate(()=>[...document.querySelectorAll('#ev-need li')].filter(l=>{const e=l.querySelector('[data-end]'),t=e?+e.dataset.end-Date.now():null,want=t==null?(/Idle/.test(l.textContent)?'late':''):t<=0?'late':t<=36e5?'due':'';return l.className!==want}).map(l=>l.className+' '+l.textContent));assert.deepEqual(bad,[]);
  await clear();assert.deepEqual(await count(),{Cosmos:'',Altair:'',act:''},'no circle when nothing is red or yellow');
  await p.click('#ev-srv [data-s=Cosmos]');await wait();await add('Later one','1:30:00');await add('Soon one','0:20:00');
  const PINK='rgb(255, 92, 138)',YEL='rgb(245, 200, 76)';
  assert.equal(await color('Soon one'),'due|'+YEL+'|'+YEL);assert(!/92, 138|200, 76/.test(await color('Later one')));assert.deepEqual(await count(),{Cosmos:'1due',Altair:'',act:'1due'});
  const circles=()=>p.evaluate(()=>[getComputedStyle(document.querySelector('#ev-srv [data-s=Cosmos]'),'::after'),getComputedStyle(document.getElementById('act-n')),getComputedStyle(document.querySelector('#rail [data-i=today] .mb'))].map(c=>c.backgroundColor));assert.deepEqual(await circles(),[YEL,YEL,YEL]);
  await p.evaluate(()=>scrollTo(0,0));await shot('colors-yellow');
  // it turns red by itself, and then only red counts, also while another page is open
  await p.click('#modes [data-mode=home]').catch(()=>{});await p.clock.fastForward(35*6e4);await wait(6000);
  const n=await count();assert.equal(n.Cosmos,'1late');assert.equal(n.act,'1late');
  await p.click('#modes [data-mode=act]');await wait();assert.equal(await color('Soon one'),'late|'+PINK+'|'+PINK);assert.equal(await color('Later one'),'due|'+YEL+'|'+YEL);assert.deepEqual([(await count()).Cosmos,(await count()).act],['1late','1late']);assert.deepEqual(await circles(),[PINK,PINK,PINK]);await p.evaluate(()=>scrollTo(0,0));await shot('colors-red');
  // dismissing the red one brings the yellow count back
  await p.locator('#ev-need li',{hasText:'Soon one'}).locator('[data-dk]').click();await wait();assert.equal((await count()).Cosmos,'1due');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await c.close();console.log('ok',w)}));
await br.close();console.log('event colors passed')})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
