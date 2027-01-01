// The version at the top left and the About page, in a preview folder served on port 8200: who sees the patch notes, and that sleep data stays unmentioned.
//   node build/preview.js <folder>, serve it on 8200, then node test/about.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),fs=require('fs'),path=require('path'),shots=process.argv[3];
const window={GUILD:{}};eval(fs.readFileSync(path.join(__dirname,'../js/notes.js'),'utf8'));const N=window.GUILD.notes,v=N[0][0];
// every version is there once, newest on top, with something to say; no dates in the wrong order
N.forEach(([n,at,l],i)=>{assert(/^\d+(\.\d{1,2})?$/.test(n)&&(!at||/^\d{4}-\d\d-\d\d$/.test(at))&&l.length,n);if(i){assert(+n<+N[i-1][0],n);assert(!at||!N[i-1][1]||at<=N[i-1][1],n)}for(const x of l)assert(typeof x==='string'?!/sleep data|asleep/i.test(x):x.sleep||x.beta,n)});
// how many versions someone without sleep data and the beta features has something to read about
const PLAIN=N.filter(([,,l])=>l.some(x=>typeof x==='string')).length;
const run=async(br,w)=>{const c=await br.newContext({viewport:{width:w,height:850},hasTouch:w<500,isMobile:w<500}),p=await c.newPage();p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const as=async n=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await p.waitForSelector('#acct-b')},shown=()=>p.evaluate(()=>[...document.querySelectorAll('.tool')].filter(x=>!x.hidden).map(x=>x.id).join());
  const menu=async()=>{await p.click('#acct-b');await p.getByRole('menuitem',{name:'About v'+v}).click();assert.equal(await shown(),'tab-about')},heads=()=>p.locator('#ab-notes h3').allTextContents();
  const shot=async n=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');await p.keyboard.press('Escape');
  // the version: under the name, inside the bar, leading to the About page. Phones have no name in the bar, so there it is in the menu only
  if(w>700){assert.equal(await p.innerText('#ver'),'v'+v);const a=await p.locator('#ver').boundingBox(),b=await p.locator('.appbar').boundingBox(),m=await p.locator('#modes').boundingBox();assert(a.y+a.height<=b.y+b.height&&a.x+a.width<=m.x,JSON.stringify([a,b,m]));await shot('about-bar');await p.click('#ver');await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>location.hash),'#about');assert.equal(await shown(),'tab-about');await p.goBack();await p.waitForTimeout(150);assert.notEqual(await shown(),'tab-about')}else assert(!await p.isVisible('#ver'));
  await menu();await p.getByText('Version '+v,{exact:true}).first().waitFor();assert.equal((await heads()).length,N.length);assert(await p.isVisible('#ab-d'));assert((await p.innerText('#ab-notes')).includes('Sleep data'));await shot('about-owner');
  // a reload stays on it
  await p.evaluate(()=>{location.hash='about'});await as('Sample captain (officer)');await menu();let t=await p.innerText('#tab-about');assert(!/sleep data/i.test(t)&&!/Version 1\.26\b/.test(t));assert.equal((await heads()).length,PLAIN);assert(!/blob|attack history|beta/i.test(t));
  await as('Sample scout (trusted)');await menu();assert(/Sleep data/.test(await p.innerText('#tab-about')));
  for(const n of ['Sample pilot (member)','Sample ally (invasion only)']){await as(n);await menu();assert.equal(await p.locator('#ab-notes').count(),0);t=await p.innerText('#tab-about');assert(t.includes('Version '+v)&&t.includes('Built by daangus')&&!/patch|Shared/i.test(t)&&t.trim().split(/\n+/).length===3);await shot('about-'+n.split(' ')[1])}
  // the owner gives it to members
  await as('Preview tester (owner)');await p.evaluate(()=>{location.hash='categories'});const card=p.locator('.gr-card',{has:p.getByRole('heading',{name:'Member',exact:true})});await card.getByRole('button',{name:'Edit'}).click();await p.check('[value=notes]');await shot('about-permission');await p.click('.gr-form .go');await card.getByText('Patch notes').waitFor();
  await as('Sample pilot (member)');await menu();assert.equal((await heads()).length,N.length-1);assert(/Blobwatch/.test(await p.innerText('#ab-notes')));
  assert.deepEqual(errs,[]);await c.close();console.log('ok',w)};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});for(const w of [1280,760,390])await run(br,w);console.log('about passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
