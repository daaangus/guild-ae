// Boxes on the Invasion report for repair costs and trade route income typed by hand, in place of reading them from a credits page screenshot.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b) => { const t = read(f), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.replace(a, () => b)); };
  const cut = (f, a, z, b = '') => { const t = read(f), i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('changed in ' + f + ': ' + a.slice(0, 80)); files.set(f, t.slice(0, i) + b + t.slice(j)); };
  const I = 'js/tools/07.js', H = 'tools.html';
  // the credits page screenshots go
  cut(H, '<div id="inv-drop2"', '</div>\n</div>\n</div>\n<main class="wrap">');
  swap(I, '$("clearQ2").hidden=!pending2.length;$("clearQ2").disabled=busy2;$("read2").disabled=busy2||!pending2.length;$("queue2").textContent=pending2.length?`${pending2.length} screenshot${pending2.length==1?"":"s"} ready`:"";', '');
  swap(I, '$("clearQ2").onclick=()=>dropQ2(2,null);', '');
  swap(I, 'pending2=[];$("thumbs").innerHTML="";$("thumbs2").innerHTML="";', '$("thumbs").innerHTML="";');
  cut(I, 'const drop2=$("drop2")', '$("unfold").onclick');
  swap(I, 'for(const b of["read","read2"])$(b).addEventListener("click",()=>setFold2(true));', '$("read").addEventListener("click",()=>setFold2(true));');
  swap(I, 'let pending=[],pending2=[];let busy2=false;', 'let pending=[];');
  swap(I, 'x.disabled=q==1?busy:busy2;', 'x.disabled=busy;');
  swap(I, 'const box=$(q==1?"thumbs":"thumbs2");box.innerHTML="";for(const it of q==1?pending:pending2)', 'const box=$("thumbs");box.innerHTML="";for(const it of pending)');
  swap(I, 'for(const it of q==1?pending:pending2){if(id==null', 'for(const it of pending){if(id==null');
  swap(I, 'if(q==1)pending=keep;else pending2=keep;', 'pending=keep;');
  swap(I, '(q==1?pending:pending2).map', 'pending.map');
  swap(I, '$(q==1?"msg":"msg2")', '$("msg")');
  // the boxes: one card each, above the battles
  const card = (k, title, about, eg) => `<section class="card"><h2>${title}</h2><p class="muted" style="margin:-8px 0 10px">${about}</p><form class="xadd" data-xadd="${k}" novalidate><div><label for="inv-${k}Amt">Credits</label><input id="inv-${k}Amt" inputmode="numeric" autocomplete="off" placeholder="0" aria-describedby="inv-${k}Msg"></div><div><label for="inv-${k}Note">Note (optional)</label><input id="inv-${k}Note" autocomplete="off" placeholder="${eg}"></div><button type="submit" aria-label="Add ${title.toLowerCase()}">Add</button></form><p id="inv-${k}Msg" class="xmsg" role="status"></p><div id="inv-${k}List"></div></section>`;
  swap(H, '<section class="card" style="margin-top:16px"><h2>Battles</h2>', `<div class="grid2" style="margin-top:16px">
${card('repair', 'Repair costs', 'Lowers your profit.', 'What was repaired')}
${card('tr', 'Trade route income', 'Raises your profit.', 'e.g. A12 to B34')}
</div>
<section class="card" style="margin-top:16px"><h2>Battles</h2>`);
  swap(H, '<div class="grid2" style="margin-top:16px">\n<section class="card"><h2>Repair costs</h2><div id="inv-repTotal"></div></section>\n</div>\n', '');
  swap(H, '<section class="card"><h2>Trade routes and other income</h2>', '<section class="card"><h2>Other income</h2>');
  swap(H, '<button id="inv-addTR">Add trade route</button>', '');
  swap(H, '\n<section class="card"><h2>Repair costs</h2><div id="inv-repairs"></div><button id="inv-addRep" style="margin-top:8px">Add repair cost</button></section>', '');
  swap(I, '$("addTR").onclick=()=>{S.extras.push({id:uid(),kind:"tr",name:"",amount:""});render2()};$("addRep").onclick=()=>{S.extras.push({id:uid(),kind:"repair",name:"",amount:""});render2()};', '');
  swap(I, 'S.extras.push({id:uid(),kind:"other",name:"",amount:""})', 'S.extras.push({id:uid(),kind:"other",name:"",amount:"",srv:GUILD.server()})');
  // an amount belongs to the server picked when it was typed; one from before that counts on both, as it did
  swap(I, 'const invSrv=()=>', 'let xEdit=false;const exOn=x=>!x.srv||!invSrv()||x.srv===invSrv();const invSrv=()=>');
  swap(I, 'const tr=S.extras.filter(x=>x.kind==="tr"&&', 'const ex=S.extras.filter(exOn);const tr=ex.filter(x=>x.kind==="tr"&&');
  swap(I, 'const rep=S.extras.filter(', 'const rep=ex.filter(');
  swap(I, 'const oth=S.extras.filter(', 'const oth=ex.filter(');
  // the copied summary counted the battles of both servers; it now matches the screen
  swap(I, '$("copy").onclick=async()=>{const t=totals2();', '$("copy").onclick=async()=>{const t=withSrv2(totals2);');
  cut(I, 'const inc=S.extras.filter(x=>x.kind!=="repair")', 'const lk=[...new Set(S.reports.map(locKey))];',
    `const xlist=(id,k,none)=>{const L=S.extras.filter(x=>x.kind===k&&exOn(x)),b=$(id),ids=L.map(x=>x.id).join();if(xEdit&&b.dataset.ids===ids)return;b.dataset.ids=ids;b.innerHTML=L.length?L.map(xrow).join(""):none};xlist("extras","other",'<p class="muted">Anything else you earned.</p>');xlist("repairList","repair","");xlist("trList","tr","");`);
  swap(I, 'data-k="amount" inputmode="numeric" value="${esc(x.amount)}"', 'data-k="amount" inputmode="numeric" value="${num(x.amount)?fmt(num(x.amount)):esc(x.amount)}"');
  swap(I, 'if(x){x[el.dataset.k]=el.value;render2()}', 'if(x){if(el.dataset.k==="amount"){const n=credits(el.value);if(n==null){el.value=num(x.amount)?fmt(num(x.amount)):"";return}x.amount=n;el.value=fmt(n)}else x.name=el.value;xEdit=true;try{render2()}finally{xEdit=false}}');
  swap(I, '$("addOther").onclick', `const credits=v=>{let s=String(v||"").replace(/credits?|cr\\b/ig,"").replace(/[\\s,'’+-]/g,"");if(/^\\d{1,3}(\\.\\d{3})+$/.test(s))s=s.replace(/\\./g,"");return/^\\d+(\\.\\d+)?$/.test(s)&&+s>0?Math.round(+s):null};for(const f of document.querySelectorAll("#tab-inv form[data-xadd]"))f.addEventListener("submit",e=>{e.preventDefault();const k=f.dataset.xadd,a=$(k+"Amt"),t=$(k+"Note"),n=credits(a.value);if(n==null){$(k+"Msg").textContent="Type the credits as a number, like 12,500.";a.focus();return}S.extras.push({id:uid(),kind:k,name:t.value.trim(),amount:n,srv:GUILD.server()});a.value=t.value="";$(k+"Msg").textContent="";render2();a.focus()});$("addOther").onclick`);
  swap(H, '<link rel="stylesheet" href="css/history.css">', '<link rel="stylesheet" href="css/history.css">\n<link rel="stylesheet" href="css/costs.css">');
  for (const [f, s] of files) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
