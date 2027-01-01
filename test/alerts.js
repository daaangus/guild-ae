// Alerts in the page: turning them on, the categories, the list that reaches the database, what a device shows, and signing out.
//   node test/alerts.js <chrome> [screenshot folder]    (test/fake-server.js must be running, with test/fake-push.sql and db/release-1.3.sql in the database; user 3 is a member)
const {chromium}=require('playwright-core'),assert=require('assert'),crypto=require('crypto'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const until=async(f,n=80)=>{for(let i=0;i<n;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const got=[],call=require('./sender.js')('guild',async(url,o)=>{got.push(url);return new Response(null,{status:201})}),token=sql('select token from push.config'),list=()=>sql("select string_agg(id||'@'||lead,' ' order by id) from alerts where id<>'test'");
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});await call(token);assert.equal(sql('select length(public_key) from push.config'),'87');
for(const w of [1280,390]){
  sql(`delete from alert_devices; delete from alerts; delete from private_records where user_id='${u(3)}'`);
  const c=await br.newContext({viewport:{width:w,height:850},timezoneId:'America/New_York',permissions:['notifications']}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Content Security|manifest/i.test(m.text()))errs.push(m.text())});
  const exp=Math.floor(Date.now()/1e3)+9e6,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(3),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u(3)}},e=crypto.createECDH('prime256v1');e.generateKeys();
  // no push service can be reached from a test, so the browser's own subscription is made up
  await c.addInitScript(([v,p256dh])=>{if(!localStorage.x&&!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}
    // headless Chrome always says no
    Object.defineProperty(Notification,'permission',{configurable:true,get:()=>window.no?'denied':'granted'});Notification.requestPermission=async()=>window.no?'denied':'granted';
    const at=()=>localStorage.getItem('fake-sub'),make=url=>url&&{endpoint:url,toJSON:()=>({endpoint:url,keys:{p256dh,auth:'AAAAAAAAAAAAAAAAAAAAAA'}}),unsubscribe:async()=>{localStorage.removeItem('fake-sub');return true}};
    PushManager.prototype.getSubscription=async()=>make(at())||null;PushManager.prototype.subscribe=async o=>{if(o.applicationServerKey.length!==65||!o.userVisibleOnly)throw Error('bad key');localStorage.setItem('fake-sub','https://fcm.googleapis.com/fcm/send/'+Math.random());return make(at())}},[JSON.stringify(s),e.getPublicKey('base64url')]);
  const up=()=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b')),card=p.locator('#mt-alerts'),said=card.locator('[role=status]'),says=t=>until(async()=>(await said.innerText().catch(()=>''))===t),go=h=>p.evaluate(x=>{location.hash=x},h),shot=async n=>{if(shots)await card.screenshot({path:`${shots}/${n}-${w}.png`})},fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto('http://localhost:8123/tools.html');await p.locator('#gname input').first().fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await up();await p.locator('#tour').getByRole('button',{name:'Skip tour'}).click();
  // timers on Events: two landings, one dismissed, and one of the member's own. Everything is on, but without a device nothing leaves.
  await go('events');await p.locator('#ev-srv [data-s=Cosmos]').click();
  await p.evaluate(()=>{const e=document.getElementById('ev-in');e.value='Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\n'+[['Early',2],['Night',9],['Late',20]].map(([n,h],k)=>[n,'Port (C10:22:33:1'+k+')','Harbor (C10:23:33:1'+k+')',h+':10:00','6,000'].join('\t')).join('\n')+'\n';e.dispatchEvent(new Event('input',{bubbles:true}))});
  await until(async()=>(await p.locator('#ev-rows').innerText()).includes('Late'));await p.locator('#ev-rows .row',{hasText:'Late'}).locator('[data-dk]').click();
  await p.fill('#ev-manN','Check the gate');await p.fill('#ev-manT','3h');await p.locator('#ev-manT').press('Enter');await until(async()=>(await p.locator('#ev-watch').innerText()).includes('Check the gate'));
  await new Promise(r=>setTimeout(r,1800));assert.equal(list(),'');await p.locator('#acct-b').click();assert.deepEqual((await p.locator('#acct-m [role=menuitem]').allInnerTexts()).slice(0,1),['Settings']);await p.getByRole('menuitem',{name:'Settings'}).click();await card.getByLabel('Send me alerts',{exact:false}).first().waitFor();await fits();await shot('off');
  assert.equal(await card.locator('fieldset').evaluate(e=>e.disabled),false);assert(await p.locator('#al-on').isChecked());assert.equal(await card.locator('.al-cats [type=checkbox]:checked').count(),6);await until(async()=>/no device gets them yet/.test(await card.innerText()));
  // on: this device is added and the list goes to the database
  // one tap allows this device: on the line under the top bar, or on the card
  const ask=p.locator('#al-ask');await ask.getByText('Get a notification on this device').waitFor();await go('events');assert(await ask.isVisible());await fits();if(shots)await p.screenshot({path:shots+'/ask-'+w+'.png'});
  if(w>1000){await ask.getByRole('button',{name:'Turn on here'}).click();await ask.getByText('This device gets your alerts now.').waitFor();await ask.getByRole('button',{name:'Close'}).click();assert(!await ask.isVisible());await go('my-settings');await card.locator('li').waitFor()}
  else{await ask.getByRole('button',{name:'Not now'}).click();assert(!await ask.isVisible());await p.reload();await up();await p.waitForTimeout(500);assert(!await ask.isVisible());await go('my-settings');await card.getByRole('button',{name:'Add this device'}).click();await says('This device gets your alerts now.')}
  assert.equal(sql('select label from alert_devices'),'Chrome on Linux');await until(()=>list().split(' ').length>=3);
  let l=list();assert(/f\|early\|C10:23:33:10\|1@1/.test(l)&&/f\|night/.test(l)&&/\|w\|\S+@1/.test(l)&&!/late/.test(l),l);assert.equal(sql("select round(extract(epoch from ends_at-fire_at)) from alerts where id like '%early%'"),'60');await fits();await shot('on');
  // categories
  await p.locator('#al-land').uncheck();await says('Fleet landings: alerts off.');l=list();assert(!/early|night/.test(l)&&/\|w\|/.test(l),l);assert.equal(await p.locator('#al-m-land-1').isDisabled(),true);assert.equal(await p.locator('#al-p-land').isDisabled(),true);
  await p.locator('#al-land').check();await says('Fleet landings: alerts on.');await p.fill('#al-m-land-1','15');await p.locator('#al-m-land-1').press('Enter');await says('Fleet landings: 15 minutes before.');assert(/early\S+@15/.test(list()));
  await p.fill('#al-m-land-15','soon');await p.locator('#al-m-land-15').blur();await says('Fleet landings: type a number of minutes from 0 to 1440.');assert.equal(await p.locator('#al-m-land-15').inputValue(),'15');
  // several alerts for one category
  const vals=k=>p.locator('#al-p-'+k).locator('xpath=..').locator('input').evaluateAll(l=>l.map(i=>i.value).join());
  assert.equal(await p.getByRole('button',{name:/^Remove the/}).count(),0);await p.locator('#al-p-land').click();await says('Fleet landings: 30 and 15 minutes before.');assert.equal(await vals('land'),'30,15');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'al-m-land-30');l=list();assert(/early\S+@30/.test(l)&&/early\S+@15/.test(l),l);
  await p.fill('#al-m-land-30','15');await p.locator('#al-m-land-30').press('Enter');await says('Fleet landings: you already have an alert at 15.');assert.equal(await vals('land'),'30,15');
  // a number still being typed is kept when the plus is pressed
  await p.fill('#al-m-land-30','20');await p.locator('#al-p-land').click();await says('Fleet landings: 30, 20 and 15 minutes before.');
  await p.fill('#al-m-land-20','0');await p.locator('#al-m-land-20').press('Enter');await says('Fleet landings: 30 and 15 minutes before, and when the time is up.');
  await p.locator('#al-p-land').click();await p.locator('#al-m-land-60').waitFor();await p.locator('#al-p-land').click();await p.locator('#al-m-land-120').waitFor();assert.equal(await p.locator('#al-p-land').count(),0);await fits();await shot('several');
  for(const n of [120,60,30,0]){await p.getByRole('button',{name:'Remove the Fleet landings alert at '+n,exact:true}).click();await p.locator('#al-m-land-'+n).waitFor({state:'detached'})}await says('Fleet landings: 15 minutes before.');
  await until(()=>!/early\S+@(?!15)/.test(list()));await p.locator('#al-p-launch').click();await says('Fleet launches: 10 and 5 minutes before.');
  // an attack plan's launches
  const cats=await p.evaluate(()=>{const keep=GUILD.push.save;let out;GUILD.push.save=async x=>{out=x};const end=Date.now()+36e5;GUILD.alertsFrom([{id:'l|a|b',server:'Cosmos',title:'Launch',end,type:'atk',launch:true},{id:'a|a',server:'Cosmos',title:'Lands',end,type:'atk'},{id:'d|L|x',server:'Altair',title:'Rec',end,type:'fleet'},{id:'q|res|x',server:'Cosmos',title:'Laser',end,type:'res'},{id:'q|con|x',server:'Cosmos',title:'Con',end,type:'con'},{id:'pg|x,y',server:'Cosmos',title:'Prod',end,type:'prod'}]);return new Promise(r=>setTimeout(()=>{GUILD.push.save=keep;r(out.map(x=>x.title+x.lead))},1700))});
  assert.deepEqual(cats,['Lands15','Launch10','Launch5','Rec1','Laser1','Con1','Production done at 2 bases1']);
  // the wording: short, no coordinates, one line on a phone
  const L='C10:23:33:10',say=await p.evaluate(rows=>{const keep=GUILD.push.save;let out;GUILD.push.save=async x=>{out=x};const end=Date.now()+36e5;GUILD.alertsFrom(rows.map(([id,title,sub,type,launch],i)=>({id,server:'Cosmos',title,sub,type,launch,end:end+i*6e5})));return new Promise(r=>setTimeout(()=>{GUILD.push.save=keep;r(rows.map(x=>{const o=out.find(y=>y.id.startsWith('Cosmos|'+x[0]+'|'));return[o.title,o.body]}))},1700))},[
    ['q|res|Home|Laser 12','Laser 12 at Home','Research \u00b7 nothing queued after','res'],['q|con|My very long base name|Metal Refineries 25','Metal Refineries 25 at My very long base name','Construction \u00b7 1 more queued','con'],['pg|Home,Moon','Production runs out at 2 bases','Home (Fighters), Moon (Bombers)','prod'],
    ['f|night|'+L,'Night lands at Harbor ('+L+')','From Port (C10:22:33:11) \u00b7 size 6,000 \u00b7 your base','fleet'],['f|sample raiders|'+L,'Sample raiders lands at '+L,'From C10:22:33:11 \u00b7 size 6,000','fleet'],['d|L|'+L,'Move recyclers off '+L+': Night','21,000 debris collected by 200 recyclers over 11 ticks','fleet'],
    ['l|p|1','Kite - '+L+': Launch Raid A from Home (C10:22:33:11) to '+L,'Attack plan \u00b7 travel 2:00:00','atk',true],['l|p|2','Launch day: Launch recyclers from Home (C10:22:33:11) to Harbor ('+L+')','Attack plan','atk',true],['l|p|3','Launch recyclers to '+L,'Attack plan','atk',true],
    ['w|x','Check the gate','Your timer','watch'],['w|y','A timer with a name that goes on and on','Your timer','watch']]);
  if(w>1000)console.log(say);
  for(const[t,b]of say){assert(t.length<=34&&!/\d\d:\d\d/.test(t),t);assert.equal(b,'Cosmos')}
  assert.deepEqual(say.map(x=>x[0]),['Laser 12 done at Home','Metal Refineries 25 done','Production done at 2 bases','Night lands at Harbor','Sample raiders lands','Recyclers done','Launch Raid A','Launch recyclers','Launch recyclers','Check the gate','A timer with a name that goes on\u2026']);
  // after a reload everything is as it was
  await p.reload();await up();await until(()=>/night/.test(list()));await go('my-settings');await card.locator('li').waitFor();assert.equal(await p.locator('#al-m-land-15').inputValue(),'15');assert.equal(await vals('launch'),'10,5');
  // the test button: the sender answers, or it doesn't
  await card.getByRole('button',{name:'Send a test'}).click();await until(()=>sql("select count(*) from alerts where id='test'")==='1');got.length=0;await call(token);assert.equal(got.length,1);await says('Sent. It should show up in a few seconds.');
  // what the device shows, and a tap on it
  if(w>1000){
    const k=await c.newCDPSession(p);let reg;k.on('ServiceWorker.workerRegistrationUpdated',x=>{for(const r of x.registrations)reg=r.registrationId});await k.send('ServiceWorker.enable');await until(()=>reg);
    const notes=()=>p.evaluate(async()=>(await (await navigator.serviceWorker.getRegistration()).getNotifications()).map(n=>[n.title,n.body,n.tag]));
    const sw=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');await sw.evaluate(()=>{self.shown=[];self.registration.showNotification=async(t,o)=>{self.shown.push([t,o.body,o.tag])}});
    const at=Date.now()+60000;for(const d of [JSON.stringify({id:'f|C10:23:33:10|5',title:'Early lands',body:'Cosmos',at,zone:'Asia/Tokyo'}),JSON.stringify({id:'test',title:'Test alert',body:'Alerts work on this device.',at:Date.now()}),'not json'])await k.send('ServiceWorker.deliverPushMessage',{origin:'http://localhost:8123',registrationId:reg,data:d});
    await until(async()=>(await sw.evaluate(()=>self.shown)).length===3);const n=await sw.evaluate(()=>self.shown);assert.equal(n[0][0],'Early lands');assert.equal(n[0][1].replace(/\s/g,' '),'At '+new Date(at).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Tokyo'}).replace(/\s/g,' ')+' on Cosmos');assert.equal(n[1][1],'Alerts work on this device.');assert.equal(n[2][0],'A timer is up');assert.equal(n[0][2],'f|C10:23:33:10');
    assert.equal(await sw.evaluate(async()=>{const l=await clients.matchAll({type:'window'});l[0].postMessage('events');return l.length}),1);await until(()=>p.locator('#tab-ev').isVisible());await go('my-settings');
  }
  // the main switch calls everything off; removing the device; blocked notifications
  await p.locator('#al-on').uncheck();await says('Alerts are off.');assert.equal(list(),'');await p.locator('#al-on').check();await says('Alerts are on.');assert(list());
  await card.getByRole('button',{name:'Remove Chrome on Linux'}).click();await says('Chrome on Linux gets no more alerts.');assert.equal(sql('select count(*) from alert_devices'),'0');assert.equal(await p.evaluate(()=>localStorage.getItem('fake-sub')),null);
  await p.evaluate(()=>{window.no=1});await card.getByRole('button',{name:'Add this device'}).click();await until(async()=>(await card.innerText()).includes('are blocked on this device'));await shot('blocked');await p.evaluate(()=>{window.no=0});
  await go('events');await go('my-settings');await card.getByRole('button',{name:'Add this device'}).click();await says('This device gets your alerts now.');
  // removed from another device: this one goes quiet by itself. A new address is told to the database.
  sql('delete from alert_devices');await go('events');await go('my-settings');await until(async()=>await p.evaluate(()=>localStorage.getItem('fake-sub'))===null);
  await card.getByRole('button',{name:'Add this device'}).click();await says('This device gets your alerts now.');await p.evaluate(()=>localStorage.setItem('fake-sub','https://fcm.googleapis.com/fcm/send/new'));await go('events');await go('my-settings');await until(()=>+sql('select count(*) from alert_devices')===2);
  // signing out stops alerts on this device
  await p.locator('#acct-b').click();await p.getByRole('menuitem',{name:'Sign out'}).click();await p.locator('#v-login').waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('fake-sub')),null);
  assert.deepEqual(errs,[]);await c.close();
}
// what sw.js shows, by device: a phone gets a title only, so with the line the device adds it is two lines; a computer gets one line more
{const run=(ua,d)=>{let on,out;new Function('self','navigator',require('fs').readFileSync(require('path').join(__dirname,'../sw.js'),'utf8'))({addEventListener:(n,f)=>{if(n==='push')on=f},registration:{showNotification:(t,o)=>{out=[t,o.body]}}},{userAgent:ua});on({data:{json:()=>d},waitUntil(){}});return out};
const at=m=>Date.now()+m*6e4+5e3,d=(title,t,body='Cosmos')=>({id:'f|x|1',title,body,at:t,zone:'UTC'}),PC='Mozilla/5.0 (Windows NT 10.0) Chrome/140',test={id:'test',title:'Test alert',body:'Alerts work on this device.',at:Date.now()},long='Cosmos: Sample raiders lands at Sample harbor (C01:21:41:20)';
for(const ua of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)','Mozilla/5.0 (Linux; Android 10; K) Mobile']){for(const[m,t]of[[1,'Night lands'],[0,'Night lands'],[-3,'Night lands'],[5,'Night lands in 5 min'],[180,'Night lands in 3 hours']])assert.deepEqual(run(ua,d('Night lands',at(m))),[t,'']);const r=run(ua,d(long,at(5)));assert(r[0].length<=34&&/ in 5 min$/.test(r[0]),r[0]);assert.deepEqual(run(ua,test),['Test alert: it works','']);assert.deepEqual(run(ua,{}),['A timer is up',''])}
assert.match(run(PC,d('Night lands',at(5)))[1],/^At \d+:\d\d\s[AP]M on Cosmos$/);assert.match(run(PC,d('Night lands',at(5),''))[1],/^At \d+:\d\d\s[AP]M$/);assert.match(run(PC,d(long,at(5),'Cosmos \u00b7 size 6,000'))[1],/M$/);assert.deepEqual(run(PC,test),['Test alert','Alerts work on this device.'])}
// an iPhone in Safari, not on the Home Screen
{const c=await br.newContext({viewport:{width:390,height:850},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'}),p=await c.newPage(),exp=Math.floor(Date.now()/1e3)+9e6,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(3),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u(3)}};
await c.addInitScript(v=>{delete window.PushManager;localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html#my-settings');const card=p.locator('#mt-alerts');await until(async()=>/Add to Home Screen/.test(await card.innerText().catch(()=>'')));await p.evaluate(()=>{location.hash='events'});await p.locator('#al-ask').getByRole('button',{name:'Show me how'}).click();await card.waitFor();if(shots)await card.screenshot({path:shots+'/iphone.png'});await c.close()}
await br.close();console.log('alerts: page ok')})().catch(e=>{console.error(e);process.exit(1)});
