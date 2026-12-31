// Target finder: no saved pastes panel, and the slim Your range panel on top of all three tabs, at four widths.
//   node build/preview.js <folder>, serve it on 8200, then node test/range.js <chrome> [screenshot folder]
const {chromium}=require('playwright-core'),assert=require('assert');(async()=>{const b=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']});
for(const w of [1280,800,390,320]){const p=await b.newPage({viewport:{width:w,height:850}});const er=[];p.on('pageerror',e=>er.push(e.message));
await p.goto('http://localhost:8200/');await p.waitForFunction(()=>!document.getElementById('gload')&&window.AEMODE);await p.waitForTimeout(400);
await p.evaluate(()=>AEMODE.go(AEMODE.byId('targets')||AEMODE.byId('tf')));await p.waitForTimeout(400);
const t=s=>p.locator(s).innerText(),ok=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
assert.equal(await p.locator('#tf-saved').count(),0);assert.equal(await p.evaluate(()=>document.querySelector('#tab-tf main').firstElementChild.id),'tf-range');
const closed=(await p.locator('#tf-range').boundingBox()).height;if(process.argv[3])await p.screenshot({path:process.argv[3]+'/'+`closed-${w}.png`});
await p.locator('#tf-range summary').click();const open=(await p.locator('#tf-range').boundingBox()).height;assert(await ok());
if(process.argv[3])await p.screenshot({path:process.argv[3]+'/'+`open-${w}.png`});const c0=await t('#tf-count');
await p.fill('#tf-lvl','48');const c1=await t('#tf-count'),st=await t('#tf-me-st'),rng=await t('#tf-rng');
await p.fill('#tf-lvl','');await p.fill('#tf-skip','TEST');const c2=await t('#tf-count');await p.fill('#tf-skip','');
await p.uncheck('#tf-showf');const c3=await t('#tf-count');await p.check('#tf-showf');await p.uncheck('#tf-showo');const c4=await t('#tf-count');await p.check('#tf-showo');
await p.fill('#tf-me','Nobody');const none=await t('#tf-out'),st2=await t('#tf-me-st');
assert(closed<=50&&open<350);assert.deepEqual([c0,c1,c2,c3],['(15 bases, 5 players)','(6 bases, 2 players)','(9 bases, 3 players)','(5 bases, 5 players)']);assert.equal(rng,'(above level 32.00)');assert(st.includes('72.00'));assert(none.includes('at the top of the page'));
for(const [i,n] of [[1,'map'],[2,'threats']]){await p.getByText(['Target list','Target map','Threats'][i],{exact:true}).first().click();await p.waitForTimeout(200);await p.waitForTimeout(200);assert(await p.locator('#tf-range').isVisible());assert(await ok());assert.deepEqual(er,[]);if(process.argv[3])await p.screenshot({path:process.argv[3]+'/'+`${n}-${w}.png`});}
}console.log('range passed');await b.close()})().catch(e=>{console.error('FAILED',e.message);process.exit(1)})
