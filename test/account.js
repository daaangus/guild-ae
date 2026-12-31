// The account button, its menu and Settings, against the local test database.
//   node test/account.js <chrome>    (test/fake-server.js must be running; users 2 officer, 3 and 4 members, 5 pending)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline',URL0='http://localhost:8123/';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),saved=i=>JSON.parse(sql(`select data from private_records where id='targets' and user_id='${u(i)}'`)).servers;
(async()=>{fs.rmSync(DOWN,{force:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
const letter=p=>p.textContent('#acct-b span'),items=p=>p.getByRole('menuitem').allTextContents();
const open=async(i,w,h=850)=>{const c=await br.newContext({viewport:{width:w,height:h}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  sql(`delete from private_records where id='targets' and user_id='${u(i)}'`);await p.goto(URL0+'tools.html');
  const N=n=>p.locator('#gname .names-row input').nth(n);await N(0).fill('[ABC] orion '+i);await p.click('.names-add');await N(1).fill('Vega '+i);await p.click('#gname button[type=submit]');await up(p);return p};
const corner=async(p,w)=>{const r=await p.locator('#acct-b').boundingBox();assert(r.x+r.width<=w&&r.x+r.width>w-40-Math.max(0,(w-1600)/2)&&r.y<30,`not in the corner at ${w}: ${JSON.stringify(r)}`);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways')};
for(const [w,i] of [[1440,2],[390,3],[320,3],[768,2],[1024,2]]){
  const p=await open(i,w,w<700?740:850);
  await p.screenshot({path:`/tmp/shots/acct-${w}.png`});assert.equal(await letter(p),'O');await corner(p,w);
  for(const h of ['events','player-profiles','scouts','target-finder','tech-reader','trade-routes','home']){await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(120);await p.evaluate(()=>scrollTo(0,600));await corner(p,w);
    const hit=await p.evaluate(()=>{const r=document.getElementById('acct-b').getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#acct-b')});assert(hit,'covered on '+h)}
  await p.click('#acct-b');assert.deepEqual((await items(p)).map(t=>t.replace(/\d+ waiting/,'')),i===2?['Settings','Members','Sign out']:['Settings','Sign out']);
  const m=await p.locator('#acct-m').boundingBox();assert(m.x>=0&&m.x+m.width<=w);await p.screenshot({path:`/tmp/shots/menu-${w}.png`});
  await p.keyboard.press('ArrowUp');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Sign out');await p.keyboard.press('Escape');assert(!await p.isVisible('#acct-m'));assert.equal(await p.evaluate(()=>document.activeElement.id),'acct-b');
  await p.click('#acct-b');await p.mouse.click(5,400);assert(!await p.isVisible('#acct-m'));
  // the letter follows the server in view
  if(w>=700){await p.evaluate(()=>{location.hash='target-finder'});await p.waitForTimeout(150);await p.locator('#tf-srv button',{hasText:'Altair'}).click();await p.waitForTimeout(150);assert.equal(await letter(p),'V');await p.locator('#tf-srv button',{hasText:'Cosmos'}).click();await p.waitForTimeout(150);assert.equal(await letter(p),'O')}
  // Settings
  await p.click('#acct-b');await p.getByRole('menuitem',{name:'Settings'}).click();const N=n=>p.locator('#acct-s .names-row input').nth(n);assert.equal(await N(0).inputValue(),'orion '+i);assert.equal(await N(1).inputValue(),'Vega '+i);assert(await p.evaluate(()=>{const d=document.getElementById('acct-s');return d.scrollWidth<=d.clientWidth}));await p.screenshot({path:`/tmp/shots/settings-${w}.png`});
  await N(1).fill(' ');await p.click('#acct-s .go');assert(await p.getByText('or remove that line').isVisible());await p.locator('#acct-s .names-row button').nth(1).click();assert(await p.isVisible('#acct-s .names-add'));
  if(w===1440){fs.writeFileSync(DOWN,'');await N(0).fill('Zed');await p.click('#acct-s .go');await p.getByText('didn\u2019t reach').waitFor();fs.rmSync(DOWN)}
  // the Target finder saves its own copy at the same moment: the names just chosen still win
  await N(0).fill('[XYZ] <b>Élan</b>');await p.evaluate(()=>{const e=document.getElementById('tf-lvl');e.value='31';e.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(700);
  await Promise.all([p.waitForNavigation(),p.click('#acct-s .go')]);await up(p);await p.waitForTimeout(1500);
  const s=saved(i);assert.equal(s.Cosmos.me,'<b>Élan</b>');assert.equal(s.Altair.me,'');assert.equal(await letter(p),'B');assert.equal(await p.inputValue('#tf-me'),'<b>Élan</b>');
  await p.evaluate(()=>{const e=document.getElementById('tf-me');e.value='Nova';e.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await letter(p),'N');await p.waitForTimeout(1500);assert.equal(saved(i).Cosmos.me,'Nova');
  await p.reload();await up(p);assert.equal(await letter(p),'N');
  if(i===2){await p.click('#acct-b');await Promise.all([p.waitForNavigation(),p.getByRole('menuitem',{name:/Members/}).click()]);await p.waitForSelector('#v-members:not([hidden])');await p.waitForFunction(()=>document.querySelector('#acct-b span').textContent==='N');await corner(p,w);await p.click('#acct-b');await p.screenshot({path:`/tmp/shots/members-menu-${w}.png`});
    await p.getByRole('menuitem',{name:'Settings'}).click();await p.waitForURL(/tools/);await up(p);await p.waitForSelector('#acct-s[open]');assert(!p.url().includes('?'))}
  assert.deepEqual(p.errs,[]);await p.context().close();console.log('ok  '+w+' wide')}
console.log('account passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/account.js:\d+/)||[])[0]);process.exit(1)});
