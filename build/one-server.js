// Every page follows the server buttons in the top bar (js/server.js), and no page has server buttons of its own.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b) => { const t = read(f), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.replace(a, () => b)); };
  const cut = (f, a, z, b = '') => { const t = read(f), i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('changed in ' + f + ': ' + a.slice(0, 80)); files.set(f, t.slice(0, i) + b + t.slice(j)); };
  const M = 'js/tools/16.js', P = 'js/tools/11.js', E = 'js/tools/09.js', H = 'tools.html';
  // the older link between the sets, which js/server.js replaces
  cut(M, 'let syncing=false;const G=["ev-srv"', 'const MS={c:-1,d:1};');
  // Jump gates & wormholes
  cut(M, 'let srv=(()=>{try{const v=localStorage.getItem("ae-jw-srv")', 'const typeOf=e=>e.t||', 'let srv=GUILD.server();');
  cut(M, 'const b=e.target.closest("[data-jws]");', 'const r=e.target.closest("[data-jwrm]");');
  swap(M, '". Pick that server above first.</span>"', '(SRV.length>1?". Pick that server at the top first.</span>":", and you are not in a group for that server.</span>")');
  swap(M, 'function draw(){const d=box();if(!d)return;if(!window.AEB){', 'document.addEventListener("ae-server",()=>{if(srv!==GUILD.server())draw()});function draw(){srv=GUILD.server();const d=box();if(!d)return;if(!window.AEB){');
  cut(M, '<div class="row" role="group" aria-label="Server">${SRV.map(', '<div class="row jw-pct">');
  // an attack plan belongs to one server: opening it moves the buttons there, and picking the other server goes back to that server's list
  swap(M, 'if(it.pp){PP2=it.pp;', 'if(it.pp){PP2=it.pp;GUILD.setServer(PP2.srv);');
  swap(M, 'const[s,...r]=pp.dataset.pp.split("|");M.go(', 'const[s,...r]=pp.dataset.pp.split("|");GUILD.setServer(s);M.go(');
  swap(M, 'function go(it){if(!it||!window.AEN)return;', 'document.addEventListener("ae-server",()=>{if(document.documentElement.dataset.evp==="page"&&PP2&&PP2.srv!==GUILD.server()&&window.AEN&&AEN.tab==="ev")go(byId("plan"))});function go(it){if(!it||!window.AEN)return;');
  // Player profiles: the buttons are always there. A player opens on the picked server, or on the one that has something on them.
  swap(P, 'srv=sv||"";shut();', 'fresh=true;srv=sv||"";shut();');
  swap(P, 'cur=x.id;srv="";draw2()', 'cur=x.id;fresh=true;draw2()');
  swap(P, 'let recent=[],cur="",srv="",', 'let recent=[],cur="",srv="",fresh=false,');
  swap(P, 'const x=info.find(i=>i.s===srv)||have.slice().sort((a,b)=>b.n-a.n)[0]||info[0],',
    'if(!srv)srv=GUILD.server();if(fresh){fresh=false;if(have.length&&!have.some(q=>q.s===srv))srv=have.slice().sort((a,b)=>b.n-a.n)[0].s;if(srv!==GUILD.server())setTimeout(GUILD.setServer,0,srv)}const x=info.find(i=>i.s===srv)||info[0],');
  swap(P, '<span class="note">${have.length?s:z?"Cosmos":""}</span></div>', '<span class="note">${s}</span></div>${x.n||!have.length?"":`<p class="note" style="margin:8px 0 0">Nothing saved for this player on ${s}. Press ${esc(have.map(q=>q.s).join(" or "))} at the top to see what is there.</p>`}');
  cut(P, '{const h=seen?SV.map(', 'if($("srv").innerHTML!==h)', '{const now=seen?seen.s:GUILD.server(),h=SV.map(q=>`<button type="button" data-s="${q}" aria-pressed="${q===now}">${q}</button>`).join("");');
  swap(P, 'const s=e.target.closest("[data-srv]");if(!s)return;srv=s.dataset.srv;draw2();const b=$("srv").querySelector(`[data-srv="${srv}"]`);if(b)b.focus({preventScroll:true})});',
    'const s=e.target.closest("[data-s]");if(!s)return;GUILD.setServer(s.dataset.s);const b=$("srv").querySelector(`[data-s="${s.dataset.s}"]`);if(b&&!TAB.hidden)b.focus({preventScroll:true})});document.addEventListener("ae-server",()=>{srv=GUILD.server();draw2()});');
  swap(P, 'querySelector("[data-srv][aria-pressed=true]")', 'querySelector("[data-s][aria-pressed=true]")');
  swap(P, 'AETECH.see(p?p.dataset.srv:null,cur)', 'AETECH.see(p?p.dataset.s:null,cur)');
  // Events: a timer goes to the picked server, unless its name has a location on the other one
  cut(E, 'function manOpts(){', 'function manAdd(e){');
  swap(E, 'function watchUI(now){manOpts();', 'function watchUI(now){');
  swap(E, 'picked=$("ev-manS").value||ALL.cur,', 'picked=ALL.cur,');
  swap(H, '<label>Server<select id="ev-manS"></select></label>\n', '');
  swap(H, '<script src="js/links.js"></script>\n', '<script src="js/links.js"></script>\n<script src="js/server.js"></script>\n');
  for (const [f, t] of files) fs.writeFileSync(path.join(root, f), t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
