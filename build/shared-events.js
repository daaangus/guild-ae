// Events open on two devices: the page takes over what the other one saved (js/store.js, readEvents), so a timer cleared there is cleared here too.
// build.js runs this last, after load-first.js. It stops with an error if the source page changed too much. test/two-devices.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'js/tools/09.js'); let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of [
    // timer says whether a change still waits to be handed over
    ['timer=setTimeout(()=>{db.doc("data/users/"+uid+"/events").set(', 'timer=setTimeout(()=>{timer=null;db.doc("data/users/"+uid+"/events").set('],
    // false: not now, because something here isn't saved yet or is being typed. The server in view stays. AEPLANS.list works out each attack's landing tick, which its launch timers need.
    ['usePrefs();render();if(r){ALL=r;', `GUILD.takeEvents=v=>{const a=document.activeElement;if(timer||a&&a.closest&&a.closest("#ev-planv,[data-deb]")&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return false;const c=ALL.cur;ALL=fix(v);pick(ALL.servers[c]?c:ALL.cur);usePrefs();AEPLANS.list();try{localStorage.setItem(LS,JSON.stringify(ALL))}catch(e){}render();aebFire();return true};usePrefs();render();if(r){ALL=r;`],
  ]) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in 09.js for ' + a); t = t.replace(a, () => b); }
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
