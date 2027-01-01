// Your own tech: reading the game's page, the second page of the first visit, the Settings page and the paste box at the top.
//   node test/tech.js <chrome>    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline',HOME='http://localhost:8123/';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),saved=(i,s)=>JSON.parse(sql(`select data from private_records where id='mytech-${s}' and user_id='${u(i)}'`)||'null');
// a made-up copy of the game's page: [name, what it does, cost, labs, required, level, bonus]
const inc=x=>`Increases ${x} by 5%.`,ROWS=lv=>[['Energy',inc('all bases energy output'),'1,200',1,'',lv],['Computer','Allows one campaign fleet per level.','1,200',1,'',lv,String(lv)],['Armour',inc('units and defenses armour'),'900',2,'',12],['Laser',inc('laser weapons power'),'800',2,'Energy 2',11],['Missiles',inc('missile weapons power'),'800',4,'Computer 4',10],['Stellar Drive',inc('stellar units speed'),'700',5,'Energy 6',9],['Plasma',inc('plasma weapons power'),'821',6,'Energy 6 + Laser 4',7],['Warp Drive',inc('warp units speed'),'3,456',8,'Energy 8 + Stellar Drive 4',8],['Shielding',inc('units and defenses shield'),'382',10,'Energy 10',6],['Ion',inc('ion weapons power'),'763',12,'Energy 12 + Laser 10',5],['Stealth','Decreases the time your own fleets can be detected before they arrive.','768',14,'Energy 14',3],['Photon',inc('photon weapons power'),'1,536',16,'Energy 16 + Plasma 8',2],['Artificial Intelligence',inc('all bases research output'),'2,328',18,'Computer 20',4],['Disruptor',inc('disruptor weapons power'),'6,144',20,'Energy 20 + Laser 18',1],['Cybernetics',inc('all bases construction and production'),'6,208',22,'Artificial Intelligence 6',0],['Tachyon Communications','Allows 1 research link between 2 bases (min labs 20).','32,768',24,'Energy 24 + Computer 24',0,'0'],['Anti-Gravity','Decreases orbital structures construction time by 5% and increases Death Star speed by 5%.','100,000',26,'Energy 26 + Computer 26',0]];
const make=(srv,lv,sep='\t',n=17)=>['Ranks (9)','Account','\t100','Server: '+srv+' ▼\t','  [AAA] one vs. [BBB] two losses: 1,000 / 2,000','Empire','Fleets','Technologies','','Research Cost\tLabs Required\tTechnologies Required\tActual Level\tBonus',...ROWS(lv).slice(0,n).flatMap(r=>[r[0],r[1],[r[2],r[3],r[4],r[5],r[6]||'+'+r[5]*5+'%'].join(sep)]),'','Bases Research','Base\tLocation\tCapacity cred./h (Labs)\tResearch\tTime','1 - JG2\tA10:20:30:40\t100 (24)\tEnergy (9)\t10:00:00 - Mon 4 @ 11:00:00','2\tA10:21:30:40\t90 (17)\tMissiles (2)\t11:00:00 - Fri 1 @ 20:00:00'].join('\n');
(async()=>{fs.rmSync(DOWN,{force:true});fs.mkdirSync('/tmp/shots',{recursive:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
const open=async(i,w)=>{const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto(HOME+'tools.html');return p};
const paste=(p,sel,n,t)=>p.locator(sel).nth(n).evaluate((e,t)=>{e.focus();e.value=t;e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}))},t);
const fits=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),until=async f=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const drives=(p,s)=>p.evaluate(s=>GUILD.drives(s),s);
const plan=async p=>{await p.evaluate(()=>AEMODE.go(AEMODE.byId('plan')));await p.locator('#ev-srv button',{hasText:'Cosmos'}).click();await p.waitForTimeout(300);if(!await p.locator('[data-f=warp]').count())await p.locator('#tab-ev [data-act=edit],#tab-ev [data-act=new]').filter({visible:true}).last().click();await p.waitForSelector('[data-f=warp]',{timeout:4000})};
const gates=()=>sql("select count(*) from records where data::text like '%A10:2%'");
for(const [w,i] of [[1280,3],[390,4]]){
  sql(`delete from private_records where user_id='${u(i)}'`);const p=await open(i,w);
  const N=n=>p.locator('#gname .names-row input').nth(n);await N(0).fill('Orion');await p.click('.names-add');await N(1).fill('Vega');await p.click('#gname [type=submit]');
  const L=(s,k)=>p.getByLabel(k+' level on '+s,{exact:true});
  // asked once per account; the wrong server and other pages are refused
  await p.waitForSelector('#gtech');assert.deepEqual(await p.locator('#gtech h2').allTextContents(),['Cosmos: Orion','Altair: Vega']);assert(await p.locator('#gtech [type=submit]').isDisabled());assert(await fits(p));
  await paste(p,'#gtech textarea',0,make('Altair',15));await p.getByText('from Altair, and this box is for Cosmos').waitFor();assert(await p.locator('#gtech [type=submit]').isDisabled());
  await paste(p,'#gtech textarea',0,'hello');await p.getByText('doesn\u2019t look like').waitFor();await paste(p,'#gtech textarea',0,make('Bellona',15));await p.getByText('This site covers').waitFor();
  await paste(p,'#gtech textarea',1,make('Altair',15));await p.getByText('All 17 technologies read').waitFor();await p.screenshot({path:`/tmp/shots/tech-ask-${w}.png`,fullPage:true});
  if(w===1280){fs.writeFileSync(DOWN,'');await p.click('#gtech [type=submit]');await p.getByText('wasn\u2019t saved').waitFor();fs.rmSync(DOWN)}
  await p.click('#gtech [type=submit]');await up(p);await p.locator('#tour').getByRole('button',{name:'Skip tour'}).click();
  const a=saved(i,'Altair');assert.equal(Object.keys(a.t).length,17);assert.deepEqual([a.name,a.t.Energy,a.t.Computer,a.t.Plasma,a.t.Stealth,a.t.Cybernetics,a.t['Tachyon Communications'],a.t['Anti-Gravity']],['Vega',{lv:15,b:'+75%'},{lv:15,b:'15'},{lv:7,b:'+35%'},{lv:3,b:'+15%'},{lv:0,b:'+0%'},{lv:0,b:'0'},{lv:0,b:'+0%'}]);
  assert.equal(await p.evaluate(()=>AEPP_PAGE.stealth('Altair')),3);assert.equal(await p.evaluate(()=>AEPP_PAGE.stealth('Cosmos')),undefined);
  assert.deepEqual(await drives(p,'Altair'),{warp:'8',stellar:'9'});assert.deepEqual(await drives(p,'Cosmos'),{warp:'',stellar:''});
  // the Settings page
  await p.click('#acct-b');await p.getByRole('menuitem',{name:'Settings'}).click();assert.equal(new URL(p.url()).hash,'#my-settings');assert.deepEqual(await p.locator('.mt-srv>h3').allTextContents(),['Cosmos Orion','Altair Vega']);assert.equal(await L('Altair','Energy').inputValue(),'15');assert.equal(await L('Cosmos','Energy').inputValue(),'');assert(await fits(p));await p.screenshot({path:`/tmp/shots/tech-page-${w}.png`,fullPage:true});
  // a page from the other server goes to that account, and the box says so
  await paste(p,'.mt-card textarea',1,make('Cosmos',9));await p.locator('.mt-srv[data-s=Altair]').getByText('from Cosmos, so it was saved to your Cosmos account').waitFor();assert.equal(await L('Cosmos','Energy').inputValue(),'9');await p.screenshot({path:`/tmp/shots/both-${w}.png`,fullPage:true});await until(()=>(saved(i,'Cosmos')||{t:{}}).t.Energy);assert.equal(saved(i,'Altair').t.Energy.lv,15);
  // spaces or line breaks in place of tabs, and part of a page
  await paste(p,'.mt-card textarea',0,make('Cosmos',18,'\n'));await until(()=>saved(i,'Cosmos').t.Energy.lv===18);assert.equal(Object.keys(saved(i,'Cosmos').t).length,17);assert.equal(saved(i,'Cosmos').t.Laser.lv,11);
  await paste(p,'.mt-card textarea',0,make('Cosmos',19,'  ',5));await p.getByText('Read 5 of 17').waitFor();await until(()=>saved(i,'Cosmos').t.Energy.lv===19);assert.equal(saved(i,'Cosmos').t.Stealth.lv,3);
  // levels typed by hand: only digits, the bonus follows, the planner's boxes too, and a look elsewhere doesn't lose them
  const save=s=>p.locator(`.mt-srv[data-s=${s}] .mt-tech [type=submit]`);assert(await save('Cosmos').isDisabled());
  await L('Cosmos','Energy').fill('7x');assert.equal(await L('Cosmos','Energy').inputValue(),'7');await L('Cosmos','Energy').fill('24');assert.equal(await p.locator('.mt-srv[data-s=Cosmos] tbody tr').first().textContent(),'Energy+120%');await L('Cosmos','Warp Drive').fill('12');await L('Cosmos','Ion').fill('');await L('Altair','Laser').fill('13');
  await p.evaluate(()=>{location.hash='home'});await p.waitForTimeout(100);await p.evaluate(()=>{location.hash='account'});assert.equal(await L('Cosmos','Energy').inputValue(),'24');await p.screenshot({path:`/tmp/shots/typed-${w}.png`,fullPage:true});
  await L('Cosmos','Energy').press('Enter');await p.getByText('Your Cosmos levels are saved. Filled in on the Attack planner: Warp Drive 12.').waitFor();await until(()=>saved(i,'Cosmos').t.Energy.lv===24);
  {const t=saved(i,'Cosmos').t;assert.deepEqual([t.Energy.b,t['Warp Drive'].lv,t.Ion,t.Laser.lv],['+120%',12,undefined,11])}await until(async()=>(await drives(p,'Cosmos')).warp==='12');assert.equal(saved(i,'Altair').t.Laser.lv,11);assert.equal(await L('Altair','Laser').inputValue(),'13');assert(await save('Cosmos').isDisabled());
  await L('Altair','Laser').fill('11');assert(await save('Altair').isDisabled());await paste(p,'.mt-card textarea',0,make('Cosmos',19));await until(()=>saved(i,'Cosmos').t.Ion);
  // the boxes themselves show the levels, and one typed by hand lasts until the next paste
  await until(async()=>(await drives(p,'Cosmos')).warp==='8');await plan(p);
  assert.equal(await p.locator('[data-f=warp]').inputValue(),'8');assert.equal(await p.locator('[data-f=stellar]').inputValue(),'9');await p.screenshot({path:`/tmp/shots/tech-plan-${w}.png`});
  await p.locator('[data-f=warp]').fill('30');await p.waitForTimeout(1500);await p.reload();await up(p);await plan(p);assert.equal(await p.locator('[data-f=warp]').inputValue(),'30');
  await paste(p,'#gpaste',0,make('Cosmos',19));await until(async()=>await p.locator('[data-f=warp]').inputValue()==='8');
  // an attack plan with no Stealth level asks for it where the threats would be
  await p.evaluate(()=>{AEPP_PAGE.setStealth('Cosmos','');const q=AEPLANS.list().find(x=>x.srv==='Cosmos');AEMODE.go({id:'pp:t',m:'plan',t:'ev',pp:{srv:q.srv,id:q.id}})});await p.getByText('Enter your Stealth level to see threats.').waitFor();await p.screenshot({path:`/tmp/shots/ask-${w}.png`,fullPage:true});
  await p.locator('[data-ppask]').click();assert(await p.evaluate(()=>document.activeElement.matches('[data-ppst]')));await p.keyboard.type('3');await p.keyboard.press('Tab');await p.waitForTimeout(200);assert.equal(await p.getByText('Enter your Stealth level').count(),0);assert.equal(await p.evaluate(()=>AEPP_PAGE.stealth('Cosmos')),3);
  await p.evaluate(()=>{location.hash='target-finder'});await p.locator('#tf-srv button',{hasText:'Cosmos'}).click();
  // the paste box at the top, from another page: it picks the server, and the bases listed under the levels go nowhere
  await p.evaluate(()=>{location.hash='home'});await paste(p,'#gpaste',0,make('Altair',21));await p.getByText('your Technologies page').waitFor();await until(()=>saved(i,'Altair').t.Energy.lv===21);assert.equal(gates(),'0');
  assert.equal(sql(`select count(*) from private_records where user_id='${u(i)}' and data::text like '%A10:2%'`),'0');
  await p.locator('#gpp [data-open=me]').click();assert(await p.getByText('Vega on Altair: All 17').isVisible());
  await paste(p,'#gpaste',0,make('Cosmos',18).replace(/Server.*/,''));await p.waitForTimeout(300);assert(await p.locator('#mt-msg.bad').isVisible());
  // after a reload: not asked again, the levels are back, and an emptied Stealth level is filled in again
  await p.evaluate(()=>AEPP_PAGE.setStealth('Altair',''));await p.waitForTimeout(5500);await p.reload();await up(p);assert.equal(await p.evaluate(()=>AEPP_PAGE.stealth('Altair')),3);assert.equal(await L('Altair','Energy').inputValue(),'21');assert.equal(await p.locator('.mt-srv[data-s=Altair] tbody tr').first().textContent(),'Energy+105%');
  const del=p.locator('.mt-srv[data-s=Altair] .mt-tech button[type=button]');await del.click();assert(saved(i,'Altair').t);await del.click();await until(()=>!saved(i,'Altair').t);assert.equal(await del.count(),0);assert.equal(await L('Altair','Energy').inputValue(),'');assert.equal(await L('Cosmos','Energy').inputValue(),'19');
  assert.deepEqual(p.errs,[]);await p.context().close();console.log('ok  '+w+' wide')}
// a member from before this page: asked once, and skipping counts
sql(`delete from private_records where user_id='${u(3)}' and id<>'targets'`);const p=await open(3,1280);await p.click('#gtech [type=button]');await up(p);await p.reload();await up(p);assert.equal(await p.locator('#gtech').count(),0);await p.context().close();
// nobody else can read it
assert.equal(execFileSync('psql',['-qAtX','-d','guild'],{input:`set role authenticated; set request.uid='${u(3)}'; select count(*) from private_records where user_id<>'${u(3)}';`}).toString().trim(),'0');
console.log('tech passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/tech.js:\d+/)||[])[0]);process.exit(1)});
