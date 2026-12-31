// The Blobwatch placeholder in a preview folder served on port 8200.   node test/soon.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:800}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.locator('#modes button',{hasText:'Scout'}).click();
  const names=(await p.locator('#rail').innerText()).split('\n').map(s=>s.trim());assert.equal(names[names.indexOf('Target finder')+1]||names.filter(Boolean)[2],'Blobwatch',names.join());
  await p.locator('#rail').getByText('Blobwatch').click();await p.getByRole('heading',{name:'Coming soon'}).waitFor();assert.equal(await p.evaluate(()=>location.hash),'#blobwatch');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:`/tmp/shots/soon-${w}.png`});
  await p.locator('#rail').getByText('Battle History').click();assert(!await p.getByRole('heading',{name:'Coming soon'}).isVisible());assert.deepEqual(errs,[]);await p.close()}
console.log('placeholder passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
