// Bringing game pages in on a phone, in a preview folder served on port 8200, with made-up pages.
//   node build/preview.js <folder>, serve it on 8200, then node test/import.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert'),fs=require('fs'),path=require('path');
const CSP=fs.readFileSync(path.join(__dirname,'../tools.html'),'utf8').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
// writes a web archive the way Safari does: a binary property list
const plist=root=>{const objs=[],add=v=>{const i=objs.length;objs.push(null);const head=(t,n)=>n<15?Buffer.from([t<<4|n]):Buffer.concat([Buffer.from([t<<4|15,0x12]),(b=>(b.writeUInt32BE(n),b))(Buffer.alloc(4))]),ref=l=>Buffer.concat(l.map(n=>(b=>(b.writeUInt16BE(n),b))(Buffer.alloc(2))));
  if(Buffer.isBuffer(v))objs[i]=Buffer.concat([head(4,v.length),v]);else if(typeof v==='string')objs[i]=/^[\x00-\x7f]*$/.test(v)?Buffer.concat([head(5,v.length),Buffer.from(v)]):Buffer.concat([head(6,v.length),Buffer.from(v,'utf16le').swap16()]);
  else if(Array.isArray(v))objs[i]=Buffer.concat([head(10,v.length),ref(v.map(add))]);else{const k=Object.keys(v);objs[i]=Buffer.concat([head(13,k.length),ref(k.map(add)),ref(Object.values(v).map(add))])}return i};
  add(root);let at=8;const off=objs.map(o=>{const x=at;at+=o.length;return x}),table=Buffer.concat(off.map(n=>(b=>(b.writeUInt32BE(n),b))(Buffer.alloc(4)))),t=Buffer.alloc(32);t[6]=4;t[7]=2;t.writeBigUInt64BE(BigInt(objs.length),8);t.writeBigUInt64BE(0n,16);t.writeBigUInt64BE(BigInt(at),24);return Buffer.concat([Buffer.from('bplist00'),...objs,table,t])};
const U='https://cosmos.astroempires.com/base.aspx?base=1',arc=html=>plist({WebMainResource:{WebResourceData:Buffer.from(html),WebResourceMIMEType:'text/html',WebResourceTextEncodingName:'UTF-8',WebResourceURL:U},WebSubresources:[{WebResourceData:Buffer.from('.menu{display:none}th div{display:block}'),WebResourceMIMEType:'text/css',WebResourceURL:'https://cosmos.astroempires.com/s/a.css'},{WebResourceData:Buffer.alloc(90000,7),WebResourceMIMEType:'image/png',WebResourceURL:'https://cosmos.astroempires.com/a.png'}]});
const M='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),clock=t=>{const d=new Date(t+3599e3),z=n=>String(n).padStart(2,'0');return `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}:${z(d.getUTCSeconds())}`};
const base=(loc,eco,t)=>`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Astro Empires</title><link rel="stylesheet" href="/s/a.css"><script>parent.HACK=1</script></head><body onload="parent.HACK=1"><div class="menu">Hidden menu</div><img src="/a.png" onerror="parent.HACK=1"><p>${clock(t)}</p><table><tr><th>Base Name</th><th>Location</th></tr><tr><td>Médée ▼</td><td><a href="#">${loc}</a></td></tr></table><table><tr><td>Base Owner</td><td>[AA] One</td></tr><tr><td>Economy</td><td>${eco}</td></tr></table><table><tr><th colspan="2">Defenses (100%)</th></tr><tr><td>Barracks</td><td>5 / 5</td></tr></table></body></html>`;
const astro=(loc,name,t)=>`<!DOCTYPE html><html><body><p>${clock(t)}</p><p>Galaxy ${loc.slice(0,3)} &gt; Region &gt; System (${loc})</p><p>Astro Type: Arid</p><table><tr><th>Base</th><th>Owner</th><th>Occupier</th><th>Economy</th></tr><tr><td>${name}</td><td>[AA] One</td><td>-</td><td>50 / 60</td></tr></table></body></html>`;
const file=(name,b)=>({name,mimeType:'application/x-webarchive',buffer:b});
(async()=>{fs.mkdirSync('/tmp/shots',{recursive:true});const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const open=async(o,perm=[])=>{const c=await br.newContext({...o,permissions:perm}),p=await c.newPage();p.setDefaultTimeout(8000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  // the preview leaves out the live page's security rules, so they are put back here
  await p.route('http://localhost:8200/',async r=>{const a=await r.fetch();await r.fulfill({response:a,headers:{...a.headers(),'content-security-policy':CSP}})});await p.goto('http://localhost:8200/');await p.waitForSelector('#acct-b');return p};
const B=p=>p.evaluate(()=>{const m={};(function f(o,d){if(!o||typeof o!=='object'||d>6)return;for(const[k,v]of Object.entries(o)){if(k==='bi'&&v)Object.assign(m,v);else f(v,d+1)}})(JSON.parse(localStorage.getItem('ae-targets-1')||localStorage.getItem(Object.keys(localStorage).find(k=>/"bi":/.test(localStorage.getItem(k)))||'')||'{}'),0);return m});
const fits=p=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
// a computer keeps its paste box
{const p=await open({viewport:{width:1280,height:850}});assert(await p.isVisible('#gpaste'));assert.equal(await p.locator('#gim').count(),0);assert.deepEqual(p.errs,[]);await p.close()}
for(const w of [320,390,820]){const now=Date.now(),L='C01:10:11:12',L2='C02:20:21:22';
  const p=await open({viewport:{width:w,height:800},hasTouch:true,isMobile:true},['clipboard-read','clipboard-write']);
  assert(!await p.isVisible('#gpaste'));for(const n of ['Paste','Saved pages']){assert(await p.getByRole('button',{name:n,exact:true}).evaluate(e=>e.scrollWidth<=e.clientWidth),n+' is cut off');const b=await p.getByRole('button',{name:n,exact:true}).boundingBox();assert(b.height>=44&&b.x>=0&&b.x+b.width<=w,JSON.stringify(b))}assert(await fits(p));await p.screenshot({path:`/tmp/shots/import-${w}.png`});
  const set=t=>p.evaluate(t=>navigator.clipboard.writeText(t),t);
  await set(' ');await p.tap('#gim button');await p.getByText('There is no copied text').waitFor();
  await set(['Base Name\tLocation','Mine\t'+L2,'Base Owner\t[AA] One','Economy\t77','Defenses (100%)','Barracks','5 / 5'].join('\n'));await p.tap('#gim button');await p.locator('#gpp').getByText('Read as a base page').waitFor();const r=await p.locator('#gpp').boundingBox();assert(r.x>=0&&r.x+r.width<=w,JSON.stringify(r));
  // several files at once, out of order: the newest copy of a base stays, with the time it was saved, and other files are named
  await p.getByRole('button',{name:'Saved pages',exact:true}).tap();await p.getByText('Choose Web Archive').waitFor();await p.screenshot({path:`/tmp/shots/import-how-${w}.png`});assert(await fits(p));{const c=p.waitForEvent('filechooser');await p.getByRole('button',{name:'Choose saved pages'}).tap();await c}
  await p.setInputFiles('#gim input',[file('new.webarchive',arc(base(L,222,now-3600e3))),file('old.webarchive',arc(base(L,111,now-7200e3))),file('photo.jpg',Buffer.from([255,216,255,0,1])),file('stale.webarchive',arc(base(L2,99,now-864e5)))]);
  await p.getByText('Read 3 of 4 pages.').waitFor();const said=await p.innerText('#gim-out');assert(/Base page saved for C01:10:11:12/.test(said),said);assert.equal(said.match(/Base page saved for C01:10:11:12/g).length,2,said);assert(/photo\.jpg: not a saved web page/.test(said),said);assert(/Not changed for C02:20:21:22: a newer copy/.test(said),said);
  await p.screenshot({path:`/tmp/shots/import-done-${w}.png`});const o=await p.locator('#gim-out').boundingBox();assert(o.x>=0&&o.x+o.width<=w,JSON.stringify(o));assert(await fits(p));
  const b=await B(p);assert.equal(b[L].eco,222);assert(Math.abs(b[L].at-(now-3600e3))<3000,String(now-b[L].at));assert.equal(b[L2].eco,77);assert(Math.abs(b[L2].at-now)<30000);
  // a saved page of one astro is added to its galaxy, and an older one later changes nothing
  const A='C03:30:31:32',put=async(n,t)=>{await p.setInputFiles('#gim input',[file('astro.webarchive',arc(astro(A,n,t)))]);await p.getByText('Read 1 of 1 page.').waitFor();return p.innerText('#gim-out')};
  let a=await put('Newer astro',now-3600e3);assert(/the base at C03:30:31:32/.test(a),a);a=await put('Older astro',now-7200e3);assert(/Not changed for C03:30:31:32/.test(a),a);
  const all=await p.evaluate(()=>JSON.stringify(Object.values({...localStorage})));assert(all.includes('Newer astro')&&!all.includes('Older astro'));
  // Blobwatch gets saved pages too, each at its own moment: one older than the base's newest copy still counts there
  const BL='C04:40:41:42',crowd=(n,t)=>arc(base(BL,60,t).replace('</body>','<table><tr><th>Fleet</th><th>Player</th><th>Arrival</th><th>Size</th></tr>'+['Ash','Birch','Cedar'].map(x=>`<tr><td>Raid</td><td>[AA] ${x}</td><td></td><td>${n}</td></tr>`).join('')+'</table></body>'));
  for(const [n,h,want] of [[900000,1,/Base page saved for C04.*Blobwatch: 3 fleets/],[500000,2,/Not changed for C04.*Blobwatch: 3 fleets/]]){await p.setInputFiles('#gim input',[file('blob.webarchive',crowd(n,now-h*3600e3))]);await p.getByText('Read 1 of 1 page.').waitFor();a=(await p.innerText('#gim-out')).replace(/\s+/g,' ');assert(want.test(a),a)}
  const at=await p.evaluate(()=>{const r=GUILD.blobs('Cosmos')['C04:40:41:42'];return r.map(x=>[x.at,x.f[0][2]])});assert.deepEqual(at.map(x=>x[1]).sort(),[500000,900000],JSON.stringify(at));for(const [t,n] of at)assert(Math.abs(t-(now-(n>6e5?1:2)*3600e3))<5000,String(now-t));
  // the text: styles from the file are used, accents survive, nothing in the page runs
  const t=await p.evaluate(async a=>GUILD.savedPage.asCopied(GUILD.savedPage.readArchive(new Uint8Array(a).buffer)),[...arc(base(L,1,now))]);assert(/Base Name\tLocation\nMédée ▼\tC01:10:11:12/.test(t),t);assert(!/Hidden menu/.test(t));assert.equal(await p.evaluate(()=>window.HACK),undefined);assert.equal(await p.locator('iframe[title="Saved page"]').count(),0);
  // one list at a time: Paste help closes the result
  await p.tap('#ph-b');assert(await p.isVisible('#ph')&&!await p.isVisible('#gim-out'));await p.tap('#ph .px');
  // no permission: the box comes back for pasting by hand
  await p.context().clearPermissions();await p.evaluate(()=>{navigator.clipboard.readText=()=>Promise.reject(new Error('no'))});await p.tap('#gim button');await p.getByText('Press and hold the box above').waitFor();assert(await p.isVisible('#gpaste')&&await p.isVisible('#ph-b'));await p.screenshot({path:`/tmp/shots/import-hand-${w}.png`});
  await p.fill('#gpaste','hello');await p.locator('#gpaste').dispatchEvent('paste');await p.locator('#gpp').getByText('couldn’t tell what that page is').waitFor();assert(!await p.isVisible('#gpaste'));
  assert.deepEqual(p.errs,[]);await p.close()}
// someone without the sleep permission: a ticker page is refused, and nothing on the phone's buttons says what it was
{const p=await open({viewport:{width:390,height:800},hasTouch:true,isMobile:true}),T='<!DOCTYPE html><html><body><p>[AA] One vs. [BB] Two losses: 1,000 / 2,000</p><p>[AA] One vs. [CC] Three losses: 3,000 / 2,000</p></body></html>';
  const put=async()=>{await p.setInputFiles('#gim input',[file('page.webarchive',arc(T))]);await p.getByText(/Read \d of 1 page\./).waitFor();return p.innerText('#gim-out')};
  let a=await put();assert(/Read 1 of 1/.test(a),a);
  const nav=p.waitForNavigation();await p.selectOption('#pvw-r',{label:'Sample pilot (member)'});await nav;await p.waitForSelector('#acct-b');assert.equal(await p.evaluate(()=>GUILD.can('sleep')),false);
  a=await put();assert(/Read 0 of 1/.test(a),a);assert(!/sleep|ticker/i.test(await p.innerText('body')),a);assert.deepEqual(p.errs,[]);await p.close();console.log(a)}
console.log('phone import passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1500));process.exit(1)});
