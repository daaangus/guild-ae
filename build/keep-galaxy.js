// A paste that shows only part of a galaxy is added to the saved bases and fleets there, and never takes their place.
// So is the page of a single astro, opened from the map.
// A base page without its top lines is still read as a base page, and never as a galaxy.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const TF = 'js/tools/10.js', BOX = 'js/tools/16.js', read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('the galaxy pastes changed: ' + a); return t.replace(a, () => b); };
  let t = read(TF), u = read(BOX);
  // bases stay where they are, so a whole galaxy lists nearly all of the saved ones again; fleets move, so there the number of systems tells
  const JOIN = `function joinGal(old,now,l,fl,part){const o=old&&old.l||[],has=new Set(l.map(r=>r[0])),sys=a=>new Set(a.map(r=>r[0].slice(0,9))).size;` +
    `if(!o.length||!part&&(fl?sys(l)*2>=sys(o):o.filter(r=>has.has(r[0])).length*4>=o.length*3))return{at:now,l,kept:0};` +
    `const m=new Map(o.map(r=>[r[0],r])),rest=o.filter(r=>!has.has(r[0]));` +
    // the age stays that of the older rows, so nothing old looks fresh
    `return{at:old.at,l:[...rest,...(fl?l:l.map(r=>!r[2]&&m.get(r[0])||r))],kept:rest.length}}`;
  t = swap(t, 'function addGal(t,m){', JOIN + 'function addGal(t,m){');
  t = swap(t, 'G.b={at:now,l:[...y.b.values()]};p.push(y.b.size+" base"+(y.b.size===1?"":"s"))', 'const j=joinGal(G.b,now,[...y.b.values()]);G.b={at:j.at,l:j.l};p.push(y.b.size+" base"+(y.b.size===1?"":"s")+(j.kept?" (kept the other "+j.kept+" saved there)":""))');
  t = swap(t, 'G.f={at:now,l:y.f};p.push(y.f.length+" fleet"+(y.f.length===1?"":"s"))', 'const j=joinGal(G.f,now,y.f,1);G.f={at:j.at,l:j.l};p.push(y.f.length+" fleet"+(y.f.length===1?"":"s")+(j.kept?" (kept the other "+j.kept+" saved there)":""))');
  const PAGE = '/Linked to\\s+Player\\s+Distance/.test(t)||/Pillage value [\\d,]+ credits/.test(t)';
  t = swap(t, '/Base Owner/.test(t)&&/Defenses/.test(t)}', '/Base Owner/.test(t)&&/Defenses/.test(t)||' + PAGE + '}');
  u = swap(u, '/Base Owner/.test(t)&&/Defenses/.test(t))return', '/Base Owner/.test(t)&&/Defenses/.test(t)||' + PAGE + ')return');
  // without the top lines, the first location may be a trade route's other end: that isn't this base
  const at = t.indexOf('function parseBasePage(t){'), z = t.indexOf('i=L.findIndex(l=>/^\\s*Linked to', at);
  if (at < 0 || z < 0) throw new Error('the base page reader changed');
  t = t.slice(0, at) + swap(t.slice(at, z), 'const m=t.match(LOCR)', 'const m=t.split(/Linked to\\s+Player/)[0].match(LOCR)') + t.slice(z);
  t = swap(t, "I couldn't find the location on that page.", "I couldn't find the location on that page, so nothing was saved. Copy the whole page with Ctrl+A and paste it again.");
  // the page of one astro, opened from the game's map: its base and fleets go to that location, and nothing else changes
  const ASTRO = String.raw`const ASTL=/\bGalaxy\s+[A-Z]\d\d\b[^\n]*\(([A-Z]\d\d:\d\d:\d\d:\d\d)\)/;function isAstro(t){return/Astro Type:/.test(t)&&ASTL.test(t)}` +
    String.raw`function parseAstro(t){const L=LNS(t),o={loc:t.match(ASTL)[1],b:null,f:[]},age=(t.match(/Recorded data from\s+([^\n]*?ago)/i)||[])[1]||"",cut=s=>s.split("\t").map(x=>x.trim());` +
    String.raw`let i=L.findIndex(l=>/^\s*Base\t\s*Owner\t\s*Occupier\t\s*Economy\s*$/.test(l));if(i>=0){const c=cut(L[i+1]||"");if(c.length>=4&&c[1])o.b=[o.loc,s60(c[0]),s60(c[1]),/^[-\u2013\u2014]?$/.test(c[2])?"":s60(c[2]),/^\d/.test(c[3])?bnum(c[3].split("/")[0]):null]}` +
    String.raw`i=L.findIndex((l,j)=>/^\s*Fleet\s+Player\s+Arrival\s+Size\s*$/.test(l)||l.trim()==="Fleet"&&/^Player\s+Arrival\s+Size$/.test(L.slice(j+1,j+4).map(x=>x.trim()).join(" ")));if(i>=0)for(let j=i+(L[i].trim()==="Fleet"?4:1);j<L.length;j++){const c=cut(L[j]);if(c.length<4||!c[1])break;const rec=REC.test(c[0]);o.f.push([o.loc,rec?s60(age||c[0]):s60(c[0]),s60(c[1]),bnum(c[3].split("(")[0]),/\d+:\d{2}:\d{2}|@/.test(c[2])?1:0,rec?1:0])}return o}` +
    String.raw`function addAstro(t){const o=parseAstro(t),g=o.loc.slice(0,3),sv=srvOfLoc(o.loc),now=Date.now(),n=o.f.length;if(!o.b&&!n)return'<span class="warn">I found no base or fleets on that page, so nothing was changed.</span>';if(sv!==ALL.cur){pick(sv);fill()}` +
    'const G=S.gals[g]||(S.gals[g]={});for(const[k,l]of[["b",o.b?[o.b]:[]],["f",o.f]])if(l.length){const j=joinGal(G[k],now,l,k==="f",1);G[k]={at:j.at,l:j.l}}S.gal=g;save();' +
    'return`Saved ${[o.b?"the base":"",n?n+" fleet"+(n===1?"":"s"):""].filter(Boolean).join(" and ")} at ${esc(o.loc)}. Everything else saved in ${g} was kept.`}';
  t = swap(t, 'function addPage(t,want){', ASTRO + 'function addPage(t,want){');
  t = swap(t, 'if(!fp&&!bp)return"";', 'if(!fp&&!bp)return isAstro(t)?addAstro(t):"";');
  u = swap(u, 'if(/Base Name\\tLocation/.test(t)||', 'if(/Astro Type:/.test(t)&&/\\bGalaxy\\s+[A-Z]\\d\\d\\b[^\\n]*\\([A-Z]\\d\\d:/.test(t)&&!/Base Name\\tLocation|Base Owner|Linked to\\s+Player/.test(t))return{k:"tf",what:"the page of one astro"};if(/Base Name\\tLocation/.test(t)||');
  fs.writeFileSync(path.join(root, TF), t); fs.writeFileSync(path.join(root, BOX), u);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
