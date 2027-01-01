// Groups in a preview folder served on port 8200: the owner's Groups tab, and what each person then sees.
//   node build/preview.js <folder>, serve it on 8200, then node test/groups.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const ready=()=>p.waitForSelector('#acct-b'),as=async(n,none)=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await (none?p.getByText('One step left').waitFor():ready())};
  // every server button in every tool, whether its tool is open or not
  const servers=()=>p.evaluate(async()=>{for(const h of ['home','events','target-finder','tech-reader','player-profiles','time-zones','invasion','scouts','trade-routes']){location.hash=h;await new Promise(r=>setTimeout(r,60))}return [...new Set([...document.querySelectorAll('#srvbar button')].map(b=>b.dataset.s||b.dataset.v))].sort().join()});
  const groups=async()=>{await p.evaluate(()=>{location.hash='groups'});await p.waitForSelector('#gr-list .gr-card')},card=n=>p.locator('.gr-card',{has:p.getByRole('heading',{name:n,exact:true})});
  const text=async(h,re)=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(150);return re.test(await p.locator('.tool:not([hidden])').innerText())},stored=()=>p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>[...new Set(r.data.map(x=>x.data.srv))].sort().join()));
  await p.goto('http://localhost:8200/');await ready();assert.equal(await servers(),'Altair,Cosmos');
  await groups();assert.equal(await p.locator('.gr-free h2').innerText(),'No group yet (1)');await p.waitForTimeout(150);await p.screenshot({path:`/tmp/shots/groups-${w}.png`,fullPage:true});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await as('Sample pilot (member)');assert.equal(await servers(),'Cosmos');assert.equal(await stored(),'Cosmos');assert(await text('tech-reader',/Vega/));assert(!await text('tech-reader',/Cedar/));assert(!await text('groups',/New group/));
  await p.click('#acct-b');assert(!/Altair/.test(await p.innerText('#acct-m')));await p.screenshot({path:`/tmp/shots/pilot-${w}.png`});await p.keyboard.press('Escape');
  // an Altair page pasted by someone who is only in Cosmos is turned away, whatever tool it is pasted in
  const before=await p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.length));
  await p.fill('#gpaste','Player\tLocation\tDestination\tArrival\n[X] Y\tA40:12:13:14\tA40:12:13:15\t100\nFleet Size: 5');await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(300);assert(/not in a group for/.test(await p.innerText('#gpp')));
  assert.equal(await p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.length)),before);
  await as('sample-trader (member)');assert.equal(await servers(),'Altair');assert.equal(await stored(),'Altair');assert(await text('tech-reader',/Cedar/));assert(!await text('tech-reader',/Vega/));await p.screenshot({path:`/tmp/shots/trader-${w}.png`});
  await as('Sample captain (officer)');assert.equal(await servers(),'Altair,Cosmos');assert(!await text('groups',/New group/));await p.evaluate(()=>{location.hash='members'});await p.waitForSelector('#mb-list .row');assert(!(await p.locator('#rail').innerText()).includes('Data Access'));
  await as('Sample helper (admin)');assert.equal(await servers(),'Cosmos');
  await as('Sample recruit (member)',1);await p.screenshot({path:`/tmp/shots/recruit-${w}.png`});
  // the owner moves people, and the change shows for them
  await as('Preview tester (owner)');await groups();
  await p.getByRole('button',{name:'Add to Altair guild'}).click();await p.locator('.gr-free').waitFor({state:'detached'});
  await card('Altair guild').locator('select').selectOption({label:'Sample pilot'});await p.getByRole('button',{name:'Take Sample pilot out of Altair guild'}).waitFor();
  await p.getByRole('button',{name:'Take sample-trader out of Altair guild'}).click();await p.locator('.gr-free').waitFor();
  await p.getByRole('button',{name:'+ New group'}).click();await p.click('.gr-form .go');assert(/name/.test(await p.innerText('.gr-bad')));await p.fill('.gr-form [type=text]','Leaders');await p.click('.gr-form .go');assert(/Tick/.test(await p.innerText('.gr-bad')));await p.screenshot({path:`/tmp/shots/new-${w}.png`,fullPage:true});
  await p.check('.gr-form [value=Cosmos]');await p.check('.gr-form [value=Altair]');await p.click('.gr-form .go');await card('Leaders').waitFor();
  await card('Leaders').getByRole('button',{name:'Delete'}).click();await card('Leaders').getByRole('button',{name:'Press again to delete'}).click();await card('Leaders').waitFor({state:'detached'});
  await p.evaluate(()=>{location.hash='members'});await p.waitForSelector('#mb-list .row');assert(/Groups: Altair guild, Cosmos guild|Groups: Cosmos guild, Altair guild/.test(await p.innerText('#mb-list')));await p.waitForTimeout(150);await p.screenshot({path:`/tmp/shots/members-${w}.png`,fullPage:true});
  // moved to a server they gave no player name for: asked for it first, and only that server is offered
  {const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'Sample recruit (member)'});await nav;await p.waitForSelector('#gname');assert.deepEqual(await p.locator('#gname option').allTextContents(),['Altair']);await p.fill('#gname input','Recruit A');await p.click('#gname [type=submit]');await ready();assert.equal(await servers(),'Altair')}
  await as('Sample pilot (member)');assert.equal(await servers(),'Altair,Cosmos');await as('sample-trader (member)',1);
  assert.deepEqual(errs,[]);await p.close()}
console.log('groups passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
