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
  let t=await card('C01:44:32:20').innerText();assert(/1,955,000/.test(t),t);assert(/\+635,000 \(\+48%\)/.test(t),t);assert(/475,000/.test(t)&&/2,430,000/.test(t),t);
  assert(/−775,000/.test(await card('C02:62:15:10').innerText()));assert(!await card('C01:71:50:30').isVisible());
  await p.screenshot({path:`/tmp/shots/blob-${w}.png`,fullPage:true});
  // the filters: the biggest first, and a guild hides only the places it isn't at, never the other guilds' fleets where it is
  const locs=()=>p.locator('#bl-list>.bl-card').evaluateAll(l=>l.map(x=>x.dataset.loc)),S='C01:44:32:20',O='C02:62:15:10',X='C14:36:52:10',full=await card(S).innerText();assert.equal(await p.locator('#bl-sort').count(),0);assert.deepEqual(await locs(),[S,X,O]);
  const guilds=await p.locator('#bl-guild option').evaluateAll(l=>l.map(o=>o.value));
  const where=await p.evaluate(()=>Object.fromEntries(Object.entries(GUILD.blobs('Cosmos')).map(([k,l])=>[k,[...l[0].f,...l[0].in].map(f=>(f[1].match(/\[[^\]]+\]/)||['none'])[0])])));
  assert.deepEqual(guilds.slice(1).sort(),[...new Set(Object.values(where).flat())].sort());
  for(const g of guilds.slice(1)){await p.selectOption('#bl-guild',g);assert.deepEqual(await locs(),[S,X,O].filter(l=>where[l].includes(g)),g);if(where[S].includes(g))assert.equal(await card(S).innerText(),full)}
  await p.selectOption('#bl-guild','');await p.fill('#bl-min','1.5m');assert.deepEqual(await locs(),[S]);assert(/Showing 1 of 3 blobs/.test(await p.innerText('#bl-count')));await p.fill('#bl-min','2,430,000');assert.deepEqual(await locs(),[S]);await p.fill('#bl-min','2430001');assert(/match these filters/.test(await p.innerText('#bl-list')));
  await p.fill('#bl-min','lots');assert.deepEqual(await locs(),[S,X,O]);assert(/as a number/.test(await p.innerText('#bl-count')));await p.fill('#bl-min','300k');assert.deepEqual(await p.locator('#bl-gal option').allTextContents(),['All clusters','00-09','10-19']);await p.selectOption('#bl-gal','10-19');assert.deepEqual(await locs(),[X]);await p.selectOption('#bl-gal','00-09');assert.deepEqual(await locs(),[S,O]);await p.fill('#bl-min','1m');await p.screenshot({path:`/tmp/shots/blob-filter-${w}.png`});assert.equal(await p.locator('#tab-blob header p').count(),0);{const z=await p.locator('#bl-filter :is(input,select,button)').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)}));assert.equal(z.length,4);assert.equal(new Set(z).size,1,z.join(' '))}assert.deepEqual(await locs(),[S]);
  await p.click('#bl-clear');assert.equal(await p.inputValue('#bl-min')+await p.inputValue('#bl-gal'),'');assert(!await p.isVisible('#bl-clear'));
  await p.click('[data-more="C01:44:32:20"]');t=await card('C01:44:32:20').innerText();assert(/Gone, −390,000/.test(t),t);assert(/New, \+740,000/.test(t),t);
  await p.selectOption('[data-against="C01:44:32:20"]',{index:1});assert(/\+1,280,000/.test(await card('C01:44:32:20').innerText()));
  await card('C01:44:32:20').screenshot({path:`/tmp/shots/blob-open-${w}.png`});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // a new base: first reading, the same copy again, then a change, then everyone gone
  const L='C01:80:11:12',F=[['A','[AA] One','','100,000'],['B','[AA] Two','','200,000'],['C','[BB] Three','','300,000']],n=(await rows()).length;
  t=await paste(page(L,'[AA] One',F));assert(/Blobwatch: 3 fleets, size 600,000\./.test(t),t);assert(/Open Blobwatch \(Beta\)/.test(t));
  t=await paste(page(L,'[AA] One',F));assert(/Blobwatch: no change since/.test(t),t);assert.equal((await rows()).length,n+1);
  t=await paste(page(L,'[AA] One',[...F.slice(1),['D','[BB] Three','','50,000']]));assert(/size 550,000, −50,000 since/.test(t),t);
  t=await paste(page(L,'[AA] One',[],{empty:true}));assert(/0 fleets, size 0, −550,000/.test(t),t);assert.equal((await rows()).length,n+3);
  // a base without fleets that was never a blob isn't kept
  await paste(page('C01:81:11:12','[AA] One',[],{empty:true}));assert.equal((await rows()).length,n+3);
  // the member's own fleets and own base count in a blob, and stay out of the shared data anywhere else
  const MINE=['Mine','[ZZ] Sample Lyra','','900,000'],at=async l=>(await rows()).filter(r=>r.loc===l),ON=['[CC] Coming','1:00:00'];
  t=await paste(page('C01:82:11:12','[AA] One',[F[0],MINE,['W',...ON,'500']]));assert(/1 fleet, size 100,000/.test(t),t);assert(!JSON.stringify(await at('C01:82:11:12')).includes('Lyra'));
  t=await paste(page('C01:83:11:12','[ZZ] Sample Lyra',[F[0],MINE]));assert(/your own base and not a blob/.test(t),t);assert.equal((await at('C01:83:11:12')).length,0);
  t=await paste(page('C01:83:11:12','[ZZ] Sample Lyra',[F[0],F[1],MINE]));assert(/3 fleets, size 1,200,000/.test(t),t);
  // the page's own clock: the member's fleet leaves a minute later on the astro's page, and an older copy pasted last lands before both
  const G='C01:84:11:12',day=s=>'1 Jan 2027, 19:'+s+'\n1 Jan 2027, 13:'+s+'\n',astro=(l,f,old='')=>['Server: Cosmos',`Galaxy C01 > Region 84 > System 11 > Astro 12       (${l})    Bookmark`,'Astro Type: Planet','Terrain: Rocky','Metal\t4','Base\tOwner\tOccupier\tEconomy','Made-up base\t[AA] One\t\t108 / 108',' ',...(old?[`Recorded data from ${old} ago.`]:[]),'Fleet','Player','Arrival','Size',...f.map(x=>x.join('\t')),' ','\tShow fleets summary'].join('\n');
  const ODD=['\u2620\ud83d\udc3b 1','[AA] One','','100,000'],B=['Back','[BB] Three','2:05:06 - Today @ 15:35:03','1,760,175 (6)'],T=Date.UTC(2027,0,1,18,29,56);
  t=await paste(day('29:56')+page(G,'[AA] One',[ODD,F[1],MINE,B]));assert(/3 fleets, size 1,200,000/.test(t),t);
  t=await paste(day('30:51')+astro(G,[ODD,F[1],['Back','[BB] Three','2:04:11 - Today @ 15:35:03','1,760,175 (6)']]));assert(/size 300,000, \u2212900,000 since/.test(t),t);assert(/Open Blobwatch \(Beta\)/.test(t));
  t=await paste(day('10:00')+page(G,'[AA] One',[ODD]));assert(/1 fleet, size 100,000\./.test(t),t);
  {const r=(await at(G)).sort((a,b)=>a.at-b.at);assert.deepEqual(r.map(x=>x.at),[T-1196e3,T,T+55e3]);assert.deepEqual(r[1].in,[['Back','[BB] Three',1760175,T+7506e3]]);assert.equal(r[2].in[0][3],T+7506e3);assert.equal(r[2].name,'Made-up base')}
  t=await paste(day('30:51')+astro(G,[ODD]));assert(/already has this copy/.test(t),t);
  await go();{const c=await card(G).innerText();assert(/2,060,175\s+3 fleets from 3 players/.test(c)&&/1 fleet of 1,760,175 in all is counted on base/.test(c)&&/Change on base in 2 hours\s+\+860,175/.test(c),c);await p.click(`[data-more="${G}"]`);assert(/Gone, \u2212900,000/.test(await card(G).innerText()))}
  // recorded data is as old as it says and isn't kept twice, and an astro without fleets in sight says nothing about the blob
  const H='C01:85:11:12';await paste(day('30:00')+astro(H,F,'3 hour(s)'));t=await paste(day('31:00')+astro(H,F,'3 hour(s)'));assert(/no change since/.test(t),t);assert.deepEqual((await at(H)).map(x=>x.at),[T+4e3-3*36e5]);
  await paste(day('32:00')+astro(H,[]));assert.equal((await at(H)).length,1);
  // deleting a reading takes two presses
  await go();await p.click(`[data-more="${L}"]`);const d=card(L).locator('[data-drop]');assert.equal(await d.count(),3);await d.first().click();await d.first().click();await p.waitForTimeout(200);assert.equal(await d.count(),2);assert(/550,000/.test(await card(L).innerText()));
  // the other server, and people who may only see one
  if(await p.locator('#bl-srv [data-v=Altair]').isVisible()){await p.selectOption('#bl-gal','00-09');await p.click('#bl-srv [data-v=Altair]');assert.deepEqual(await p.locator('#bl-gal option').evaluateAll(l=>l.map(o=>o.value)),['','40-49']);await card('A40:52:18:20').waitFor();assert.equal(await p.locator('.bl-card[data-loc^=C]').count(),0)}else assert.fail('no server buttons');
  const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'Sample pilot (member)'});await nav;await p.waitForSelector('#acct-b');await go();await card('C01:44:32:20').waitFor();assert.equal((await p.innerText('#bl-srv')).trim(),'Cosmos');assert(!(await p.innerText('#bl-list')).includes('A40'));
  assert.deepEqual(errs,[]);await p.close()}
console.log('blobwatch passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
