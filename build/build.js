// Turns the tools page into tools.html and js/tools/*.js.
//   node build/build.js <page.html> <private-words.json>
// The second file is kept out of this repository: [["text to find","replacement"], ...] for names that mustn't be published.
const fs = require('fs'), path = require('path'), { transformSync } = require('esbuild');
const root = path.join(__dirname, '..'), out = path.join(root, 'js', 'tools');
let t = fs.readFileSync(process.argv[2], 'utf8');
const words = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const swap = (a, b, many) => { const n = t.split(a).length - 1; if (!n || (n > 1 && !many)) throw new Error(n + ' matches for: ' + String(a).slice(0, 80)); t = t.split(a).join(b); };
const swapRe = (re, b) => { if (!re.test(t)) throw new Error('no match for ' + re); re.lastIndex = 0; t = t.replace(re, b); };

for (const [a, b] of words) swap(a, b, true);
swapRe(/(<input id="sc-friends"[^>]*value=")[^"]*"/, '$1"');
swapRe(/&&!\/\^\\s\*\\\[\?\w+\\\]\?\\s\*\$\/i\.test\(s\.friends\)/, '');
// wording: these are saved for everyone
swap("note('Saved to your account.')", "note('Saved for the guild.')", true);
swap("tlNote('Saved to your account.')", "tlNote('Saved for the guild.')", true);
swap("' Saved to your account.'", "' Saved for the guild.'", true);
swap('as saving to your account failed', 'as saving for the guild failed', true);
swap('as saving them to your account failed', 'as saving them for the guild failed', true);
swap('Data is saved to your account and in this browser.', 'This data is shared with the guild.', true);
swap('Saving to your account: day ', 'Saving for the guild: day ', true);
swap("isn\\u2019t saved here or in your account", "isn\\u2019t saved for the guild");
// screenshots aren't read on this version
swap('<summary>Screenshots, Command Centers and defense commander', '<summary>Command Centers and defense commander');
swap('Drop in your Astro Empires battle report screenshots, or paste the page itself in the small box above. Each one is read, you', 'Paste a page of battle reports in the small box above. Each battle is read, you');
swap('Add a screenshot of anything in the game with a countdown or a finish time, like an incoming fleet or a battle, or set a timer yourself. Each one', 'Set a timer for anything in the game with a countdown or a finish time, like an incoming fleet or a battle. Each one');
swap("'Reading screenshots is not available in this view. You can still add battles by hand.'", "''", true);
swap("read each side's tech levels and save them to your list.", "read each side's tech levels and save them to the guild's list.");
swap('A screenshot is sent to Claude, which types the unit tables into the box. Check those numbers before trusting the result.', '');
// nothing sends phone pings on this version, so it mustn't promise any
swap('function pingOf(e,now){', 'function pingOf(e,now){return null;');
swap('<span>Ends</span><span>Ping</span>', '<span>Ends</span><span></span>');
swapRe(/<p class="legend"><span><i class="pdot pset">[\s\S]*?<\/p>/, '');
// an invasion report is private, so its battles don't go into the guild's sleep data
swap('for(const r of (window.AEINV&&AEINV.attacks?AEINV.attacks():[]))', 'for(const r of [])');
swap(' from your saved battle reports and Invasion report.', ' from saved battle reports.', true);
// libraries come from this site
swap('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', 'vendor/html2canvas.min.js');
swap("b='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/'", "b='vendor/'");
swap("s.src='pdf.min.js'", "s.src='vendor/pdf.min.js'"); swap("workerSrc='pdf.worker.min.js'", "workerSrc='vendor/pdf.worker.min.js'");

fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
let n = 0; const files = [];
t = t.replace(/<!--[\s\S]*?-->|<script>([\s\S]*?)<\/script>|(<style[^>]*>)([\s\S]*?)<\/style>/g, (m, js, tag, css) => {
  if (css != null) return tag + transformSync(css, { loader: 'css', minifyWhitespace: true }).code.trim() + '</style>';
  if (js == null) return '';
  const f = String(++n).padStart(2, '0') + '.js';
  fs.writeFileSync(path.join(out, f), transformSync(js, { loader: 'js', minifyWhitespace: true, legalComments: 'none', charset: 'utf8', target: 'es2022' }).code.replace(/\/\*[^*`]*\*\/|<!--[^`]*?-->/g, ''));
  files.push(f); return '';
});
if (/<script/i.test(t)) throw new Error('a script was missed');
const body = t.slice(t.indexOf('<body>') + 6, t.lastIndexOf('</body>')), head = t.slice(0, t.indexOf('</head>'));
const styles = (head.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('\n'), fonts = (head.match(/<link[^>]*fonts[^>]*>/g) || []).join('\n');
const url = fs.readFileSync(path.join(root, 'js/config.js'), 'utf8').match(/https:\/\/[a-z0-9]+\.supabase\.co/)[0];
fs.writeFileSync(path.join(root, 'tools.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'self' blob:; connect-src 'self' ${url}; img-src 'self' data: blob:; manifest-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'none'; base-uri 'none'">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<title>Guild AE</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="img/icon-192.png">
<link rel="apple-touch-icon" href="img/icon-180.png">
${fonts}
${styles}
<link rel="stylesheet" href="css/tools.css">
<link rel="stylesheet" href="css/account.css">
<link rel="stylesheet" href="css/members.css">
<link rel="stylesheet" href="css/tech.css">
</head>
<body class="starting">
<div id="gload" role="status"><p>Loading guild data…</p></div>
${body.replace(/\n{2,}/g, '\n').trim()}
<script src="js/supabase.js"></script>
<script src="js/config.js"></script>
<script src="js/account.js"></script>
<script src="js/members.js"></script>
<script src="js/store.js"></script>
<script src="js/names.js"></script>
<script src="js/tech.js"></script>
<script src="js/accountpage.js"></script>
<script src="js/links.js"></script>
<script src="js/open.js" data-files="${files.join(' ')}"></script>
</body>
</html>
`);
// the button that opens a player's bases one by one uses the shared game window (js/links.js)
const tf = files.map(f => path.join(out, f)).filter(f => fs.readFileSync(f, 'utf8').includes('window.open('));
const btn = 'window.open(mapUrl(locs[i]),"_blank","noopener")';
if (tf.length !== 1 || fs.readFileSync(tf[0], 'utf8').split('window.open(').length !== 2 || !fs.readFileSync(tf[0], 'utf8').includes(btn)) throw new Error('the buttons that open the game changed: check build/build.js');
fs.writeFileSync(tf[0], fs.readFileSync(tf[0], 'utf8').replace(btn, 'openGame(mapUrl(locs[i]))'));
require('./rename.js')();
require('./guild-only.js')(root);
require('./no-open-base.js')(root);
require('./no-top-reports.js')(root);
require('./one-server.js')(root);
require('./attack-list.js')(root);
require('./attack-history.js')(root);
require('./keep-galaxy.js')(root);
require('./gate-guilds.js')(root);
require('./invasion-costs.js')(root);
require('./attack-names.js')(root);
require('./keep-tabs.js')(root);
require('./sleep-access.js')(root);
require('./tour.js')(root);
require('./about.js')(root);
require('./paste-help.js')(root);
require('./no-plan-landing.js')(root);
require('./event-colors.js')(root);
require('./idle-bases.js')(root);
require('./guild-only.js').blobs(root);
require('./beta.js')(root);
require('./one-fleet-list.js')(root);
require('./moving-fleets.js')(root);
require('./moving-everywhere.js')(root);
require('./galaxy-ignore.js')(root);
require('./battle-places.js')(root);
require('./battle-costs.js')(root);
require('./attack-switch.js')(root);
require('./copy-tech.js')(root);
require('./load-first.js')(root);
require('./shared-events.js')(root);
require('./cleared-launches.js')(root);
require('./stamp.js')(root); // always the last step
console.log(files.length + ' scripts, ' + Math.round(fs.statSync(path.join(root, 'tools.html')).size / 1024) + ' KB page');
