// Battle History doesn't lay out the pasted reports above the list any more. They are still read, saved and kept under each player's name.
// Only a side without a player name still shows there, because typing the name is the one way to save it.
// build.js runs this near the end, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const JS = 'js/tools/05.js', HTML = 'tools.html', read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const one = (t, a) => { if (t.split(a).length !== 2) throw new Error('Battle History changed: ' + a); return t.indexOf(a); };
  const swap = (t, a, b) => { const i = one(t, a); return t.slice(0, i) + b + t.slice(i + a.length); };
  // takes out the text from a up to b, which stays, and puts c there
  const cut = (t, a, b, c = '') => { const i = one(t, a), z = t.indexOf(b, i + a.length); if (z < 0) throw new Error('Battle History changed: ' + b); return t.slice(0, i) + c + t.slice(z); };
  let t = read(JS), h = read(HTML);
  t = cut(t, 'sideFoot2=function(', 'run2=function(');
  t = cut(t, 'draw2=function(', 'tlFix2=function(', fs.readFileSync(path.join(__dirname, 'parts/no-name.js'), 'utf8').trim() + ',');
  t = swap(t, 'sideFoot=sideFoot2,sideHTML=sideHTML2,', '');
  t = cut(t, 'const ST={added:', 'const TLK=');
  // the made-up sample only ever showed up there
  t = cut(t, 'const isSample=text===SAMPLE;', 'if(save)$("saved")');
  t = cut(t, 'const SAMPLE=`', 'const setFold=');
  t = cut(t, '$("sample").addEventListener(', '$("rep").addEventListener("paste"');
  t = cut(t, '$("out").addEventListener("click",', '$("out").addEventListener("submit",');
  if (/SAMPLE|sideHTML|sideFoot|data-see|\bST\[/.test(t)) throw new Error('part of the reports above the list is left in ' + JS);
  h = swap(h, '<button id="tech-sample">Load a sample</button>', '');
  h = swap(h, "type it under that side's tech and it's saved too", "a box for it shows above the list, and it's saved once you type it");
  h = swap(h, 'and shows the rest so you can see if they agree.', "and marks the level pink when the others don't agree.");
  h = cut(h, 'Right click a side of a report, or press', '</p>', 'Open a name in the list to see that player\'s reports. Right click one, or press and hold it on a phone, to copy its base defenses or fleet composition, as they were before or after the battle. The list keeps the newest 300 reports for each player.');
  fs.writeFileSync(path.join(root, JS), t); fs.writeFileSync(path.join(root, HTML), h);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
