// Pages saved on a phone and added later (js/import.js) count from when they were saved, and never replace something newer.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (f, list) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const find = s => { const l = fs.readdirSync(path.join(root, 'js/tools')).filter(f => fs.readFileSync(path.join(root, 'js/tools', f), 'utf8').includes(s)); if (l.length !== 1) throw new Error(l.length + ' files with ' + s); return 'js/tools/' + l[0]; };
  // bw is what Blobwatch says about the page; it keeps older readings too (blobs in build/guild-only.js)
  const BASE = 'S.bi[loc]={at:Date.now(),', STAY = '`<span class="warn">Not changed for ${esc(o.loc)}: a newer copy is already here.${esc(bw)}</span>`';
  const TF = find(BASE);
  edit(TF, [[BASE, 'S.bi[loc]={at:GUILD.readAt(),'], ['m[k]={at:Date.now(),player:', 'm[k]={at:GUILD.readAt(),player:'],
    ['putFleet(o.loc,o,"text")}else{', '{const x=((S.fi||{})[o.loc]||{})[keyOf(o.player||"")||"?"];if(x&&GUILD.older(x.at))return' + STAY + '}putFleet(o.loc,o,"text")}else{'],
    ['putBase(o.loc,o,"text")}if(', '{const x=(S.bi||{})[o.loc];if(x&&GUILD.older(x.at))return' + STAY + '}putBase(o.loc,o,"text")}if('],
    ['const now=Date.now(),by={};for(const x of bases)', 'const now=GUILD.readAt(),by={};for(const x of bases)'],
    ['p=[];if(y.b.size){', 'p=[];if(y.b.size&&G.b&&GUILD.older(G.b.at)||y.f.length&&G.f&&GUILD.older(G.f.at)){said.push(g+": not changed, a newer copy is already here");continue}if(y.b.size){'],
    ['fill()}const now=Date.now();let msg="";if(kind==="bases"){for(const r of rows){const k=keyOf(r.owner);if(k)', 'fill()}const now=GUILD.readAt();let msg="";if(kind==="bases"){for(const r of rows){const k=keyOf(r.owner);if(k&&!GUILD.older((S.be[k+"|"+r.base.toLowerCase()]||[])[2]))'],
    ['const x=S.lv.m[k]||[r.name,null,now,null];', 'const x=S.lv.m[k]||[r.name,null,now,null];if(x[i]!=null&&GUILD.older(i===1&&x[4]||x[2]))continue;'], ['S.lv.at=now;save();render();', 'S.lv.at=Math.max(S.lv.at||0,now);save();render();']]);
  // the page of one astro, which build/keep-galaxy.js adds to the galaxy
  edit(TF, [['sv=srvOfLoc(o.loc),now=Date.now(),n=o.f.length;', 'sv=srvOfLoc(o.loc),now=GUILD.readAt(),n=o.f.length;'],
    ['for(const[k,l]of[["b",o.b?[o.b]:[]],["f",o.f]])if(l.length){', 'if(o.b&&G.b&&GUILD.older(G.b.at)||n&&G.f&&GUILD.older(G.f.at))return' + STAY + ';for(const[k,l]of[["b",o.b?[o.b]:[]],["f",o.f]])if(l.length){']]);
  const EV = 'for(const k of kind)S[k]=item;';
  edit(find(EV), [[EV, 'for(const k of kind)if(!S[k]||!GUILD.older(S[k].at))S[k]=item;']]);
  edit('tools.html', [['<link rel="stylesheet" href="css/tech.css">', '<link rel="stylesheet" href="css/tech.css">\n<link rel="stylesheet" href="css/import.css">'], ['<script src="js/links.js"></script>', '<script src="js/links.js"></script>\n<script src="js/import.js"></script>']]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
