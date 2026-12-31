// Names, tab order and left-out tabs that only the guild page uses, applied to the built files. build.js runs this last.
// Links (#tech-reader), element ids and saved data keep their old names, so nothing saved is affected.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const edit = (f, pairs) => {
  const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8');
  for (const [a, b] of pairs) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for: ' + a); t = t.replace(a, () => b); }
  return () => fs.writeFileSync(p, t);
};
// the tabs under Scout, in the order the guild wants; anything not listed stays after them
const ORDER = ['prof', 'tf', 'jw', 'tech'];
const tabs = f => {
  const p = path.join(root, f), t = fs.readFileSync(p, 'utf8'), a = t.indexOf('const ITEMS=[') + 13, z = t.indexOf('];const byId=', a);
  if (a < 13 || z < 0) throw new Error('tab list not found in ' + f);
  const items = t.slice(a, z).split(/,(?=\{id:")/), id = s => s.match(/^\{id:"(\w+)"/)[1], par = s => (s.match(/par:"(\w+)"/) || [])[1] || id(s);
  const scout = items.filter(s => s.includes('m:"scout"')), first = items.indexOf(scout[0]);
  for (const o of ORDER) if (!scout.some(s => id(s) === o)) throw new Error('no tab ' + o);
  const rank = s => { const i = ORDER.indexOf(par(s)); return i < 0 ? ORDER.length : i; };
  const rest = items.filter(s => !scout.includes(s));
  rest.splice(first, 0, ...scout.slice().sort((x, y) => rank(x) - rank(y)));
  fs.writeFileSync(p, t.slice(0, a) + rest.join(',') + t.slice(z));
};
// takes out everything from the text a up to the text b, which stays
const cut = (f, a, b) => {
  const p = path.join(root, f), t = fs.readFileSync(p, 'utf8'), i = t.indexOf(a), z = t.indexOf(b, i);
  if (i < 0 || z < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('cannot cut in ' + f + ' from: ' + a);
  fs.writeFileSync(p, t.slice(0, i) + t.slice(z));
  return t.slice(i, z);
};
// The Events page: no list of parked fleets and no list of pasted pages (what was pasted stays saved),
// and the timer form always open above the recyclers
const events = () => {
  const html = 'tools.html', js = 'js/tools/09.js';
  cut(html, '<details class="panel" id="ev-parkBox">', '<details class="panel" id="ev-recP">');
  const recyclers = cut(html, '<details class="panel" id="ev-recP">', '<details class="panel" id="ev-pasteP">');
  cut(html, '<details class="panel" id="ev-pasteP">', '<details class="panel" id="ev-shotP">');
  edit(html, [
    ['<details class="panel" id="ev-shotP">\n<summary>Add your own timer</summary>', '<section class="panel" id="ev-shotP">\n<h2>Add your own timer</h2>'],
    ['<ul class="watch" id="ev-watch"></ul>\n</details>\n', '<ul class="watch" id="ev-watch"></ul>\n</section>\n' + recyclers],
    ['Empire &gt; Fleets pages in the game with Ctrl+A and Ctrl+C, and paste each one below. The boxes empty once a paste is read, and everything', 'Empire &gt; Fleets pages in the game with Ctrl+A and Ctrl+C, and paste each one here. Everything'],
  ])();
  // the timer form explains itself: labels and the examples in its boxes stay
  cut(html, '<p class="note">Set a timer for anything in the game', '<div class="shotz" id="ev-shotZ"');
  cut(html, '<p class="note" style="margin-top:4px">For Time, type how long is left', '<ul class="watch" id="ev-watch">');
  // every fleet with recyclers in one panel, parked or on its way
  cut(html, '<p class="note">Enter the debris where each fleet sits', '<div id="ev-recs">');
  edit(html, [['<summary id="ev-recSum">Fleets with recyclers that aren’t moving</summary>\n', '<summary id="ev-recSum">Recycler fleets</summary>\n<p class="note">See when each recycler fleet lands and finishes. Enter the debris to start its timer.</p>\n']])();
  cut(js, 'function recsUI(D,now){', 'function viewSet(){');
  edit(js, [['function viewSet(){', fs.readFileSync(path.join(__dirname, 'parts/recyclers.js'), 'utf8') + 'function viewSet(){']])();
  cut(js, 'function status(){', 'function needs(D,now){');
  cut(js, 'const P=D.parked.slice()', '}let LASTD=null;');
  cut(js, 'for(const k of["emp","flt","comp"]){$("ev-"+k+"-clr")', '$("ev-srv").addEventListener("click"');
  edit(js, [['nextFlip=Infinity;status();', 'nextFlip=Infinity;'], ['boxes(true);status();return}', 'boxes(true);return}'], ['$("ev-pasteP").hidden=view==="plan";', ''],
    // the timer form is always open now, so it doesn't open with a line about screenshots
    ['if(!sampler)$("ev-shotMsg").textContent="Reading screenshots isn’t available in this view."', '']])();
};
module.exports = () => {
  const save = [
    edit('tools.html', [
      ['data-t="tech">Tech reader</a>', 'data-t="tech">Battle History</a>'],
      ['<h1>Tech reader</h1>', '<h1>Battle History</h1>'],
      ['<h2 id="tech-listH">Players\' tech</h2>', '<h2 id="tech-listH">Battle History and Tech</h2>'],
    ]),
    edit('js/tools/05.js', [
      ["In your players' tech list", 'In Battle History'],
      ["saved to your players' tech list", 'saved to Battle History'],
      ["Added to your players' tech list", 'Added to Battle History'],
      ["Updated in your players' tech list", 'Updated in Battle History'],
      ["Already in your players' tech list", 'Already in Battle History'],
    ]),
    edit('js/tools/11.js', [
      ['Target finder, Tech reader or Player time zones', 'Target finder, Battle History or Player time zones'],
      ['with them in the Tech reader.', 'with them in Battle History.'],
      ['"Open in tech reader":"Tech reader"', '"Open in Battle History":"Battle History"'],
      ['the rest are in the Tech reader.', 'the rest are in Battle History.'],
    ]),
    edit('js/tools/16.js', [
      ['n:"Tech reader",t:"tech"', 'n:"Battle History",t:"tech"'],
      ['to.push("Tech reader")', 'to.push("Battle History")'],
      ['n:"Tech reader and Invasion report"', 'n:"Battle History and Invasion report"'],
      // no Recyclers tab under Execute: it only opened the recycler section on Events, which stays there
      [`,{id:"recs",m:"act",n:"Recyclers",t:"ev",sub:'#ev-view [data-v="ev"]',jump:"ev-recs",kid:1}`, ''],
      ['{id:"today",m:"act",n:"Today",', '{id:"today",m:"act",n:"Events",'],
      ['to.push("Today")', 'to.push("Events")'],
      ['>Profitability</button>', '>By vulnerability</button>'],
    ]),
  ];
  for (const s of save) s();
  { // the cards on Home that open it, one with pages pasted and one without
    const p = path.join(root, 'js/tools/16.js'), t = fs.readFileSync(p, 'utf8'), a = 'title="Open Today for ${n}" aria-label="${n}: open Today"';
    if (t.split(a).length !== 3) throw new Error('the Home cards changed');
    fs.writeFileSync(p, t.split(a).join('title="Open Events for ${n}" aria-label="${n}: open Events"'));
  }
  events();
  tabs('js/tools/16.js');
};
if (require.main === module) module.exports();
