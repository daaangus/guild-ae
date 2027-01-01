// Repair costs and trade route income typed on the Invasion report, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/costs.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,390].map(async w=>{const c=await br.newContext({viewport:{width:w,height:900},timezoneId:'America/New_York',locale:'en-US',permissions:['clipboard-read','clipboard-write']}),p=await c.newPage(),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=250)=>p.waitForTimeout(t),T=async()=>{const t=(await p.locator('#inv-summary').textContent()).replace(/\s+/g,' '),n=k=>+t.match(new RegExp(k+'\\s*([+-]?[\\d,]+)'))[1].replace(/,/g,'');return{profit:n('Total profit'),income:n('Income'),rep:n('Repair costs')}};
  const ready=async()=>{await p.waitForSelector('#acct-b');await wait(1500);await p.evaluate(()=>AEMODE.go(AEMODE.byId('inv')));await wait()};
  const box=k=>p.inputValue(`#inv-${k}Sum`),type=async(k,v)=>{await p.fill(`#inv-${k}Sum`,v);await p.keyboard.press('Tab');await wait()};
  await p.goto('http://localhost:8200/');await ready();
  assert.equal(await p.locator('#inv-read2,#inv-drop2,#inv-file2').count(),0);assert(!/credits page/i.test(await p.innerText('#tab-inv')));
  const a=await T();assert.equal(await box('repair'),'2,400');assert.equal(await box('tr'),'3,500');assert.equal(a.rep,2400);
  if(shots)await p.screenshot({path:`${shots}/invasion-costs-${w}.png`});
  // the typed total replaces the old one: repairs lower the profit, trade routes raise income and profit
  await type('repair','6400');assert.deepEqual(await T(),{profit:a.profit-4000,income:a.income,rep:6400});assert.equal(await box('repair'),'6,400');
  await type('tr','6.000');assert.deepEqual(await T(),{profit:a.profit-1500,income:a.income+2500,rep:6400});
  for(const bad of['lots','1.5m']){await type('tr',bad);assert.match(await p.innerText('#inv-shotMsg'),/as a number/);assert.equal(await box('tr'),'6,000')}
  await type('tr','');assert.equal((await T()).income,a.income-3500);assert.equal(await p.innerText('#inv-shotMsg'),'');
  await p.fill('#inv-trSum','6000');await p.keyboard.press('Enter');await wait();assert.equal((await T()).income,a.income+2500);assert.equal(await box('tr'),'6,000');
  // the attack history leaves them out; the copied summary has them
  const go=t=>p.evaluate(t=>AEMODE.go(AEMODE.byId(t)),t).then(()=>wait()),hist=async()=>{await go('plan');const s=await p.textContent('#ev-hist .h-sum');await go('inv');return s},h=await hist();
  await p.click('#inv-copy');await wait();const t=await p.evaluate(()=>navigator.clipboard.readText()),s=await T();assert(t.includes('Income: '+s.income.toLocaleString('en-US')),t);
  // the other server has its own
  await p.evaluate(()=>GUILD.setServer('Altair'));await wait();assert.equal((await T()).rep,0);assert.equal(await box('tr'),'');
  await type('repair','70');assert.equal((await T()).rep,70);
  await p.evaluate(()=>GUILD.setServer('Cosmos'));await wait();assert.equal((await T()).rep,6400);
  // saved with the report
  const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ae-invasion')).extras.map(x=>[x.kind,x.srv,x.amount].join(' ')).sort());
  assert.deepEqual(await saved(),['repair Altair 70','repair Cosmos 6400','tr Cosmos 6000']);assert.equal(await hist(),h);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'scrolls sideways');
  await p.click('#inv-editToggle');await p.click('#inv-addOther');await wait();await p.locator('#inv-extras [data-k=amount]').fill('100');await p.keyboard.press('Tab');await wait();assert.equal((await T()).income,s.income+100);
  await p.click('#inv-clear');await p.click('#inv-clear');await wait();assert.deepEqual(await T(),{profit:0,income:0,rep:0});
  assert.deepEqual(errs,[]);console.log(w+' ok')}));await br.close()})().catch(e=>{console.error(e);process.exit(1)});
