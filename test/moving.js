// The paste box reads a galaxy's moving fleets, and Blobwatch shows on base, arriving and total. Made-up pages only.
//   node build/preview.js <folder>, serve it on 8200, then node test/moving.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const M='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),p2=n=>String(n).padStart(2,'0');
// the game's two clocks: server time (an hour ahead of UTC), then the player's own
const clock=ms=>{const d=new Date(ms);return `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`};
const page=(rows,{ago=0,one=false}={})=>{const t=Date.now()-ago;return['Help','\t',clock(t+36e5),clock(t-18e6),'Server: Cosmos \u25bc\t','  [EC] Sample Vega vs. [SMP] Sample Nova losses: 2,355 / 2,000','Fleets',' ','Reports',' ','Galaxy: \tShow: \t','',...(one?['Player\tDestination\tArrival\tSize\tDate Seen']:['Player','Destination','Arrival','Size','Date Seen']),...rows.map(([who,to,left,size])=>`${who}\t${to}\t${left} - Today @ 22:15:52\t${size}\t`)].join('\n')};
const base=(loc,owner,fleets)=>['Base Name\tLocation\tOccupier','Made-up base\t'+loc,'Base Owner\t'+owner,'Economy\t120','Fleet','Player','Arrival','Size',...fleets.map(f=>f.join('\t')),'','Defenses (100%)','Barracks','5 / 5'].join('\n');
const A='C01:44:32:20',B='C01:55:12:30',Q='C01:66:12:30',N='[TEST] Sample Nova',V='[SMP] Sample Vega',K='[TEST] Sample Kite';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const paste=async t=>{await p.fill('#gpaste',t);await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(1500);return p.innerText('#gpp')};
  const moving=()=>p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>{const x=r.data.find(x=>x.coll==='tfgal'&&x.data.kind==='m');return x?x.data.d.l:[]}));
  const nums=l=>p.locator(`.bl-card[data-loc="${l}"] .bl-nums>div`).evaluateAll(d=>Object.fromEntries(d.map(x=>[x.querySelector('dt').textContent.replace(/ in .*/,''),x.querySelector('dd').childNodes[0].textContent.trim()])));
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.evaluate(()=>{location.hash='blobwatch'});await p.locator(`.bl-card[data-loc="${A}"]`).waitFor();
  const was=await nums(A);assert.deepEqual([was['On base'],was.Arriving,was.Total],['1,955,000','475,000','2,430,000']);
  const fleetsBefore=await p.evaluate(()=>localStorage.getItem('ae-events-2'));
  // one fleet is already known from the base's page (415,000 in 1:10), one is new. Three go to a place nobody has read. Own and small ones
  const me=await p.evaluate(()=>GUILD.names().Cosmos),left=await p.evaluate(a=>GUILD.blobs('Cosmos')[a][0].in.find(f=>f[2]===415000)[3]-Date.now(),A),s=Math.round(left/1000),T=`${Math.floor(s/3600)}:${p2(Math.floor(s/60)%60)}:${p2(s%60)}`;
  const rows=[[V,A,T,'415,000'],[K,A,'3:56:51','100,000'],[N,B,'0:33:35','208,480'],[V,B,'2:30:02','44,930'],[K,B,'1d 0:00:27','11,000'],[K,B,'1d 0:00:27','11,000'],[me,Q,'2:18:41','40'],[K,Q,'0:41:30','40']];
  const said=await paste(page(rows));assert(/moving fleets and sent to Target finder/.test(said)&&/Saved 7 moving fleets in C01\. Left out one of your own/.test(said)&&/counts them as arriving/.test(said),said);
  assert.equal(await p.evaluate(()=>localStorage.getItem('ae-events-2')),fleetsBefore);
  {const l=await moving();assert.equal(l.length,7);assert(!l.some(f=>f[2]===me));const f=l.find(f=>f[3]===208480);assert(Math.abs(f[6]-Date.now()-2015e3)<9000,'landing '+(f[6]-Date.now()))}
  let n=await nums(A);assert.deepEqual([n['On base'],n.Arriving,n.Total],['1,955,000','575,000','2,530,000']);n=await nums(B);assert.deepEqual([n['On base'],n.Arriving,n.Total],['Not read yet','275,410','275,410']);assert.equal(await p.locator(`.bl-card[data-loc="${Q}"]`).count(),0);
  // per guild, like the game's own Fleets Summary: size and number of fleets on base, arriving and both
  const guild=async(l,g)=>(await p.locator(`.bl-card[data-loc="${l}"] tbody tr`).filter({hasText:g}).first().locator('td').allInnerTexts()).slice(1,4).map(s=>s.replace(/\s+/g,' '));
  assert.deepEqual(await guild(B,'[TEST]'),['\u2013','230,480 (3)','230,480 (3)']);assert.deepEqual(await guild(A,'[SMP]'),['695,000 (2)','415,000 (1)','1,110,000 (3)']);
  if(shots)await p.screenshot({path:`${shots}/moving-${w}.png`,fullPage:true});
  // the same page again, a shorter one, and the other header shape: nothing counts twice and nothing is lost
  await paste(page(rows,{one:true}));await paste(page(rows.slice(0,3)));assert.equal((await moving()).length,7);assert.equal((await nums(B)).Arriving,'275,410');
  // the minimum counts the total
  await p.fill('#bl-min','2.5m');assert.equal(await p.locator('#bl-list>.bl-card').count(),1);await p.fill('#bl-min','');
  // the base's own page then shows who is there, and what it no longer shows on the way is gone
  await paste(base(B,N,[['Home',N,'','50,000'],['x',V,'2:20:00','44,930']]));n=await nums(B);assert.deepEqual([n['On base'],n.Arriving,n.Total],['50,000','44,930','94,930']);
  // an older copy: what has landed since is neither arriving nor on base
  await paste(page([[N,A,'0:10:00','777']],{ago:3e5}));assert.equal((await nums(A)).Arriving,'575,777');await p.evaluate(()=>{const n=Date.now;Date.now=()=>n()+36e5;document.getElementById('bl-min').dispatchEvent(new Event('input'))});n=await nums(A);assert.equal(n.Arriving,'575,000');assert(/1 fleet of 777 in all should have landed/.test(await p.innerText(`.bl-card[data-loc="${A}"]`)));
  assert(/no fleets on the move/.test(await paste(page([]))));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errs,[]);await p.close();console.log('ok ',w)}
console.log('moving passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
