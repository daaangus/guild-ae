// Puts a guild dropdown (js/gates.js) in each jump gate's row on Jump gates & wormholes, and the guild in a gate's box on the maps.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b) => { const t = read(f), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.replace(a, () => b)); };
  const M = 'js/tools/16.js', H = 'tools.html';
  swap(M, '<colgroup><col style="width:22%"><col style="width:22%"><col style="width:20%"><col style="width:20%"><col style="width:16%"></colgroup><thead><tr><th>Location</th><th>Type</th>',
    '<colgroup><col style="width:17%"><col style="width:21%"><col style="width:17%"><col style="width:15%"><col style="width:18%"><col style="width:12%"></colgroup><thead><tr><th>Location</th><th>Guild</th><th>Type</th>');
  swap(M, '<td><select data-jwl="${esc(l)}" data-jwf="t"', '<td>${t==="wh"?"":GUILD.gateSelect(srv,l)}</td><td><select data-jwl="${esc(l)}" data-jwf="t"');
  swap(M, '[["Logistics commander",e.lc?"level "+e.lc:""]]', '[["Logistics commander",e.lc?"level "+e.lc:""],["Guild",t==="wh"?"":GUILD.gateGuild(n,l)]]');
  swap(H, '#tf-jwp table.jw-t{table-layout:fixed;min-width:640px}', '#tf-jwp table.jw-t{table-layout:fixed;min-width:780px}');
  swap(H, '<script src="js/history.js"></script>\n', '<script src="js/history.js"></script>\n<script src="js/gates.js"></script>\n');
  for (const [f, s] of files) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
