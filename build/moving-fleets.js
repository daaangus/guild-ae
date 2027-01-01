// The paste box reads the game's list of fleets on the move in a galaxy (Empire > Reports > Galaxy): js/blobs.js reads it and js/store.js saves it.
// build.js runs this on the files it just wrote, after one-fleet-list.js. It stops with an error if the source page changed too much. test/moving.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => { const f = path.join(root, 'js/tools', name); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(f, t); };
  edit('10.js', [['if(!t.trim())return;{const r=addPage(t);', 'if(!t.trim())return;if(GUILD.isMoving(t)){const r=GUILD.movingPage(t);if(r.srv&&r.srv!==ALL.cur&&SERVERS.includes(r.srv)){pick(r.srv);fill();render()}m.textContent=r.said;return}{const r=addPage(t);']]);
  // first of all, because it has the same column names as the member's own Fleets page
  edit('16.js', [['function sortOut(t){', 'function sortOut(t){if(GUILD.isMoving(t))return{k:"tf",what:"a galaxy’s moving fleets"};'], ['what==="a galaxy scanner page"&&', 'what==="a galaxy’s moving fleets"||what==="a galaxy scanner page"&&']]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
