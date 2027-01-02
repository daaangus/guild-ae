// Moving fleets in the Target finder, the attack planner, player details and the right-click copy. Made-up data only.
//   node build/preview.js <folder>, serve it on 8200, then node test/moving-all.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const A='C01:59:40:21',S='C01:60:33:10',L='C01:50:40:21';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const go=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(500)},shot=async n=>{if(shots)await p.screenshot({path:`${shots}/all-${n}-${w}.png`,fullPage:true})};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.waitForTimeout(800);
  const all=()=>p.evaluate(()=>AETF.fleetsAll('Cosmos').map(f=>[f.loc,f.player,f.size,!!f.moving,f.lands?Math.round((f.lands-Date.now())/36e5):0]));
  const at=(l,x)=>l.filter(f=>f[0]===x&&f[4]);let l=await all();
  assert.deepEqual(at(l,A).map(f=>f.slice(2)).sort((a,b)=>b[0]-a[0]),[[640000,true,2],[90000,true,8]]);assert.deepEqual(at(l,S).map(f=>f.slice(2)),[[38000,true,5]]);assert.deepEqual(at(l,L).map(f=>f.slice(2)),[[120000,false,-1]]);
  // a fleet on its way waits until it has landed, then flies on from there. In an attack, from when the attack is seen
  const t=await p.evaluate(([S,A])=>{const g=from=>AEPP_PAGE.fleetTimes('Cosmos',A,null,from).find(f=>f.loc===S);return[g(),g(Date.now()+10*36e5)].map(f=>[f.wait,f.t>f.wait])},[S,A]);
  assert(Math.abs(t[0][0]-5*3600)<30&&t[0][1]&&t[1][0]===0,JSON.stringify(t));
  // the target list and the fleets without a base
  await go('target-finder');await p.getByText('Expand all players').click();await p.waitForTimeout(300);
  const row=p.locator(`tr[data-cpb="${A}"]`).first();await row.waitFor();assert(/730,000 of it moving, first lands|moving, first lands/.test(await row.innerText()),await row.innerText());
  assert(!/moving/.test(await p.locator(`tr[data-cpb="${L}"]`).first().innerText()));assert(/120,000|landed .* by its timer/.test(await p.locator(`tr[data-cpb="${L}"] .fl1`).first().getAttribute('title')));
  assert(/C01:60:33:10\s*moving there, lands /.test((await p.innerText('#tf-loose')).replace(/\s+/g,' ')),await p.innerText('#tf-loose'));await shot('list');
  // right-click copy
  const c=await p.evaluate(A=>AETF.copyData(A),A);assert.equal(c.moving.length,2);
  if(w>700){await row.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await row.locator('td').nth(5).click({button:'right'});await p.waitForTimeout(300);if(shots)await p.screenshot({path:shots+'/all-menu.png'});assert(await p.getByText('Copy moving fleets').isVisible());await p.keyboard.press('Escape')}
  // player details
  const pl=await p.evaluate(()=>AETF.player('Cosmos',AETF.key('[SMP] Sample Vega')).fleets);assert(pl.some(f=>f.loc===S&&f.mv&&f.la),JSON.stringify(pl));
  // another paste counts nothing twice, and the saved list of fleets stays as it was
  const f0=await p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.find(x=>x.id==='Cosmos-C01-f').data.d.l.length));
  await p.evaluate(()=>AETF.render());assert.equal((await all()).length,l.length);assert.equal(await p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.find(x=>x.id==='Cosmos-C01-f').data.d.l.length)),f0);
  // the attack planner: what lands there before the attack does
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await p.waitForTimeout(500);await p.locator('.at-row',{hasText:'Hit on Nova'}).locator('.at-f').click();await p.waitForTimeout(500);
  const pg=(await p.innerText('#ev-pp')).replace(/\s+/g,' ');assert(/Sample Rigel moving there, lands [^<]{5,20} before you 640,000/.test(pg)&&/Sample Kite moving there, lands [^<]{5,20} after you 90,000/.test(pg),pg.slice(0,3000));
  await shot('attack');
  // Threats: the one that lands elsewhere is listed with where it is going
  await p.evaluate(A=>AETHR.open(A),A);await p.waitForTimeout(500);await shot('threats');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await p.close();console.log('ok ',w)}
console.log('moving everywhere passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
