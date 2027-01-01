// Every pasted page that shows fleets (a galaxy's fleets list, a base's page, an astro's page) goes into the same saved list of the galaxy's fleets, and into Blobwatch.
// build.js runs this on the files it just wrote, after beta.js. It stops with an error if the source page changed too much. test/one-list.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => { const f = path.join(root, 'js/tools', name); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(f, t); };
  edit('10.js', [
    // a row of the list is [where it is or lands, fleet, player, size, on its way, recorded earlier, and when it lands if that is known]
    [',r[4]?1:0,r[5]?1:0])', ',r[4]?1:0,r[5]?1:0,...(+r[6]?[+r[6]]:[])])'],
    ['x.mv?1:0,x.rec?1:0])', 'x.mv?1:0,x.rec?1:0,...GUILD.lands(t,x.arr)])'],
    ['|@/.test(c[2])?1:0,rec?1:0])}return o}', '|@/.test(c[2])?1:0,rec?1:0,...GUILD.lands(t,c[2])])}return o}'],
    ['mv:!!(dm||h.arr!=null&&/\\d/.test(at(h.arr))),', 'mv:!!(dm||h.arr!=null&&/\\d/.test(at(h.arr))),arr:h.arr!=null?at(h.arr):"",'],
    ['OPEN.clear();save();render();let extra="";if(bases', 'OPEN.clear();const bw=fleets.length?GUILD.blobList(t,fleets,l=>{const G=S.gals[l.slice(0,3)];return G&&G.b&&G.b.l.find(r=>r[0]===l)}):"";save();render();let extra="";if(bases'],
    ['m.innerHTML=`Saved ${esc(said.join("; "))}.`+extra}', 'm.innerHTML=`Saved ${esc(said.join("; "))}.`+extra+esc(bw)}'],
    // a base's page shows all its fleets, so they take the place of what was listed there, unless its fleets couldn't be read. Your own base stays out of the shared list.
    ['putBase(o.loc,o,"text")}if(S.gals', 'putBase(o.loc,o,"text");listBase(t,o)}if(S.gals'],
    ['function addPage(t,want){', 'function listBase(t,o){const g=o.loc.slice(0,3),G=S.gals[g];if(!G||GUILD.mineBase(o.loc,o))return;const r=GUILD.blobRead(t),row=mv=>f=>[o.loc,s60(f[0]),s60(f[1]),f[2],mv,0,...(mv&&f[3]?[f[3]]:[])],l=[...r.f.map(row(0)),...r.in.map(row(1))];' +
      'if(l.length){const j=joinGal(G.f,Date.now(),l,1,1);G.f={at:j.at,l:j.l}}else if(G.f&&/Base Name\\tLocation/.test(t)&&/Defenses/.test(t)&&!/Fleet\\s+Player\\s+Arrival\\s+Size/.test(t))G.f={at:G.f.at,l:G.f.l.filter(x=>x[0]!==o.loc)};else return;save()}function addPage(t,want){'],
  ]);
  edit('16.js', [['/^(a base page|the page of one astro)$/.test(what)&&', '(/^(a base page|the page of one astro)$/.test(what)||what==="a galaxy scanner page"&&/\\bfleet\\b/i.test(t))&&']]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
