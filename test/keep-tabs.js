// The Target finder opens on the tab used last, and Execute opens Events.
//   node test/keep-tabs.js <chrome>    (test/fake-server.js must be running; users 3 and 4 are members, in a group for both servers)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),until=async f=>{for(let i=0;i<150;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const blank=()=>{sql('delete from private_records');for(const i of[3,4])sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Player ${i}"},"Altair":{"me":"Alt ${i}"}}}'),('${u(i)}','doc','techasked','{}')`)};
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),all=[];
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&window.AEMODE&&document.getElementById('acct-b'));
const open=async(i,w)=>{const c=await br.newContext({viewport:{width:w,height:850}}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];all.push(p);p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html');await up(p);return p};
for(const w of[1280,390]){blank();const p=await open(3,w);
  const mode=m=>p.click(`#modes [data-mode=${m}]`),rail=id=>p.click(`#rail [data-i=${id}]`),tab=v=>p.click(`#tf-view [data-view=${v}]`),link=id=>p.evaluate(i=>AEMODE.go(AEMODE.byId(i)),id);
  // the tab that is pressed, and the part of the page that shows
  const at=async v=>{assert.deepEqual(await p.evaluate(()=>[AEN.tab,document.documentElement.dataset.tfp==='jw',[...document.querySelectorAll('#tf-view [aria-pressed=true]')].map(x=>x.dataset.view).join()]),['tf',false,v]);assert.equal(await p.isVisible('#tf-map'),v==='map');assert.equal(await p.evaluate(()=>document.querySelector('#rail [aria-current=page]').dataset.i),'tf')};
  const shown=()=>p.evaluate(()=>document.querySelector('#rail [aria-current=page]').dataset.i);
  await mode('scout');await rail('tf');await at('list');
  for(const v of['map','thr','list','map']){await tab(v);await at(v);
    await rail('tech');await rail('tf');await at(v);                    // within Scout
    await mode('home');await mode('scout');await at(v);                 // another menu and back
    await rail('jw');await rail('tf');await at(v);                      // jump gates share the page
    await p.evaluate(()=>GUILD.setServer('Altair'));await at(v);await p.evaluate(()=>GUILD.setServer('Cosmos'));await at(v)}
  await p.reload();await up(p);await mode('scout');await rail('tf');await at('map');
  // a link to one tab opens it, straight after a load too, and the tab picked after it is the one remembered
  await p.reload();await up(p);await link('tfl');await at('list');await link('tft');await at('thr');await tab('map');await mode('home');await mode('scout');await at('map');
  // Execute opens Events from anywhere; links to the Invasion report still open it
  await mode('act');assert.equal(await shown(),'today');await rail('inv');assert.equal(await shown(),'inv');await mode('act');assert.equal(await shown(),'today');
  await rail('inv');await mode('home');await mode('act');assert.equal(await shown(),'today');await link('inv');assert.equal(await shown(),'inv');await p.evaluate(()=>{location.hash='home'});await p.evaluate(()=>{location.hash='invasion'});await p.waitForTimeout(300);assert.equal(await shown(),'inv');
  // the same member on another device; another member has their own
  await until(()=>sql(`select data->>'ae-tf-view' from private_records where user_id='${u(3)}' and id='browser'`)==='map');
  const q=await open(3,w);await q.click('#modes [data-mode=scout]');await q.click('#rail [data-i=tf]');assert(await q.isVisible('#tf-map'));
  const r=await open(4,w);await r.click('#modes [data-mode=scout]');await r.click('#rail [data-i=tf]');assert(!await r.isVisible('#tf-map'));
  // a category with only the Invasion report
  sql(`insert into categories(id,name,perms) values('keeptabs','Keep tabs','{invasion}') on conflict do nothing; update members set category='keeptabs' where user_id='${u(4)}'`);
  try{const s=await open(4,w);await s.click('#modes [data-mode=act]');assert.equal(await s.evaluate(()=>AEN.tab),'inv')}finally{sql(`update members set category=null where user_id='${u(4)}'; delete from categories where id='keeptabs'`)}
  for(const x of all)assert.deepEqual(x.errs,[]);console.log('ok',w)}
console.log('keep tabs passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
