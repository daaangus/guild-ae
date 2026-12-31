// Blobwatch in a preview folder served on port 8200, with made-up pages.
//   node build/preview.js <folder>, serve it on 8200, then node test/blobs.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
const page=(loc,owner,fleets,{one=false,empty=false}={})=>['Server time\t12:00:00','Base Name\tLocation\tOccupier','Made-up base\t'+loc,'Base Owner\t'+owner,'Economy\t120',...(empty?[]:[...(one?['Fleet\tPlayer\tArrival\tSize']:['Fleet','Player','Arrival','Size']),...fleets.map(f=>f.join('\t')),'']),'Defenses (100%)','Barracks','5 / 5'].join('\n');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const paste=async t=>{await p.fill('#gpaste',t);await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(900);return p.innerText('#gpp')};
  const rows=()=>p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.filter(x=>x.coll==='blob'&&!x.deleted).map(x=>x.data)));
  const card=l=>p.locator(`.bl-card[data-loc="${l}"]`),go=()=>p.evaluate(()=>{location.hash='blobwatch'});
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  // reading a page: parked and incoming fleets, both header shapes, and a count after the size
  for(const one of [false,true]){const r=await p.evaluate(t=>GUILD.blobRead(t,1e6),page('C01:10:11:12','[AA] One',[['Fleet','[AA] One','','1,200 (3)'],['Fleet 2','[AA] Two','1:00:10','500'],['Third','Three','4,000']],{one}));
    assert.deepEqual([r.loc,r.name,r.owner,r.f,r.in],['C01:10:11:12','Made-up base','[AA] One',[['Fleet','[AA] One',1200],['Third','Three',4000]],[['Fleet 2','[AA] Two',500,1e6+3610e3]]])}
  await go();await card('C01:44:32:20').waitFor();
  let t=await card('C01:44:32:20').innerText();assert(/1,955,000/.test(t),t);assert(/\+635,000 \(\+48%\)/.test(t),t);assert(/\+475,000/.test(t));
  assert(/−775,000/.test(await card('C01:62:15:10').innerText()));assert(!await card('C01:71:50:30').isVisible());
  await p.screenshot({path:`/tmp/shots/blob-${w}.png`,fullPage:true});
  await p.click('[data-more="C01:44:32:20"]');t=await card('C01:44:32:20').innerText();assert(/Gone, −390,000/.test(t),t);assert(/New, \+740,000/.test(t),t);
  await p.selectOption('[data-against="C01:44:32:20"]',{index:1});assert(/\+1,280,000/.test(await card('C01:44:32:20').innerText()));
  await card('C01:44:32:20').screenshot({path:`/tmp/shots/blob-open-${w}.png`});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // a new base: first reading, the same copy again, then a change, then everyone gone
  const L='C01:80:11:12',F=[['A','[AA] One','','100,000'],['B','[AA] Two','','200,000'],['C','[BB] Three','','300,000']],n=(await rows()).length;
  t=await paste(page(L,'[AA] One',F));assert(/Blobwatch: 3 fleets, size 600,000\./.test(t),t);assert(/Open Blobwatch/.test(t));
  t=await paste(page(L,'[AA] One',F));assert(/already has this copy/.test(t),t);assert.equal((await rows()).length,n+1);
  t=await paste(page(L,'[AA] One',[...F.slice(1),['D','[BB] Three','','50,000']]));assert(/size 550,000, −50,000 since/.test(t),t);
  t=await paste(page(L,'[AA] One',[],{empty:true}));assert(/0 fleets, size 0, −550,000/.test(t),t);assert.equal((await rows()).length,n+3);
  // a base without fleets that was never a blob isn't kept
  await paste(page('C01:81:11:12','[AA] One',[],{empty:true}));assert.equal((await rows()).length,n+3);
  // the member's own fleets and own base stay out of the shared data
  t=await paste(page('C01:82:11:12','[AA] One',[...F,['Mine','[ZZ] Sample Lyra','','900,000']]));assert(/size 600,000/.test(t),t);assert(!JSON.stringify((await rows()).filter(r=>r.loc==='C01:82:11:12')).includes('Lyra'));
  t=await paste(page('C01:83:11:12','[ZZ] Sample Lyra',F));assert(/your own base/.test(t),t);assert(!(await rows()).some(r=>r.loc==='C01:83:11:12'));
  // deleting a reading takes two presses
  await go();await p.click(`[data-more="${L}"]`);const d=card(L).locator('[data-drop]');assert.equal(await d.count(),3);await d.first().click();await d.first().click();await p.waitForTimeout(200);assert.equal(await d.count(),2);assert(/550,000/.test(await card(L).innerText()));
  // the other server, and people who may only see one
  if(await p.locator('#bl-srv [data-v=Altair]').isVisible()){await p.click('#bl-srv [data-v=Altair]');await card('A40:52:18:20').waitFor();assert.equal(await p.locator('.bl-card[data-loc^=C]').count(),0)}else assert.fail('no server buttons');
  const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'Sample pilot (member)'});await nav;await p.waitForSelector('#acct-b');await go();await card('C01:44:32:20').waitFor();assert.equal((await p.innerText('#bl-srv')).trim(),'Cosmos');assert(!(await p.innerText('#bl-list')).includes('A40'));
  assert.deepEqual(errs,[]);await p.close()}
console.log('blobwatch passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
