// The Invasion report, the Target finder and the settings on two devices: a page left open never saves its old copy over what the other device did.
//   node test/two-devices-tools.js <chrome>    (test/fake-server.js must be running; user 1 is the owner)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),u='00000000-0000-0000-0000-000000000001',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),J=o=>"'"+JSON.stringify(o).replace(/'/g,"''")+"'",priv=(id,d)=>sql(`insert into private_records(user_id,coll,id,data) values('${u}','doc','${id}',${J(d)})`),row=(c,id,d)=>sql(`insert into records(coll,id,data) values('${c}','${id}',${J(d)})`),saved=id=>JSON.parse(sql(`select data from private_records where id='${id}'`));
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),at=Date.now()-36e5,errs=[];
  const report=(id,loc)=>({id,srv:'Cosmos',location:loc,time:'2027-01-01 10:00:0'+id.slice(1),pillage:10,debris:5,players:[{id:'p'+id,name:'Orion',guild:'',side:'attacker',units:[]}]}),locs=()=>saved('invasion').reports.map(r=>r.id).sort().join();
  sql('truncate records,private_records,record_history');priv('tour',{done:1});priv('techasked',{at:1});
  priv('invasion',{me:'Orion',debrisOn:'1',extras:[],guilds:{},savedAt:at,reports:[report('r1','C10:11:11:11'),report('r2','C10:22:22:22')]});
  priv('targets',{v:1,cur:'Cosmos',sort:'ply',split:1,savedAt:at,servers:{Cosmos:{me:'Orion',gal:'C10',showF:true,showO:true,ign:['C10|vega'],igt:{},bmark:{'C10:11:11:11':'c','C10:12:11:11':'a'}},Altair:{me:'Orion',bmark:{'A40:11:11:11':'c'}}}});
  priv('display',{zone:'UTC'});priv('sleepnames',{names:'Ann\nBob'});row('tfgal','Cosmos-C10-b',{srv:'Cosmos',gal:'C10',kind:'b',d:{at,l:[['C10:11:11:11','Rock','[SMP] Vega']]}});row('tflv','Cosmos|'+u,{srv:'Cosmos',m:{vega:['Vega',30,at,null,at]}});
  const device=async()=>{const c=await br.newContext(),p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack));const exp=Math.floor(Date.now()/1e3)+9e6;
    await c.addInitScript(v=>{if(location.host)localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u}}));
    await p.goto('http://localhost:8123/tools.html');await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.waitForTimeout(1200);
    const on=(id,f)=>p.evaluate(([id,f])=>{const e=document.getElementById(id);if(f==='click')e.click();else{e.value=f;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}},[id,f]).then(()=>p.waitForTimeout(1600));
    return{p,on,edit:(id,f)=>p.evaluate(async([id,f])=>{const d=(await claude.use('db')).doc('data/users/x/'+id),v=(await d.get()).data();new Function('v',f)(v);for(let i=0;i<50&&GUILD.take[id]&&!GUILD.take[id](JSON.parse(JSON.stringify(v)));i++)await new Promise(r=>setTimeout(r,100));await d.set(v)},[id,f]),back:async()=>{await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.waitForTimeout(700)}}};
  const [mac,phone]=await Promise.all([device(),device()]);
  // the Mac adds a battle, ignores a player, sets one mark and takes one away
  await mac.edit('invasion',`v.reports.push(${JSON.stringify(report('r3','C10:33:33:33'))})`);
  await mac.edit('targets',`const c=v.servers.Cosmos;c.ign.push('C10|lyra');c.igt={'C10|lyra':5};c.bmark['C10:13:11:11']='s';delete c.bmark['C10:12:11:11'];c.showF=false`);
  // the phone, open all along, changes one thing in each
  assert.equal(await phone.p.locator('#tf-showf').isChecked(),true,'the phone is behind');
  await phone.on('inv-debrisOn','0');await phone.on('tf-showo','click');
  assert.equal(locs(),'r1,r2,r3');assert.equal(saved('invasion').debrisOn,'0');console.log('ok  battles');
  const c=saved('targets').servers.Cosmos;assert.deepEqual([c.ign.sort(),c.bmark,c.showF,c.showO,c.me],[['C10|lyra','C10|vega'],{'C10:11:11:11':'c','C10:13:11:11':'s'},false,false,'Orion']);assert.deepEqual(saved('targets').servers.Altair.bmark,{'A40:11:11:11':'c'});console.log('ok  ignored players and marks');
  // and both pages now show it
  assert.equal(await phone.p.locator('#tf-showf').isChecked(),false);assert(await phone.p.evaluate(()=>document.getElementById('tab-inv').textContent.includes('C10:33:33:33')));
  await mac.back();assert.equal(await mac.p.locator('#tf-showo').isChecked(),false);assert.equal(await mac.p.locator('#inv-debrisOn').inputValue(),'0');assert.equal(await mac.p.evaluate(()=>AETF.me('Cosmos')),'Orion');console.log('ok  both pages catch up');
  // a battle deleted on one stays deleted after the other saves
  await mac.p.evaluate(()=>{window.confirm=()=>true;const b=[...document.querySelectorAll('#tab-inv [data-delr]')].find(x=>x.dataset.delr==='r1');b.click()});await mac.p.waitForTimeout(1600);assert.equal(locs(),'r2,r3');
  await phone.on('inv-debrisOn','1');assert.equal(locs(),'r2,r3');console.log('ok  deleted stays deleted');
  // the guild's own rows are untouched by all this
  assert.equal(sql('select count(*) from records where deleted'),'0');
  // settings and lists that no open page shows again: still joined
  await mac.p.evaluate(()=>GUILD.setDisplay({ages:{a:3}}));await phone.p.evaluate(()=>GUILD.setDisplay({idle:{con:{off:true}}}));assert.deepEqual(saved('display'),{zone:'UTC',ages:{a:3},idle:{con:{off:true}}});
  await mac.edit('sleepnames',"v.names='Ann\\nBob\\nCid'");await phone.edit('sleepnames',"v.names='Bob\\nDee'");assert.deepEqual(saved('sleepnames').names.split('\n').sort(),['Bob','Cid','Dee']);
  await mac.p.evaluate(()=>GUILD.setTech('Cosmos',{at:5,t:{Laser:{lv:9}}}));await phone.p.evaluate(()=>GUILD.setTech('Cosmos',{at:4,t:{Laser:{lv:3}}}));assert.equal(saved('mytech-Cosmos').t.Laser.lv,9);console.log('ok  settings, names and tech');
  assert.deepEqual(errs,[]);console.log('two devices, tools passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exit(1)});
