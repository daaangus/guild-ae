// Events, the Target finder and the Invasion report open on two devices: the page takes over what the other one saved (js/store.js, readOthers).
// build.js runs this last, after load-first.js. It stops with an error if the source page changed too much. test/two-devices.js and test/two-devices-tools.js check it.
const fs = require('fs'), path = require('path');
// A tool answers false for "not now": something here isn't saved yet or is being typed. The server, galaxy and folds in view stay.
const typing = sel => `(a=>a&&a.closest&&a.closest(${JSON.stringify(sel)})&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!/^(checkbox|radio|button)$/.test(a.type))(document.activeElement)`;
const EDITS = {
  '09.js': [
    // the timers say whether a change still waits to be handed over
    ['timer=setTimeout(()=>{db.doc("data/users/"+uid+"/events").set(', 'timer=setTimeout(()=>{timer=null;db.doc("data/users/"+uid+"/events").set('],
    // AEPLANS.list works out each attack's landing tick, which its launch timers need
    ['usePrefs();render();if(r){ALL=r;', `GUILD.take.events=v=>{if(timer||${typing('#ev-planv,[data-deb]')})return false;const c=ALL.cur;ALL=fix(v);pick(ALL.servers[c]?c:ALL.cur);usePrefs();AEPLANS.list();try{localStorage.setItem(LS,JSON.stringify(ALL))}catch(e){}render();aebFire();return true};usePrefs();render();if(r){ALL=r;`],
  ],
  '10.js': [
    ['timer=setTimeout(push,800)', 'timer=setTimeout(()=>{timer=null;push()},800)'],
    // levels and galaxies are the guild's and have their own rows, so this page's copy of them stays
    ['loaded=true;const r=raw?fix(raw):null;', `loaded=true;GUILD.take.targets=v=>{if(timer||pushing||${typing('#tab-tf')})return false;const n=fix(v);for(const[k,x]of Object.entries(ALL.servers)){const y=n.servers[k]||(n.servers[k]=blank());y.lv=x.lv;y.gals=x.gals;y.gal=x.gal}n.sort=ALL.sort;const c=ALL.cur;ALL=n;try{localStorage.setItem(LS,JSON.stringify(ALL))}catch(e){}pick(c);fill();render();return true};const r=raw?fix(raw):null;`],
  ],
  '07.js': [
    ['itimer=setTimeout(()=>{try{idb.doc(', 'itimer=setTimeout(()=>{itimer=null;try{idb.doc('],
    ['iloaded=true;const r=', `iloaded=true;GUILD.take.invasion=v=>{if(itimer||INVALL||${typing('#tab-inv')}||!v||!Array.isArray(v.reports))return false;v.folded=S.folded;v.editOpen=S.editOpen;load2(v);return true};const r=`],
  ],
};
module.exports = root => {
  for (const [name, edits] of Object.entries(EDITS)) {
    const f = path.join(root, 'js/tools', name); let t = fs.readFileSync(f, 'utf8');
    for (const [a, b] of edits) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); t = t.replace(a, () => b); }
    fs.writeFileSync(f, t);
  }
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
