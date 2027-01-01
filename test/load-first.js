// A page that loads slowly never saves its blank start over what is saved, and never deletes the guild's galaxies and levels (this wiped real data on release 1.4).
//   node test/load-first.js <chrome>    (test/fake-server.js must be running; user 1 is the owner, who may delete anything)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),u='00000000-0000-0000-0000-000000000001',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),J=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'",priv=(id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u}','doc','${id}',${J(d)})`),row=(c,id,d)=>sql(`insert into records(coll,id,data) values('${c}','${id}',${J(d)})`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const [cur,slow,ev] of [['Altair',60,'Cosmos'],['Altair',0,'Cosmos'],['Cosmos',60,'Altair']]){
  const at=Date.now()-36e5,mine={Cosmos:{me:'Orion',ign:['a'],bmark:{'C01:11:11:11':'c'}},Altair:{me:'Orion',ign:['b'],bmark:{'A40:11:11:11':'c'}}};
  sql('truncate records,private_records,record_history');priv('tour',{done:1});priv('techasked',{at:1});priv('techList',{v:1,cur,sort:'name'});
  priv('targets',{v:1,cur:'Altair',sort:'ply',split:1,savedAt:at,servers:mine});priv('events',{savedAt:at,cur:ev,servers:{Cosmos:{plans:[],watch:[{id:'w1',t:'Check',end:at+9e7},{id:'w2',t:'Look',end:at+9e7}]},Altair:{plans:[],watch:[]}}});
  for(const s of ['Altair','Cosmos']){row('tflv',s+'|'+u,{srv:s,m:{vega:['Vega',30,at,null,at]}});if(s===cur)for(const n of ['Vega','Lyra'])row('tech',s+'|'+n.toLowerCase(),{srv:s,key:n.toLowerCase(),name:n,t:{Laser:{lv:5,w:'2026-12-30'}}});for(const g of ['1','2'])row('tfgal',`${s}-${s[0]}0${g}-b`,{srv:s,gal:s[0]+'0'+g,kind:'b',d:{at,l:[[s[0]+'0'+g+':11:11:11','Rock','[SMP] Vega']]}})}
  const c=await br.newContext(),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));if(slow)await p.route('**/js/tools/*',async r=>{await new Promise(x=>setTimeout(x,slow));await r.continue()});
  const exp=Math.floor(Date.now()/1e3)+9e6;await c.addInitScript(v=>{if(location.host)localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u}}));
  const safe=w=>{const d=JSON.parse(sql(`select data from private_records where id='targets'`)).servers,e=JSON.parse(sql(`select data from private_records where id='events'`)).servers;for(const s of ['Cosmos','Altair'])for(const k of ['me','ign','bmark'])assert.deepEqual(d[s][k],mine[s][k],w+' '+s+' '+k);assert.equal(e.Cosmos.watch.length,2,w);assert.equal(sql('select count(*) from records where deleted'),'0',w)};
  await p.goto('http://localhost:8123/tools.html');await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.waitForTimeout(1200);safe('after opening');
  assert.equal(await p.evaluate(()=>AETF.me('Cosmos')),'Orion');
  for(const s of ['Altair','Cosmos']){await p.evaluate(s=>GUILD.setServer(s),s);await p.waitForTimeout(1100);safe('after '+s)}
  // whatever goes wrong in a tool, a blank copy is refused, and the page says so
  await p.evaluate(async()=>{const d=await claude.use('db'),B={Cosmos:{me:'',ign:[]},Altair:{}};await d.collection('x/lists/tflv').doc('Cosmos').set({v:1,srv:'Cosmos',lv:{at:0,m:{}}});await d.doc('data/users/x/targets').set({v:1,savedAt:Date.now()+1e6,servers:B});await d.doc('data/users/x/events').set({savedAt:Date.now()+1e6,servers:B});await d.doc('data/users/x/techList').set({v:1,servers:{}})});
  await p.waitForTimeout(500);safe('after a blank save');await p.getByText('nothing was saved over it').waitFor();
  // ordinary changes are still saved, down to the last mark
  await p.evaluate(async()=>{const d=await claude.use('db');await d.doc('data/users/x/targets').set({v:1,servers:{Cosmos:{me:'Orion'},Altair:{}}})});assert.deepEqual(JSON.parse(sql(`select data from private_records where id='targets'`)).servers,{Cosmos:{me:'Orion',bi:{},fi:{}},Altair:{bi:{},fi:{}}});assert.equal(sql('select count(*) from records where deleted'),'0');
  assert.deepEqual(errs,[]);await c.close();console.log('ok ',cur,slow?'slow':'fast')}
console.log('load first passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
