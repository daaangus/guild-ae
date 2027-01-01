// On Events an attack plan gives launch timers only. Landings come from the real fleets on the Fleets page, and alerts follow the same list.
//   node build/preview.js <folder>, serve it on 8200, then node test/plan-landing.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const fleets='Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\nCondors\tDepot (C10:22:33:10)\tKite (C01:68:47:21)\t4:00:00\t400\n';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');
  await p.evaluate(()=>{const f=GUILD.alertsFrom;window.seen=[];GUILD.alertsFrom=function(l){window.seen=[...l].map(e=>e.id+' '+e.title);return f.apply(this,arguments)}});
  await p.click('#modes [data-mode=act]');
  if(await p.locator('#ev-srv [data-s=Cosmos]').getAttribute('aria-pressed')!=='true')await p.click('#ev-srv [data-s=Cosmos]');
  await p.evaluate(t=>{const e=document.getElementById('ev-in');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},fleets);await p.waitForTimeout(600);
  const rows=await p.locator('#ev-rows').innerText(),seen=(await p.evaluate(()=>window.seen)).join('\n');
  for(const t of [rows,seen]){assert.match(t,/Launch /);assert.match(t,/Condors lands at /);assert(!/Attack lands|Recyclers land/.test(t),t)}
  assert(!/^[ar]\|/m.test(seen),seen);assert.deepEqual(errs,[]);
  if(shots)await p.locator('#ev-rows').screenshot({path:shots+'/events-'+w+'.png'});await c.close()}
await br.close();console.log('ok: planned landings make no timer and no alert')})().catch(e=>{console.error(e);process.exit(1)});
