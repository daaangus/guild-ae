// Stands in for Supabase: runs each request in the local test database as the signed-in person.
const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg'};
const q=(uid,sql)=>execFileSync('psql',['-qAtX','-d','guild','-v','ON_ERROR_STOP=1'],{input:`set role authenticated; set request.uid='${uid}'; ${sql};`,stdio:'pipe',maxBuffer:1e9}).toString().trim();
http.createServer((req,res)=>{let body='';req.on('data',d=>body+=d).on('end',()=>{
  const p=new URL(req.url,'http://x').pathname,send=(c,t,b)=>{res.writeHead(c,{'content-type':t});res.end(b)},J='application/json';
  let uid='';try{uid=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url')).sub}catch(e){}
  if(!/^[0-9a-f-]*$/.test(uid))return send(400,J,'{}');
  try{
    if(p==='/rest/v1/members')return send(200,J,q(uid,"select coalesce(json_agg(m),'[]') from (select user_id,name,role,created_at from members) m"));
    if(p==='/rest/v1/rpc/set_role'){const b=JSON.parse(body);if(!/^[0-9a-f-]+$/.test(b.target)||!/^\w+$/.test(b.new_role))return send(400,J,'{}');q(uid,`select set_role('${b.target}','${b.new_role}')`);return send(204,J)}
    const t=(p.match(/^\/rest\/v1\/(records|private_records)$/)||[])[1];
    if(t){
      if(fs.existsSync('/tmp/guild-offline'))return send(503,J,'{"message":"down"}');
      const P=new URL(req.url,'http://x').searchParams,s=v=>"'"+String(v).replace(/'/g,"''")+"'",W=[],n=/^[a-z_]+$/;let tail='';
      for(const[k,v]of P){if(['select','order','limit','offset','on_conflict','columns'].includes(k))continue;const m=v.match(/^(eq|gte)\.([\s\S]*)$/);if(!m||!n.test(k))throw{stderr:'bad filter '+k};W.push(`${k} ${m[1]==='eq'?'=':'>='} ${s(m[2])}`)}
      const where=W.length?' where '+W.join(' and '):'',cols=P.get('select')||'*';if(!/^[a-z_,*]+$/.test(cols))throw{stderr:'bad columns'};
      if(P.get('order'))tail+=' order by '+P.get('order').split(',').map(o=>o.split('.')[0]).join(',');if(P.get('limit'))tail+=' limit '+(+P.get('limit'));if(P.get('offset'))tail+=' offset '+(+P.get('offset'));
      const back=req.headers.prefer&&req.headers.prefer.includes('return=representation'),list=x=>`select coalesce(json_agg(x),'[]') from (${x}) x`,ret=q0=>back?`with x as (${q0} returning ${cols}) select coalesce(json_agg(x),'[]') from x`:q0;
      if(req.method==='GET')return send(200,J,q(uid,list(`select ${cols} from ${t}${where}${tail}`)));
      if(req.method==='DELETE'){q(uid,`delete from ${t}${where}`);return send(204,J)}
      const b=JSON.parse(body),L=Array.isArray(b)?b:[b],keys=Object.keys(L[0]);if(!keys.every(k=>n.test(k)))throw{stderr:'bad column'};
      const rec=`json_populate_recordset(null::${t}, ${s(JSON.stringify(L))})`;
      if(req.method==='PATCH')return send(200,J,q(uid,ret(`update ${t} set ${keys.map(k=>`${k}=(select ${k} from ${rec})`).join(',')}${where}`))||'[]');
      const c=P.get('on_conflict');if(c&&!/^[a-z_,]+$/.test(c))throw{stderr:'bad'};
      return send(201,J,q(uid,ret(`insert into ${t}(${keys}) select ${keys} from ${rec}`+(c?` on conflict (${c}) do ${/ignore/.test(req.headers.prefer)?'nothing':'update set '+keys.map(k=>k+'=excluded.'+k)}`:'')))||'[]')}
  }catch(e){return send(400,J,JSON.stringify({message:String(e.stderr).split('\n')[0].replace(/^ERROR: */,'')}))}
  if(p==='/js/config.js')return send(200,types['.js'],"window.GUILD={url:location.origin,key:'test'}");
  const f=path.join(root,p==='/'?'index.html':path.normalize(p));
  fs.readFile(f,(e,d)=>e?send(404,'text/plain','no'):send(200,types[path.extname(f)]||'text/plain',d))})}).listen(8123);
