// A release never mixes old and new files: a browser that still keeps the old ones, as GitHub Pages lets it for ten minutes, gets only new ones.
//   node test/fresh.js <chrome>    (test/fake-server.js must be running; user 3 is a member)
const {chromium}=require('playwright-core'),assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),{execFileSync}=require('child_process'),stamp=require('../build/stamp.js'),root=path.join(__dirname,'..');
assert.deepEqual(stamp(root,'check'),[],'run node build/stamp.js');
const u='00000000-0000-0000-0000-000000000003',b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fresh-')),FILES=['js/store.js','js/notes.js','js/open.js','js/tools/16.js','js/tools/03.js'];
// two releases that differ in a few files, each of which says which one it is from
const make=(name,on)=>{const d=path.join(tmp,name+on);for(const f of ['index.html','tools.html','js','css','img','vendor','manifest.webmanifest','sw.js'])fs.cpSync(path.join(root,f),path.join(d,f),{recursive:true});for(const f of FILES)fs.appendFileSync(path.join(d,f),`\n;(window.FROM=window.FROM||{})[${JSON.stringify(f)}]=${JSON.stringify(name)};`);const t=path.join(d,'tools.html');fs.writeFileSync(t,fs.readFileSync(t,'utf8').replace('<title>',`<meta name="from" content="${name}"><title>`));stamp(d,on?'':'off');return d};
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css'};let dir,hits=[],broken=false;
const srv=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname,f=path.join(dir,p);
  if(p!=='/js/config.js'&&!/^\/(rest|auth|functions)\//.test(p)&&fs.existsSync(f)&&fs.statSync(f).isFile()){if(broken&&q.headers['sec-fetch-dest']==='empty')return r.destroy();hits.push(p);r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'max-age=600'});return r.end(fs.readFileSync(f))}
  const x=http.request({port:8123,path:q.url,method:q.method,headers:q.headers},y=>{r.writeHead(y.statusCode,y.headers);y.pipe(r)});q.pipe(x);x.on('error',()=>r.destroy())}).listen(8124);
(async()=>{const br=await chromium.launch({executablePath:process.argv[2],args:['--no-sandbox']}),URL_='http://localhost:8124/tools.html';
const visit=async(on,again,was=on)=>{const A=make('old',was),B=make('new',on),c=await br.newContext(),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));dir=A;
  const exp=Math.floor(Date.now()/1e3)+9e6,s={access_token:[b({alg:'HS256',typ:'JWT'}),b({sub:u,exp}),'x'].join('.'),refresh_token:'r',expires_at:exp,expires_in:9e6,token_type:'bearer',user:{id:u}};await c.addInitScript(v=>{if(location.host)localStorage.setItem('sb-localhost-auth-token',v)},JSON.stringify(s));
  const up=async()=>{await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b')||document.getElementById('gname')||document.getElementById('gtech'));if(await p.locator('#gname').count()){await p.locator('#gname input').first().fill('Orion');await p.click('#gname [type=submit]')}await p.waitForFunction(()=>document.getElementById('gtech')||!document.getElementById('gload'));if(await p.locator('#gtech').count())await p.click('#gtech [type=button]');await p.waitForFunction(()=>!document.getElementById('gload')&&document.getElementById('acct-b'))};
  const from=()=>p.evaluate(()=>({...window.FROM,page:document.querySelector('[name=from]').content}));
  await p.goto(URL_);await up();assert(Object.values(await from()).every(x=>x==='old'));
  // a member without the sleep permission still doesn't load those scripts
  assert(!('js/tools/03.js' in await from()));
  dir=B;hits=[];await again(p);await p.waitForTimeout(300);await up();const r=await from();await p.waitForTimeout(500);const n=hits.filter(h=>h==='/tools.html').length;assert.deepEqual(errs,[]);await c.close();return{r,n}};
const link=p=>p.goto('about:blank').then(()=>p.goto(URL_)),reload=p=>p.reload(),all=r=>[...new Set(Object.values(r))].sort().join();
// without the stamps this is what went wrong, so the test really sees it
assert.equal(all((await visit(false,reload)).r),'new,old');
for(const [name,f] of [['reload',reload],['link',link]]){const {r,n}=await visit(true,f);assert.equal(all(r),'new',name+' '+JSON.stringify(r));assert(n<=3,'loads over and over: '+n);console.log('ok ',name,'page asked for',n,'times')}
// the first release with stamps, for someone who still keeps the page from before them
for(const [name,f] of [['reload',reload],['link',link]]){const {r,n}=await visit(true,f,false);assert.equal(all(r),'new',name+' '+JSON.stringify(r));assert(n<=3);console.log('ok  from a page without stamps,',name)}
// when the check can't be made, the page still opens
broken=true;const {r}=await visit(true,link);assert.equal(all(r),'old');console.log('ok  no answer to the check');
console.log('fresh passed');await br.close()})().catch(e=>{console.error('FAILED',e.stack.slice(0,1200));process.exitCode=1}).finally(()=>{fs.rmSync(tmp,{recursive:true,force:true});process.exit()});
