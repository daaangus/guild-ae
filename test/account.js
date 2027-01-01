// The account button, its menu and the names on the Settings page, against the local test database.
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
  sql(`delete from private_records where id in('targets','techasked','tour') and user_id='${u(i)}'`);await p.goto(URL0+'tools.html');
  const N=n=>p.locator('#gname .names-row input').nth(n);await N(0).fill('[ABC] orion '+i);await p.click('.names-add');await N(1).fill('Vega '+i);await p.click('#gname button[type=submit]');await p.click('#gtech button[type=button]');await up(p);await p.locator('#tour').getByRole('button',{name:'Skip tour'}).click();return p};
const corner=async(p,w)=>{const r=await p.locator('#acct-b').boundingBox();assert(r.x+r.width<=w&&r.x+r.width>w-40-Math.max(0,(w-1600)/2)&&r.y<30,`not in the corner at ${w}: ${JSON.stringify(r)}`);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways')};
for(const [w,i] of [[1440,2],[390,3],[320,3],[768,2],[1024,2]]){
  const p=await open(i,w,w<700?740:850);
  await p.screenshot({path:`/tmp/shots/acct-${w}.png`});assert.equal(await letter(p),'O');await corner(p,w);
  for(const h of ['events','player-profiles','scouts','target-finder','tech-reader','trade-routes','home']){await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(120);await p.evaluate(()=>scrollTo(0,600));await corner(p,w);
    const hit=await p.evaluate(()=>{const r=document.getElementById('acct-b').getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#acct-b')});assert(hit,'covered on '+h)}
  await p.click('#acct-b');assert.deepEqual((await items(p)).map(t=>t.replace(/\d+ waiting|v[\d.]+$/,'')),['Settings',...(i===2?['Admin']:[]),'About','Sign out']);
  const m=await p.locator('#acct-m').boundingBox();assert(m.x>=0&&m.x+m.width<=w);await p.screenshot({path:`/tmp/shots/menu-${w}.png`});
  await p.keyboard.press('ArrowUp');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Sign out');await p.keyboard.press('Escape');assert(!await p.isVisible('#acct-m'));assert.equal(await p.evaluate(()=>document.activeElement.id),'acct-b');
  await p.click('#acct-b');await p.mouse.click(5,400);assert(!await p.isVisible('#acct-m'));
  // the letter follows the server in view
  if(w>=700){await p.evaluate(()=>{location.hash='target-finder'});await p.waitForTimeout(150);await p.locator('#tf-srv button',{hasText:'Altair'}).click();await p.waitForTimeout(150);assert.equal(await letter(p),'V');await p.locator('#tf-srv button',{hasText:'Cosmos'}).click();await p.waitForTimeout(150);assert.equal(await letter(p),'O')}
  // the Settings page: one menu item opens it, and it shows both servers together, side by side when there is room
  const C=p.locator('.mt-srv[data-s=Cosmos]'),A=p.locator('.mt-srv[data-s=Altair]'),head=x=>x.locator('h3').textContent(),go=x=>x.locator('form:not(.mt-tech,.mt-guild) button'),nm=x=>x.locator('form:not(.mt-tech,.mt-guild) input');
  await p.click('#acct-b');await p.getByRole('menuitem',{name:'Settings'}).click();assert.deepEqual([await head(C),await head(A)],['Cosmos orion '+i,'Altair Vega '+i]);assert.deepEqual([await nm(C).inputValue(),await nm(A).inputValue()],['orion '+i,'Vega '+i]);assert(await go(C).isDisabled()&&await go(A).isDisabled());await corner(p,w);
  const [ca,aa]=[await C.boundingBox(),await A.boundingBox()];assert(aa.y>=ca.y+ca.height);assert.equal(await p.locator('.mt-in:visible').count(),2);
  assert(/^(Discord|Username|Email account): P\d, /.test(await p.textContent('#mt-who')));await p.screenshot({path:`/tmp/shots/one-${w}.png`,fullPage:true});
  // removing one account keeps a name being typed for the other, and the last one can't be removed
  await nm(C).fill('Typing');await nm(A).fill(' ');await Promise.all([p.waitForNavigation(),go(A).click()]);await up(p);await A.getByText('Your Altair account is removed.').waitFor();assert.equal(await head(A),'Altair No account yet');assert.equal(await go(A).textContent(),'Add account');assert.equal(await nm(C).inputValue(),'Typing');assert.equal(saved(i).Cosmos.me,'orion '+i);await p.screenshot({path:`/tmp/shots/one-none-${w}.png`,fullPage:true});
  await nm(C).fill('');await go(C).click();await C.getByText('Keep a name on at least one').waitFor();
  if(w===1440){fs.writeFileSync(DOWN,'');await nm(C).fill('Zed');await go(C).click();await p.getByText('didn\u2019t reach').waitFor();fs.rmSync(DOWN)}
  // the Target finder saves its own copy at the same moment: the names just chosen still win
  await nm(C).fill('[XYZ] <b>Élan</b>');await p.evaluate(()=>{const e=document.getElementById('tf-lvl');e.value='31';e.dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(700);
  await Promise.all([p.waitForNavigation(),go(C).click()]);await up(p);await p.waitForTimeout(1500);
  const s=saved(i);assert.equal(s.Cosmos.me,'<b>Élan</b>');assert.equal(s.Altair.me,'');assert.equal(await letter(p),'B');assert.equal(await p.inputValue('#tf-me'),'<b>Élan</b>');
  await p.evaluate(()=>{const e=document.getElementById('tf-me');e.value='Nova';e.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await letter(p),'N');await p.waitForTimeout(1500);assert.equal(saved(i).Cosmos.me,'Nova');
  await p.reload();await up(p);assert.equal(await letter(p),'N');
  if(i===2){await p.click('#acct-b');await p.getByRole('menuitem',{name:/Admin/}).click();await p.waitForSelector('#mb-list .row');await corner(p,w);assert.equal(new URL(p.url()).hash,'#members')}
  assert.deepEqual(p.errs,[]);await p.context().close();console.log('ok  '+w+' wide')}
console.log('account passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/account.js:\d+/)||[])[0]);process.exit(1)});
