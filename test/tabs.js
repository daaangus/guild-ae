// The page in two tabs: signing out or changing person in one must not leave the next load waiting for the other.
//   node test/tabs.js <chrome>    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),HOME='http://localhost:8123/';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const tok=i=>{const exp=Math.floor(Date.now()/1e3)+9e4;return JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}})};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const i of [3,4])for(const [id,d] of [['targets','{"servers":{"Cosmos":{"me":"Player"}}}'],['techasked','{}']])sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','${id}','${d}') on conflict(user_id,coll,id) do update set data=excluded.data`);
const up=(p,ms=8000)=>p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'),null,{timeout:ms}),as=(p,i)=>p.evaluate(t=>localStorage.setItem('sb-localhost-auth-token',t),tok(i));
const tab=async c=>{const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));return p};
// signing out in the second tab, then back in
let c=await br.newContext(),A=await tab(c),B=await tab(c);await A.goto(HOME);await as(A,3);await A.goto(HOME+'tools.html');await up(A);
await B.goto(HOME+'#out');await B.waitForSelector('#v-login:not([hidden])');await as(B,3);await B.goto(HOME+'tools.html');await up(B);
// another person in the second tab
await as(B,4);await B.goto(HOME+'tools.html');await up(B);await A.waitForTimeout(300);assert.deepEqual([...A.errs,...B.errs],[]);await c.close();
console.log('ok  the next load works while another tab is open');
// a tab from before this fix never lets go of the cache
c=await br.newContext();A=await tab(c);B=await tab(c);await A.goto(HOME);await as(A,3);await A.evaluate(()=>new Promise(r=>{const q=indexedDB.open('guild-ae',1);q.onupgradeneeded=()=>q.result.createObjectStore('rows');q.onsuccess=()=>{window.held=q.result;r()}}));
await B.goto(HOME+'tools.html');await up(B);await c.close();
console.log('ok  a load works even when an older tab blocks it');
// a database that never answers
c=await br.newContext();A=await tab(c);await A.goto(HOME);await as(A,3);await A.route('**/rest/v1/records*',()=>{});await A.goto(HOME+'tools.html');
await A.getByText('taking longer than usual').waitFor({timeout:20000});assert(await A.getByRole('button',{name:'Try again'}).isVisible());
console.log('tabs passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,500),(e.stack.match(/tabs.js:\d+/)||[])[0]);process.exit(1)});
