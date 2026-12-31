// Repair costs and trade route income typed on the Invasion report, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/costs.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,390].map(async w=>{const c=await br.newContext({viewport:{width:w,height:900},timezoneId:'America/New_York',locale:'en-US',permissions:['clipboard-read','clipboard-write']}),p=await c.newPage(),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=250)=>p.waitForTimeout(t),T=async()=>{const t=(await p.locator('#inv-summary').textContent()).replace(/\s+/g,' '),n=k=>+t.match(new RegExp(k+'\\s*([+-]?[\\d,]+)'))[1].replace(/,/g,'');return{profit:n('Total profit'),income:n('Income'),rep:n('Repair costs')}};
  const ready=async()=>{await p.waitForSelector('#acct-b');await wait(1500);await p.evaluate(()=>AEMODE.go(AEMODE.byId('inv')));await wait()};
  const lines=k=>p.locator(`#inv-${k}List [data-k=amount]`).evaluateAll(l=>l.map(e=>e.value));
  await p.goto('http://localhost:8200/');await ready();
  assert.equal(await p.locator('#inv-read2,#inv-drop2,#inv-file2').count(),0);assert(!/credits page/i.test(await p.innerText('#tab-inv')));
  const a=await T();assert.deepEqual(await lines('repair'),['2,400']);assert.deepEqual(await lines('tr'),['3,500']);assert.equal(a.rep,2400);
  if(shots)await p.screenshot({path:`${shots}/invasion-costs-${w}.png`,fullPage:true});
  // repairs lower the profit, trade routes raise income and profit
  await p.fill('#inv-repairAmt','1,000');await p.fill('#inv-repairNote','<b>Hull</b>');await p.press('#inv-repairNote','Enter');await wait();
  assert.deepEqual(await T(),{profit:a.profit-1000,income:a.income,rep:3400});assert.equal(await p.inputValue('#inv-repairAmt'),'');
  await p.fill('#inv-trAmt','2.500');await p.click('[data-xadd=tr] button');await wait();
  assert.deepEqual(await T(),{profit:a.profit+1500,income:a.income+2500,rep:3400});
  // not a number
  for(const bad of['','lots','1.5m','0']){await p.fill('#inv-trAmt',bad);await p.click('[data-xadd=tr] button');assert.match(await p.innerText('#inv-trMsg'),/as a number/)}
  assert.equal((await lines('tr')).length,2);
  // changing a line, and keeping your place while doing so
  const am=p.locator('#inv-repairList [data-k=amount]').nth(1);await p.locator('#inv-repairList [data-k=name]').nth(1).fill('Hull');await p.keyboard.press('Tab');await wait();assert(await am.evaluate(e=>e===document.activeElement),'still in the list');
  await am.fill('4000');await p.keyboard.press('Tab');await wait();assert.equal((await T()).rep,6400);assert.deepEqual(await lines('repair'),['2,400','4,000']);
  // the attack history leaves them out; the copied summary has them
  const go=t=>p.evaluate(t=>AEMODE.go(AEMODE.byId(t)),t).then(()=>wait()),hist=async()=>{await go('plan');const s=await p.textContent('#ev-hist .h-sum');await go('inv');return s},h=await hist();
  await p.click('#inv-copy');await wait();const t=await p.evaluate(()=>navigator.clipboard.readText()),s=await T();assert(t.includes('Income: '+s.income.toLocaleString('en-US')),t);
  // the other server has its own
  await p.evaluate(()=>GUILD.setServer('Altair'));await wait();assert.equal((await T()).rep,0);assert.deepEqual(await lines('tr'),[]);
  await p.fill('#inv-repairAmt','70');await p.click('[data-xadd=repair] button');await wait();assert.equal((await T()).rep,70);
  await p.evaluate(()=>GUILD.setServer('Cosmos'));await wait();assert.equal((await T()).rep,6400);
  // saved with the report
  assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('ae-invasion')).extras.length===5));
  await p.locator('#inv-repairList [data-delx]').nth(1).click();await wait();assert.equal((await T()).rep,2400);assert.equal(await hist(),h);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'scrolls sideways');
  await p.click('#inv-editToggle');await p.click('#inv-addOther');await wait();await p.locator('#inv-extras [data-k=amount]').fill('100');await p.keyboard.press('Tab');await wait();assert.equal((await T()).income,s.income+100);
  await p.click('#inv-clear');await p.click('#inv-clear');await wait();assert.deepEqual(await T(),{profit:0,income:0,rep:0});
  assert.deepEqual(errs,[]);console.log(w+' ok')}));await br.close()})().catch(e=>{console.error(e);process.exit(1)});
