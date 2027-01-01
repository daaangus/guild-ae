// The short tour for new members (js/tour.js): its files, and the button on the Settings page that shows it again.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'tools.html'); let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of [
    ['<link rel="stylesheet" href="css/costs.css">', '<link rel="stylesheet" href="css/costs.css">\n<link rel="stylesheet" href="css/tour.css">'],
    ['<script src="js/gates.js"></script>', '<script src="js/gates.js"></script>\n<script src="js/tour.js"></script>'],
    ['<p>Only you can see your tech and settings.</p>', '<p>Only you can see your tech and settings.</p><button type="button" id="tour-again" hidden>Show the quick tour</button>'],
  ]) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in tools.html for ' + a); t = t.replace(a, () => b); }
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
