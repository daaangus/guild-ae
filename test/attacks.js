// The Attack planner's list and timeline of every attack, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/attacks.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
await Promise.all([1280,820,390].map(async w=>{const p=await br.newPage({viewport:{width:w,height:900},timezoneId:'America/New_York',locale:'en-US'}),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=200)=>p.waitForTimeout(t),vis=s=>p.locator(s).isVisible(),list=()=>p.innerText('#ev-plList'),shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`,fullPage:true})},fits=async n=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' scrolls sideways');
  const evp=()=>p.evaluate(()=>document.documentElement.dataset.evp||''),row=n=>p.locator('.at-row',{hasText:n});
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await wait(1500);await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await wait();
  // every attack is there once, under what happens next
  const groups=()=>p.evaluate(()=>[...document.querySelectorAll('#ev-plList>h3,#ev-plList>.at-row')].map(e=>e.matches('h3')?'#'+e.textContent:e.querySelector('.at-n button').textContent));
  assert.deepEqual(await groups(),['#On the way (1)','Orion outpost','#Launching next (2)','Hit on Nova capital','Quick ninja on Kite','#Not active (2)','Vega moon','Backup hit on Rigel']);
  assert.equal(await p.locator('#ev-apv,[data-ap]').count(),0);assert(!await vis('#ev-plEd'));
  assert(/seen on your Fleets page/.test(await row('Orion outpost').innerText()));assert(/Needs a fleet/.test(await row('Vega moon').innerText()));assert(/2 fleets \+ recyclers/.test(await row('Hit on Nova').innerText()));
  await fits('list');await shot('list');
  // the countdown runs, and the numbers match the attack's own page
  const c=()=>row('Hit on Nova').locator('.at-cd').first().innerText(),c1=await c();assert(/^\d+:\d\d:\d\d$/.test(c1));await wait(1300);assert.notEqual(await c(),c1);
  const threats=((await row('Hit on Nova').innerText()).match(/(\d+) threat/)||[0,0])[1];
  await row('Hit on Nova').locator('.at-f').click();await wait();assert.equal(await evp(),'page');assert.equal((await p.innerText('#ev-pp')).match(/Threats \((\d+)\)/)[1],String(threats));assert(await vis('#ev-back'));await fits('attack');await shot('attack');
  await p.click('#ev-back [data-act=all]');await wait();assert.equal(await evp(),'');assert(await vis('#ev-plAll'));assert(!await vis('#ev-back'));
  // editing takes the list's place, and leads back or on to the attack's page
  await row('Hit on Nova').locator('[data-act=edit]').click();await wait();assert(await vis('#ev-plEd')&&!await vis('#ev-plAll'));assert.equal(await p.inputValue('#ev-plEd [data-f=target]'),'C01:59:40:21');await fits('editor');await shot('edit');
  await p.click('#ev-plBar [data-act=look]');await wait();assert.equal(await evp(),'page');await p.click('#ev-pp [data-ppedit]');await wait();assert(await vis('#ev-plEd'));assert.equal(await p.inputValue('#ev-plEd [data-f=name]'),'Hit on Nova capital');
  await p.click('#ev-plBar [data-act=all]');await wait();assert(await vis('#ev-plAll')&&!await vis('#ev-plEd'));
  // the timeline: attacks with a time on it, the rest below, and the choice is remembered
  await p.click('#ev-plSw [data-av=time]');await wait();assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.at-t .at-n button')].map(b=>b.textContent)),['Orion outpost','Hit on Nova capital','Quick ninja on Kite']);
  assert.deepEqual(await groups(),['#Not active (2)','Vega moon','Backup hit on Rigel']);
  const bars=await p.evaluate(()=>[...document.querySelectorAll('.at-bar u')].map(u=>{const a=u.getBoundingClientRect(),b=u.parentElement.getBoundingClientRect();return[a.left-b.left,a.right-b.left,b.width]}));for(const[a,b,c]of bars)assert(a>=0&&b<=c+1&&b>a,'bar '+[a,b,c]);assert(bars[1][0]<bars[2][0]);
  assert(await p.evaluate(()=>{const r=[...document.querySelectorAll('.at-ax span')].map(s=>s.getBoundingClientRect());return r.every((x,i)=>!i||x.left>=r[i-1].right)}),'times overlap');
  await fits('timeline');await shot('timeline');
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('home')));await wait();await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await wait();assert(await vis('.at-tl'));
  await p.locator('.at-t',{hasText:'Quick ninja'}).locator('.at-bar').click();await wait();assert.equal(await evp(),'page');assert(/Quick ninja/.test(await p.innerText('#ev-pp')));
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await wait();await p.click('#ev-plSw [data-av=list]');await wait();
  // Active, landed, a new attack and Delete
  await row('Backup hit').locator('input').check();await wait();assert(/Not active \(1\)/.test(await list()));assert((await groups()).indexOf('Backup hit on Rigel')<(await groups()).indexOf('#Not active (1)'));await row('Backup hit').locator('input').uncheck();await wait();assert(/Not active \(2\)/.test(await list()));
  // a landed attack leaves the page but stays saved
  assert.equal(await row('First strike').count(),0);assert(!/Needs finishing|Landed/.test(await list()));assert(await p.evaluate(()=>AEPLANS.list().some(q=>q.name==='First strike')));
  await p.click('#ev-plAll [data-act=new]');await wait();assert(await vis('#ev-plEd'));await p.fill('#ev-plEd [data-f=name]','Test attack');await wait(500);await p.click('#ev-plBar [data-act=all]');await wait();assert(/No target yet/.test(await row('Test attack').innerText()));
  await row('Test attack').locator('.at-n button').click();await wait();assert(await vis('#ev-plEd'),'an unfinished attack opens for editing');await p.click('#ev-plBar [data-act=del-plan]');await wait();assert(await vis('#ev-plAll'));assert.equal(await row('Test attack').count(),0);
  // saved places
  await p.click('#ev-plPlaces summary');assert.equal(await p.locator('.plc').count(),3);await p.click('[data-act=add-place]');await wait();assert.equal(await p.locator('.plc').count(),4);assert(/\(4\)/.test(await p.innerText('#ev-plcH')));
  // the other server has its own list
  await p.evaluate(()=>GUILD.setServer('Altair'));await wait();assert(/No attacks yet on Altair/.test(await list()));await p.evaluate(()=>GUILD.setServer('Cosmos'));
  // an attack opens from Home
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('home')));await wait(1500);const h=p.locator('[data-pp]').first();if(await h.count()){await h.click();await wait();assert.equal(await evp(),'page')}
  assert.deepEqual(errs,[]);await p.close();console.log('ok',w)}));
console.log('attacks passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
