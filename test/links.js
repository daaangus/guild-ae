// Links to the game share one separate window on a computer, and work as before on a phone. The game is stood in for, so nothing is sent to it.
//   node build/preview.js <folder>, serve it on 8200, then node test/links.js <chrome> [address of the preview]
const {chromium}=require('playwright-core'),assert=require('assert'),at=process.argv[3]||'http://localhost:8200/';
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
const start=async o=>{const c=await br.newContext(o);await c.route(/astroempires\.com|aebits\.win/,r=>r.fulfill({contentType:'text/html',body:'<title>game</title>game'}));const p=await c.newPage();p.on('pageerror',e=>{throw e});await p.goto(at);
  await p.locator('.names-row input').fill('Sample Lyra');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await p.waitForSelector('#acct-b');
  await p.evaluate(()=>{location.hash='target-finder'});await p.waitForTimeout(300);
  await p.evaluate(()=>{const d=document.createElement('div');d.id='t-l';d.style.cssText='position:fixed;left:0;bottom:0;z-index:9999;background:#fff';d.innerHTML=['A10:10:10:10','C20:20:20:20'].map((l,i)=>`<a id="t${i}" target="_blank" rel="noopener" href="https://${i?'cosmos':'altair'}.astroempires.com/map.aspx?loc=${l}">${l}</a> `).join('')+'<svg width="20" height="20"><a id="t2" target="_blank" href="https://cosmos.astroempires.com/map.aspx?loc=C30"><rect width="20" height="20"/></a></svg><a id="t3" target="_blank" rel="noopener" href="https://aebits.win/en/x">other site</a>';document.body.append(d)});
  return {c,p,urls:()=>c.pages().slice(1).map(x=>decodeURIComponent(x.url().split('/').pop()).replace('map.aspx?loc=','')),wait:()=>p.waitForTimeout(400)}};
let {c,p,urls,wait}=await start({viewport:{width:1300,height:800}});
await p.click('#t0');await wait();assert.deepEqual(urls(),['A10:10:10:10']);
await p.click('#t1');await wait();assert.deepEqual(urls(),['C20:20:20:20'],'reused');
await p.click('#t2 rect');await wait();assert.deepEqual(urls(),['C30'],'map dots');
// real links and the button that opens a player's bases, wherever the page draws them
let real=0,button=0;for(const h of ['home','events','target-finder','tech-reader','player-profiles','scouts','jump-gates']){await p.evaluate(h=>{location.hash=h},h);await wait();const all=p.getByText('Expand all players');if(await all.isVisible().catch(()=>0)){await all.click();await wait()}
  const l=p.locator('a[target="_blank"][href*="astroempires.com"]:visible:not([id^=t])');if(await l.count()){const u=await l.first().getAttribute('href');await l.first().click();await wait();assert.deepEqual(c.pages().slice(1).map(x=>x.url()),[new URL(u).href],h);real++;console.log('  link on',h)}
  const b=p.locator('button[data-tabs]:visible');if(await b.count()){await b.first().click();await wait();assert.equal(urls().length,1);button++;console.log('  button on',h,urls())}}
assert(real&&button,'no real link or button was tried');
await p.click('#t0',{modifiers:['Control']});await wait();assert.equal(urls().length,2,'ctrl opens a new tab');await c.pages()[2].close();
await p.click('#t0',{button:'middle'});await wait();assert.equal(urls().length,2,'middle click opens a new tab');await c.pages()[2].close();
await p.click('#t3');await wait();assert.equal(urls().length,2,'other sites open a new tab');assert.equal(await c.pages()[2].evaluate(()=>window.opener),null);await c.pages()[2].close();
await c.pages()[1].close();await p.click('#t0');await wait();assert.deepEqual(urls(),['A10:10:10:10'],'opens again after closing');
await p.reload();await p.waitForTimeout(500);await p.evaluate(()=>openGame('https://cosmos.astroempires.com/map.aspx?loc=C99'));await wait();assert.deepEqual(urls(),['C99'],'found again after a reload');
await c.close();
({c,p,urls,wait}=await start({viewport:{width:390,height:800},isMobile:true,hasTouch:true}));
await p.tap('#t0');await wait();await p.tap('#t1');await wait();assert.equal(urls().length,2,'phones open tabs as before');
console.log('game window passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,600));process.exit(1)});
