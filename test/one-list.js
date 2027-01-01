// Every page with fleets goes into one list and into Blobwatch: a galaxy's fleets list, a base's page and an astro's page. Made-up pages only.
//   node build/preview.js <folder>, serve it on 8200, then node test/one-list.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const base=(loc,owner,fleets)=>['Server time\t12:00:00','Base Name\tLocation\tOccupier','Made-up base\t'+loc,'Base Owner\t'+owner,'Economy\t120',...(fleets.length?['Fleet','Player','Arrival','Size',...fleets.map(f=>f.join('\t')),'']:[]),'Defenses (100%)','Barracks','5 / 5'].join('\n');
const list=rows=>['Server: Cosmos','Fleet\tPlayer\tLocation\tArrival\tSize',...rows.map(r=>r.join('\t'))].join('\n');
const A='C01:44:32:20',B='C01:55:12:30',Q='C01:66:12:30',T='C01:23:40:21',N='[TEST] Sample Nova',V='[SMP] Sample Vega',K='[TEST] Sample Kite';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const paste=async t=>{await p.fill('#gpaste',t);await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(1600);return p.innerText('#gpp')};
  const rows=c=>p.evaluate(c=>window.supabase.createClient().from('records').select().then(r=>r.data.filter(x=>x.coll===c&&!x.deleted).map(x=>x.data)),c),saved=async l=>(await rows('tfgal')).find(x=>x.gal==='C01'&&x.kind==='f').d.l.filter(f=>f[0]===l),reads=async l=>(await rows('blob')).filter(x=>x.loc===l).sort((a,b)=>b.at-a.at);
  const card=l=>p.locator(`.bl-card[data-loc="${l}"]`);
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.evaluate(()=>{location.hash='blobwatch'});await card(A).waitFor();
  // a base's page fills the galaxy's list, with what is on its way, and an empty one clears only that base
  const others=async()=>(await rows('tfgal')).find(x=>x.gal==='C01'&&x.kind==='f').d.l.filter(f=>f[0]!==T).length; // the first save moves the member's own fleets out of the shared list
  await paste(base(T,N,[['Guard',N,'','42,000'],['Late',K,'2:00:00','5,000']]));assert.deepEqual((await saved(T)).map(f=>f.slice(1,5)),[['Guard',N,42000,0],['Late',K,5000,1]]);{const f=(await saved(T))[1];assert(Math.abs(f[6]-Date.now()-72e5)<864e5&&(await saved(T))[0].length===6)}const rest=await others();
  await paste(base(T,N,[]));assert.deepEqual(await saved(T),[]);assert.equal(await others(),rest);
  // your own base stays out of the shared list
  const me=await p.evaluate(()=>GUILD.names().Cosmos);await paste(base(T,me,[['Visitor',K,'','9,000']]));assert.deepEqual(await saved(T),[]);
  // one list, three places: two blobs get a reading, the small one doesn't
  const was=(await reads(A)).length,said=await paste(list([['Alpha','[SMP] Sample Orion',A,'','610,000'],['Wall',N,A,'','520,000'],['One',N,B,'','100'],['Two',V,B,'','200'],['Three',K,B,'1:00:00','300'],['Lone',V,Q,'','700']]));
  assert(/Blobwatch: 2 places read/.test(said),said);assert(/Open Blobwatch/.test(said));assert.equal((await reads(A)).length,was+1);assert.equal((await reads(Q)).length,0);{const r=(await reads(B))[0];assert.deepEqual([r.f.length,r.in.length,r.list],[2,1,1]);assert(Math.abs(r.in[0][3]-r.at-36e5)<5000)}
  // what the list leaves out isn't called gone, and has no color
  let t=await card(A).innerText();assert(/can leave some out/.test(t)&&/1,130,000/.test(t)&&/Sample stronghold/.test(t),t);assert.equal(await card(A).locator('.bl-down').count(),0);assert(await card(A).locator('.bl-flat').count()>1);
  await p.click(`[data-more="${A}"]`);t=await card(A).innerText();assert(/Not listed, −740,000/.test(t)&&!/Gone/.test(t),t);if(shots)await card(A).screenshot({path:`${shots}/list-${w}.png`});
  // then the base's own page shows who really left
  await paste(base(B,N,[['One',N,'','100'],['Two',V,'','200'],['Four','[OAK] Sample Cedar','','300']]));t=await card(B).innerText();assert(/earlier reading came from a list/.test(t)&&!/Less than before/.test(t),t);
  await paste(base(B,N,[['One',N,'','100']]));await p.click(`[data-more="${B}"]`);assert(/Gone, −200/.test(await card(B).innerText()));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await p.close();console.log('ok ',w)}
// the saved lists from before: a place only the galaxy's list knows shows up by itself
{const p=await br.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));const Z='C01:77:12:30';
  await p.route('**/js/sample.js',async r=>{const x=await r.fetch(),t=(await x.text()).replace("add('tfgal', 'Cosmos-C01-f'",`for(const [n,s] of [['Sample Nova',1e5],['Sample Vega',2e5],['Sample Kite',3e5]])fleets.push(['${Z}','Old '+n,n,s,0,0]);add('tfgal', 'Cosmos-C01-f'`);assert(t.includes('Old '));r.fulfill({response:x,body:t})});
  await p.goto('http://localhost:8200/#blobwatch');await p.waitForSelector('#acct-b');await p.evaluate(()=>{location.hash='blobwatch'});const c=p.locator(`.bl-card[data-loc="${Z}"]`);await c.waitFor();assert(/600,000/.test(await c.innerText()));
  const n=()=>p.evaluate(z=>window.supabase.createClient().from('records').select().then(r=>r.data.filter(x=>x.coll==='blob'&&x.data.loc===z).length),Z);assert.equal(await n(),0);
  await p.fill('#gpaste',list([['Old',V,Z,'','200,000'],['Lone',V,Q,'','700']]));await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(1600);assert.equal(await n(),2);assert(/−400,000/.test(await c.innerText()));assert.deepEqual(errs,[]);console.log('ok  lists saved before')}
console.log('one list passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
