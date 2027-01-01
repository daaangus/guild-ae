// An attack is named after its target's owner and coordinates until a name is typed, in a preview folder served on port 8200.
//   node build/preview.js <folder>, serve it on 8200, then node test/attack-names.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,390]){const p=await br.newPage({viewport:{width:w,height:900}}),errs=[];p.setDefaultTimeout(6000);p.on('pageerror',e=>errs.push(e.stack));
  const wait=(t=450)=>p.waitForTimeout(t),name='#ev-plEd [data-f=name]',target='#ev-plEd [data-f=target]',title=()=>p.innerText('#ev-plEd h2'),names=()=>p.locator('#ev-plList .at-n button').allInnerTexts(),saved=()=>p.evaluate(()=>AEPLANS.list()[0].name);
  const put=async(s,v)=>{await p.fill(s,v);await wait();await p.locator(s).blur();await wait(100)},all=async()=>{await p.click('#ev-plBar [data-act=all]');await wait()};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await wait(1500);await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await wait();
  const before=await names();assert(before.includes('Hit on Nova capital'),'a typed name stays');
  await p.click('#ev-plAll [data-act=new]');await wait();assert.equal(await p.inputValue(name),'');assert.equal(await title(),'Attack on a new target');
  // the owner without the guild tag, a dash and the coordinates, in any case
  await put(target,'c01:68:47:21');assert.equal(await p.inputValue(name),'Sample Kite - C01:68:47:21');assert.equal(await title(),'Sample Kite - C01:68:47:21');assert.equal(await saved(),'Sample Kite - C01:68:47:21');
  if(shots)await p.screenshot({path:`${shots}/attack-name-${w===390?'phone':'computer'}.png`});
  // another target, and one nobody pasted
  await put(target,'C01:59:40:21');assert.equal(await p.inputValue(name),'Sample Nova - C01:59:40:21');
  await put(target,'C01:99:99:10');assert.equal(await p.inputValue(name),'C01:99:99:10');
  await put(target,'');assert.equal(await p.inputValue(name),'');
  // the owner shows up once a page is pasted, also on the list
  await put(target,'C01:59:40:21');await all();assert((await names()).includes('Sample Nova - C01:59:40:21'));assert.equal((await names()).length,before.length+1);
  await p.locator('.at-row',{hasText:'Sample Nova - C01:59:40:21'}).locator('.at-b [data-act=edit]').click();await wait();
  // a typed name wins and stays when the target changes; clearing it goes back
  await put(name,'My own name');await put(target,'C01:68:47:21');assert.equal(await p.inputValue(name),'My own name');assert.equal(await saved(),'My own name');
  await p.fill(name,'');await wait();assert.equal(await p.inputValue(name),'','the box can be emptied while typing');await p.locator(name).blur();await wait();assert.equal(await p.inputValue(name),'Sample Kite - C01:68:47:21');
  // on Events, a launch says whose base it is once
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await wait();await p.locator('.at-row',{hasText:'Sample Kite - C01:68:47:21'}).locator('.at-b [data-act=edit]').click();await wait();
  await put('#ev-plEd [data-rf=from]','C01:25:14:11');await p.selectOption('#ev-plEd [data-rf=ship]','CR');await wait();
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('today')));await wait(800);assert(/Sample Kite: Launch [^\n]* to C01:68:47:21/.test(await p.innerText('#tab-ev')),'Events');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'scrolls sideways');
  assert.deepEqual(errs,[]);await p.close();console.log('ok',w)}
console.log('attack names passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
