// The attack history at the bottom of the Attack planner, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/history.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const U=(n,a,b)=>`Unit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\n${n}\t${a}\t${b}\t3\t3\t0\n`;
const rep=(when,a,d,lost,loot,deb,pil,at='C38:45:82:10')=>`Battle Report\nServer\t${at[0]==='A'?'Altair':'Cosmos'}\nLocation\tPasted base (${at})\nTime\t${when}\nAttack Force\nPlayer\t${a}\n${U('Cruiser',20,17)}Defensive Force\nPlayer\t${d}\n${U('Fighters',80,0)}Total cost of units destroyed: Attacker: ${lost} ; Defender: 400\nLoot: Attacker: +${loot} ; Defender: +90\nNew debris in space: ${deb}\n${a} got ${pil} credits for pillaging the base\n`;
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,820,390].map(async w=>{const p=await br.newPage({viewport:{width:w,height:900},timezoneId:'America/New_York',locale:'en-US'}),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=250)=>p.waitForTimeout(t),fits=async n=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' scrolls sideways'),go=()=>p.evaluate(()=>AEMODE.go(AEMODE.byId('plan'))).then(()=>wait());
  const shot=async n=>{if(shots)await p.locator('#ev-hist').screenshot({path:`${shots}/${n}-${w}.png`})};
  // player: [attacks, income, lost, profit, margin]
  const table=()=>p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#ev-hist .hp')].map(r=>{const c=[...r.cells].map(x=>x.textContent);return[c[0].replace(/^\[.*?\]\s*/,''),[c[1],c[3],c[4],c[5],c[6]].join(' ')]})));
  const names=()=>p.evaluate(()=>[...document.querySelectorAll('#ev-hist .hp td:first-child button')].map(b=>b.textContent.replace(/^\[.*?\]\s*/,'')));
  const paste=t=>p.evaluate(t=>{document.getElementById('inv-paste').value=t;document.getElementById('inv-pasteGo').click()},t).then(()=>wait());
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await wait(1500);await go();
  assert(await p.evaluate(()=>{const l=[...document.getElementById('ev-planv').children];return l[l.length-1].id==='ev-hist'}),'at the bottom');
  // totals by hand; the battle where Sample Lyra was attacked is not there, and the Altair one has its own server
  const start={'Sample Nova':'3 64,800 22,600 +42,200 +186.7%','Sample Vega':'1 5,800 0 +5,800 No losses','Sample Rigel':'1 7,800 11,400 −3,600 −31.6%','Sample Kite':'1 4,500 3,900 +600 +15.4%','Sample Orion':'1 40,700 14,200 +26,500 +186.6%'};
  assert.deepEqual(await table(),start);assert.deepEqual(await names(),['Sample Nova','Sample Vega','Sample Rigel','Sample Kite','Sample Orion']);
  assert.match((await p.innerText('#ev-hist .h-sum')).replace(/\s+/g,' '),/Players 5 Attacks 7 Profit \+71,500 Margin \+137\.2%/i);
  await fits('history');await p.locator('[data-hopen]').first().click();await wait();assert.equal(await p.locator('#ev-hist .hb').count(),3);await fits('battles');await shot('history');
  await p.evaluate(()=>AEPLANS.redraw());assert.equal(await p.locator('#ev-hist .hb').count(),3);
  // sorting, both ways of asking
  if(w>760){await p.click('[data-hsort=margin]');await wait();assert.deepEqual((await names()).slice(0,2),['Sample Vega','Sample Nova']);await p.click('[data-hsort=margin]');await wait();assert.equal((await names())[0],'Sample Rigel')}else{await p.selectOption('#ev-hsort','profit');await wait();assert.deepEqual((await names()).slice(0,2),['Sample Nova','Sample Orion'])}
  // the same numbers as the Invasion report for a single pasted battle
  await p.evaluate(()=>{document.getElementById('inv-clear').click();document.getElementById('inv-clear').click()});await wait();assert.deepEqual(await table(),start,'starting the report over keeps the history');
  const one=rep('2026-12-30 23:34:07','[DEMO] Sample Lyra','[NEW] Pasted Player','1,000','700','600','1,200');
  await paste(one);assert.equal((await table())['Pasted Player'],'1 2,500 1,000 +1,500 +150.0%');assert.match((await p.locator('#inv-summary').textContent()).replace(/\s+/g,' '),/\+1,500.*\+150\.0%/);
  await paste(one);assert.equal((await table())['Pasted Player'][0],'1','pasted twice');
  await p.evaluate(()=>{document.getElementById('inv-clear').click();document.getElementById('inv-clear').click()});await paste(one);assert.equal((await table())['Pasted Player'],'1 2,500 1,000 +1,500 +150.0%','pasted again after starting over');
  // leaving debris out, a battle where you defended, and a removed battle
  await p.evaluate(()=>{const e=document.getElementById('inv-debrisOn');e.value='0';e.dispatchEvent(new Event('change',{bubbles:true}))});await wait();await p.evaluate(()=>AEPLANS.redraw());assert.equal((await table())['Pasted Player'],'1 1,900 1,000 +900 +90.0%');assert.match(await p.locator('#ev-hist details').textContent(),/Debris is left out/);
  await paste(rep('2026-12-29 10:00:00','[NEW] Someone Else','[DEMO] Sample Lyra','500','10','20','30'));await p.evaluate(()=>AEPLANS.redraw());assert(!(await names()).includes('Someone Else'));
  await p.locator('[data-hopen]',{hasText:'Pasted Player'}).click();await wait();const x=p.locator('.hb',{hasText:'Pasted base'}).locator('[data-hdel]');await x.click();await wait();assert.match(await x.innerText(),/Tap again/);await x.click();await wait();assert(!(await names()).includes('Pasted Player'));await p.evaluate(()=>AEINV.render());await p.evaluate(()=>AEPLANS.redraw());assert(!(await names()).includes('Pasted Player'),'stays removed');
  // hidden while an attack is edited or open; the other server has its own
  await p.locator('.at-row [data-act=edit]').first().click();await wait();assert(!await p.locator('#ev-hist').isVisible());await p.click('#ev-plBar [data-act=all]');await wait();assert(await p.locator('#ev-hist').isVisible());
  await p.locator('.at-row .at-n button').first().click();await wait();assert(!await p.locator('#ev-hist').isVisible());await go();
  await p.evaluate(()=>GUILD.setServer('Altair'));await wait();await p.evaluate(()=>{const e=document.getElementById('inv-debrisOn');e.value='1';e.dispatchEvent(new Event('change',{bubbles:true}))});await p.evaluate(()=>AEPLANS.redraw());assert.deepEqual(await table(),{'Sample Birch':'1 7,700 2,400 +5,300 +220.8%'});
  await paste(rep('2026-12-28 10:00:00','Sample Altan','[NEW] Altair Player','1,000','700','600','1,200','A40:45:82:10'));await p.evaluate(()=>AEPLANS.redraw());assert((await names()).includes('Altair Player'),'your name on Altair counts too');await p.evaluate(()=>GUILD.setServer('Cosmos'));
  // everything was saved: what the database holds after the wait is what is shown. Another member sees none of it.
  await wait(2200);await p.evaluate(()=>{window.previewKeep('me');location.reload()});await wait(500);await p.waitForSelector('#acct-b');await wait(1500);await go();assert.deepEqual(await table(),start);
  await p.evaluate(()=>{window.previewKeep('p3');location.reload()});await wait(500);await p.waitForSelector('#acct-b');await wait(1500);await go();assert.match(await p.innerText('#ev-hist'),/No attacks yet on Cosmos/);await fits('empty');await shot('empty');
  assert.deepEqual(errs,[]);await p.close();console.log('ok',w)}));
console.log('history passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1500));process.exit(1)});
