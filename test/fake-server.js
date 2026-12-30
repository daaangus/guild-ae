// Stands in for Supabase: runs each request in the local test database as the signed-in person.
const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const q=(uid,sql)=>execFileSync('psql',['-qAtX','-d','guild','-v','ON_ERROR_STOP=1','-c',`set role authenticated; set request.uid='${uid}'; ${sql}`],{stdio:'pipe'}).toString().trim();
http.createServer((req,res)=>{let body='';req.on('data',d=>body+=d).on('end',()=>{
  const p=new URL(req.url,'http://x').pathname,send=(c,t,b)=>{res.writeHead(c,{'content-type':t});res.end(b)},J='application/json';
  let uid='';try{uid=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url')).sub}catch(e){}
  if(!/^[0-9a-f-]*$/.test(uid))return send(400,J,'{}');
  try{
    if(p==='/rest/v1/members')return send(200,J,q(uid,"select coalesce(json_agg(m),'[]') from (select user_id,name,role,created_at from members) m"));
    if(p==='/rest/v1/rpc/set_role'){const b=JSON.parse(body);if(!/^[0-9a-f-]+$/.test(b.target)||!/^\w+$/.test(b.new_role))return send(400,J,'{}');q(uid,`select set_role('${b.target}','${b.new_role}')`);return send(204,J)}
  }catch(e){return send(400,J,JSON.stringify({message:String(e.stderr).split('\n')[0].replace(/^ERROR: */,'')}))}
  if(p==='/js/config.js')return send(200,types['.js'],"window.GUILD={url:location.origin,key:'test'}");
  const f=path.join(root,p==='/'?'index.html':path.normalize(p));
  fs.readFile(f,(e,d)=>e?send(404,'text/plain','no'):send(200,types[path.extname(f)]||'text/plain',d))})}).listen(8123);
