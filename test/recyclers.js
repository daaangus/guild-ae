// Execute has no Recyclers tab, and the recycler section on Today still lists parked recyclers and turns debris into a timer.
//   node build/preview.js <folder>, serve it on 8200, then node test/recyclers.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const ALL=['FT','BO','HB','IB','CV','RC','DE','FR','IF','SS','OS','CR','CA','HC','BS','FC','DN','TI','LE','DS'];
const comp='Server: Cosmos\nFleet\tLocation\n'+ALL.join('\t')+'\nVultures\tC10:22:33:10\t'+ALL.map(k=>k==='RC'?'200':'').join('\t')+'\t1,600\n';
const fleets='Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\nVultures\tDepot (C10:22:33:10)\t\t\t1,600\n';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  // someone whose last Execute tab was Recyclers
  await p.addInitScript(()=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('ae-mode-last','{"act":"recs"}')}});
  await p.goto('http://localhost:8200/');await p.locator('.names-row input').fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await p.waitForSelector('#acct-b');
  await p.click('#modes [data-mode=act]');
  assert.deepEqual(await p.locator('#rail [data-i] span:first-child').allInnerTexts(),['Today','Invasion report']);
  assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),'today');
  if(await p.locator('#ev-srv [data-s=Cosmos]').getAttribute('aria-pressed')!=='true')await p.click('#ev-srv [data-s=Cosmos]');
  for(const t of [fleets,comp]){await p.evaluate(t=>{const e=document.getElementById('ev-in');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},t);await p.waitForTimeout(400)}
  await p.click('#ev-recSum');const box=p.locator('#ev-recs');assert.match(await box.innerText(),/Vultures/);assert.match(await box.innerText(),/200 recyclers/);
  await p.locator('#ev-recP').scrollIntoViewIfNeeded();if(shots)await p.screenshot({path:`${shots}/recyclers-${w}.png`});
  const i=box.locator('input').first();await i.fill('5000');await i.press('Enter');await p.waitForTimeout(400);
  assert.match(await p.locator('#ev-rows').innerText(),/Move recyclers off/);
  for(const [m,id] of [['plan','plan'],['act','today']]){await p.click(`#modes [data-mode=${m}]`);assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),id)}
  await p.click('#rail [data-i=inv]');assert(await p.isVisible('#tab-inv'));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await c.close()}
console.log('recyclers passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,700),(e.stack.match(/recyclers.js:\d+/)||[])[0]);process.exit(1)});
