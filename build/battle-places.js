// The battle list of the Invasion report: one line per battle, the newest first. Battles that come right after each other at the same place are one group,
// so a place can be there more than once. Another sort groups whatever is then next to each other.
// build.js runs this on the files it just wrote. It stops with an error if the source page changed too much. test/ignore.js checks it.
const fs = require('fs'), path = require('path');
const list = String.raw`renderLocs02=function(){if(!S.reports.length){$("locs").innerHTML='<p class="muted">No battles yet.</p>';return}
const tm=r=>{const t=timeOf(r);return t===Infinity?-Infinity:t},by=(a,b)=>a===b?0:a<b?-1:1,uniq=l=>[...new Set(l)];
const L=S.reports.map((r,i)=>{const ps=r.players.filter(p=>String(p.name||"").trim()),me=ps.find(isMe2),en=ps.filter(p=>!isMe2(p)),k=locKey(r),A=en.filter(p=>p.side==="attacker").map(plName),D=en.filter(p=>p.side!=="attacker").map(plName);
return{r,i,k,name:locLabel2(k)||(k==="?"?"Unknown location":String(r.base||"").trim()||r.location),loc:k==="?"?"":r.location,date:tm(r),opp:me||!A.length||!D.length?uniq([...A,...D]).join(", "):A.join(", ")+" vs "+D.join(", "),side:me?me.side==="attacker"?"you attacked":"you defended":"",mine:r.players.filter(isMe2).reduce((a,p)=>a+lossOf2(p),0),lost:r.players.filter(p=>!isMe2(p)).reduce((a,p)=>a+lossOf2(p),0)}});
L.sort((a,b)=>{const x=a[SORT.k],y=b[SORT.k];return SORT.d*(typeof x==="string"?x.localeCompare(y,void 0,{sensitivity:"base"}):by(x,y))||(SORT.k==="name"?by(a.k,b.k):0)||by(b.date,a.date)||a.i-b.i});
const G=[];for(const x of L){const g=G[G.length-1];if(g&&x.k!=="?"&&g[0].k===x.k)g.push(x);else G.push([x])}
const box=(attr,on,n,label)=>'<input type="checkbox" '+attr+' aria-label="'+esc(label)+'" style="width:20px;min-height:20px;height:20px" '+(on?"checked":"")+(on&&on<n?' data-mixed="1"':"")+">";
const th=(k,l,cls)=>'<th'+(cls?' class="'+cls+'"':"")+(SORT.k===k?' aria-sort="'+(SORT.d>0?"ascending":"descending")+'"':"")+'><button type="button" class="srt" data-isort="'+k+'">'+l+' <span aria-hidden="true">'+(SORT.k===k?SORT.d>0?"▲":"▼":"↕")+"</span></button></th>";
const loc=x=>x.loc&&x.loc!==x.name?' <span class="muted">'+esc(x.loc)+"</span>":"",sum=(g,k)=>g.reduce((a,x)=>a+(x.r.excluded?0:x[k]),0),end=(opp,a,b)=>"<td>"+(esc(opp)||"–")+'</td><td class="n">'+fmt(a)+'</td><td class="n">'+fmt(b)+"</td></tr>";
const one=(x,sub)=>'<tr class="'+(sub?"lr":"lp")+(x.r.excluded?" off":"")+'"><td>'+box('data-rx="'+x.r.id+'"',!x.r.excluded,1,"Count battle "+(x.i+1)+" at "+x.name)+"</td><td"+(sub?' class="ind1"':"")+">"+(sub?'<span class="muted">Battle '+(x.i+1)+(x.side?", "+x.side:"")+"</span>":'<span class="lt1">'+esc(x.name)+"</span>"+loc(x)+(x.side?'<div class="muted">'+x.side+"</div>":""))+'</td><td class="nw">'+esc(shortT(x.r))+"</td>"+end(x.opp,x.mine,x.lost);
const body=G.map(g=>{if(g.length===1)return"<tbody>"+one(g[0])+"</tbody>";const ids=g.map(x=>x.r.id),open=ids.some(i=>locOpen.has(i)),on=g.filter(x=>!x.r.excluded).length,x=g[0];
return'<tbody><tr class="lp'+(on?"":" off")+'"><td>'+box('data-ibx="'+ids.join(" ")+'"',on,g.length,"Count these "+g.length+" battles at "+x.name)+'</td><td><button type="button" class="lt" data-ibt="'+ids.join(" ")+'" aria-expanded="'+open+'">'+(open?"▾":"▸")+" "+esc(x.name)+"</button>"+loc(x)+'<div class="muted">'+(on<g.length?on+" of ":"")+g.length+' battles</div></td><td class="nw">'+esc(shortT(g.reduce((a,b)=>b.date>a.date?b:a).r))+"</td>"+end(uniq(g.map(y=>y.opp).filter(Boolean)).join(", "),sum(g,"mine"),sum(g,"lost"))+(open?g.map(y=>one(y,true)).join(""):"")+"</tbody>"}).join("");
const allOn=L.filter(x=>!x.r.excluded).length;$("locs").innerHTML='<div class="ibar"><button type="button" data-iall="1">Check all</button><button type="button" data-iall="0">Uncheck all</button><span class="muted">'+allOn+" of "+L.length+' battles counted</span></div><div class="scroll"><table class="loct"><thead><tr><th><span style="position:absolute;left:-9999px">Counted</span></th>'+th("name","Location")+th("date","Date")+th("opp","Opponent")+th("mine","You lost","n")+th("lost","They lost","n")+"</tr></thead>"+body+"</table></div>";for(const c of document.querySelectorAll("#tab-inv [data-mixed]"))c.indeterminate=true},`.replace(/\n/g, '');
module.exports = root => {
  const cut = (t, a, b, by, name) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('no single match in ' + name + ' for ' + a); return t.slice(0, i) + by + t.slice(j); };
  const file = (name, run) => { const f = path.join(root, name); fs.writeFileSync(f, run(fs.readFileSync(f, 'utf8'))); };
  file('js/tools/07.js', t => {
    t = cut(t, 'renderLocs02=function(){', 'repHTML2=function(', list, '07.js');
    // everyone starts on the newest first once; a sort picked after that is remembered
    t = cut(t, 'JSON.parse(localStorage.getItem("ae-inv-sort")', '||"null")', 'JSON.parse(localStorage.getItem("ae-inv-order")', '07.js');
    t = cut(t, 'localStorage.setItem("ae-inv-sort"', ',JSON.stringify(SORT)', 'localStorage.setItem("ae-inv-order"', '07.js');
    t = cut(t, '/^(name|date|opp|n|lost)$/', '.test(v.k)', '/^(name|date|opp|mine|lost)$/', '07.js');
    t = cut(t, 'd.isort==="lost"||d.isort==="n"', '?-1:1', 'd.isort==="lost"||d.isort==="mine"', '07.js');
    t = cut(t, 'const plKey=', 'let SORT=', '', '07.js'); t = cut(t, 'const plOpen=', 'const newestFirst=', '', '07.js');
    t = cut(t, 'if(d.iplt!=null){', 'if(d.isort){', 'if(d.ibt!=null){const l=d.ibt.split(" "),on=l.some(i=>locOpen.has(i));for(const i of l)if(on)locOpen.delete(i);else locOpen.add(i);renderLocs2();const b=[...document.querySelectorAll("#inv-locs [data-ibt]")].find(x=>x.dataset.ibt===d.ibt);if(b)b.focus({preventScroll:true});return}', '07.js');
    return cut(t, 'if(el.dataset.ipx!=null){', '});document.addEventListener("change",e=>{const el=e.target;if(!el.closest||!el.closest("#tab-inv"))return;', 'if(el.dataset.ibx!=null){const l=el.dataset.ibx.split(" ");for(const r of S.reports)if(l.includes(r.id))r.excluded=!el.checked;render2()}', '07.js');
  });
  file('tools.html', t => cut(t, 'Grouped by player, then base, then each battle.', '</p><div id="inv-locs">', 'Newest first. Battles in a row at the same location are grouped. Tap a group to open it, and click a column title to sort. Unticked battles aren\u2019t counted. Nothing is deleted.', 'tools.html')
    .replace('#tab-inv table.loct td.ind1{', () => '#tab-inv table.loct tr.lp td div.muted{font-weight:400}#tab-inv table.loct button.lt{padding-left:0}'
      // phones have no column titles: two lines under the location, with the losses named
      + '@media(max-width:700px){#tab-inv table.loct,#tab-inv table.loct tbody{display:block}#tab-inv table.loct tbody tr{display:grid;grid-template-columns:36px minmax(0,1fr) minmax(0,1fr);border-bottom:1px solid var(--line);padding:6px 0}#tab-inv table.loct tbody td{border:0!important;padding:3px 4px;text-align:left;background:none}#tab-inv table.loct td:first-child{grid-row:1/4}#tab-inv table.loct td:nth-child(2){grid-column:2/4}#tab-inv table.loct td:nth-child(5)::before{content:"You lost ";font-weight:400;color:var(--dim)}#tab-inv table.loct td:nth-child(6)::before{content:"They lost ";font-weight:400;color:var(--dim)}}'
      + '#tab-inv table.loct td.ind1{'));
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
