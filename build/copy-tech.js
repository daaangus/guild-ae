// Puts "Copy tech" (js/tech-report.js) below "Player Profile" in the right-click menu on a player's name, with the age of the tech under it, and keeps such a report
// from being read as a real battle. build.js runs this on the files it just wrote. It stops with an error if the source page changed too much. test/copy-tech.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  for (const [name, swaps] of [
    ['js/tools/14.js', [
      ['const P=pn?[profLine2(pn)]:[];', 'const P=pn?[profLine2(pn),techLine(pn)]:[];'],
      ['const DEF_OK=', 'const techLine=p=>{let x={t:[]};const n=GUILD.server();try{x=AETECH.player(n,p.id)}catch(e){console.error(e)}const r=x.t.length?GUILD.techReport(n,AEN.canon(p.name),x.p&&x.p.lv,x.t):"";return line("Copy tech",r,r?GUILD.techAge(x.t):x.t.length?"Not enough tech known for a report":"No tech known on "+n+" yet","Tech")};const DEF_OK='],
    ]],
    ['js/tools/05.js', [['if(!text.trim()){o.innerHTML=\'<p class="msg">Paste a battle report first.</p>\';$("saved").textContent="";return}', 'if(!text.trim()){o.innerHTML=\'<p class="msg">Paste a battle report first.</p>\';$("saved").textContent="";return}if(GUILD.madeUp(text)){o.innerHTML="";$("saved").textContent=GUILD.madeUp(text);return}']]],
    ['js/tools/07.js', [['const bs=parsePage2(text);', 'if(GUILD.madeUp(text)){msg(GUILD.madeUp(text));return 0}const bs=parsePage2(text);']]],
    ['js/tools/16.js', [['const no=GUILD.notMine(t);', 'const no=GUILD.madeUp(t)||GUILD.notMine(t);']]],
    ['tools.html', [['<script src="js/links.js', '<script src="js/tech-report.js"></script>\n<script src="js/links.js']]],
  ]) { const f = path.join(root, name); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of swaps) { if (t.split(a).length !== 2) throw new Error('no single match in ' + name + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(f, t); }
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
