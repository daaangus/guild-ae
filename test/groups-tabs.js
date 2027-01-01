// The Account page: every setting on a line of its own, in the groups Time and Server, with tabs that jump to each.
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
  await p.goto('http://localhost:8123/tools.html');await p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));await p.evaluate(()=>{location.hash='account'});await p.locator('#mt-name-Cosmos').waitFor();
  // which settings are in which group
  const inside=g=>p.locator(`#${g} :is(h3,h4)`).allInnerTexts();
  assert.deepEqual(await inside('mt-time'),['Sleep times','Time zone','When colors change']);assert.deepEqual(await inside('mt-server'),['Cosmos Orion','Player name','Guild','Technology','Altair Vega','Player name','Guild','Technology']);
  // no two boxes side by side, and nothing wider than the screen
  const rows=await p.evaluate(()=>[...document.querySelectorAll('#tab-me main :is(input,textarea)')].map(e=>{const r=e.getBoundingClientRect();return [e.id||e.ariaLabel,r.top,r.bottom,r.left,r.right]}).sort((a,b)=>a[1]-b[1]));
  assert(rows.length>40);for(let k=1;k<rows.length;k++)assert(rows[k][1]>=rows[k-1][2],rows[k-1][0]+' and '+rows[k][0]+' share a line');assert(rows.every(r=>r[3]>=0&&r[4]<=w));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const tab=n=>p.locator('#mt-tabs').getByRole('button',{name:n}),on=()=>p.locator('#mt-tabs [aria-current]').allInnerTexts(),head=g=>p.evaluate(g=>{const t=document.getElementById('mt-tabs').getBoundingClientRect(),b=document.querySelector('.appbar').getBoundingClientRect(),h=document.getElementById(g+'-h').getBoundingClientRect();return {bar:t.top-b.bottom,gap:h.top-t.bottom,y:h.top}},g);
  const shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  assert.deepEqual(await on(),['Time']);await shot('tabs-time');
  await tab('Server').click();await p.waitForTimeout(150);let r=await head('mt-server');assert(Math.abs(r.bar)<2&&r.gap>=0&&r.gap<40&&r.y<h/2,JSON.stringify(r));assert.deepEqual(await on(),['Server']);await shot('tabs-server');
  await tab('Time').click();await p.waitForTimeout(150);r=await head('mt-time');assert(r.gap>=0&&r.gap<40,JSON.stringify(r));assert.deepEqual(await on(),['Time']);
  // scrolling by hand moves the mark too, and the keyboard never lands under the tabs
  await p.evaluate(()=>scrollTo(0,1e6));await p.waitForTimeout(150);assert.deepEqual(await on(),['Server']);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);assert.deepEqual(await on(),['Time']);
  await p.locator('#mt-name-Altair').focus();for(let k=0;k<12;k++){await p.keyboard.press('Shift+Tab');assert(await p.evaluate(()=>{const e=document.activeElement;return !!e.closest('#mt-tabs,.appbar')||e.getBoundingClientRect().top>=document.getElementById('mt-tabs').getBoundingClientRect().bottom-1}),'hidden under the tabs')}
  if(shots){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:`${shots}/account-${w}.png`,fullPage:true})}
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
for(const i of [3,4])sql(`delete from private_records where user_id='${u(i)}'`);
console.log('groups and tabs passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,900),(e.stack.match(/groups-tabs.js:\d+/)||[])[0]);process.exit(1)});
