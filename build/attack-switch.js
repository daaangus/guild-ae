// Two buttons on top of an opened attack, in the same spot on both of its pages: "Attack details" (the editor) and "Threats and summary" (the attack's own page).
// The bar itself is in js/attacks.js. build.js runs this on the files it just wrote, after attack-list.js. test/attacks.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'js/tools/16.js'), a = 'const P=only||PP;', t = fs.readFileSync(f, 'utf8');
  if (t.split(a).length !== 2) throw new Error('no single match in 16.js for ' + a);
  fs.writeFileSync(f, t.replace(a, () => a + 'if(!only)GUILD.attacks.top(P.srv,P.id);'));
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
