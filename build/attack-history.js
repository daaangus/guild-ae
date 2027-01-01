// Puts the attack history (js/history.js) at the bottom of the Attack planner, and has the Invasion report hand it every battle.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b) => { const t = read(f), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.replace(a, () => b)); };
  const I = 'js/tools/07.js', H = 'tools.html';
  // before saving, so the mark each battle gets is saved with it
  swap(I, 'if(INVALL)S.reports=INVALL;', 'if(INVALL)S.reports=INVALL;try{GUILD.history.take(S.reports,S.me,{key:keyOf2,loss:lossOf2,tag:guildOf2,num})}catch(e){console.error(e)}');
  // a battle taken off the report by hand was a mistake there, so it leaves the history too. "Start over" leaves the history alone.
  swap(I, 'S.reports=S.reports.filter(r=>r.id!==d.delr);', 'for(const r of S.reports)if(r.id===d.delr&&r.hk)GUILD.setHits(new Map(),[r.hk]);S.reports=S.reports.filter(r=>r.id!==d.delr);');
  swap(I, 'window.AEINV={', 'window.AEINV={debrisOn:()=>S.debrisOn!=="0",forget(k){for(const r of S.reports)if(r.hk===k)r.hn=1;save2()},');
  swap(H, '<button type="button" data-act="add-place">Add a place</button>\n</details>', '<button type="button" data-act="add-place">Add a place</button>\n</details>\n<section class="panel" id="ev-hist" hidden><h2>Attack history</h2><div id="ev-hList"></div></section>');
  swap(H, '<link rel="stylesheet" href="css/attacks.css">', '<link rel="stylesheet" href="css/attacks.css">\n<link rel="stylesheet" href="css/history.css">');
  swap(H, '<script src="js/attacks.js"></script>\n', '<script src="js/attacks.js"></script>\n<script src="js/history.js"></script>\n');
  for (const [f, s] of files) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
