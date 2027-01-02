// A cleared launch of an attack plan stays cleared when the jump gate it uses changes, and comes back only when it has to be sent at another time.
//   node test/cleared-launches.js <chrome>    (the test server must be running; user 1 is the owner)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),u='00000000-0000-0000-0000-000000000001',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),J=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'",priv=(id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u}','doc','${id}',${J(d)})`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),now=Date.now(),H=36e5,errs=[],from='C32:10:22:40';
  sql('truncate records,private_records,record_history');priv('tour',{done:1});priv('techasked',{at:1});priv('targets',{v:1,cur:'Cosmos',split:1,savedAt:now,servers:{Cosmos:{me:'Orion'},Altair:{me:'Orion'}}});
  const plan=(id,land)=>({id,name:id,type:'ninja',manual:true,active:true,target:'C00:44:89:40',landAt:land,tick:0,before:300,gap:120,rows:[{id:'r',from,ship:'SS',role:'main'}]});
  sql(`insert into records(coll,id,data) values('gate','Cosmos|${from}',${J({srv:'Cosmos',loc:from,b:{jg:'8',wh:'',lc:''}})})`);
  priv('events',{savedAt:now,cur:'Cosmos',servers:{Cosmos:{emp:null,stellar:'12',warp:'4',dis:[],watch:[],plans:[plan('past',now-H),plan('next',now+40*H)]},Altair:{dis:[],plans:[],watch:[]}}});
  const c=await br.newContext(),p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack));const exp=Math.floor(now/1e3)+9e6;
  await c.addInitScript(v=>{if(location.host)localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u}}));
  const up=async()=>{await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.evaluate(()=>{GUILD.setServer('Cosmos');location.hash='events'});await p.waitForTimeout(1000)},ev=n=>p.locator(`#tab-ev [data-dk="l|${n}|r"]`),clear=async n=>{await ev(n).first().click();await p.waitForTimeout(1200)},gate=async jg=>{await p.evaluate(([l,jg])=>AEB.put('Cosmos',l,{jg,wh:'',lc:''}),[from,jg]);await p.waitForTimeout(1200)};
  await p.goto('http://localhost:8123/tools.html');await up();
  const end=()=>ev('past').first().getAttribute('data-de'),was=await end();assert(await ev('next').count());
  await gate('10');assert(Math.abs(await end()-was)>3e5,'the gate moves the launch');await gate('8');
  await clear('past');await clear('next');assert.deepEqual([await ev('past').count(),await ev('next').count()],[0,0]);
  await gate('10');assert.equal(await ev('past').count(),0,'a launch that has passed stays cleared');assert(await ev('next').count(),'one still to come has a new time');console.log('ok  gate changed');
  await p.reload();await up();assert.equal(await ev('past').count(),0);console.log('ok  after a reload');
  // cleared before this release, without the landing time
  sql(`update private_records set data=jsonb_set(data,'{servers,Cosmos,dis}',${J([{k:'l|past|r',end:+was,at:now}])}) where id='events'`);await p.reload();await up();assert.equal(await ev('past').count(),0);console.log('ok  cleared before this release');
  // bringing it back works, and the same plan with a new landing time is a new launch
  await p.click('#ev-showdis');await ev('past').first().click();await p.waitForTimeout(1200);assert.deepEqual(JSON.parse(sql(`select data->'servers'->'Cosmos'->'dis' from private_records where id='events'`)),[]);await ev('past').first().click();await p.waitForTimeout(1200);await p.click('#ev-showdis');assert.equal(await ev('past').count(),0);
  sql(`update private_records set data=jsonb_set(data,'{servers,Cosmos,plans,0,landAt}','${now-20*6e4}') where id='events'`);await p.reload();await up();assert(await ev('past').count());console.log('ok  brought back, and a new landing time');
  assert.deepEqual(errs,[]);console.log('cleared launches passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
