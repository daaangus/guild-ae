// The version under the name at the top left, and the About page (js/about.js). Its mode has no button beside Home and Scout: the version and the account menu open it.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (f, list) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const ME = '{id:"me",m:"me",n:"Settings",t:"me"},';
  edit('js/tools/16.js', [['me:"Settings"};', 'me:"Settings",about:"About"};'], [ME, '{id:"about",m:"about",n:"About",t:"about"},' + ME]]);
  edit('js/tools/02.js', [['me:"my-settings",prof:', 'me:"my-settings",about:"about",prof:']]);
  edit('tools.html', [
    ['<span class="brand">Guild AE</span>', '<div id="bname"><span class="brand">Guild AE</span><a id="ver" href="#about"></a></div>'],
    ['<link rel="stylesheet" href="css/tour.css">', '<link rel="stylesheet" href="css/tour.css">\n<link rel="stylesheet" href="css/about.css">'],
    ['<script src="js/tour.js"></script>', '<script src="js/tour.js"></script>\n<script src="js/notes.js"></script>\n<script src="js/about.js"></script>'],
    ['<div id="tab-members" class="tool" hidden>', '<div id="tab-about" class="tool" hidden>\n<header><h1>About</h1><p id="ab-by">Built by daangus</p><p id="ab-v"></p><p id="ab-d" hidden>Shared Astro Empires tools for the guild. What you paste here helps everyone find targets, plan attacks and keep track of timers.</p></header>\n<main><div id="ab-notes" hidden></div></main>\n</div>\n<div id="tab-members" class="tool" hidden>'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
