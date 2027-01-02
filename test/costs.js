// Plunder from a pasted Credits History page and repair costs typed for each battle on the Invasion report, in a preview folder served on port 8200. Made-up pages only.
//   node build/preview.js <folder>, serve it on 8200, then node test/costs.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const H=36e5,MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),p2=n=>String(n).padStart(2,'0'),T0=Date.UTC(2026,2,10,20,0,0); // server clock
const iso=t=>new Date(t).toISOString().slice(0,19).replace('T',' '),game=t=>{const d=new Date(t),c=iso(t).slice(11);return d.getUTCDate()+' '+MON[d.getUTCMonth()]+' '+d.getUTCFullYear()+(c==='00:00:00'?'':', '+c)};
const U=(n,a,b)=>`Unit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\n${n}\t${a}\t${b}\t3\t3\t0\n`;
const rep=(t,base,at,a='Sample Lyra',d='Sample Vega')=>`Battle Report\nServer\tCosmos\nLocation\t${base?base+' ('+at+')':at}\nTime\t${iso(t)}\nAttack Force\nPlayer\t${a}\n${U('Cruiser',20,17)}Defensive Force\nPlayer\t${d}\n${U('Fighters',80,0)}Total cost of units destroyed: Attacker: 600 ; Defender: 400\nLoot: Attacker: +100 ; Defender: +90\nNew debris in space: 50\n`;
const page=(rows,srv='Cosmos')=>`Ranks (12)\nServer: ${srv} ▼\n \tCredits History\t \nDate\tDescription\tCredits\tBalance\t\n${rows.map(([t,d,n,b])=>`${game(t)}\t${d}\t${n}\t${b}\t`).join('\n')}\nSummary Of The Last 24h\nPlunder Trade Routes\t+96\n`;
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,390].map(async w=>{const c=await br.newContext({viewport:{width:w,height:900},timezoneId:'America/New_York',locale:'en-US',permissions:['clipboard-read','clipboard-write']}),p=await c.newPage(),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=250)=>p.waitForTimeout(t),T=async()=>{const t=(await p.locator('#inv-summary').textContent()).replace(/\s+/g,' '),n=k=>+t.match(new RegExp(k+'\\s*([+-]?[\\d,]+)'))[1].replace(/,/g,'');return{profit:n('Total profit'),income:n('Income'),rep:n('Repair costs')}};
  const ready=async()=>{await p.waitForSelector('#acct-b');await wait(1500);await p.evaluate(()=>AEMODE.go(AEMODE.byId('inv')));await wait()},S=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ae-invasion')));
  const paste=async t=>{await p.evaluate(t=>{document.getElementById('inv-paste').value=t;document.getElementById('inv-pasteGo').click()},t);await wait();return p.innerText('#inv-pasteMsg')};
  const id=async f=>(await S()).reports.find(f).id,box=(k,i)=>p.locator(`[data-rc=${k}][data-rcid="${i}"]`),val=(k,i)=>box(k,i).inputValue(),type=async(k,i,v)=>{await box(k,i).fill(v);await box(k,i).press('Tab');await wait()};
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'scrolls sideways'),tap2=async()=>{await p.click('#inv-clear');await p.click('#inv-clear');await wait()};
  await p.goto('http://localhost:8200/');await ready();
  // the sample: one plunder on its battle, one without; the old totals are named, not counted, and stay saved
  assert.equal(await p.locator('#inv-trSum,#inv-repairSum').count(),0);assert.equal(await val('plunder','h3'),'1,850');assert.equal(await val('repair','h3'),'650');const a=await T();assert.equal(a.rep,650);
  assert.match(await p.innerText('.xold'),/3,500 trade routes and 2,400 repair costs, are no longer counted/);assert.match(await p.innerText('.xloose summary'),/1 plunder line without a battle, 740 credits/);
  await p.click('.xloose summary');await p.locator('#inv-locs').scrollIntoViewIfNeeded();if(shots)await p.locator('section:has(>#inv-locs)').screenshot({path:`${shots}/battle-costs-${w}.png`});await fits();
  await p.click('[data-xold]');await wait();assert.equal(await p.locator('.xold').count(),0);assert.equal((await S()).extras.length,2);
  // put it with a battle by hand, and back
  await p.selectOption('[data-xput=pb]','h2');await wait();assert.equal(await val('plunder','h2'),'740');assert.equal((await T()).income,a.income+740);assert(await p.isVisible('[data-xput=pb]'));await p.selectOption('[data-xput=pb]','');await wait();assert.equal((await T()).income,a.income);
  // typing: counts at once, keeps the focus moving, refuses words
  await box('repair','h1').fill('1200');await box('repair','h1').press('Shift+Tab');await wait();assert.equal(await p.evaluate(()=>document.activeElement.dataset.rc+document.activeElement.dataset.rcid),'plunderh1');assert.deepEqual(await T(),{profit:a.profit-1200,income:a.income,rep:1850});assert.equal(await val('repair','h1'),'1,200');
  await type('repair','h1','lots');assert.match(await p.innerText('#inv-rcMsg'),/as a number/);assert.equal(await val('repair','h1'),'1,200');await type('repair','h1','');assert.equal(await p.innerText('#inv-rcMsg'),'');assert.deepEqual(await T(),a);
  await box('plunder','h1').fill('12');await p.evaluate(()=>AEINV.render());assert.equal(await p.evaluate(()=>document.activeElement.value),'12','a redraw keeps what is being typed');await box('plunder','h1').fill('');await p.keyboard.press('Tab');await wait();
  // unticked battles count nothing
  await p.locator('#inv-locs [data-rx=h3]').uncheck();await wait();assert.equal((await T()).rep,0);await p.locator('#inv-locs [data-rx=h3]').check();await wait();assert.deepEqual(await T(),a);
  // the picture, the copied summary and Attack history agree
  await p.click('#inv-copy');await wait();assert((await p.evaluate(()=>navigator.clipboard.readText())).includes('Income: '+a.income.toLocaleString('en-US')));

  // from here on: pasted pages, starting from nothing
  await tap2();assert.deepEqual(await T(),{profit:0,income:0,rep:0});assert.equal(await p.locator('.xloose').count(),0);
  const rows=[[T0+2*H,'Plunder of trade route from 6 to 2','+96','54,502'],[T0+2*H,'Plunder of trade route from 6 to 2','+96','54,406'],[T0+H,'Repair of 1 Heavy Cruiser','-200','54,310'],[T0+4*H,'Plunder of trade route from Port to Town to Mill','+1,300','53,000'],[T0,'Pillage of 2','+900','52,000'],[T0,'Combat loot at C02:11:12:20','+100','51,000'],[T0-H,'Empire Income','+5,000','50,900']];
  assert.match(await paste(page(rows)),/^Added 3 plunder lines, 1,492 credits, for Cosmos\. 3 without a battle yet/);assert.equal((await T()).income,0);assert.match(await p.innerText('.xloose summary'),/3 plunder lines without a battle, 1,492/);
  assert.match(await paste(page(rows)),/Nothing new: 3 plunder lines already here/);
  // battles pasted after the credits page get theirs. Base "2" where you defended and one on the other end 7 hours away get nothing
  await paste(rep(T0,'2','C02:11:12:20')+rep(T0+2*H,'2','C02:50:12:20','Sample Nova','Sample Lyra')+rep(T0+9*H,'6','C02:60:12:20')+rep(T0+4*H,'Port to Town','C02:70:12:20'));
  const two=await id(r=>r.location==='C02:11:12:20'),own=await id(r=>r.location==='C02:50:12:20'),six=await id(r=>r.base==='6'),port=await id(r=>r.base==='Port to Town');
  assert.equal(await val('plunder',two),'192');assert.equal(await val('plunder',own),'');assert.equal(await val('plunder',six),'');assert.equal(await val('plunder',port),'1,300');assert.equal(await p.locator('.xloose').count(),0);
  // several battles at a base: the closest one; exactly 6 hours still counts, a second more doesn't
  await paste(rep(T0+5*H,'2','C02:11:12:20'));const late=await id(r=>r.time===iso(T0+5*H));assert.equal(await val('plunder',two),'192');
  const open=async()=>{for(const b of await p.locator('#inv-locs [data-ibt][aria-expanded=false]').all())await b.click()};
  await paste(page([[T0+11*H,'Plunder of trade route from 2 to 9','+40','60,040'],[T0+11*H+1e3,'Plunder of trade route from 2 to 9','+7','60,047'],...rows]));await open();assert.equal(await val('plunder',late),'40');assert.match(await p.innerText('.xloose summary'),/1 plunder line without a battle, 7/);
  // a typed number outlives later pastes, which are still shown; 0 counts none; empty puts the pasted one back
  await type('plunder',two,'5000');await paste(page([[T0+H,'Plunder of trade route from 2 to 9','+8','61,000']]));assert.equal(await val('plunder',two),'5,000');assert.match(await p.locator('td.rc',{has:box('plunder',two)}).innerText(),/Pasted: 200/);
  await type('plunder',two,'0');assert.equal(await val('plunder',two),'0');await type('plunder',two,'');assert.equal(await val('plunder',two),'200');
  // midnight has no clock time; a report without the base's name is found by the place the page itself gives
  const M=Date.UTC(2026,2,20);await paste(rep(M-H,'','C03:11:12:20')+rep(M-7*H,'Mid','C03:22:12:20'));
  await paste(page([[M,'Plunder of trade route from 8 to Nameless','+55','70,000'],[M-H,'Pillage of Nameless','+9','69,000'],[M-H,'Combat loot at C03:11:12:20','+9','68,000'],[M,'Plunder of trade route from Mid to 8','+66','67,000']]));
  assert.equal(await val('plunder',await id(r=>r.location==='C03:11:12:20')),'55');assert.equal(await val('plunder',await id(r=>r.base==='Mid')),'');
  await type('repair',two,'300');assert.equal(await p.evaluate(()=>{AEMODE.go(AEMODE.byId('hist'));return[...GUILD.hits().values()].filter(x=>x[1].loc==='C02:11:12:20').map(x=>[x[1].tr,x[1].rep].join()).sort().join(' ')}),'200,300 40,');
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('inv')));await wait();
  // the other server has its own lines, and neither sees the other's
  const c0=await T();await p.evaluate(()=>GUILD.setServer('Altair'));await wait();assert.match(await paste(page([[T0,'Plunder of trade route from 2 to 9','+77','1,000']],'Altair')),/for Altair/);assert.match(await p.innerText('.xloose summary'),/^1 plunder line without a battle, 77/);
  await p.evaluate(()=>GUILD.setServer('Cosmos'));await wait();assert.deepEqual(await T(),c0);assert.match(await p.innerText('.xloose summary'),/2 plunder lines/);
  assert.match(await paste(page([[T0,'Empire Income','+5,000','50,900']])),/No trade route plunder/);
  // pasted again after starting over: what was on a battle comes back
  await tap2();await paste(rep(T0,'2','C02:11:12:20'));await wait();const t2=await id(r=>r.base==='2');assert.equal(await val('repair',t2),'300');assert.equal(await val('plunder',t2),'200');
  // saved in the member's own record
  await wait(1500);const s=await p.evaluate(()=>window.supabase.createClient().from('private_records').select().then(r=>r.data.find(x=>x.user_id==='me'&&x.id==='invasion').data));assert.equal(s.reports[0].repair,300);
  await p.click('#inv-editToggle');await p.click('#inv-addOther');await wait();const i0=(await T()).income;await p.locator('#inv-extras [data-k=amount]').fill('100');await p.keyboard.press('Tab');await wait();assert.equal((await T()).income,i0+100);
  await fits();assert.deepEqual(errs,[]);console.log(w+' ok')}));await br.close()})().catch(e=>{console.error(e);process.exit(1)});
