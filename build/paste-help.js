// The Paste help button at the paste box (js/paste-help.js): its files, the button and the empty list it fills.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'tools.html'); let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of [
    ['<link rel="stylesheet" href="css/tour.css">', '<link rel="stylesheet" href="css/tour.css">\n<link rel="stylesheet" href="css/paste-help.css">'],
    ['<script src="js/tour.js"></script>', '<script src="js/tour.js"></script>\n<script src="js/paste-help.js"></script>'],
    ['aria-label="Paste anything"></textarea>', 'aria-label="Paste anything"></textarea><button type="button" id="ph-b" aria-label="Paste help" title="Paste help" aria-expanded="false" aria-controls="ph"><i aria-hidden="true">?</i><span>Paste help</span></button><div id="ph" role="dialog" aria-labelledby="ph-h" tabindex="-1" hidden></div>'],
  ]) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in tools.html for ' + a); t = t.replace(a, () => b); }
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
