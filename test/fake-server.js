// Stands in for Supabase: runs each request in the local test database as the signed-in person.
const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const root=path.join(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json'};
const q=(uid,sql)=>execFileSync('psql',['-qAtX','-d','guild','-v','ON_ERROR_STOP=1'],{input:`set role authenticated; set request.uid='${uid}'; ${sql};`,stdio:'pipe',maxBuffer:1e9}).toString().trim();
// the sign-in service, as it answers with "Confirm email" off (or on, while /tmp/guild-confirm exists)
const E=v=>"'"+String(v).replace(/'/g,"''")+"'",root1=sql=>execFileSync('psql',['-qAtX','-d','guild','-v','ON_ERROR_STOP=1'],{input:sql,stdio:'pipe'}).toString().trim(),b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
function auth(p,req,body,uid,send){
  const J='application/json',no=(c,code)=>send(c,J,JSON.stringify({code,error_code:code,message:code})),b=body?JSON.parse(body):{};
  const user=id=>JSON.parse(root1(`select json_build_object('id',id,'aud','authenticated','email',email,'user_metadata',raw_user_meta_data,'app_metadata',raw_app_meta_data) from auth.users where id=${E(id)}`));
  const session=id=>{root1(`insert into auth.sessions(user_id) values(${E(id)})`);const exp=Math.floor(Date.now()/1e3)+3600;return send(200,J,JSON.stringify({access_token:[b64({alg:'HS256',typ:'JWT'}),b64({sub:id,exp}),'x'].join('.'),refresh_token:'r',expires_in:3600,expires_at:exp,token_type:'bearer',user:user(id)}))};
  if(p==='signup'){
    if(root1(`select 1 from auth.users where email=lower(${E(b.email)})`))return no(422,'user_already_exists');
    let id;try{id=root1(`with u as (insert into auth.users(email,encrypted_password,raw_user_meta_data,raw_app_meta_data) values(lower(${E(b.email)}),extensions.crypt(${E(b.password)},extensions.gen_salt('bf')),${E(JSON.stringify(b.data||{}))},'{"provider":"email"}') returning id), i as (insert into auth.identities(user_id,provider) select id,'email' from u) select id from u`)}catch(e){return send(500,J,JSON.stringify({code:'unexpected_failure',error_code:'unexpected_failure',message:'Database error saving new user'}))}
    return fs.existsSync('/tmp/guild-confirm')?send(200,J,JSON.stringify(user(id))):session(id)}
  if(p==='token'){const id=root1(`select id from auth.users where email=lower(${E(b.email)}) and encrypted_password<>'' and encrypted_password=extensions.crypt(${E(b.password)},encrypted_password)`);return id?session(id):no(400,'invalid_credentials')}
  if(p==='user'&&req.method==='PUT'){
    if(root1(`select 1 from auth.users where id=${E(uid)} and encrypted_password=extensions.crypt(${E(b.password)},encrypted_password)`))return no(422,'same_password');
    root1(`update auth.users set encrypted_password=extensions.crypt(${E(b.password)},extensions.gen_salt('bf')),raw_user_meta_data=raw_user_meta_data||${E(JSON.stringify(b.data||{}))} where id=${E(uid)}`);return send(200,J,JSON.stringify(user(uid)))}
  if(p==='logout')return send(204,J);
  return no(404,'not_found')}
http.createServer((req,res)=>{let body='';req.on('data',d=>body+=d).on('end',()=>{
  const p=new URL(req.url,'http://x').pathname,send=(c,t,b)=>{res.writeHead(c,{'content-type':t});res.end(b)},J='application/json';
  let uid='';try{uid=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url')).sub}catch(e){}
  if(!/^[0-9a-f-]*$/.test(uid))return send(400,J,'{}');
  try{
    if(p==='/rest/v1/members')return send(200,J,q(uid,"select coalesce(json_agg(m),'[]') from (select * from members) m"));
    if(/^\/rest\/v1\/rpc\/(alert_key|save_device|save_alerts|test_alert)$/.test(p)){const b=body?JSON.parse(body):{};if(fs.existsSync('/tmp/guild-offline'))return send(503,J,'{"message":"down"}');return send(200,J,JSON.stringify(q(uid,`select public.${p.slice(13)}(${Object.entries(b).map(([k,v])=>k+'=>'+E(typeof v==='object'?JSON.stringify(v):v))})`)))}
    if(p==='/rest/v1/rpc/reset_password'){const b=JSON.parse(body);if(!/^[0-9a-f-]+$/.test(b.target))return send(400,J,'{}');return send(200,J,JSON.stringify(q(uid,`select reset_password('${b.target}')`)))}
    if(/^\/rest\/v1\/rpc\/(save_group|drop_group|set_group|save_category|drop_category)$/.test(p)){const b=JSON.parse(body),l=v=>v===null?'null':Array.isArray(v)?'array['+v.map(E)+']::text[]':typeof v==='boolean'?v:E(v);if(!Object.keys(b).every(k=>/^[a-z_]+$/.test(k)))return send(400,J,'{}');return send(200,J,JSON.stringify(q(uid,`select ${p.slice(13)}(${Object.entries(b).map(([k,v])=>k+'=>'+l(v))})`)))}
    if(p==='/rest/v1/rpc/sleep_categories')return send(200,J,q(uid,'select to_json(sleep_categories())'));
    if(p==='/rest/v1/rpc/order_categories'){const l=JSON.parse(body).ids;if(!l.every(x=>/^[\w-]+$/.test(x)))return send(400,J,'{}');q(uid,`select order_categories('{${l.join()}}')`);return send(204,J)}
    if(p.startsWith('/auth/v1/'))return auth(p.slice(9),req,body,uid,send);
    if(p==='/rest/v1/rpc/set_role'){const b=JSON.parse(body);if(!/^[0-9a-f-]+$/.test(b.target)||!/^\w+$/.test(b.new_role))return send(400,J,'{}');q(uid,`select set_role('${b.target}','${b.new_role}')`);return send(204,J)}
    const t=(p.match(/^\/rest\/v1\/(records|private_records|groups|group_members|categories|alert_devices|alerts)$/)||[])[1];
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
