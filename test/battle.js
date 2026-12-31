// Battle History: pasted reports are saved under each player and not laid out above the list; a side with no name can still be named.
//   node build/preview.js <folder>, serve it on 8200, then NODE_PATH=... node test/battle.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const U=(a,b)=>`Unit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nFighters\t${a}\t${b}\t3\t3\t0\nCruiser\t20\t17\t33.6\t31.2\t2.6\n`;
const rep=(when,a,d)=>`Battle Report\nServer\tCosmos\nLocation\tC38:45:82:10\nTime\t${when}\nAttack Force\n${a?`Player\t${a}\n`:''}${U(100,50)}Defensive Force\nPlayer\t${d}\n${U(80,0)}`;
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const c=await br.newContext({viewport:{width:w,height:850},timezoneId:'America/New_York'}),p=await c.newPage(),errs=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.stack));
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.evaluate(()=>{location.hash='tech-reader'});await p.waitForTimeout(300);
  const paste=t=>p.evaluate(t=>{const e=document.getElementById('tech-rep');e.value=t;e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true}))},t).then(()=>p.waitForTimeout(400));
  const kept=n=>p.evaluate(n=>AETECH.player('Cosmos',AEN.who(n)).reports.length,n),out=()=>p.locator('#tech-out').innerHTML();
  await paste(rep('2026-12-30 23:34:07','[SMP] Battle Orion','[DEMO] Battle Vega'));
  assert.equal(await out(),'');assert.match(await p.locator('#tech-saved').innerText(),/^Read 1 report: added 2 players/);assert.equal(await kept('Battle Orion'),1);assert.equal(await kept('Battle Vega'),1);
  await p.fill('#tech-find','Orion');await p.evaluate(()=>document.querySelector('#tech-tl [data-hist]').click());assert.equal(await p.locator('#tech-tl .hs [data-cps]').count(),1);
  assert(await p.evaluate(()=>{const k=document.querySelector('#tech-tl .hs [data-cps]').dataset.cps;return AETECH.copyData(k).fleet.length===2&&!!AETECH.reportOf(k)}),'copying and opening the report');
  if(shots)await p.screenshot({path:`${shots}/battle-${w}.png`});
  await p.fill('#tech-find','');
  // two at once, one with a side that has no name
  await paste(rep('2026-12-29 10:00:00','[SMP] Battle Orion','[DEMO] Battle Vega')+rep('2026-12-28 10:00:00','','[DEMO] Battle Vega'));
  assert.equal(await p.locator('#tech-out form').count(),1);assert.equal(await p.locator('#tech-out > *').count(),1);
  if(shots)await p.screenshot({path:`${shots}/noname-${w}.png`});
  await p.fill('#tech-out input','[NEW] Typed Name');await p.click('#tech-out button');await p.waitForTimeout(300);
  assert.equal(await out(),'');assert.equal(await kept('Typed Name'),1);assert.equal(await kept('Battle Vega'),3);
  await p.evaluate(()=>{const e=document.getElementById('tech-ccD');e.value=3;e.dispatchEvent(new Event('change'));document.getElementById('tech-run').click()});assert.equal(await out(),'');
  await paste('hello');assert.match(await p.locator('#tech-out').innerText(),/couldn't find any unit lines/);await p.click('#tech-clear');assert.equal(await out(),'');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await c.close();}
await br.close();console.log('battle history: all good')})().catch(e=>{console.error(e);process.exit(1)});
