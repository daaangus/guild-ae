// Home's Last uploads panel: ages and colors of the player levels (anyone's paste) and of your own tech.
//   node test/uploads.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 3 and 4 are members, in groups for both servers)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DAY=864e5,NOW=Date.now();
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const until=async f=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const tech=(i,s,at)=>sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','mytech-${s}','${JSON.stringify({v:1,srv:s,name:'',at,t:{Energy:{lv:9,b:'+45%'}}})}') on conflict(user_id,coll,id) do update set data=excluded.data`);
const levels=(who,s,m)=>sql(`delete from records where coll='tflv' and id='${s}|${who}'; insert into records(coll,id,data) values('tflv','${s}|${who}','${JSON.stringify({srv:s,m})}')`);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const [w,i] of [[1280,3],[390,4]]){
  sql(`delete from private_records where user_id in ('${u(3)}','${u(4)}'); delete from records where coll='tflv'`);
  sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Orion"}}}'),('${u(i)}','doc','techasked','{"at":1}')`);
  const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  const exp=Math.floor(NOW/1e3)+9e5,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e5,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  const load=async()=>{await p.goto('http://localhost:8123/tools.html');await p.reload();await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.evaluate(()=>AEMODE.go(AEMODE.byId('home')));await cell('levels','Cosmos').waitFor()};
  const cell=(k,s)=>p.locator(`#hm-body [data-up="${k}-${s}"]`),is=async(k,s,tone,text)=>{assert.equal((await cell(k,s).innerText()).trim(),text,k+' '+s);assert((await cell(k,s).getAttribute('class')).split(' ').includes('up-'+tone),k+' '+s+' is '+await cell(k,s).getAttribute('class'))};
  const shot=async n=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`})};
  // nothing yet. No player name on Altair, so no account there
  await load();await is('levels','Cosmos','no','Never uploaded');await is('tech','Cosmos','no','Never uploaded');await is('tech','Altair','no','No account');await shot('uploads-none');
  // both sides of each limit; the newest level by anyone counts, and an economy paste doesn't
  const T=async(ms,tone,text)=>{tech(i,'Cosmos',NOW-ms);levels('a','Cosmos',{old:['Old',20,NOW-40*DAY,null,NOW-40*DAY],vega:['Vega',30,NOW-ms,null,NOW-ms],eco:['Eco',null,NOW,500,0],mix:['Mix',31,NOW,500,NOW-30*DAY]});await load();await is('levels','Cosmos',tone,text);await is('tech','Cosmos',tone,text)};
  await T(3*36e5+1e3,'ok','3 hours ago');await T(7*DAY-36e5,'ok','6 days ago');await T(7*DAY+1e3,'mid','7 days ago');await T(14*DAY-36e5,'mid','13 days ago');await T(14*DAY+1e3,'old','14 days ago');
  // levels saved before the page kept their own date use the date of the row
  levels('b','Altair',{cedar:['Cedar',22,NOW-9*DAY-1e3]});tech(i===3?4:3,'Altair',NOW);await load();await is('levels','Altair','mid','9 days ago');await is('tech','Altair','no','No account');await shot('uploads');
  // the limits come from one place
  await p.evaluate(()=>{window.was=GUILD.ages;GUILD.ages=()=>({ok:20,mid:30});AEHOME.draw()});await is('levels','Cosmos','ok','14 days ago');assert.match(await p.locator('.up-p .note').innerText(),/under 20 days, yellow is under 30 days/);await p.evaluate(()=>{GUILD.ages=was;AEHOME.draw()});
  // press levels: it says which page to copy and puts the cursor in the paste box. The paste shows at once
  await cell('levels','Cosmos').click();assert.match(await p.locator('.up-help').innerText(),/Ranks, then Players and Level, on Cosmos/);assert.equal(await p.evaluate(()=>document.activeElement.id),'gpaste');await shot('uploads-help');
  await p.evaluate(()=>{const e=document.getElementById('gpaste');e.value='Server: Cosmos\nRank\tPlayer\tLevel\n1\t[SMP] Vega\t33.10\n2\t[SMP] Nova\t32.00\n';e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}))});
  await until(async()=>(await cell('levels','Cosmos').innerText()).trim()==='Just now');await is('levels','Altair','mid','9 days ago');assert.equal(await p.locator('.up-help').count(),0);
  await until(()=>sql(`select count(*) from records where coll='tflv' and id='Cosmos|${u(i)}'`)==='1');await load();await is('levels','Cosmos','ok','Just now');
  // press tech: the Account page. Saving there shows on Home
  await cell('tech','Cosmos').click();assert.equal(new URL(p.url()).hash,'#account');await p.getByLabel('Energy level on Cosmos',{exact:true}).fill('12');await p.locator('.mt-srv[data-s=Cosmos] .mt-tech [type=submit]').click();
  await p.evaluate(()=>AEMODE.go(AEMODE.byId('home')));await is('tech','Cosmos','ok','Just now');
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
// one server only: the other never shows
sql(`create table if not exists gm_was as select * from group_members; delete from group_members where user_id='${u(3)}'; insert into groups(name,servers) values('Only Altair','{Altair}') on conflict do nothing; insert into group_members(group_id,user_id) select id,'${u(3)}' from groups where name='Only Altair'`);
try{const c=await br.newContext(),p=await c.newPage(),exp=Math.floor(NOW/1e3)+9e5;await c.addInitScript(v=>localStorage.setItem('sb-localhost-auth-token',v),JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(3),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e5,token_type:'bearer',user:{id:u(3)}}));
  sql(`insert into private_records(user_id,coll,id,data) values('${u(3)}','doc','targets','{"servers":{"Altair":{"me":"Orion"}}}'),('${u(3)}','doc','techasked','{"at":1}')`);
  await p.goto('http://localhost:8123/tools.html');await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'));await p.evaluate(()=>AEMODE.go(AEMODE.byId('home')));await p.locator('.up-t').waitFor();assert.deepEqual(await p.locator('.up-t tbody th').allInnerTexts(),['Altair']);
}finally{sql(`delete from group_members where user_id='${u(3)}'; insert into group_members select * from gm_was where user_id='${u(3)}'; drop table gm_was; delete from groups where name='Only Altair'`)}
console.log('uploads passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,900),(e.stack.match(/uploads.js:\d+/g)||[]).join());process.exit(1)});
