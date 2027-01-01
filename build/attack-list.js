// The Attack planner opens on every attack in one place (js/attacks.js), and a new attack doesn't make a tab. An attack itself looks the way it did.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b) => { const t = read(f), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.replace(a, () => b)); };
  const cut = (f, a, z, b = '') => { const t = read(f), i = t.indexOf(a), j = t.indexOf(z, i + a.length); if (i < 0 || j < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('changed in ' + f + ': ' + a.slice(0, 80)); files.set(f, t.slice(0, i) + b + t.slice(j)); };
  const M = 'js/tools/16.js', E = 'js/tools/09.js', H = 'tools.html';
  // the list
  cut(E, '$("ev-plH").textContent="Attack plans on "+ALL.cur;', 'placesUI();const p=curPlan()', 'const off=srvOff(S);nextFlip=Math.min(nextFlip,GUILD.attacks.draw(ALL.cur,planSel,D.place));');
  swap(E, '$("ev-plcH").textContent="Saved places on "+ALL.cur;', '$("ev-plcH").textContent="Saved places on "+ALL.cur+" ("+(S.places||[]).length+")";');
  // opening, leaving and editing an attack
  swap(E, 'window.AEPLANS={', 'window.AEPLANS={redraw:()=>render(),close(){planSel="";$("ev-plEd").innerHTML="";render()},');
  swap(E, 'requestAnimationFrame(()=>{const e=$("ev-plEd");if(e)e.scrollIntoView({block:"start"})})', 'window.scrollTo(0,0)');
  swap(E, 'if(a==="edit"){planSel=b.dataset.p;$("ev-plEd").innerHTML="";render();return}',
    'if(a==="look"){if(!e.target.closest("a,label,input"))AEMODE.openPlan(ALL.cur,b.dataset.p);return}if(a==="all"){AEPLANS.close();window.scrollTo(0,0);return}if(a==="edit"){if(e.target.closest("a,label,input"))return;planSel=b.dataset.p;$("ev-plEd").innerHTML="";render();window.scrollTo(0,0);return}');
  swap(E, 'planSel=p2.id;$("ev-plEd").innerHTML="";save();render();', 'planSel=p2.id;$("ev-plEd").innerHTML="";save();render();window.scrollTo(0,0);');
  // no tab for each attack
  cut(M, '{const r=$("ev-apv");if(r){', 'for(const r of document.querySelectorAll(".ptv:not(#ev-apv)"))');
  swap(M, '".ptv:not(#ev-apv)"', '".ptv"');
  cut(M, '{const T=$("tab-ev");if(T){const w=document.createElement("div");w.id="ev-apv";', '{const v=$("tf-view"),T=$("tab-tf");');
  swap(M, 'ev.prepend(d);', 'ev.prepend(d);GUILD.attacks.back(ev);');
  swap(M, 'window.AEMODE={', 'window.AEMODE={openPlan(srv,id){ppAt=0;syncPlanItems();const it=byId("pp:"+srv+":"+id);if(it)go(it)},');
  // the planner's own link always leads to the list
  swap(M, 'AEN.show(it.t);if(it.tzv)', 'if(it.id==="plan"&&window.AEPLANS)AEPLANS.close();AEN.show(it.t);if(it.tzv)');
  // what an attack faces, for the list
  swap(M, 'function draw(){const box=$("ev-pp");if(!box||!PP)return;const P=PP;', 'function draw(only){const box=$("ev-pp");if(!only&&(!box||!PP))return;const P=only||PP;');
  swap(M, 'if(!q){box.innerHTML=', 'if(!q){if(only)return null;box.innerHTML=');
  swap(M, 'others=enemies.filter(f=>!f.threat);', 'others=enemies.filter(f=>!f.threat);if(only)return{lead,threats:threats.length,land:LT};');
  swap(M, 'return{init,draw,set(p){PP=p}', 'return{init,draw,facts:(srv,id)=>draw({srv,id}),set(p){PP=p}');
  // the page
  const t = read(H), a = t.indexOf('<h2 id="ev-plH">'), how = t.slice(t.indexOf('<p class="note">', a), t.indexOf('</p>', a) + 4);
  cut(H, '<section class="panel">\n<h2 id="ev-plH">', '<section class="panel" id="ev-plEd"', `<div id="ev-plBar" class="at-bar0" hidden></div>
<section class="panel" id="ev-plAll">
<div class="at-h"><h2 id="ev-plH">Attacks</h2><div id="ev-plSw" role="group" aria-label="Show attacks as"><button type="button" data-av="list" aria-pressed="true">List</button><button type="button" data-av="time" aria-pressed="false">Timeline</button></div><button type="button" data-act="new">New attack</button></div>
<div id="ev-plList"></div>
<details class="at-how"><summary>How the planner works</summary>${how}</details>
</section>
`);
  cut(H, '<section class="panel" id="ev-plPlaces">', '<div id="ev-plcList">', read(H).slice(read(H).indexOf('<section class="panel" id="ev-plPlaces">'), read(H).indexOf('<div id="ev-plcList">')).replace('<section class="panel" id="ev-plPlaces">\n<h2 id="ev-plcH">Saved places</h2>', '<details class="panel" id="ev-plPlaces"><summary><h2 id="ev-plcH">Saved places</h2></summary>'));
  swap(H, '<button type="button" data-act="add-place">Add a place</button>\n</section>', '<button type="button" data-act="add-place">Add a place</button>\n</details>');
  swap(H, '>:not(#ev-pp):not(#ev-apv)', '>:not(#ev-pp):not(#ev-back)');
  swap(H, '<link rel="stylesheet" href="css/tech.css">', '<link rel="stylesheet" href="css/tech.css">\n<link rel="stylesheet" href="css/attacks.css">');
  swap(H, '<script src="js/server.js"></script>\n', '<script src="js/server.js"></script>\n<script src="js/attacks.js"></script>\n');
  if (/ev-apv/.test(read(M) + read(H))) throw new Error('part of the attack tabs is left');
  for (const [f, s] of files) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
