// Categories in a preview folder served on port 8200: the owner's Categories tab, and what people in different categories then see.
//   node build/preview.js <folder>, serve it on 8200, then node test/categories.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
const REPORT='Battle Report\nLocation: C38:45:82:10\nDate: 2026-12-01 10:00\nAttack Force: [X] Foe One\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nFighters\t200\t140\t2.8\t2.6\t0\nDefensive Force: Sample Ally\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nHeavy Cruiser\t10\t4\t76.8\t62.4\t5.2\n';
const run=async(br,w)=>{const p=await br.newPage({viewport:{width:w,height:900}});p.setDefaultTimeout(6000);const errs=[];p.on('pageerror',e=>errs.push(e.stack));
  const as=async n=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await p.waitForSelector('#acct-b')},hash=async h=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(120)};
  const shown=()=>p.evaluate(()=>[...document.querySelectorAll('.tool')].filter(x=>!x.hidden).map(x=>x.id.slice(4)).join()),modes=()=>p.locator('#modes button:visible').evaluateAll(l=>l.map(b=>b.dataset.mode).join()),rail=()=>p.locator('#rail a>span:first-child').allTextContents();
  const menu=async()=>{await p.click('#acct-b');const t=(await p.getByRole('menuitem').allTextContents()).map(x=>x.replace(/\d+ waiting|v[\d.]+$/,''));await p.keyboard.press('Escape');return t.join()};
  const card=n=>p.locator('.gr-card',{has:p.getByRole('heading',{name:n,exact:true})}),fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),shot=n=>p.screenshot({path:`/tmp/shots/${n}-${w}.png`,fullPage:true});
  const EVERY=['home','events','target-finder','tech-reader','player-profiles','time-zones','invasion','members','names','groups','categories'],open=async()=>{const o=[];for(const h of EVERY){await hash('account');await hash(h);if((await p.evaluate(()=>location.hash.slice(1)))===h&&(h!=='time-zones'||await p.evaluate(()=>AEN.tab==='tz')))o.push(h)}return o.join()};
  const TOOLS=EVERY.slice(0,5).join();
  const paste=async t=>{await p.fill('#gpaste',t);await p.locator('#gpaste').dispatchEvent('paste');await p.waitForTimeout(900);return p.innerText('#gpp')};
  await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');assert.equal(await open(),EVERY.join());
  // the Categories tab
  await hash('categories');await p.waitForSelector('.ct-can');assert.deepEqual(await rail(),['Members','Permissions','Data Access','Name changes']);assert.equal(await card('Member').getByRole('button',{name:'Delete'}).count(),0);await fits();await shot('cats');
  await card('Invasion only').getByRole('button',{name:'Delete'}).click();await p.getByText('Move 1 person to another category').waitFor();
  await p.click('.gr-new');await p.click('.gr-form .go');assert(/name/.test(await p.innerText('.gr-bad')));await p.fill('.gr-form [type=text]','Recruiters');await p.click('.gr-form .go');assert(/Tick/.test(await p.innerText('.gr-bad')));
  await p.check('[value=approve]');assert(await p.isChecked('[value=members]'));assert(await p.isDisabled('[value=members]'));await p.uncheck('[value=approve]');assert(!await p.isChecked('[value=members]'));
  await p.check('[value=approve]');await p.check('[value=names]');assert(await p.isDisabled('[value=tools]'));await p.check('[value=invasion]');await fits();await shot('cats-new');await p.click('.gr-form .go');await card('Recruiters').waitFor();
  await p.click('.gr-new');await p.fill('.gr-form [type=text]','member');await p.check('[value=tools]');await p.click('.gr-form .go');await p.getByText('already used').waitFor();
  await p.click('.gr-new');await p.fill('.gr-form [type=text]','Spare');await p.check('[value=tools]');await p.click('.gr-form .go');await card('Spare').getByRole('button',{name:'Delete'}).click();await card('Spare').getByRole('button',{name:'Press again'}).click();await card('Spare').waitFor({state:'detached'});
  // the order: one place at a time, kept after a reload and followed by the lists on Members (checked below), with the keyboard staying on the arrow
  const order=()=>p.locator('#ct-list .gr-card h2').allTextContents(),mv=(n,d)=>card(n).getByRole('button',{name:`Move ${n} ${d}`}),first=['Officer','Admin','Member','Invasion only','Recruiters','Trusted'];
  assert.deepEqual(await order(),first);assert(await mv('Officer','up').isDisabled());assert(await mv('Trusted','down').isDisabled());await shot('cats-order');
  const until=async l=>{for(let i=0;i<40;i++){if((await order()).join()===l.join())return;await p.waitForTimeout(50)}assert.deepEqual(await order(),l)};
  await mv('Trusted','up').focus();await p.keyboard.press('Enter');await until(['Officer','Admin','Member','Invasion only','Trusted','Recruiters']);await p.waitForFunction(()=>document.activeElement.getAttribute('aria-label')==='Move Trusted up');
  await mv('Admin','up').click();await until(['Admin','Officer','Member','Invasion only','Trusted','Recruiters']);await p.waitForFunction(()=>document.activeElement.getAttribute('aria-label')==='Move Admin down');
  await as('Preview tester (owner)').catch(()=>{});await hash('categories');await until(['Admin','Officer','Member','Invasion only','Trusted','Recruiters']);
  await hash('members');await p.waitForSelector('#mb-list .row');assert.deepEqual(await p.getByLabel('Category for Sample pilot',{exact:true}).locator('option').allTextContents(),['Admin','Officer','Member','Invasion only','Trusted','Recruiters']);
  await hash('categories');await p.waitForSelector('.ct-can');await mv('Admin','down').click();await until(['Officer','Admin','Member','Invasion only','Trusted','Recruiters']);await mv('Trusted','down').click();await until(first);
  // put people in them
  const row=n=>p.locator('#mb-list .row',{hasText:n}),pick=n=>p.getByLabel('Category for '+n,{exact:true}),list=n=>pick(n).locator('option').allTextContents();
  await hash('members');await p.waitForSelector('#mb-list .row');assert.deepEqual(await list('Sample pilot'),['Officer','Admin','Member','Invasion only','Recruiters','Trusted']);await pick('Sample pilot').selectOption({label:'Recruiters'});await row('Sample pilot').getByText('Recruiters, Discord').waitFor();
  await pick('sample-kite').selectOption({label:'Invasion only'});await row('sample-kite').getByRole('button',{name:'Approve'}).click();await row('sample-kite').getByText('Invasion only, username').waitFor();await fits();await shot('cats-members');
  // only the Invasion report
  await as('Sample ally (invasion only)');assert.equal(await shown(),'inv');assert.equal(await modes(),'act');assert.deepEqual(await rail(),['Invasion report']);assert.equal(await menu(),'Settings,About,Sign out');assert.equal(await open(),'invasion');assert(/Vega/.test(await p.innerText('#tab-inv')));
  assert.equal(await p.evaluate(()=>window.supabase.createClient().from('records').select().then(r=>r.data.length)),0);
  await hash('invasion');await fits();await shot('ally');assert(/sent to Invasion report/.test(await paste(REPORT)));assert.equal(await p.evaluate(()=>AEINV.attacks().length),3);assert(!/Battle History/.test(await p.innerText('#gpp')));
  assert(/only opens the Invasion report/.test(await paste('Player\tLocation\tDestination\tArrival\n[X] Y\tC40:12:13:14\tC40:12:13:15\t100\nFleet Size: 5')));assert.equal(await p.locator('#gnote p').count(),0);
  await hash('account');assert(!await p.isVisible('#mt-list'));assert(!await p.isVisible('#mt-account'));assert(!await p.isVisible('#mt-sleep'));assert.deepEqual(await rail(),['Settings']);assert(await p.isVisible('#mt-zoneb'));assert(!await p.isVisible('#mt-alerts'));assert(!await p.isVisible('#mt-colors'));await shot('ally-settings');
  // the made-up mix: tools, invasion, names and approving, but no deleting, no changing categories
  await as('Sample pilot (recruiters)');assert.equal(await open(),[TOOLS,'invasion','members','names'].join());assert.equal(await menu(),'Settings,Admin,About,Sign out');
  await hash('members');await p.waitForSelector('#mb-list .row');assert.equal(await pick('sample-trader').count(),0);assert.equal(await row('sample-trader').getByRole('button').count(),1);assert.equal(await row('Sample helper').getByRole('button').count(),0);assert.deepEqual(await list('Sample leaver'),['Member','Invasion only','Trusted']);
  await as('Sample captain (officer)');assert.equal(await open(),[TOOLS,'invasion','members','names'].join());await as('Sample helper (admin)');assert.equal(await open(),[TOOLS,'invasion','members','names'].join());await as('sample-trader (member)');assert.equal(await open(),TOOLS+',invasion');
  // the tools without the Invasion report, a manager of groups, and the change counts for everyone in the category
  await as('Preview tester (owner)');await hash('categories');await card('Member').getByRole('button',{name:'Edit'}).click();await p.uncheck('[value=invasion]');await p.check('[value=groups]');await p.click('.gr-form .go');await card('Member').getByText('Manage groups').waitFor();
  await as('sample-trader (member)');assert.equal(await open(),TOOLS+',members,groups');await hash('home');const said=await paste(REPORT.replace(/C38/,'A38'));assert(/sent to Battle History/.test(said)&&!/Invasion/.test(said));
  await hash('groups');await p.waitForSelector('#gr-list .gr-card');assert.equal(await card('Altair guild').getByRole('button',{name:'Edit'}).count(),1);assert.equal(await card('Cosmos guild').locator('button,select').count(),0);await shot('cats-groups');
  assert.deepEqual(errs,[]);await p.close()};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});await Promise.all([1280,390].map(w=>run(br,w)));console.log('categories passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,900),(e.stack.match(/categories.js:\d+/g)||[]).join());process.exit(1)});
