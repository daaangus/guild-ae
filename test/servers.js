// Every page follows the server buttons at the top, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/servers.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),shots=process.argv[3];
await Promise.all([1280,390].map(async w=>{const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const wait=()=>p.waitForTimeout(150),go=async id=>{await p.evaluate(id=>AEMODE.go(AEMODE.byId(id)),id);await wait()};
  const top=()=>p.evaluate(()=>[...document.querySelectorAll('#srvbar button[aria-pressed=true]')].filter(b=>b.offsetParent).map(b=>b.dataset.s||b.dataset.v).join()),press=async n=>{await p.locator('#srvbar button:visible',{hasText:n}).click();await wait()};
  // Player profiles draws its buttons only while it is open
  const all=()=>p.evaluate(()=>[...new Set([...document.querySelectorAll('#srvbar>:not(#pp-srv) button[aria-pressed=true]')].map(b=>b.dataset.s||b.dataset.v))].join()),text=()=>p.locator('.tool:not([hidden])').innerText();
  const PAGES=['home','prof','tzcert','tfl','tfm','tft','jw','tech','plan','today','inv'];
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await wait();
  // a pick on any page holds on every other page
  for(const from of PAGES){await go(from);const n=await top()==='Cosmos'?'Altair':'Cosmos';await press(n);assert.equal(await all(),n,from);for(const to of PAGES){await go(to);assert.equal(await top(),n,from+' to '+to)}}
  // no page has server buttons or a server menu of its own (the Account page and the Admin page show both servers side by side)
  for(const id of [...PAGES,'tz','tzadd','names']){await go(id);assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.tool:not([hidden]) :is(button,option)')].filter(b=>/^(Cosmos|Altair)$/.test(b.textContent.trim())).map(b=>b.outerHTML)),[],id)}
  // jump gates and wormholes
  await go('jw');await press('Cosmos');assert(/Wormhole speed on Cosmos/.test(await text()));
  await p.fill('#jw-loc','A40:12:13:14');await p.click('#jw-add');assert(/at the top first/.test(await p.innerText('#jw-st')));
  await p.fill('#jw-loc','C01:12:13:14');await p.fill('#jw-v','7');await p.click('#jw-add');assert(/C01:12:13:14/.test(await text()));
  if(shots)await p.screenshot({path:`${shots}/jw-${w}.png`});
  await press('Altair');assert(/Wormhole speed on Altair/.test(await text())&&!/C01:12:13:14/.test(await text()));
  await p.fill('#jw-loc','A40:12:13:14');await p.fill('#jw-v','5');await p.click('#jw-add');assert(/Saved A40:12:13:14/.test(await text()));
  // a player opens on the picked server, or where something is saved about them
  await go('prof');const open=async n=>{await p.fill('#pp-q',n);await p.locator('#pp-sug [role=option]').first().click();await wait()};
  await open('Sample Vega');assert.equal(await top(),'Cosmos');assert.equal(await all(),'Cosmos');await press('Altair');assert(/Nothing saved for this player on Altair/.test(await text()));await go('home');await go('prof');assert.equal(await top(),'Altair');if(shots)await p.screenshot({path:`${shots}/prof-${w}.png`});
  await open('Sample Cedar');assert.equal(await top(),'Altair');assert(!/Nothing saved for this player on/.test(await text()));
  // an attack plan opens on its own server, and the other server's button leads to that server's list
  await go('plan');await press('Cosmos');await p.locator('#tab-ev button:visible',{hasText:'New plan'}).click();await wait();await press('Altair');await go('home');await p.waitForTimeout(6500);await p.locator('[data-pp]').first().click();await wait();
  assert.equal(await top(),'Cosmos');assert.equal(await p.evaluate(()=>document.documentElement.dataset.evp),'page');await press('Altair');assert.equal(await p.evaluate(()=>document.documentElement.dataset.evp),'');assert(/Attack plans on Altair/.test(await text()));
  // timers go to the picked server
  await go('today');await p.fill('#ev-manN','Test timer');await p.fill('#ev-manT','1:30:00');await p.click('#ev-man button');await wait();assert(/Test timer/.test(await p.innerText('#ev-watch')));if(shots)await p.locator('#ev-man').screenshot({path:`${shots}/timer-${w}.png`});await press('Cosmos');assert(!/Test timer/.test(await p.innerText('#ev-watch')));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // someone in one server's group only has that one
  {const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'sample-trader (member)'});await nav;await p.waitForSelector('#acct-b');await wait();for(const id of PAGES){await go(id);assert.equal(await top(),'Altair',id)}await go('jw');assert(/Wormhole speed on Altair/.test(await text())&&!/Cosmos/.test(await p.innerText('#tf-jwp')))}
  // someone whose category allows only the Invasion report has the buttons of their own servers there, and they work
  {const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'Sample ally (invasion only)'});await nav;await p.waitForSelector('#acct-b');await wait();
    const names=await p.evaluate(()=>[...document.querySelectorAll('#srvbar button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim())),own=await p.evaluate(()=>GUILD.servers);
    assert.deepEqual(names,own);for(const n of own){await press(n);assert.equal(await top(),n);assert.equal(await p.evaluate(()=>GUILD.server()),n)}
    await p.evaluate(()=>AEMODE.go(AEMODE.byId('jw')));await wait();assert(await p.locator('#tab-inv').isVisible());assert(!/Wormhole speed/.test(await text()))}
  assert.deepEqual(errs,[]);await p.close();console.log('ok ',w)}));
console.log('servers passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
