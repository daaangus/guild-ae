// The time zone and the ages for colors on the Settings page.
//   node test/display.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 3 and 4 are members)
const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),DOWN='/tmp/guild-offline';
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim(),saved=i=>JSON.parse(sql(`select data from private_records where id='display' and user_id='${u(i)}'`)||'null');
const until=async f=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
(async()=>{sql("update categories set sleep=true");fs.rmSync(DOWN,{force:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
for(const [w,i] of [[1280,3],[390,4]]){
  sql(`delete from private_records where user_id='${u(i)}'`);
  const c=await br.newContext({viewport:{width:w,height:850},timezoneId:'America/New_York',locale:'en-US'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.clock.install({time:new Date('2027-01-05T18:00:00-05:00')});
  const exp=Math.floor(Date.now()/1e3)+9e6,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));
  await p.goto('http://localhost:8123/tools.html');await p.locator('#gname input').first().fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await up(p);await p.locator('#tour').getByRole('button',{name:'Skip tour'}).click();
  const to=h=>p.evaluate(h=>{location.hash=h},h),zone=p.locator('#mt-zone'),hits=p.locator('.mt-hits button'),line=()=>p.locator('#gtz').innerText(),fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)),shot=async n=>{if(shots)await p.screenshot({path:`${shots}/${n}-${w}.png`,fullPage:true})};
  await to('my-settings');assert.equal(await line(),'All times are your local time (EST)');await p.getByText('this device\u2019s zone, New York (EST)').waitFor();assert.equal(await p.locator('#mt-auto').count(),0);assert.equal(saved(i),null);await shot('display-auto');await fits();
  // finding a zone the ways people write one
  for(const [q,want] of [['tok','Tokyo'],['Berlin','Berlin'],['germany','Berlin'],['texas','Chicago'],['pst','Los Angeles'],['new york','New York'],['United Kingdom',null],['uk','London'],['sao paulo','Sao Paulo'],['GMT+5:30',/Kolkata|Calcutta/],['utc','UTC'],['UTC-3','Sao Paulo'],['zzz',null]]){
    await zone.fill(q);const l=await hits.allInnerTexts();if(want)assert((want instanceof RegExp?want:RegExp(want)).test(l.slice(0,want==='Sao Paulo'?6:1).join()),q+': '+l);else assert(!l.length&&await p.getByText('No zone found').isVisible(),q)}
  await zone.fill('america');await fits();await shot('display-find');
  // sleep and color changes not saved yet outlive the reload
  await to('account');await p.fill('#mt-bed','11pm');await to('my-settings');await p.fill('#mt-bases-ok','3');
  await zone.fill('tokyo');assert.match((await hits.first().innerText()).replace(/\s+/g,' '),/Tokyo \(GMT\+9\) 8:00 AM/);
  await Promise.all([p.waitForNavigation(),hits.first().click()]);await up(p);assert.equal(saved(i).zone,'Asia/Tokyo');
  assert.equal(await line(),'All times are in the zone you chose: Tokyo (GMT+9)');await p.getByText('All times are now in Tokyo (GMT+9).').waitFor();await p.getByText('This device is in New York (EST).').waitFor();await to('account');assert.equal(await p.inputValue('#mt-bed'),'11:00 PM');await to('my-settings');assert.equal(await p.inputValue('#mt-bases-ok'),'3');await shot('display-tokyo');await fits();
  // typed and shown times are in that zone: it is 8 in the morning on Jan 6 there
  await to('events');await p.fill('#ev-manN','Zone check');await p.fill('#ev-manT','9:30 am');await p.click('#ev-man [type=submit]');assert.match(await p.locator('#ev-shotMsg').innerText(),/9:30:00\sAM/);await until(async()=>/1h 30m|1:30:00|1:29:5/.test(await p.locator('#tab-ev').innerText()));
  assert.deepEqual(await p.evaluate(()=>[GUILD.localTime('2027-01-06 00:30'),GUILD.serverStamp(Date.now()),new Date().getDate()]),['Jan 6, 2027 08:30','2027-01-06 00:00',6]);
  assert.match(await p.evaluate(()=>[...document.querySelectorAll('#tz-tz option')].find(o=>/setting|device/.test(o.textContent)).textContent),/Tokyo \(your setting\)/);
  // colors: both server halves follow; nonsense is refused by name and nothing is saved
  await to('my-settings');const go=p.locator('#mt-colors [type=submit]'),box=n=>p.locator('#mt-'+n),said=p.locator('#mt-colors [role=status]');
  for(const [k,v,t] of [['bases-ok','20','Bases: red has to come after yellow'],['bases-ok','14','Bases: red has to come after yellow'],['bases-ok','0','Bases: type a number of days above 0'],['bases-ok','x','type a number'],['bases-mid','','type a number'],['bases-mid','999','365 days at most'],['fleets-mid','2','Fleets: red has to come after yellow']]){const was=await box(k).inputValue();await box(k).fill(v);await go.click();assert((await said.innerText()).includes(t),v+': '+await said.innerText());assert(await box(k).evaluate(e=>e===document.activeElement)||k==='bases-mid'||v==='20'||v==='14',k);assert.equal(saved(i).ages,undefined);if(v==='999')await shot('display-bad');await box(k).fill(was)}
  const tone=()=>p.evaluate(()=>{const H=36e5,D=24*H;return [AEHOME.tone(null),AEHOME.tone(5.9*H),AEHOME.tone(6*H),AEHOME.tone(24*H),AEHOME.toneB(2.9*D),AEHOME.toneB(3*D),AEHOME.toneB(6.9*D),AEHOME.toneB(14*D),GUILD.colorTone('uploads',6.9*D),GUILD.colorTone('uploads',7*D),GUILD.colorTone('uploads',14*D)].join()});
  assert.equal(await tone(),'no,ok,mid,old,ok,ok,ok,old,ok,mid,old');
  await box('bases-ok').fill('3');await box('fleets-ok').fill('1,5');await go.click();await until(()=>saved(i).ages);assert.deepEqual(saved(i),{zone:'Asia/Tokyo',ages:{fleets:{ok:1.5,mid:24},bases:{ok:3,mid:14},uploads:{ok:7,mid:14}}});
  assert.equal(await said.innerText(),'Your colors are saved.');assert.equal(await tone(),'no,mid,mid,old,ok,mid,mid,old,ok,mid,old');assert(await go.isDisabled());await shot('display-colors');
  await p.reload();await up(p);assert.equal(await box('bases-ok').inputValue(),'3');assert.equal(await tone(),'no,mid,mid,old,ok,mid,mid,old,ok,mid,old');
  // back to the standard ages and to automatic, each leaving the other alone; without a connection it says so and stays
  await p.click('#mt-std');await until(()=>!saved(i).ages);assert.equal(saved(i).zone,'Asia/Tokyo');assert.equal(await box('bases-ok').inputValue(),'7');assert.equal(await p.locator('#mt-std').count(),0);
  fs.writeFileSync(DOWN,'');await p.click('#mt-auto');await p.getByText('didn\u2019t reach the guild database').waitFor();fs.rmSync(DOWN);
  await Promise.all([p.waitForNavigation(),p.click('#mt-auto')]);await up(p);assert.equal(saved(i).zone,'');assert.equal(await line(),'All times are your local time (EST)');await p.getByText('Times follow this device again.').waitFor();
  // a zone this browser doesn't know, or a broken record, is the same as none
  sql(`update private_records set data='{"zone":"Mars/Base","ages":{"bases":{"ok":9,"mid":2}}}' where id='display' and user_id='${u(i)}'`);await p.reload();await up(p);assert.equal(await line(),'All times are your local time (EST)');assert.equal(await box('bases-ok').inputValue(),'7');
  assert.deepEqual(errs,[]);await c.close();console.log('ok  '+w+' wide')}
assert.equal(execFileSync('psql',['-qAtX','-d','guild'],{input:`set role authenticated; set request.uid='${u(3)}'; select count(*) from private_records where user_id<>'${u(3)}';`}).toString().trim(),'0');
console.log('display passed');await br.close()})().catch(e=>{fs.rmSync(DOWN,{force:true});console.error('FAILED',e.message.slice(0,900),(e.stack.match(/display.js:\d+/)||[])[0]);process.exit(1)});
