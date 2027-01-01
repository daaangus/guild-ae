// Beta testers in a preview folder served on port 8200: who sees Blobwatch and Attack history, and the owner's tick box.
//   node build/preview.js <folder>, serve it on 8200, then node test/beta.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const BASE=['Server time\t12:00:00','Base Name\tLocation\tOccupier','Made-up base\tC01:10:11:12','Base Owner\t[AA] One','Economy\t120','Fleet\tPlayer\tArrival\tSize','A\t[AA] One\t\t100,000','B\t[AA] Two\t\t200,000','C\t[BB] Three\t\t300,000','','Defenses (100%)','Barracks','5 / 5'].join('\n');
const run=async(br,w)=>{const p=await br.newPage({viewport:{width:w,height:900}}),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=300)=>p.waitForTimeout(t),as=async n=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await p.waitForSelector('#acct-b');await wait(1200)};
  const shot=async n=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' scrolls sideways');if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  const rail=m=>p.evaluate(m=>{document.querySelector(`#modes [data-mode=${m}]`).click();return new Promise(r=>setTimeout(()=>r([...document.querySelectorAll('#rail [data-i] span:first-child')].map(x=>x.textContent)),150))},m);
  const shown=()=>p.evaluate(()=>[...document.querySelectorAll('.tool')].filter(x=>!x.hidden).map(x=>x.id).join()),rows=()=>p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.filter(x=>x.coll==='blob').length));
  const paste=async()=>{await p.fill('#gpaste',BASE);await p.locator('#gpaste').dispatchEvent('paste');await wait(900);return p.innerText('#gpp')};
  const help=async()=>{await p.click('#ph-b');const t=await p.innerText('#ph');await p.keyboard.press('Escape');return t};
  const sees=async()=>{assert((await rail('scout')).includes('Blobwatch (Beta)'));assert.deepEqual(await rail('plan'),['Attack planner','Attack history (Beta)']);assert(/Blobwatch \(Beta\)/i.test(await help()));
    await p.evaluate(()=>{location.hash='blobwatch'});await wait();assert.equal(await shown(),'tab-blob');assert.equal(await p.textContent('#tab-blob h1'),'Blobwatch (Beta)');assert(await p.locator('.bl-card').count()>1);await shot('beta-blobs');
    await p.evaluate(()=>{location.hash='attack-history'});await wait();assert.equal(await shown(),'tab-hist');assert(await p.isVisible('#hi-srv button')||await p.evaluate(()=>GUILD.servers.length===1));assert(/Open Blobwatch \(Beta\)/.test(await paste()))};
  const not=async(tools=true)=>{for(const m of tools?['scout','plan']:[])assert(!/blob|history \(beta|attack history/i.test((await rail(m)).join()));
    for(const h of ['blobwatch','attack-history']){await p.evaluate(h=>{location.hash=h},h);await wait();assert(!/tab-(blob|hist)/.test(await shown()),h)}
    assert.equal(await rows(),0);if(tools){assert(!/blob/i.test(await help()));assert(!/blob/i.test(await paste()))}assert(!/beta|blobwatch|attack history/i.test(await p.evaluate(()=>document.body.innerText.replace(document.getElementById('pvw').innerText,''))))};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await wait(1200);await sees();await p.keyboard.press('Escape');await p.evaluate(()=>{document.getElementById('gpp').hidden=true});await shot('beta-history');
  await as('Sample pilot (member)');await sees();
  for(const n of ['Sample recruit (member)','Sample captain (officer)','Sample ally (invasion only)'])if(await p.locator('#pvw-r option',{hasText:n}).count()){const none=n.includes('recruit');await as(n);if(!none)await not(!n.includes('ally'));if(n.includes('captain')){await p.evaluate(()=>{location.hash='members'});await wait(600);assert.equal(await p.locator('#mb-list .row').count()>3,true);assert.equal(await p.locator('#mb-list .beta').count(),0)}}
  // the owner ticks it for one person and takes it from another: both see the difference the next time the page opens
  await as('Preview tester (owner)');await p.evaluate(()=>{location.hash='members'});const box=n=>p.getByRole('checkbox',{name:n+' is a beta tester'});await box('Sample helper').waitFor();assert(await box('Sample pilot').isChecked());assert(!await box('Sample helper').isChecked());assert.equal(await box('Preview tester').count(),0);assert.equal(await box('sample-kite').count(),0);
  await box('Sample helper').check();await wait();await box('Sample pilot').uncheck();await wait();assert.equal(await p.innerText('#mb-msg'),'');await shot('beta-members');
  await as('Sample helper (admin)');await sees();await as('Sample pilot (member)');await not();
  // a change that isn't saved goes back
  await as('Preview tester (owner)');await p.evaluate(()=>{location.hash='members';GUILD.setBeta=async()=>{throw new Error('no answer')}});await box('Sample pilot').click();await wait();assert(!await box('Sample pilot').isChecked());assert(/not saved: no answer/.test(await p.innerText('#mb-msg')));
  assert.deepEqual(errs,[]);await p.close();console.log('ok',w)};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});for(const w of [1280,390])await run(br,w);console.log('beta passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
