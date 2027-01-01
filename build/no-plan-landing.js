// A planned landing (the attack's, or its recyclers') is not a timer on Events, and so sends no alert either.
// Landings come only from the real fleets on a pasted Fleets page. The plan's launches stay.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'js/tools/09.js'); let t = fs.readFileSync(f, 'utf8');
  const cut = (from, to) => {
    const i = t.indexOf(from), j = t.indexOf(to, i);
    if (i < 0 || j < 0 || j - i > 400 || t.indexOf(from, i + 1) >= 0) throw new Error('the page changed: check build/no-plan-landing.js for ' + from);
    t = t.slice(0, i) + t.slice(j);
  };
  cut('if(P.main.length)ev.push({id:"a|"+p.id', 'if(P.rec.length)ev.push({id:"r|"+p.id');
  cut('if(P.rec.length)ev.push({id:"r|"+p.id', '}const scN=scoutNames(S2)');
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
