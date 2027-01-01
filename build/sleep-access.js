// Everything about when players sleep is only for those with the 'sleep' permission (GUILD.can('sleep') in js/store.js). Without it the pages,
// buttons, texts and paste choices about it aren't there at all, and js/open.js doesn't load the scripts named in data-sleep.
// A member's own bedtime and wake time are not part of this.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const dir = path.join(root, 'js/tools'), OK = 'GUILD.can("sleep")';
  const edit = (f, swaps) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const find = s => { const l = fs.readdirSync(dir).filter(f => fs.readFileSync(path.join(dir, f), 'utf8').includes(s)); if (l.length !== 1) throw new Error(l.length + ' files with ' + s); return 'js/tools/' + l[0]; };
  // the guesses and the page that shows them
  const only = ['var CORE=(function(){', 'window.AETZ={'].map(s => path.basename(find(s)));
  edit('tools.html', [['<script src="js/open.js" data-files="', '<script src="js/open.js" data-sleep="' + only.join(' ') + '" data-files="']]);
  edit(find('let tab="tz";'), [['let tab="tz";', 'if(!' + OK + ')delete TABS.tz;let tab="tz";']]);
  // Player profiles
  edit(find('html+=sleepBox2(z,s);'), [['html+=sleepBox2(z,s);', 'if(' + OK + ')html+=sleepBox2(z,s);'],
    ["tech levels, bases, fleets, and when they're likely asleep. ${", 'tech levels, bases${' + OK + '?", fleets, and when they\'re likely asleep":" and fleets"}. ${'],
    ['"No players in your saved data yet. Add some in the Target finder, Battle History or Player time zones, and they can be looked up here."', '"No players in your saved data yet. Add some in the "+(' + OK + '?"Target finder, Battle History or Player time zones":"Target finder or Battle History")+", and they can be looked up here."']]);
  const M = find('window.AEMODE='), DATA = '{k:"tz",what:"AE Bits combat ticker history"}', GAME = '{k:"tz",what:"in-game ticker text"}', DEST = 'if(!GUILD.can("tools"))for(const k of Object.keys(DEST))';
  edit(M, [
    // the menus
    ['const PTV=["prof","tz","tzadd","tzcert"];', 'if(!' + OK + ')for(let i=ITEMS.length-1;i>=0;i--)if(ITEMS[i].t==="tz")ITEMS.splice(i,1);const PTV=["prof","tz","tzadd","tzcert"].filter(byId);'],
    ['const sh=PTV.includes(cur.id)', 'const sh=PTV.length>1&&PTV.includes(cur.id)'],
    // an attack's page, and the box that shows when the mouse rests on a player's name
    ['<section class="pp-card pp-sleep"><h2>When they sleep</h2>', '${' + OK + '?`<section class="pp-card pp-sleep"><h2>When they sleep</h2>'], ['yet."}</p>${sleep}</section>`;for(', 'yet."}</p>${sleep}</section>`:""}`;for('],
    ['const strip=z&&z.conf', 'const strip=!' + OK + '?"":z&&z.conf'],
    // the paste box doesn't know those pages
    ['return' + DATA, 'return ' + OK + '?' + DATA + ':null'], ['return' + GAME, 'return ' + OK + '?' + GAME + ':null'], [DEST, 'if(!' + OK + ')delete DEST.tz;' + DEST],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
