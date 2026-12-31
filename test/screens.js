const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert');
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
(async()=>{const exe=process.argv[2],br=await chromium.launch({executablePath:exe,args:['--no-sandbox']});
const open=async(i,w,hash='')=>{const c=await br.newContext({viewport:{width:w,height:800}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  if(i){const exp=Math.floor(Date.now()/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
    await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s))}
  await p.goto('http://localhost:8123/'+hash);await p.waitForFunction(()=>{const v=document.getElementById('v-load');return !v||v.hidden});return p};
const fits=async p=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page scrolls sideways');assert.deepEqual(p.errs,[])};
for(const w of [1280,390]){
  let p=await open(0,w);assert(await p.isVisible('#in'));assert(!await p.isVisible('#tabs'));await fits(p);await p.screenshot({path:`/tmp/shots/login-${w}.png`});
  p=await open(5,w);assert(await p.isVisible('#v-pending'));assert(!await p.isVisible('#tabs'));await fits(p);await p.screenshot({path:`/tmp/shots/pending-${w}.png`});
  p=await open(3,w,'#members');assert(await p.isVisible('#v-members'));assert.equal(await p.locator('.acts').count(),0);assert(!(await p.textContent('#list')).includes('Waiting'));await fits(p);
  p=await open(1,w,'#members');assert.equal(await p.textContent('#acct-b b'),'1');await fits(p);await p.screenshot({path:`/tmp/shots/members-${w}.png`,fullPage:true})}
let p=await open(2,1280,'#members');assert.equal(await p.getByText('Make officer').count(),0);
await p.getByText('Approve',{exact:true}).click();await p.waitForFunction(()=>!document.querySelector('#acct-b b'));
let q=await open(5,390);await q.waitForURL('**/tools.html*');
const row=p.locator('.row',{hasText:'P5'});await row.getByText('Remove').click();assert(await row.getByText('Press again').isVisible());await row.getByText('Press again').click();
await p.getByText('Add back').waitFor();await q.goto('http://localhost:8123/');await q.waitForSelector('#v-removed:not([hidden])');
await q.click('#acct-b');assert.equal(await q.getByRole('menuitem').count(),1);await q.getByRole('menuitem',{name:'Sign out'}).click();await q.waitForSelector('#v-login:not([hidden])');
console.log('screens passed');await br.close()})().catch(e=>{console.error(e.message);process.exit(1)});
