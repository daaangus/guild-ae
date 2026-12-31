// The top bar at many widths, in a preview folder served on port 8200: Home, Scout, Plan and Execute always in it, server buttons in the middle, paste box and account button at the right, nothing overlapping.
//   node build/preview.js <folder>, serve it on 8200, then node test/bar.js <chrome>
const {chromium}=require('playwright-core'),assert=require('assert');
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),p=await br.newPage({viewport:{width:1440,height:800}});
await p.goto('http://localhost:8200/');await p.locator('.names-row input').fill('Orion');await p.click('#gname [type=submit]');await p.click('#gtech [type=button]');await p.waitForSelector('#acct-b');
for(const timer of [false,true])for(const w of [320,360,390,430,700,701,768,820,900,961,1024,1100,1179,1180,1280,1440,1920]){
  await p.setViewportSize({width:w,height:800});
  for(const h of ['home','events','target-finder','tech-reader','player-profiles','time-zones','invasion','scouts']){
    await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(25);
    const r=await p.evaluate(timer=>{
      if(timer)for(const b of document.querySelectorAll('#srvbar button')){let s=b.querySelector('b.soon');if(!s){s=document.createElement('b');s.className='soon';b.append(s)}s.textContent='15:27:43'}
      const q=i=>{const e=document.querySelector(i),r=e&&e.getBoundingClientRect();return r&&r.width?[r.left,r.right,r.top,r.bottom]:null};
      return {low:[...document.querySelectorAll('#modes button')].filter(b=>{const r=b.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2,h=document.elementFromPoint(x,y);return !r.width||r.left<0||r.right>innerWidth||r.bottom>document.querySelector('.appbar').getBoundingClientRect().bottom||!b.contains(h)}).length,bar:q('.appbar'),modes:q('#modes'),srv:q('#srvbar>div:not([hidden]):not(:empty)'),paste:q('#gpaste'),acct:q('#acct-b'),wide:document.documentElement.scrollWidth}},timer);
    const at=`${h} at ${w}${timer?' with timers':''}: ${JSON.stringify(r)}`,left=w>700?r.modes[1]:0;
    assert(!r.low&&r.modes,'Home, Scout, Plan and Execute not all in the top bar '+at);
    assert(r.wide<=w,'sideways '+at);assert(w-r.acct[1]<=(w>1600?(w-1600)/2+20:20)&&r.acct[1]<=w,'corner '+at);
    assert(r.paste[1]<=r.acct[0]&&r.acct[0]-r.paste[1]<24&&r.paste[1]-r.paste[0]>=70,'paste box '+at);
    if(r.srv){assert(r.srv[0]>=left&&r.srv[1]<=r.paste[0],'overlap '+at);if(w>=1180)assert(Math.abs((r.srv[0]+r.srv[1])/2-w/2)<2,'not centered '+at)}
  }
  if(!timer&&[390,768,1024,1440].includes(w)){await p.evaluate(()=>{location.hash='home'});await p.waitForTimeout(150);await p.screenshot({path:`/tmp/shots/bar-${w}.png`,clip:{x:0,y:0,width:w,height:110}})}}
console.log('top bar passed');await br.close()})().catch(e=>{console.error('FAILED',e.message.slice(0,500));process.exit(1)});
