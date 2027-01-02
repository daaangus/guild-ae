// The Paste help button: always there, its list fits, lists only what the person can use, and the paste box really reads each page in it. Made-up pages only.
//   node build/preview.js <folder>, serve it on 8200, then node test/paste-help.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert'),shots=process.argv[3];
const inc=x=>`Increases ${x} by 5%.`,base='Base Name\tLocation\nSample Rock\tC01:23:45:60\nBase Owner\t[TEST] Sample Nova\nEconomy\t120\nDefenses (100%)\nBarracks\nLaser Turrets\n5 / 5\n10 / 10';
// name in the list: pages, and what the box calls each
const PAGES={
  'Empire > Events':[['Server: Cosmos\nBases Events\nBase\tLocation\tEconomy\tConstruction\tProduction\tResearch\nSample Rock\tC01:20:30:10\t100 / 120\tMetal Refineries 20 1:00:00\t\t',/Empire > Events page and sent to Events/]],
  'Empire > Fleets':[['Server: Cosmos\nFleet\tLocation\nFT\tBO\tHB\tIB\tCV\tRC\nVultures\tC10:22:33:10\t90\t\t\t\t\t\t450',/Empire > Fleets page and sent to Events/]],
  'Fleets':[['Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\nCondors\tDepot (C10:22:33:10)\tMill (C10:44:12:20)\t4:00:00\t400',/the Fleets page and sent to Events/]],
  'Ranks > Players > Level':[['Server: Cosmos\nRank\tPlayer\tLevel\n1\t[SMP] Vega\t33.10',/a ranking page and sent to Target finder.*level of 1 player/s],['Server: Cosmos\nRank\tPlayer\tEconomy\n1\t[SMP] Vega\t3,310',/a ranking page and sent to Target finder.*economy of 1 player/s],['Server: Cosmos\nRank\tBase\tOwner\tOccupier\tEconomy\n1\tRock\t[SMP] Vega\t\t210',/a ranking page and sent to Target finder.*economy of 1 base/s]],
  'Empire > Reports > Galaxy':[['Base\tLocation\tOwner\tOccupier\nOne\tC01:23:40:21\tSample Vega\t\nTwo\tC01:32:47:21\tSample Vega\t',/galaxy scanner page and sent to Target finder/],['Fleet\tPlayer\tLocation\tArrival\tSize\nRaid\tSample Kite\tC01:23:40:21\t\t700\nRaid\tSample Kite\tC01:32:40:21\t\t700',/galaxy scanner page and sent to Target finder/]],
  'A base\u2019s page':[[base,/a base page and sent to Target finder/],[base+'\nStructures\tLevel\nJump Gate\t7',/Jump gates & wormholes.*jump gate level 7/s]],
  'A fleet\u2019s page':[['Player\tLocation\tDestination\tArrival\n[X] Y\tC01:23:40:21\t\t\nFleet Size: 500\nFighters\t100',/a fleet page and sent to Target finder/]],
  'An astro\u2019s page, from the map':[['Server: Cosmos\nGalaxy C01 > Region 23 > System 40 > Astro 21 (C01:23:40:21) Bookmark\nAstro Type: Planet\nBase\tOwner\tOccupier\tEconomy\nRock 13\t[TEST] Sample Nova\t\t163 / 170\nFleet\tPlayer\tArrival\tSize\nRaid\t[TEST] Sample Kite\t\t66,900',/page of one astro and sent to Target finder/]],
  'Messages':[['Battle Report\nLocation: C38:45:82:10\nDate: 1 Jan 2027, 10:00:00\nAttack Force: [SMP] Vega\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nFighters\t200\t140\t2.8\t2.6\t0\nDefensive Force: [OAK] Cedar\nUnit\tStart Quant.\tEnd Quant.\tPower\tArmour\tShield\nHeavy Cruiser\t10\t4\t76.8\t62.4\t5.2\n',/battle reports and sent to (Battle History( and Invasion report)?|Invasion report)\./]],
  'Credits History':[['Server: Cosmos\nCredits History\nDate\tDescription\tCredits\tBalance\n2 Mar 2026, 10:00:00\tPlunder of trade route from Rock to Mill\t+90\t1,090\n2 Mar 2026\tEmpire Income\t+500\t1,000',/Credits History page and sent to Invasion report.*Added 1 plunder line, 90 credits/s]],
  'Empire > Technologies':[['Server: Cosmos\n'+[['Energy',inc('all bases energy output'),'1,200',1,'',20,'+100%'],['Armour',inc('units and defenses armour'),'900',2,'',12,'+60%'],['Laser',inc('laser weapons power'),'800',2,'Energy 2',11,'+55%'],['Plasma',inc('plasma weapons power'),'821',6,'Energy 6 + Laser 4',7,'+35%']].map(r=>r.join('\t')).join('\n'),/your Technologies page and sent to your settings/]],
  'Combat ticker':[['12:00:00 Sample Vega vs. Sample Cedar losses: 1,200 / 3,400',/in-game ticker text and sent to Sleep Profile/]],
};
// Blobwatch lists three pages again, for beta testers
const NAMES=Object.keys(PAGES),BLOB=['A base\u2019s page','An astro\u2019s page, from the map','Empire > Reports > Galaxy'],ALL=NAMES.flatMap(n=>n===BLOB[1]?[n,...BLOB]:[n]),PLAIN=ALL.slice(0,-1),NOBLOB=NAMES.slice(0,-1);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const open=async(w,h,touch)=>{const c=await br.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('http://localhost:8200/');await ready(p);return p};
const ready=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEMODE&&document.getElementById('acct-b')).then(async()=>{const t=p.locator('#tour button',{hasText:'Skip tour'});if(await t.count())await t.click()});
const as=async(p,n)=>{const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:n});await nav;await ready(p)},list=p=>p.locator('#ph li b').allTextContents();
const paste=async(p,t)=>{await p.evaluate(t=>{const x=document.getElementById('gpaste');x.value=t;x.dispatchEvent(new Event('paste'))},t);await p.waitForTimeout(900);return p.innerText('#gpp')};
for(const [w,h,touch] of [[320,568,true],[320,640,false],[390,844,true],[701,800,false],[1024,700,false],[1180,800,false],[1440,900,false]]){
  const p=await open(w,h,touch),b=await p.locator('#ph-b').boundingBox(),x=await p.locator('#gpaste').boundingBox(),srv=await p.locator('#srvbar').boundingBox();
  assert(b.width>=38&&b.height>=38&&b.x>=srv.x+srv.width&&b.x+b.width<=w,JSON.stringify(b));assert(x.width-(w<1180?b.width:0)>=50,'no room to paste '+x.width);if(w>=1180)assert(b.x+b.width<=x.x&&await p.getByText('Paste help',{exact:true}).isVisible());
  if(shots)await p.screenshot({path:`${shots}/help-closed-${w}.png`,clip:{x:0,y:0,width:w,height:160}});
  await p.getByRole('button',{name:'Paste help'}).click();assert.deepEqual(await list(p),ALL);
  const r=await p.locator('#ph').boundingBox(),m=await p.locator('#modes').boundingBox();assert(r.x>=0&&r.x+r.width<=w&&r.y+r.height<=(m.y>h/2?m.y:h),'off the screen '+JSON.stringify(r));assert(await p.evaluate(()=>{const e=document.getElementById('ph');return document.documentElement.scrollWidth<=innerWidth&&e.scrollWidth<=e.clientWidth}));
  await p.locator('#ph li').last().scrollIntoViewIfNeeded();assert(await p.locator('#ph li').last().isVisible());await p.evaluate(()=>{document.getElementById('ph').scrollTop=0});if(shots)await p.screenshot({path:`${shots}/help-open-${w}.png`});
  // ways to close it
  await p.keyboard.press('Escape');assert(!await p.isVisible('#ph'));assert.equal(await p.evaluate(()=>document.activeElement.id),'ph-b');
  await p.click('#ph-b');await p.click('#ph .px');assert(!await p.isVisible('#ph'));await p.click('#ph-b');await p.click('#ph-b');assert(!await p.isVisible('#ph'));await p.click('#ph-b');await p.click('#gpaste',{position:{x:12,y:12}});assert(!await p.isVisible('#ph'));assert.equal(await p.evaluate(()=>document.activeElement.id),'gpaste');
  await p.click('#ph-b');await paste(p,'Server: Cosmos\nRank\tPlayer\tLevel\n1\t[SMP] Vega\t33.10');assert(!await p.isVisible('#ph'));await p.click('#ph-b');assert(!await p.isVisible('#gpp'));assert.deepEqual(p.errs,[]);await p.context().close();console.log('ok',w)}
// every page in the list is read, and goes where the list says
const p=await open(1280,800,false);await p.click('#ph-b');const under=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#ph h3')].flatMap(h=>[...h.nextElementSibling.querySelectorAll('b')].map(b=>[b.textContent,h.textContent.slice(4)])).reverse()));
for(const n of NAMES)for(const [t,want] of PAGES[n]){const said=await paste(p,t);assert.match(said,want,n+': '+said);if(n!=='Empire > Technologies')assert(said.includes('sent to '+under[n]),n+': '+said)}
assert.match(await paste(p,PAGES[BLOB[1]][0][0].replace(/C01:23:40:21/g,'C01:23:40:22')),/Blobwatch: 1 fleet, size 66,900/);
// nobody is told about pages they can't use
const sleepy=/sleep|ticker|AE Bits|awake/i;
for(const [who,want,br1] of [['Sample pilot (member)',PLAIN,'For Battle History and Invasion report'],['Sample captain (officer)',NOBLOB,'For Battle History and Invasion report'],['Sample ally (invasion only)',['Messages','Credits History'],'For Invasion report'],['Sample scout (trusted)',NAMES,'For Battle History and Invasion report']]){
  await as(p,who);await p.click('#ph-b');assert.deepEqual(await list(p),want,who);const t=await p.innerText('#ph');assert(t.includes(br1),t);assert.equal(sleepy.test(t),who.includes('scout'),who);assert.equal(/blobwatch/i.test(t),want===PLAIN,who);if(shots)await p.screenshot({path:`${shots}/help-${who.split(' ')[1]}.png`})}
assert.deepEqual(p.errs,[]);console.log('paste help passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
