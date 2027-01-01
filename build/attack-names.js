// An attack without a typed name is called after its target: "Base owner - coordinates", or the coordinates alone while no page has shown the owner.
// The name is worked out each time and never saved, so it follows the target. A name typed by hand is saved and wins; clearing the box goes back.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'js/tools/09.js'); let t = fs.readFileSync(f, 'utf8');
  const swap = (a, b) => { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in 09.js for ' + a.slice(0, 80)); t = t.replace(a, () => b); };
  swap('function planTitle(p,D){return p.name||"Attack on "+(p.target?D.place(p.target):"a new target")}',
    'function autoName(n,p){const o=p.target?GUILD.ownerName(n,p.target):"";return(o?o+" - ":"")+(p.target||"")}function planTitle(p){return p.name||autoName(ALL.cur,p)||"Attack on a new target"}');
  swap('name:p.name||"Attack on "+(p.target||"a new target")', 'name:p.name||autoName(n,p)||"Attack on a new target"');
  // the editor: the box holds the name in use, and follows the target until a name is typed
  swap('value="${esc(p.name||"")}" placeholder="Like Hit on their capital"', 'value="${esc(p.name||autoName(ALL.cur,p))}" maxlength="60" placeholder="Named after the target"');
  swap('if(t.dataset.f==="target")p.target=v.trim().toUpperCase().slice(0,20);else p.name=v.slice(0,60);',
    'const nb=$("ev-plEd").querySelector("[data-f=name]");if(t.dataset.f==="target")p.target=v.trim().toUpperCase().slice(0,20);else p.name=v.trim()===autoName(ALL.cur,p)?"":v.trim().slice(0,60);if(!p.name&&nb&&(t!==nb||e.type==="change"))nb.value=autoName(ALL.cur,p);');
  // launches and landings on Events already say where, so an attack without a typed name adds only whose base it is
  swap('nm=p.name?p.name+": ":""', 'nm=(x=>x?x+": ":"")(p.name||GUILD.ownerName(Object.keys(ALL.servers).find(n=>ALL.servers[n]===S2)||ALL.cur,p.target))');
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
