// Events open on two devices: what is cleared, added or removed on one shows on the other, and a page that was left open never brings it back.
//   node test/two-devices.js <chrome>    (test/fake-server.js must be running; user 1 is the owner)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),u='00000000-0000-0000-0000-000000000001',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),J=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'",priv=(id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u}','doc','${id}',${J(d)})`),saved=()=>JSON.parse(sql(`select data from private_records where id='events'`)).servers;
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),at=Date.now()-36e5,errs=[];
  sql('truncate records,private_records,record_history');priv('tour',{done:1});priv('techasked',{at:1});priv('targets',{v:1,cur:'Cosmos',split:1,savedAt:at,servers:{Cosmos:{me:'Orion'},Altair:{me:'Orion'}}});
  const w=(id,n)=>({id,title:n,sub:'Your timer',end:at+n.length*6e4,src:'manual'}),plan={id:'p1',name:'Raid',type:'invasion',active:true,manual:true,tick:0,target:'C10:22:33:10',landAt:Date.now()+30*36e5,rows:[{id:'r1',from:'C10:25:33:10',dur:'2:00:00',role:'main'}]};
  priv('events',{savedAt:at,cur:'Cosmos',servers:{Cosmos:{emp:null,dis:[{k:'w|old',end:at,at}],plans:[plan],watch:[w('a','Alpha'),w('b','Bravo1'),w('c','Charlie'),w('d','Delta123')]},Altair:{dis:[],plans:[],watch:[w('z','Zulu')]}}});
  const device=async o=>{const c=await br.newContext(o),p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack));const exp=Math.floor(Date.now()/1e3)+9e6;
    await c.addInitScript(v=>{if(location.host)localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u}}));
    const up=async()=>{await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.evaluate(()=>{GUILD.setServer('Cosmos');location.hash='events'});await p.locator('#ev-need').waitFor();await p.waitForTimeout(1200)};
    await p.goto('http://localhost:8123/tools.html');await up();
    return{c,p,up,need:()=>p.locator('#tab-ev').innerText(),clear:async n=>{await p.locator(`#tab-ev [data-dk="w|${n}"]`).first().click();await p.waitForTimeout(1300)},back:async()=>{await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForTimeout(700)},has:n=>p.locator(`#tab-ev [data-dk="w|${n}"]`).count()}};
  const mac=await device({}),phone=await device({viewport:{width:390,height:800},isMobile:true,hasTouch:true}),dis=()=>saved().Cosmos.dis.map(d=>d.k).sort();
  // what happened: cleared on the Mac, then one cleared on the phone, which was open all along
  await mac.clear('a');await mac.clear('b');assert.deepEqual(dis(),['w|a','w|b','w|old']);
  assert.equal(await phone.has('a'),1,'the phone is behind');await phone.clear('c');
  assert.deepEqual(dis(),['w|a','w|b','w|c','w|old'],'nothing cleared on the Mac comes back');
  assert.deepEqual([await phone.has('a'),await phone.has('b'),await phone.has('c'),await phone.has('d')],[0,0,0,1],'and the phone shows that at once');assert(await phone.p.locator('#tab-ev [data-dk^="l|p1"]').count(),'the attack keeps its launch timer');console.log('ok  a save from a page left open');
  // coming back to a page is enough
  await mac.back();assert.equal(await mac.has('c'),0);console.log('ok  coming back to the page');
  // brought back on one device: not cleared again by the other
  await phone.p.click('#ev-showdis');await phone.p.locator('#tab-ev [data-dk="w|a"]').first().click();await phone.p.waitForTimeout(1300);assert.deepEqual(dis(),['w|b','w|c','w|old']);
  await mac.clear('d');assert.deepEqual(dis(),['w|b','w|c','w|d','w|old']);assert.equal(await mac.has('a'),1);console.log('ok  brought back');
  // a timer removed on one, another added on the other, and the other server and the plan untouched
  await phone.back();await mac.p.evaluate(()=>document.querySelector('[data-wrm="d"]').click());await mac.p.waitForTimeout(1300);
  await phone.p.evaluate(async()=>{const d=await claude.use('db'),r=d.doc('data/users/x/events'),v=(await r.get()).data();v.servers.Cosmos.watch.push({id:'n',title:'New one',sub:'',end:Date.now()+9e6,src:'manual'});v.servers.Cosmos.emp={raw:'Server: Cosmos',at:5};await r.set(v)});
  await phone.p.waitForTimeout(600);assert.deepEqual(saved().Cosmos.watch.map(x=>x.id).sort(),['a','b','c','n']);assert.equal(saved().Cosmos.plans[0].name,'Raid');assert.equal(saved().Altair.watch.length,1);
  // a page pasted on the other device is never replaced by an older one
  await mac.p.evaluate(async()=>{const d=await claude.use('db'),r=d.doc('data/users/x/events'),v=(await r.get()).data();v.servers.Cosmos.emp={raw:'older',at:3};v.servers.Cosmos.flt={raw:'mine',at:4};await r.set(v)});
  await mac.p.waitForTimeout(600);assert.deepEqual([saved().Cosmos.emp.at,saved().Cosmos.flt.at],[5,4]);console.log('ok  timers, plans and pasted pages');
  // cleared without a connection, page closed, and sent later: still joined with what happened meanwhile
  await phone.back();await mac.back();const fs=require('fs');await phone.p.route('**/rest/v1/private_records*',r=>r.request().method()==='GET'?r.continue():r.abort());await phone.clear('a');assert(!dis().includes('w|a'));
  await mac.p.evaluate(()=>document.querySelector('[data-dk="w|n"]').click());await mac.p.waitForTimeout(1300);await phone.p.unroute('**/rest/v1/private_records*');await phone.p.reload();await phone.up();
  assert(dis().includes('w|a')&&dis().includes('w|n'),dis().join());console.log('ok  sent after a reload');
  assert.deepEqual(errs,[]);console.log('two devices passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
