// Fleets on the move (the game's Empire > Reports > Galaxy page) in every list that shows fleets: the Target finder, the attack planner, player details and the
// right-click copy. js/store.js (movingWith) puts them in the same rows as a galaxy's other fleets, with when they land in r[6] and when they were seen in r[7].
// build.js runs this on the files it just wrote, after moving-fleets.js. It stops with an error if the source page changed too much. test/moving-all.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => { const f = path.join(root, 'js/tools', name); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(f, t); };
  edit('10.js', [
    // rows are put together once per redraw. FC is dropped as soon as the page has done what it was doing
    ['function fleetAt(loc){const G=S.gals[loc.slice(0,3)]||{},gat=G.f?G.f.at:0,b=S.bi&&S.bi[loc];let L=(G.f?G.f.l:[]).filter(r=>r[0]===loc).map(r=>({name:r[1],pl:r[2],size:+r[3]||0,rec:!!r[5],mv:!!r[4],at:gat}));if(b&&b.at>gat&&b.fl&&b.fl.length)L=b.fl.map(',
      'let FC=null;function flOf(g){if(!FC){FC=new Map;setTimeout(()=>{FC=null},0)}let r=FC.get(g);if(!r){const G=S.gals[g];r=GUILD.movingWith(g,G&&G.f?G.f.l:[],G&&G.f?+G.f.at||0:0,l=>{const b=S.bi&&S.bi[l];return b&&b.src==="text"?+b.at||0:0});FC.set(g,r)}return r}function galsAll(){const a=Object.keys(S.gals),n=Object.keys(ALL.servers).find(k=>ALL.servers[k]===S);return[...new Set([...a,...GUILD.movingGals(n)])]}'
      + 'function mvCell(A){const M=A.L.filter(x=>x.mv);if(!M.length)return"";const la=M.map(x=>x.la).filter(Boolean).sort((a,b)=>a-b)[0];return`<small class="mvs">${M.length===A.n?"":fmt(M.reduce((s,x)=>s+x.size,0))+" of it "}moving${la?", "+(M.length>1?"first ":"")+"lands "+esc(GUILD.when(la)):""}</small>`}'
      + 'function fleetAt(loc){const G=S.gals[loc.slice(0,3)]||{},gat=G.f?G.f.at:0,b=S.bi&&S.bi[loc];let L=flOf(loc.slice(0,3)).filter(r=>r[0]===loc).map(r=>({name:r[1],pl:r[2],size:+r[3]||0,rec:!!r[5],mv:!!r[4],la:r[6]||0,at:r[7]||gat}));const on=b?L.filter(x=>x.la>b.at):[];if(b&&b.at>gat&&b.fl&&b.fl.length)L=b.fl.map('],
    ['size:+r[2]||0,rec:false,bp:1,at:b.at}));else if(b&&b.at>gat&&b.fl&&!b.fl.length&&b.src==="text")L=[];', 'size:+r[2]||0,rec:false,bp:1,at:b.at})).concat(on);else if(b&&b.at>gat&&b.fl&&!b.fl.length&&b.src==="text")L=on;'],
    // a fleet page is about the fleet that is there, or about the one on its way, never both
    ['const k=keyOf(f.player),mine=L.filter(x=>keyOf(x.pl)===k);if(mine.length===1)', 'const k=keyOf(f.player),go=!!coord(f.dest),mine=L.filter(x=>keyOf(x.pl)===k&&!(x.la&&x.mv!==go));if(mine.length===1)'],
    ['${x.rec?"recorded ":""}${fmt(x.size)}${x.u&&x.u.length?" = "+x.u.map(u=>u[0]+" "+fmt(u[1])).join(", "):""}`', '${x.rec?"recorded ":""}${fmt(x.size)}${x.u&&x.u.length?" = "+x.u.map(u=>u[0]+" "+fmt(u[1])).join(", "):""}${x.mv||x.la?", "+GUILD.mvText(x.mv,x.la):""}`'],
    // the target list, the fleets without a base, and the table under the map
    ['const allf=new Map;if(G.f)for(const r of G.f.l)', 'FC=null;const allf=new Map;for(const r of flOf(g))'],
    ['fl=new Map;if(G.f)for(const r of G.f.l){const[loc,name,owner,size,mv,rec]=r;', 'fl=new Map;for(const r of flOf(g)){const[loc,name,owner,size,mv,rec,la]=r;'],
    ['loose.push({loc,name,owner,size,mv,rec})', 'loose.push({loc,name,owner,size,mv,rec,la})'],
    ['box.innerHTML=!G||!G.f?', 'box.innerHTML=!loose.length&&(!G||!G.f)?'],
    ['${x.mv?"<small>On the way</small>":""}', '${x.mv||x.la?`<small class="mvs">${esc(GUILD.mvText(x.mv,x.la))}</small>`:""}'],
    ['"\\n"+A.tip)}">${fmt(A.sum)}</span>`;rows.push(', '"\\n"+A.tip)}">${fmt(A.sum)}</span>${mvCell(A)}`;rows.push('],
    ['"\\n"+A.tip)}">${fmt(A.sum)}</span>`:\'<span class="note">None seen</span>\'}</td>`};', '"\\n"+A.tip)}">${fmt(A.sum)}</span>${mvCell(A)}`:\'<span class="note">None seen</span>\'}</td>`};'],
    // Threats and the attack planner: a fleet on its way is a row of its own, next to what the same player already has there
    ['const k=kind+"|"+loc+"|"+keyOf(pl||"");const o=src.get(k);', 'const k=kind+"|"+loc+"|"+keyOf(pl||"")+"|"+(f.lands||"");const o=src.get(k);'],
    ['for(const G of Object.values(S.gals))if(G.f)for(const r of G.f.l)add("galaxy",r[0],r[2],{size:+r[3]||0,moving:!!r[4],at:G.f.at||0});', 'for(const g of galsAll())for(const r of flOf(g))add("galaxy",r[0],r[2],{size:+r[3]||0,moving:!!r[4],lands:r[6]||0,at:r[7]||S.gals[g]&&S.gals[g].f&&S.gals[g].f.at||0});'],
    ['for(const f of Object.values(m))add("fleet page",l,f.player,{size:+f.size||0,u:f.u||[],at:f.at||0});', 'for(const f of Object.values(m)){const k=keyOf(f.player||""),x=coord(f.dest)&&[...src.values()].find(x=>x.loc===l&&x.lands&&keyOf(x.player||"")===k&&x.size===(+f.size||0));if(x)x.u=f.u||[];else add("fleet page",l,f.player,{size:+f.size||0,u:f.u||[],at:f.at||0})}'],
    ['const k=f.loc+"|"+keyOf(f.player||""),o=best.get(k);', 'const k=f.loc+"|"+keyOf(f.player||"")+"|"+(f.lands||""),o=best.get(k);'],
    // player details
    ['for(const r of G.f?G.f.l:[])if(is(r[2]))locs.add(r[0])}', '}for(const g of galsAll())for(const r of flOf(g))if(is(r[2]))locs.add(r[0]);'],
    ['mv:x.mv,t:x.at})', 'mv:x.mv,la:x.la||0,t:x.at})'],
    // right-click copy
    ['return{def:b?b.def:null,fleets:F.map(', 'const M=((o,x)=>{S=x;FC=null;try{return flOf(l.slice(0,3)).filter(r=>r[0]===l&&(r[4]||r[6])&&(!pk||keyOf(r[2])===pk)).map(r=>({player:shown(r[2])||"Unknown player",size:+r[3]||0,mv:!!r[4],la:r[6]||0}))}finally{S=o;FC=null}})(S,X);return{moving:M,def:b?b.def:null,fleets:F.map('],
  ]);
  edit('11.js', [['${q.mv?\'<span class="mv">On the way there</span>\':esc(', '${q.mv||q.la?`<span class="mv">${esc(GUILD.mvText(q.mv,q.la))}</span>`:esc(']]);
  edit('14.js', [['x2.fleets.length>1?f.player:"","Fleet composition"));', 'x2.fleets.length>1?f.player:"","Fleet composition"));if(x2.moving&&x2.moving.length)out.push(line("Copy moving fleets",x2.moving.map(f=>f.player+"\\t"+n0(f.size)+"\\t"+GUILD.mvText(f.mv,f.la)).join("\\n"),x2.moving.length+(x2.moving.length===1?" fleet":" fleets")+" on the way or just landed, with sizes","Moving fleets"));']]);
  // it can only leave for the target once it has landed, and then it can use the jump gate there
  const wait = 'f.moving&&f.lands?Math.max(0,Math.ceil((f.lands-';
  edit('16.js', [
    ['function fleetTimes(n,target,dr){', 'function fleetTimes(n,target,dr,from){from=Math.max(Date.now(),from||0);'],
    ['known=slow(f),id=f.loc+"|"+f.key,', 'known=slow(f),id=f.loc+"|"+f.key+(f.lands?"|"+f.size:""),wait=' + wait + 'from)/1e3)):0,'],
    ['const b=f.moving?null:bon(f.loc)', 'const b=f.moving&&!f.lands?null:bon(f.loc)'],
    ['Math.ceil(d/eff*3600*(1-(use?use.lc:0)/100)),t0=', 'wait+Math.ceil(d/eff*3600*(1-(use?use.lc:0)/100)),t0='],
    [':Math.ceil(d/sp*3600);return Object.assign({},f,{id,', ':wait+Math.ceil(d/sp*3600);return Object.assign({},f,{wait,id,'],
    ['[["",f.loc],["",f.moving?"moving":""]]', '[["",f.loc],["",GUILD.mvText(f.moving,f.lands)]]'],
    ['const atBase=tb.filter(f=>f.loc===q.target);', 'const atAll=tb.filter(f=>f.loc===q.target).map(f=>Object.assign({},f,{late:!!(f.moving&&f.lands&&LT&&f.lands>LT)})).sort((a,b)=>a.late-b.late||!!a.moving-!!b.moving),atBase=atAll.filter(f=>!f.late);'],
    ['fleetTimes(n,q.target,dr)', 'fleetTimes(n,q.target,dr,LT&&lead!=null?LT-lead*1e3:0)'],
    ['>${esc(f.loc)}</a>${f.moving?\' <span class="note">moving</span>\':""}</td><td class="n">${fmt(f.size)}</td><td>${shipSel(f)}</td><td>${bonCell(f)}</td>', '>${esc(f.loc)}</a>${f.moving||f.lands?` <span class="note mvs">${esc(GUILD.mvText(f.moving,f.lands))}</span>`:""}</td><td class="n">${fmt(f.size)}</td><td>${shipSel(f)}</td><td>${bonCell(f)}</td>'],
    ['bonCell=f=>f.moving?', 'bonCell=f=>f.moving&&!f.lands?'],
    ['${atBase.length?`<div class="scroll">', '${atAll.length?`<div class="scroll">'],
    ['<tbody>${atBase.map(f=>`<tr><td>${esc(f.player)}</td>', '<tbody>${atAll.map(f=>`<tr><td>${esc(f.player)}${f.moving||f.lands?`<br><span class="note mvs">${esc(GUILD.mvText(f.moving,f.lands))}</span>${f.moving&&f.lands&&LT?f.late?\' <span class="note">after you</span>\':\' <b class="bad">before you</b>\':""}`:""}</td>'],
    ['ship=known||PICK[f.loc+"|"+f.key]||"FR"', 'ship=known||PICK[f.loc+"|"+f.key+(f.lands?"|"+f.size:"")]||"FR",wait=' + wait + 'Date.now())/1e3)):0'],
    ['e=f.moving?null:JW[f.loc]', 'e=f.moving&&!f.lands?null:JW[f.loc]'],
    ['return{f,ship,known,eff:', 'return{f,ship,known,wait,eff:'],
    ['const t=Math.ceil(d/x.eff*3600*(1-x.lc/100));', 'const t=x.wait+Math.ceil(d/x.eff*3600*(1-x.lc/100));'],
    ['r.f.player+" at "+r.f.loc+", lands in "', 'r.f.player+" at "+r.f.loc+(r.f.moving?" ("+GUILD.mvText(true,r.f.lands)+")":"")+", lands in "'],
  ]);
  edit('17.js', [
    ['at ${esc(big.loc)}${big.t?', '${big.moving?"on its way to":"at"} ${esc(big.loc)}${big.t?'],
    ['bonText=f=>f.moving?', 'bonText=f=>f.moving&&!f.lands?'],
    ['${f.moving?\' <span class="note">moving</span>\':""}', '${f.moving||f.lands?` <span class="note mvs">${esc(GUILD.mvText(f.moving,f.lands))}</span>`:""}'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
