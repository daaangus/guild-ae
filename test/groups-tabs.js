// The Settings page: every setting on a line of its own, in the groups Alerts, Time and Account, each with a tab under Settings that jumps to it.
//   node test/groups-tabs.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const doc=(i,id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','${id}','${JSON.stringify(d)}')`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const [w,h,i] of [[1440,900,3],[1000,800,3],[700,800,4],[390,780,4],[320,600,4]]){
  sql(`delete from private_records where user_id='${u(i)}'`);doc(i,'techasked',{at:1});doc(i,'targets',{servers:{Cosmos:{me:'Orion'},Altair:{me:'Vega'}}});
  const c=await br.newContext({viewport:{width:w,height:h}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>localStorage.setItem('sb-localhost-auth-token',v),JSON.stringify(s));
  await p.goto('http://localhost:8123/tools.html');await p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));await p.evaluate(()=>{location.hash='my-settings'});await p.locator('#mt-name-Cosmos').waitFor();
  // which settings are in which group
  const inside=g=>p.locator(`#${g} :is(h3,h4)`).allInnerTexts();
  assert.deepEqual(await inside('mt-time'),['Sleep times','Time zone','When colors change']);assert.deepEqual(await inside('mt-account'),['Cosmos Orion','Player name','Guild','Technology','Altair Vega','Player name','Guild','Technology']);
  // no two boxes side by side, and nothing wider than the screen
  const rows=await p.evaluate(()=>[...document.querySelectorAll('#mt-account :is(input,textarea),#mt-sleep input')].map(e=>{const r=e.getBoundingClientRect();return [e.id||e.ariaLabel,r.top,r.bottom,r.left,r.right]}).sort((a,b)=>a[1]-b[1]));
  assert(rows.length>40);for(let k=1;k<rows.length;k++)assert(rows[k][1]>=rows[k-1][2],rows[k-1][0]+' and '+rows[k][0]+' share a line');assert(rows.every(r=>r[3]>=0&&r[4]<=w));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const tab=n=>p.locator('#rail').getByRole('link',{name:n,exact:true}),on=()=>p.locator('#rail .kid[aria-current]').allInnerTexts(),head=g=>p.evaluate(g=>{const b=innerWidth>=1180?61:document.querySelector('.appbar').getBoundingClientRect().bottom,h=document.getElementById(g+'-h').getBoundingClientRect();return {gap:h.top-b,y:h.top}},g);
  const shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  assert.deepEqual(await on(),['Alerts']);await shot('tabs-alerts');assert.deepEqual(await p.locator('#rail a>span:first-child').allInnerTexts(),['Settings','Alerts','Time','Account']);assert.equal(await p.locator('#rail [aria-current=page]').getAttribute('data-i'),'me');
  const at=await p.evaluate(()=>[...document.querySelectorAll('#rail a>span:first-child')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top]}));if(w>=1180)assert(at[1][0]>at[0][0]+10&&at[2][0]===at[1][0]&&at[1][1]>at[0][1]&&at[2][1]>at[1][1],'not indented: '+at);else assert(at[1][0]>at[0][0]&&at[2][0]>at[1][0]);
  await tab('Account').click();await p.waitForTimeout(150);let r=await head('mt-account');assert(r.gap>=0&&r.gap<40&&r.y<h/2,JSON.stringify(r));assert.deepEqual(await on(),['Account']);await shot('tabs-account');
  await tab('Time').click();await p.waitForTimeout(150);r=await head('mt-time');assert(r.gap>=0&&r.gap<40,JSON.stringify(r));assert.deepEqual(await on(),['Time']);
  // scrolling by hand moves the mark too, and the keyboard never lands under the top bar
  await p.evaluate(()=>scrollTo(0,1e6));await p.waitForTimeout(150);assert.deepEqual(await on(),['Account']);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);assert.deepEqual(await on(),['Alerts']);
  await p.locator('#mt-name-Altair').focus();for(let k=0;k<12;k++){await p.keyboard.press('Shift+Tab');assert(await p.evaluate(()=>{const e=document.activeElement;return !!e.closest('.appbar')||e.getBoundingClientRect().top>=(innerWidth>=1180?61:document.querySelector('.appbar').getBoundingClientRect().bottom)-1}),'hidden under the top bar')}
  // from another page, and back to one without them
  await p.evaluate(()=>{location.hash='events'});await p.waitForTimeout(150);assert.equal(await p.locator('#rail .kid').count(),0);await p.evaluate(()=>{location.hash='my-settings'});await p.waitForTimeout(150);assert.deepEqual(await on(),['Alerts']);
  // the old address of the Account page opens its group: from another page, from this one, and as the page loads
  const old=async()=>{await p.waitForTimeout(500);const r=await head('mt-account');assert(r.gap>=0&&r.gap<40,'old address: '+JSON.stringify(r));assert.equal(new URL(p.url()).hash,'#my-settings');assert.deepEqual(await on(),['Account'])};
  await p.evaluate(()=>{scrollTo(0,0);location.hash='account'});await old();await p.evaluate(()=>{location.hash='events'});await p.waitForTimeout(100);await p.evaluate(()=>{location.hash='account'});await old();
  await p.goto('http://localhost:8123/tools.html?old#account');await p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));await old();
  if(shots){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${shots}/settings-${w}.png`,fullPage:true})}
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
for(const i of [3,4])sql(`delete from private_records where user_id='${u(i)}'`);
console.log('groups and tabs passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,900),(e.stack.match(/groups-tabs.js:\d+/)||[])[0]);process.exit(1)});
