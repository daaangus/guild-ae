// Email and password: making an account, approval, signing in again and a forgotten password.
//   node test/email.js <chrome>    (test/fake-server.js must be running; user 1 is the owner)
const {chromium}=require('playwright-core'),assert=require('assert'),fs=require('fs'),{execFileSync}=require('child_process');
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),ON='/tmp/guild-confirm',URL0='http://localhost:8123/';
const u1='00000000-0000-0000-0000-000000000001',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
fs.rmSync(ON,{force:true});sql("delete from auth.users where email like '%@example.com'");
const page=async w=>{const c=await br.newContext({viewport:{width:w,height:900}}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto(URL0);await p.waitForSelector('#v-login:not([hidden])');return p};
const fits=async(p,n)=>{assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'scrolls sideways');await p.screenshot({path:`/tmp/shots/${n}.png`,fullPage:true})};
const says=async(p,t)=>{await p.getByText(t).waitFor({timeout:5000})};
for(const w of [1280,390]){
  const p=await page(w),mail=`kite${w}@example.com`;assert(await p.isVisible('#in'));assert(!await p.isVisible('#m-name'));await fits(p,'email-login-'+w);
  await p.click('#m-go');await says(p,'Enter your email address.');
  await p.fill('#m-email',mail);await p.fill('#m-pass','wrong one');await p.click('#m-go');await says(p,'match an account');
  await p.click('#m-swap');assert(await p.isVisible('#m-name'));await fits(p,'email-create-'+w);
  await p.click('#m-go');await says(p,'Enter your player name.');await p.fill('#m-name','  Kite   '+w+' ');await p.fill('#m-pass','short');await p.click('#m-go');await says(p,'The password needs at least 8');
  await p.check('#m-show');assert.equal(await p.getAttribute('#m-pass','type'),'text');
  await p.fill('#m-pass','first password');
  fs.writeFileSync(ON,'');await p.click('#m-go');await says(p,'switched on yet');fs.rmSync(ON);sql(`delete from auth.users where email='${mail}'`);
  await p.click('#m-go');await p.waitForSelector('#v-pending:not([hidden])');assert.equal(await p.textContent('#p-name'),'Kite '+w);await fits(p,'email-pending-'+w);
  assert.equal(sql(`select role||' '||signin from members where name='Kite ${w}'`),'pending email');
  await p.goto(URL0+'tools.html');await p.waitForSelector('#v-pending:not([hidden])');
  // the same address can't be used twice, in any capitals
  const q=await page(w);await q.click('#m-swap');await q.fill('#m-name','Copy');await q.fill('#m-email',mail.toUpperCase());await q.fill('#m-pass','other password');await q.click('#m-go');await says(q,'already has an account');
  // the owner sees how they signed up, approves and resets
  const c=await br.newContext({viewport:{width:w,height:900}}),o=await c.newPage();o.errs=[];o.on('pageerror',e=>o.errs.push(e.message));const exp=Math.floor(Date.now()/1e3)+9e4;
  sql(`insert into private_records(user_id,coll,id,data) values('${u1}','doc','targets','{"servers":{"Cosmos":{"me":"Owner"}}}') on conflict(user_id,coll,id) do update set data=excluded.data`);
  await c.addInitScript(v=>localStorage.setItem('sb-localhost-auth-token',v),JSON.stringify({access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u1,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u1}}));
  await o.goto(URL0+'tools.html#members');const row=o.locator('#mb-list .row',{hasText:'Kite '+w});await row.waitFor();
  await row.getByText('typed this name themselves').waitFor();await row.getByText('email account').waitFor();await fits(o,'email-members-'+w);
  await row.getByRole('button',{name:'Approve'}).click();await row.getByText('Member, email account').waitFor();
  assert.equal(await o.locator('#mb-list .row',{hasText:'P1'}).getByRole('button',{name:/Reset/}).count(),0);
  await p.click('#again');await p.waitForURL('**/tools.html');await p.waitForSelector('#gname');
  await row.getByRole('button',{name:'Reset password'}).click();await row.getByText('Press again to reset').click();const temp=await row.locator('code').textContent();assert.match(temp,/^[0-9a-f]{12}$/);await fits(o,'email-reset-'+w);
  // the old password is dead, the temporary one asks for a new one
  await q.click('#m-swap');await q.fill('#m-email',mail);await q.fill('#m-pass','first password');await q.click('#m-go');await says(q,'match an account');
  await q.fill('#m-pass',temp);await q.click('#m-go');await q.waitForSelector('#v-newpass:not([hidden])');await fits(q,'email-newpass-'+w);
  await q.fill('#n-pass',temp);await q.click('#n-go');await says(q,'Pick a different one');
  await q.fill('#n-pass','second password');await q.click('#n-go');await q.waitForURL('**/tools.html');
  const r=await page(w);await r.fill('#m-email',mail);await r.fill('#m-pass','second password');await r.press('#m-pass','Enter');await r.waitForURL('**/tools.html');
  for(const x of [p,q,o,r])assert.deepEqual(x.errs,[]);
}
sql("delete from auth.users where email like '%@example.com'");console.log('email passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,700),(e.stack.match(/email.js:\d+/)||[])[0]);process.exit(1)});
