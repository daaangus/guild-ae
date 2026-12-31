// Every time shows in the viewer's own time zone, in several zones, across a daylight saving change, and reads back right for someone elsewhere.
//   node build/preview.js <folder>, serve it on 8200, then NODE_PATH=... node test/times.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const U=(a,b)=>`Unit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nFighters\t${a}\t${b}\t3\t3\t0\n`,W='2026-12-30 23:34:07'; // server time, GMT+1, so 22:34:07 UTC
const report=`Battle Report\nServer\tCosmos\nLocation\tC38:45:82:10\nTime\t${W}\nAttack Force\nPlayer\t[SMP] Sample Orion lvl 30.1\n${U(100,50)}Defensive Force\nPlayer\t[DEMO] Sample Vega lvl 28.2\n${U(80,0)}Total cost of units destroyed: 650 ( Attacker: 250 ; Defender: 400 )\n`;
const ZONES=[['America/New_York','EST','Dec 30, 2026 17:34'],['Europe/Berlin','GMT+1','Dec 30, 2026 23:34'],['Asia/Kolkata','GMT+5:30','Dec 31, 2026 04:04'],['Australia/Sydney','GMT+11','Dec 31, 2026 09:34']];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),stamps=[],saved=[];
await Promise.all(ZONES.map(async([zone,label,long])=>{for(const w of [1280,390]){
  const c=await br.newContext({viewport:{width:w,height:850},timezoneId:zone,locale:'en-US'}),p=await c.newPage(),errs=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>errs.push(e.stack));
  const NOW=Date.UTC(2026,11,31,12,0,0);await p.clock.install({time:NOW});
  const go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(150)},fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  for(const h of ['home','events','target-finder','tech-reader','player-profiles','time-zones','invasion','scouts','account']){await go(h);assert.equal(await p.locator('#gtz').innerText(),`All times are your local time (${label})`);assert(await p.locator('#gtz').isVisible(),h);assert(await p.evaluate(()=>{scrollTo(0,0);const r=document.createRange();r.selectNodeContents(document.getElementById('gtz'));const b=r.getBoundingClientRect();return [b.left+2,b.right-2].every(x=>document.elementFromPoint(x,b.top+b.height/2)?.id==='gtz')}),h+': the line is covered');await fits();
    assert(!/Eastern|server time/i.test(await p.locator('.tool:not([hidden])').innerText()),h+' still talks of another clock');}
  // Target finder: when a player was set to be ignored
  await go('target-finder');await p.evaluate(()=>document.querySelector('#tab-tf [data-ign]').click());await p.waitForTimeout(300);
  const flat=t=>t.replace(/\s+/g,' '),want=await p.evaluate(()=>new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}));assert.equal(flat(await p.locator('#tab-tf .igat').first().textContent()),flat(want));
  // Battle History: a report with the game's own time, and one without any
  await go('tech-reader');await p.evaluate(t=>{const e=document.getElementById('tech-rep');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},report);await p.evaluate(()=>document.getElementById('tech-run').click());await p.waitForTimeout(300);
  assert((await p.locator('#tab-tech').innerText()).includes(long),long+' not in Battle History');
  const tech=()=>p.evaluate(()=>JSON.stringify(AETECH.attacks()));assert((await tech()).includes('2026-12-30 23:34'),'saved as the game wrote it');
  await p.evaluate(t=>{const e=document.getElementById('tech-rep');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},report.replace(/Time.*\n/,'').replace(/Orion/,'Nova'));await p.evaluate(()=>document.getElementById('tech-run').click());await p.waitForTimeout(300);
  stamps.push(await p.evaluate(()=>GUILD.serverStamp(Date.now())));saved.push(await p.evaluate(()=>{const o=AETECH.player('Cosmos',AEN.who('Sample Nova'));return JSON.stringify(o.reports.map(r=>r.w))}));
  if(shots)await p.screenshot({path:`${shots}/battle-${label.replace(/\W/g,'')}-${w}.png`});
  // the pop-up with the whole report
  await p.evaluate(async t=>{const id=AEBR.keep(t);await AEBR.open(id&&id.id||id)},{text:report,srv:'Cosmos',when:'2026-12-30 23:34',loc:'C38:45:82:10',who:'Test'});
  const pop=await p.locator('#brd').innerText();assert.equal(pop.split(long).length-1,2,'pop-up: '+pop.slice(0,300));await p.evaluate(()=>document.getElementById('brd').close());
  // Invasion report
  await go('invasion');await p.evaluate(t=>{const e=document.getElementById('inv-paste');e.value=t;document.getElementById('inv-pasteGo').click()},report);await p.waitForTimeout(300);
  const inv=await p.locator('#tab-inv').evaluate(e=>e.textContent);assert(inv.includes(long.replace(/, 2026 /,', ')),'invasion: '+long);assert(!inv.includes(W));
  // Scout tracker: typed in local time, shown in local time
  await go('scouts');await p.evaluate(()=>{document.getElementById('sc-loc').value='C38:45:82:10'});await p.evaluate(()=>{document.getElementById('sc-when').value='10:15:00'});await p.evaluate(()=>document.querySelector('#sc-run,#sc-go')?.click());await p.evaluate(()=>document.getElementById('sc-when').dispatchEvent(new Event('change',{bubbles:true})));await p.waitForTimeout(300);
  const sc=await p.locator('#tab-scout').innerText();assert(/the landing at [A-Z][a-z]{2} \d+, 10:15:00/.test(sc),'scouts: '+(sc.match(/Counted from.{60}/)||[sc.slice(0,500)])[0]);
  // your own timer: a clock time is local, and so is what it answers
  await go('events');await p.fill('#ev-manN','Zone check');await p.fill('#ev-manT','11:45 pm');await p.click('#ev-man [type=submit]');assert(/11:45:00\sPM/.test(await p.locator('#ev-shotMsg').innerText()));
  await fits();if(shots)await p.screenshot({path:`${shots}/events-${label.replace(/\W/g,'')}-${w}.png`});
  assert.deepEqual(errs,[]);await c.close();
}}));
// members in every zone stamp the same moment the same way
assert.equal(new Set(stamps).size,1);assert.equal(new Set(saved).size,1);assert.equal(JSON.parse(saved[0])[0],'2026-12-31 13:00');
// summer: the page's zone name and the shown time follow daylight saving
const c=await br.newContext({timezoneId:'America/New_York'}),p=await c.newPage();await p.clock.install({time:Date.UTC(2027,5,1,12)});await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
assert.equal(await p.locator('#gtz').innerText(),'All times are your local time (EDT)');assert.deepEqual(await p.evaluate(()=>[GUILD.localTime('2027-06-01 13:00'),GUILD.localTime('2027-01-01 13:00'),GUILD.localTime('2027-01-01')]),['Jun 1, 2027 08:00','Jan 1, 2027 07:00','Jan 1, 2027']);
await br.close();console.log('times: all good')})().catch(e=>{console.error(e);process.exit(1)});
