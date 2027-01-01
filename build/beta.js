// Beta features: Blobwatch and Attack history. Both say "(Beta)" and open only for the owner and the members the owner made beta testers (canTab in js/store.js).
// It also gives Attack history a page of its own under Plan, where build/attack-history.js had put it at the bottom of the Attack planner.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (f, list) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const TODAY = '{id:"today",m:"act",n:"Events"';
  edit('js/tools/16.js', [
    ['n:"Blobwatch",t:"blob"', 'n:"Blobwatch (Beta)",t:"blob"'], [TODAY, '{id:"hist",m:"plan",n:"Attack history (Beta)",t:"hist"},' + TODAY],
    // after a base page, the paste box offers Blobwatch only to those who can open it
    ['.test(what)?{...DEST[k],also:"blob"}', '.test(what)&&GUILD.canTab("blob")?{...DEST[k],also:"blob"}'],
    // moving over a player's name before its first tip has opened caused an error
    ['if(tipFor===p.id&&!$("ptip").hidden)return;', 'if(tipFor===p.id&&!$("ptip")?.hidden)return;'],
  ]);
  edit('js/tools/02.js', [['blob:"blobwatch",', 'blob:"blobwatch",hist:"attack-history",']]);
  edit('tools.html', [
    ['<h1>Blobwatch</h1>', '<h1>Blobwatch (Beta)</h1>'],
    ['\n<section class="panel" id="ev-hist" hidden><h2>Attack history</h2><div id="ev-hList"></div></section>', ''],
    ['<div data-for="blob" id="bl-srv"', '<div data-for="hist" id="hi-srv" role="group" aria-label="Server" hidden></div><div data-for="blob" id="bl-srv"'],
    ['<div id="tab-blob" class="tool" hidden>', '<div id="tab-hist" class="tool" hidden>\n<header><h1>Attack history (Beta)</h1></header>\n<main><div id="ev-hist"></div></main>\n</div>\n<div id="tab-blob" class="tool" hidden>'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
