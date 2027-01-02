// Ignoring a player in the Target finder counts for the galaxy on screen only, and "Clear all" stops ignoring everyone in it.
// The saved list S.ign stays one list of texts, so a page from before this keeps every entry when it saves:
//   "C01|name"   ignored in C01
//   "name"       from before release 1.54, when it counted in every galaxy. Not used any more (Alex: start every galaxy empty), only kept.
// S.igt holds when, under the same text. build.js runs this on the files it just wrote. It stops with an error if the source page changed too much. test/ignore.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => { const f = path.join(root, name); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(f, t); };
  edit('js/tools/10.js', [
    // room for the galaxy in front of a name
    ['.slice(0,2e3).map(s=>s.slice(0,60)):[]', '.slice(0,5e3).map(s=>s.slice(0,70)):[]'],
    ['function targets(){', 'let IGU=null;const igSet=(g,k,on)=>{const s=new Set(S.ign||[]),x=g+"|"+k;if(!S.igt)S.igt={};if(on){s.add(x);S.igt[x]=Date.now()}else{s.delete(x);delete S.igt[x]}S.ign=[...s]};'
      // everyone ignored in a galaxy, also those a filter hides
      + 'const igAll=g=>(S.ign||[]).filter(x=>x.startsWith(g+"|")).map(x=>x.slice(g.length+1));'
      + 'function igBar(){const b=$("tf-igc"),m=$("tf-igm"),g=galNow();if(!b)return;if(IGU&&(IGU.S!==S||IGU.g!==g))IGU=null;const n=g?igAll(g).length:0;b.hidden=!n;b.textContent="Clear all ignored";b.title=n+" ignored in "+g;const h=IGU?`Stopped ignoring ${IGU.l.length} player${IGU.l.length===1?"":"s"} in ${esc(g)}. <button type="button" id="tf-igu" class="dk">Undo</button>`:"";if(m.dataset.h!==h){m.dataset.h=h;m.innerHTML=h}m.hidden=!h}function targets(){'],
    ['const ig=new Set(S.ign||[]);for(const t of out)t.ign=ig.has(keyOf(t.owner));', 'const ig=new Set(igAll(gv));for(const t of out)t.ign=ig.has(keyOf(t.owner));'],
    ['ab.dataset.open=allOpen?"1":"";', 'ab.dataset.open=allOpen?"1":"";igBar();'],
    ['${t.ign&&S.igt[grp]?`<span class="igat" title="Ignored ${esc(igFmt(S.igt[grp]))}">${esc(igFmt(S.igt[grp]))}</span>`:""}', '${(a=>a?`<span class="igat" title="Ignored ${esc(igFmt(a))}">${esc(igFmt(a))}</span>`:"")(t.ign&&S.igt[t.g+"|"+grp])}'],
    ['const k=c.dataset.ign,s=new Set(S.ign||[]);if(!S.igt)S.igt={};if(c.checked){s.add(k);OPEN.delete(k);S.igt[k]=Date.now()}else{s.delete(k);delete S.igt[k]}S.ign=[...s];save();', 'const k=c.dataset.ign;igSet(galNow(),k,c.checked);if(c.checked)OPEN.delete(k);IGU=null;save();'],
    ['$("tf-all").addEventListener("click",', '$("tf-igc").addEventListener("click",()=>{const g=galNow(),l=igAll(g);if(!l.length)return;IGU={S,g,l,was:[[...(S.ign||[])],{...(S.igt||{})}]};for(const k of l)igSet(g,k,false);save();render();$("tf-igu").focus({preventScroll:true})});$("tf-igm").addEventListener("click",e=>{if(!e.target.closest("#tf-igu")||!IGU)return;[S.ign,S.igt]=IGU.was;IGU=null;save();render();$("tf-igc").focus({preventScroll:true})});$("tf-all").addEventListener("click",'],
  ]);
  edit('tools.html', [
    ['<button type="button" id="tf-all" class="dk">Expand all players</button></div></div>', '<button type="button" id="tf-all" class="dk">Expand all players</button><button type="button" id="tf-igc" class="dk" hidden>Clear all ignored</button></div></div>\n<p class="note" id="tf-igm" role="status" hidden></p>'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
