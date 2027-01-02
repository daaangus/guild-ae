// Ignoring per galaxy, Clear all ignored, and the battle list by location, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/ignore.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}}),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=250)=>p.waitForTimeout(t),go=t=>p.evaluate(t=>AEMODE.go(AEMODE.byId(t)),t).then(()=>wait());
  const ready=async()=>{await p.waitForSelector('#acct-b');await wait(1200)},shot=n=>shots&&p.screenshot({path:`${shots}/${n}-${w}.png`});
  const gal=async g=>{await p.selectOption('#tf-gsel',g);await wait()},ign=()=>p.locator('#tf-out [data-ign]:checked').evaluateAll(l=>l.map(x=>x.dataset.ign).sort()),box=k=>p.locator(`#tf-out [data-ign="${k}"]`);
  const saved=async()=>{await wait(1500);return p.evaluate(()=>window.supabase.createClient().from('private_records').select().then(r=>r.data.find(x=>x.user_id==='me'&&x.id==='targets').data.servers.Cosmos))};
  await p.goto('http://localhost:8200/');await ready();await go('tf');
  // the list from before this release no longer counts, and stays saved
  await gal('C14');assert.deepEqual(await ign(),[]);assert(!await p.isVisible('#tf-igc'));await gal('C01');assert.deepEqual(await ign(),[]);
  // ignoring here leaves the other galaxy alone
  await box('sample nova').check();await box('sample vega').check();assert.deepEqual(await ign(),['sample nova','sample vega']);await shot('ignore');
  await gal('C14');assert.deepEqual(await ign(),[]);await box('sample vega').check();
  const all=['C01|sample nova','C01|sample vega','C14|sample vega','sample kite','sample vega'];{const s=await saved();assert.deepEqual(s.ign.sort(),all);assert(s.igt['C01|sample nova']&&s.igt['sample vega'])}
  // clear all: this galaxy only, with an undo
  await gal('C01');await p.click('#tf-igc');assert.deepEqual(await ign(),[]);assert.match(await p.innerText('#tf-igm'),/Stopped ignoring 2 players in C01\. Undo/);assert(!await p.isVisible('#tf-igc'));await shot('cleared');
  await p.click('#tf-igu');assert.deepEqual(await ign(),['sample nova','sample vega']);assert.deepEqual((await saved()).ign.sort(),all);
  await box('sample nova').uncheck();assert.deepEqual(await ign(),['sample vega']);await p.click('#tf-igc');assert.match(await p.innerText('#tf-igm'),/1 player in/);await gal('C14');assert(!await p.isVisible('#tf-igm'));assert.deepEqual(await ign(),['sample vega']);
  // it is still so after a reload
  await saved();const nav=p.waitForNavigation();await p.evaluate(()=>{previewKeep();location.reload()});await nav;await ready();await go('tf');await gal('C14');assert.deepEqual(await ign(),['sample vega']);await gal('C01');assert.deepEqual(await ign(),[]);
  // everything cleared with nothing else saved must still save
  await gal('C14');await p.click('#tf-igc');assert.deepEqual((await saved()).ign.sort(),['sample kite','sample vega']);assert.equal(await p.locator('#gnote',{hasText:'didn’t load'}).count(),0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  // the battle list
  await go('inv');const list=()=>p.locator('#inv-locs tbody').evaluateAll(l=>l.map(b=>{const t=b.rows[0];return t.cells[1].innerText.replace(/\s+/g,' ').replace(/[▸▾] /,'').trim()})),sort=k=>p.click(`#inv-locs [data-isort="${k}"]`).then(()=>wait());
  let l=await list();await p.locator('#inv-locs').scrollIntoViewIfNeeded();await shot('battles');
  assert.equal(l.length,5,l.join(' / '));assert.match(l[0],/^Sample base 13 .*you attacked/);assert.match(l[1],/^Home port .*you defended/);assert.match(l[2],/^Sample base 5 /);assert.match(l[4],/^Home port C01:20:30:10 2 battles/);
  assert(!/Grouped by player/.test(await p.innerText('#tab-inv')));assert.equal(await p.getAttribute('#inv-locs th:nth-child(3)','aria-sort'),'descending');
  // open a group, leave one battle out, then the whole group
  const g=p.locator('#inv-locs tbody').last();await g.locator('[data-ibt]').click();assert.equal(await g.locator('tr.lr').count(),2);await shot('battles-open');
  await g.locator('tr.lr input').first().uncheck();assert.match(await g.innerText(),/1 of 2 battles/);assert(await g.locator('[data-ibx]').evaluate(e=>e.indeterminate));assert.match(await p.innerText('#inv-locs .ibar'),/5 of 6/);
  await g.locator('[data-ibx]').uncheck();assert.match(await p.innerText('#inv-locs .ibar'),/4 of 6/);await g.locator('[data-ibx]').check();assert.match(await p.innerText('#inv-locs .ibar'),/6 of 6/);
  // another sort groups what is then next to each other
  // (phones have no column titles)
  if(w>700){await sort('name');l=await list();assert.equal(l.length,4,l.join(' / '));assert(l.some(x=>/3 battles/.test(x)));await sort('date');assert.equal((await list()).length,5);await sort('date');l=await list();assert.match(l[0],/2 battles/);assert.match(l[4],/^Sample base 13/);
  for(const k of['opp','mine','lost'])await sort(k);assert((await list()).length>=4)}
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await p.close()}
console.log('ignore and battle list passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1500));process.exit(1)});
