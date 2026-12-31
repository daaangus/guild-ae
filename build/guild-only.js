// Parts of the tools page that only the guild version has: the Admin page, with Members and Name changes as its tabs.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (f, list) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const find = s => { const l = fs.readdirSync(path.join(root, 'js/tools')).filter(f => fs.readFileSync(path.join(root, 'js/tools', f), 'utf8').includes(s)); if (l.length !== 1) throw new Error(l.length + ' files with ' + s); return 'js/tools/' + l[0]; };
  // an Admin mode. It has no button beside Home and Scout: the account menu opens it.
  const NAMES = '{id:"names",m:"scout",n:"Name changes"';
  edit(find(NAMES), [['act:"Execute"};', 'act:"Execute",admin:"Admin"};'], [NAMES, '{id:"members",m:"admin",n:"Members",t:"members"},{id:"names",m:"admin",n:"Name changes"']]);
  // only the owner, officers and admins can open its tabs
  const TABS = 'names:"names",prof:"player-profiles"};', SHOW = 'if(!TABS[t])t="tz";';
  edit(find(TABS), [[TABS, 'names:"names",members:"members",prof:"player-profiles"};'], [SHOW, SHOW + 'if((t==="names"||t==="members")&&!document.documentElement.classList.contains("lead"))t="home";']]);
  edit('tools.html', [['<div id="tab-names" class="tool" hidden>', '<div id="tab-members" class="tool" hidden>\n<header><h1>Members</h1></header>\n<main><div id="mb-list"><p>Loading…</p></div><p id="mb-msg" role="status"></p></main>\n</div>\n<div id="tab-names" class="tool" hidden>'], ['<a href="#names" data-t="names">Name changes</a>\n', '']]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
