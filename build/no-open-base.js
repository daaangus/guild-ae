// No "Open next base" buttons in the Target finder. A player's bases still open on the game map from their coordinates.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const JS = 'js/tools/10.js', read = f => fs.readFileSync(path.join(root, f), 'utf8'), done = [];
  // takes out the text from a up to b, which stays, and puts c there
  const cut = (t, a, b, c = '') => { const i = t.indexOf(a), z = t.indexOf(b, i + a.length); if (i < 0 || z < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('the open base buttons changed: ' + a); return t.slice(0, i) + c + t.slice(z); };
  let t = read(JS);
  t = cut(t, '<button type="button" class="dk" data-tabs=', '<label class="chk"><input type="checkbox" data-ign=');
  t = cut(t, '$("tf-out").addEventListener("click",e=>{const b=e.target.closest("button[data-tabs]")', '$("tf-out").addEventListener("click",e=>{const b=e.target.closest("button[data-p]")');
  t = cut(t, '${OPENED.has(t.loc)?', '</small></td>');
  t = cut(t, ',NEXT=new Map,OPENED=new Set', ';');
  if (/\b(NEXT|OPENED)\b|data-tabs|openGame|window\.open/.test(t)) throw new Error('part of the open base buttons is left in ' + JS);
  done.push([JS, t]);
  done.push(['tools.html', cut(read('tools.html'), '<li><b>Open next base</b>', '\n<li><b>Econ</b>', '<li>Each coordinate is a link to the game map.</li>')]);
  for (const [f, s] of done) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
