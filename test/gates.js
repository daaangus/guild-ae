// The guild picked for each jump gate, on Jump gates & wormholes.
//   node test/gates.js <chrome> [screenshot folder]    (test/fake-server.js must be running; users 1 owner, 2 officer, 3 and 4 members, in a group for both servers)
const {chromium}=require('playwright-core'),assert=require('assert'),{execFileSync}=require('child_process'),shots=process.argv[3];
const u=i=>'00000000-0000-0000-0000-00000000000'+i,b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),NOW=Date.now();
const sql=q=>execFileSync('psql',['-qAtX','-d','guild','-c',q]).toString().trim();
const until=async f=>{for(let i=0;i<80;i++){if(await f())return;await new Promise(r=>setTimeout(r,100))}throw Error('did not happen: '+f)};
const rec=(coll,id,d)=>sql(`insert into records(coll,id,data) values('${coll}','${id}','${JSON.stringify(d)}') on conflict(coll,id) do update set data=excluded.data`);
const picks=()=>sql("select string_agg(id||' '||(data->>'g')||' '||server,', ' order by id collate \"C\") from records where coll='gateguild'"),gate=l=>JSON.parse(sql(`select data->'b' from records where coll='gate' and id='Cosmos|${l}'`));
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),all=[];
const up=p=>p.waitForFunction(()=>!document.getElementById('gload')&&window.AEBR&&document.getElementById('acct-b'));
const jw=async p=>{await p.evaluate(()=>AEMODE.go(AEMODE.byId('jw')));await p.waitForSelector('#tf-jwp .wrap')};
const open=async(i,w=1280)=>{const c=await br.newContext({viewport:{width:w,height:900}}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];all.push(p);p.on('pageerror',e=>p.errs.push(e.message));
  const exp=Math.floor(NOW/1e3)+9e4,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u(i),exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e4,token_type:'bearer',user:{id:u(i)}};
  await c.addInitScript(v=>{if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('sb-localhost-auth-token',v)}},JSON.stringify(s));await p.goto('http://localhost:8123/tools.html');await up(p);await jw(p);return p};
const again=async p=>{await p.reload();await up(p);await jw(p)};
const sel=(p,l)=>p.locator(`[data-gg="${l}"]`),val=(p,l)=>sel(p,l).inputValue(),names=p=>p.locator('#gg-list li').allTextContents();
sql("delete from records; delete from private_records");
for(let i=1;i<5;i++)sql(`insert into private_records(user_id,coll,id,data) values('${u(i)}','doc','targets','{"servers":{"Cosmos":{"me":"Player ${i}"},"Altair":{"me":"Alt ${i}"}}}'),('${u(i)}','doc','techasked','{}')`);
rec('tflv','Cosmos|x',{srv:'Cosmos',m:Object.fromEntries(['[ZED] Ann','[abc] Bob','[MID] Cy','[MID] Dee','Fay'].map((n,i)=>[n.replace(/\[.*\] /,'').toLowerCase(),[n,30+i,NOW,null,NOW]]))});
rec('tflv','Altair|x',{srv:'Altair',m:{ann:['[ALT] Ann',30,NOW,null,NOW]}});
const G1='C01:11:11:11',G2='C01:22:22:22',W='C01:33:33:33',A1='A01:11:11:11';
for(const[s,l,x]of[['Cosmos',G1,{jg:'5',wh:'',lc:'2',t:'jg'}],['Cosmos',G2,{jg:'3',wh:'',lc:'',t:'jg'}],['Cosmos',W,{jg:'',wh:'300',lc:'',t:'wh'}],['Altair',A1,{jg:'4',wh:'',lc:'',t:'jg'}]])rec('gate',s+'|'+l,{srv:s,loc:l,b:x});
// a member types: the list has that server's guilds, and the first match is filled in
const M=await open(3);assert.equal(await sel(M,W).count(),0,'a wormhole belongs to nobody');
await sel(M,G1).click();assert.deepEqual(await names(M),['abc','MID','ZED']);
await M.keyboard.type('mi');assert.equal(await val(M,G1),'miD');assert.equal(await M.evaluate(()=>getSelection().toString()),'D');await M.keyboard.press('Enter');await until(()=>picks()===`Cosmos|${G1} MID Cosmos`);
await sel(M,G2).click();assert.deepEqual(await names(M),['MID','abc','ZED'],'guilds with a gate come first');
// nothing is saved for a look or for Escape
await M.keyboard.type('ze');await M.keyboard.press('Escape');assert.equal(await val(M,G2),'');await M.waitForTimeout(300);assert.equal(picks(),`Cosmos|${G1} MID Cosmos`);console.log('ok  typing suggests and fills in that server\u2019s guilds, and it is saved');
// a tag nobody has seen can be typed; brackets are dropped, a known tag keeps its spelling, and deleting takes the filled in part away
const type=async(l,t,...keys)=>{await sel(M,l).click();await M.keyboard.type(t);for(const k of keys)await M.keyboard.press(k)};
await type(G2,'[New&<b>1]','Enter');await until(()=>/New&<b>1/.test(picks()));assert.equal(await val(M,G2),'New&<b>1');
await type(G2,'zed','Enter');await until(()=>/ ZED Cosmos/.test(picks()));
await type(G2,'mi','Backspace');assert.equal(await val(M,G2),'mi');assert.deepEqual(await names(M),['MID','Use \u201cmi\u201d']);await M.keyboard.press('Enter');await until(()=>/ mi Cosmos/.test(picks()));
// picked with the mouse, with the arrow keys, and by leaving the box for another one
await type(G2,'e');await M.locator('#gg-list li',{hasText:'ZED'}).click();await until(()=>/ ZED Cosmos/.test(picks()));assert(await M.locator('#gg-list').isHidden());
await type(G2,'','ArrowDown','Enter');await until(()=>picks().endsWith(G2+' MID Cosmos'));await type(G2,'CLICK');await M.locator(`[data-jwl="${G1}"][data-jwf="jg"]`).click();await until(()=>/ CLICK Cosmos/.test(picks()));assert.equal(await M.evaluate(()=>document.activeElement.dataset.jwf),'jg');
await type(G2,'','Backspace','Enter');await until(()=>picks().endsWith(`${G2}  Cosmos`));assert.equal(await val(M,G2),'');console.log('ok  any tag can be typed, picked by mouse or keys, and cleared');
// editing the gate and pasting it again keep the guild
await M.fill(`[data-jwl="${G1}"][data-jwf="jg"]`,'6');await M.keyboard.press('Tab');await until(()=>gate(G1).jg==='6');assert.equal(await val(M,G1),'MID');
await M.evaluate(l=>AEJW.scan(l+' Jump Gate 8'),G1);await until(()=>gate(G1).jg==='8');await again(M);assert.equal(await val(M,G1),'MID');assert.equal(gate(G1).lc,'2');console.log('ok  editing or pasting the gate keeps its guild');
// everyone else sees it and can change it, though someone else picked it; the newest pick wins
const O=await open(4,390);assert.equal(await val(O,G1),'MID');await sel(O,G1).click();await O.locator('#gg-list li',{hasText:'ZED'}).click();await until(()=>/ZED/.test(picks()));await again(M);assert.equal(await val(M,G1),'ZED');
await M.locator('#srvbar button:visible',{hasText:'Altair'}).click();await sel(M,A1).click();assert.deepEqual(await names(M),['ALT']);console.log('ok  shared with every member, and each server has its own guilds');
// a guild renamed on the Name changes tab
rec('rename','Cosmos|guild|zed',{kind:'guild',from:'ZED',to:'ZETA',at:NOW,srv:'Cosmos'});await again(O);assert.equal(await val(O,G1),'ZETA');console.log('ok  a renamed guild shows its new tag');
assert(await O.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'wider than the phone');
if(shots)for(const[p,w]of[[M,1280],[O,390]])await p.locator('[data-gg]').first().click(),await p.screenshot({path:`${shots}/gates-${w}.png`});
for(const p of all)assert.deepEqual(p.errs,[]);console.log('gates passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,900));process.exit(1)});
