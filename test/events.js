// Execute has Events and Invasion report only. On Events the timer form is always open above the recyclers, there are no panels for
// parked fleets or pasted pages, and the recycler section lists every recycler fleet, parked or on its way, and turns debris into a timer.
//   node build/preview.js <folder>, serve it on 8200, then node test/events.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const ALL=['FT','BO','HB','IB','CV','RC','DE','FR','IF','SS','OS','CR','CA','HC','BS','FC','DN','TI','LE','DS'];
const comp='Server: Cosmos\nFleet\tLocation\n'+ALL.join('\t')+'\nVultures\tC10:22:33:10\t'+ALL.map(k=>k==='RC'?'200':'').join('\t')+'\t1,600\nCondors\tC10:22:33:10*\t'+ALL.map(k=>k==='RC'?'50':'').join('\t')+'\t400\nHawks\tC10:22:33:10\t'+ALL.map(k=>k==='FT'?'90':'').join('\t')+'\t450\n';
const fleets='Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\nVultures\tDepot (C10:22:33:10)\t\t\t1,600\nCondors\tDepot (C10:22:33:10)\tMill (C10:44:12:20)\t4:00:00\t400\nHawks\tDepot (C10:22:33:10)\t\t\t450\n';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  // someone whose last Execute tab was Recyclers
  await p.addInitScript(()=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('ae-mode-last','{"act":"recs"}')}});
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  await p.click('#modes [data-mode=act]');
  assert.deepEqual(await p.locator('#rail [data-i] span:first-child').allInnerTexts(),['Events','Invasion report']);
  assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),'today');
  if(await p.locator('#ev-srv [data-s=Cosmos]').getAttribute('aria-pressed')!=='true')await p.click('#ev-srv [data-s=Cosmos]');
  for(const t of [fleets,comp]){await p.evaluate(t=>{const e=document.getElementById('ev-in');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},t);await p.waitForTimeout(400)}
  const heads=(await p.locator('#ev-mainv>.panel').evaluateAll(l=>l.map(e=>e.firstElementChild.textContent.trim()))).join('|');
  assert.match(heads,/^Add your own timer\|Recycler fleets \(2\)\|/);assert(!/Fleets not moving|Pasted pages/.test(heads));
  assert.equal(await p.locator('#ev-shotP .note').count(),0);
  assert(await p.isVisible('#ev-manN'));await p.fill('#ev-manN','Incoming at Astoria');await p.fill('#ev-manT','3:00:00');await p.click('#ev-man [type=submit]');await p.waitForTimeout(300);
  assert.match(await p.locator('#ev-rows').innerText(),/Incoming at Astoria/);assert.match(await p.locator('#ev-watch').innerText(),/Incoming at Astoria/);
  await p.click('#ev-recSum');const box=p.locator('#ev-recs');assert.match(await box.innerText(),/Vultures/);assert.match(await box.innerText(),/200 recyclers/);
  const rows=await box.locator('.row').allInnerTexts();assert.equal(rows.length,2);assert.match(rows[0],/^–\s*Vultures at Depot[^]*Parked/);assert.match(rows[1],/^3:59:\d\d\s*Condors to Mill[^]*On the way from Depot[^]*lands/);assert(!/Hawks/.test(rows.join()));
  await box.locator('.row').nth(1).locator('button').click();assert.equal(await box.locator('.row').count(),1);await p.click('#ev-recShow');await box.locator('.row').nth(1).locator('button').click();assert.equal(await box.locator('.row').count(),2);
  await p.locator('#ev-recP').scrollIntoViewIfNeeded();if(shots){await p.setViewportSize({width:w,height:1700});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(200);await p.screenshot({path:`${shots}/events-${w}.png`});await p.setViewportSize({width:w,height:850})};
  const i=box.locator('input').first();await i.fill('5000');await i.press('Enter');await p.waitForTimeout(400);
  assert.match(await p.locator('#ev-rows').innerText(),/Move recyclers off/);
  assert.match(await p.locator('#ev-recSum').innerText(),/\(2\)/);assert.match(await box.locator('.row').first().innerText(),/^\d+:\d\d:\d\d[^]*All collected at/);
  // recyclers parked at your own base are left out, known from the Empire page; ones on their way there stay until they land
  const put=async t=>{await p.evaluate(t=>{const e=document.getElementById('ev-in');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},t);await p.waitForTimeout(400)},emp=(n,l)=>`Server: Cosmos\nBase\tLocation\tEconomy\tConstruction\tProduction\tResearch\n${n}\t${l}\t60 / 60\tCommand Centers (0)\n9:00:00\n`;
  await put(emp('Mill','C10:44:12:20'));assert.match(await p.locator('#ev-recSum').innerText(),/\(2\)/);assert.match(await box.innerText(),/Condors to Mill/);
  await put(emp('Depot','C10:22:33:10'));assert.match(await p.locator('#ev-recSum').innerText(),/\(1\)/);assert(!/Vultures/.test(await box.innerText()));assert.match(await box.innerText(),/Condors to Mill/);
  await put(emp('Mill','C10:44:12:20'));await put(fleets.replace(/\tMill \(C10:44:12:20\)\t4:00:00/,'\t\t').replace(/Condors\tDepot \(C10:22:33:10\)/,'Condors\tMill (C10:44:12:20)'));assert.match(await p.locator('#ev-recSum').innerText(),/\(1\)/);assert(!/Condors/.test(await box.innerText()));assert.match(await box.innerText(),/Vultures/);
  // the same from pages that only name a base's owner, where the newer page wins
  assert.deepEqual(await p.evaluate(()=>['C01:20:30:10','C01:23:40:21','C01:99:99:10'].map(l=>{const o=GUILD.baseOwner('Cosmos',l);return o&&o.mine})),[true,false,null]);
  for(const [m,id] of [['plan','plan'],['act','today']]){await p.click(`#modes [data-mode=${m}]`);assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),id)}
  await p.click('#modes [data-mode=home]');await p.locator('#hm-body [title="Open Events for Cosmos"]').click();assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),'today');
  assert(!/\bToday\b/.test(await p.locator('#rail').innerText()));
  await p.click('#rail [data-i=inv]');assert(await p.isVisible('#tab-inv'));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await c.close()}
console.log('events passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,700),(e.stack.match(/events.js:\d+/)||[])[0]);process.exit(1)});
