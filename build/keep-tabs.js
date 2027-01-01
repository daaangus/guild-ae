// Where the menus lead. The Target finder opens on the tab used last (list, map or threats), also after a reload,
// and Execute always opens Events, or the first Execute page the member's category can see.
// A link to one tab or page still opens that one.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => {
    const f = path.join(root, 'js/tools', name); let t = fs.readFileSync(f, 'utf8');
    for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a.slice(0, 80)); t = t.replace(a, () => b); }
    fs.writeFileSync(f, t);
  };
  // the tab is kept like the page's other choices (ae-...), which js/store.js saves for the member
  edit('10.js', [
    ['let VIEW="list";', 'const VK="ae-tf-view";let VIEW=(()=>{try{const v=localStorage.getItem(VK);return v==="map"||v==="thr"?v:"list"}catch(e){return"list"}})();for(const b of $("tf-view").querySelectorAll("[data-view]"))b.setAttribute("aria-pressed",String(b.dataset.view===VIEW));'],
    ['VIEW=b.dataset.view;render()', 'VIEW=b.dataset.view;try{localStorage.setItem(VK,VIEW)}catch(x){}render()'],
  ]);
  edit('16.js', [
    // the Target finder's own link leaves its tab alone; links to one tab press it
    ['if(it.sub){const b=document.querySelector(it.sub);', 'if(it.sub&&it.id!=="tf"){const b=document.querySelector(it.sub);'],
    // Scout goes back to the Target finder, not to the tab a link once opened
    ['b.click()}last[it.m]=it.id;', 'b.click()}last[it.m]=it.par==="tf"?"tf":it.id;'],
    ['go(ok(byId(last[m]))?', 'go(m!=="act"&&ok(byId(last[m]))?'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
