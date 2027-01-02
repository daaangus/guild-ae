// Plunder and repair costs for each battle, in two boxes on its line in the Invasion report's battle list, in place of the two totals at the top
// (build/invasion-costs.js). The plunder box fills itself from a pasted Credits History page (js/plunder.js) until the member types over it.
// Saved with the report: r.plunder and r.repair hold what was typed, S.plunder the lines from the credits pages. The old totals stay saved in S.extras, uncounted.
// build.js runs this after battle-places.js. It stops with an error if the source page changed too much. test/costs.js checks it.
const fs = require('fs'), path = require('path'), one = t => t.replace(/\n/g, '');
module.exports = root => {
  const files = new Map(), read = f => files.get(f) || fs.readFileSync(path.join(root, f), 'utf8');
  const swap = (f, a, b, times = 1) => { const t = read(f), n = t.split(a).length - 1; if (n !== times) throw new Error(n + ' matches in ' + f + ' for ' + a.slice(0, 80)); files.set(f, t.split(a).join(b)); };
  const cut = (f, a, z, b = '') => { const t = read(f), i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0 || t.indexOf(a, i + 1) >= 0) throw new Error('changed in ' + f + ': ' + a.slice(0, 80)); files.set(f, t.slice(0, i) + b + t.slice(j)); };
  const I = 'js/tools/07.js', H = 'tools.html', P = 'js/tools/16.js';
  // the two totals go
  cut(H, '<div class="xsum">', '<span id="inv-shotMsg"');
  cut(I, 'for(const[k,n]of[["tr",t.tr],["repair",t.rep]]){', 'const lk=[...new Set(S.reports.map(locKey))];');
  // the battles now bring plunder and repairs
  swap(I, 'let loot=0,debris=0,pill=0;for(const r of S.reports){if(r.excluded)continue;', 'let loot=0,debris=0,pill=0,tr=0,rep=0;const PL=plun2();for(const r of S.reports){if(r.excluded)continue;tr+=plunOf(r,PL);rep+=num(r.repair);');
  cut(I, 'const tr=ex.filter(', 'const oth=ex.filter(');
  swap(I, '["Trade routes",t.tr]', '["Trade route plunder",t.tr]');
  swap(I, 'const isPillLine=', one(String.raw`const mineAs=r=>new Set([S.me,(GUILD.names()||{})[/^\s*A\d/i.test(r.location||"")?"Altair":"Cosmos"]].map(n=>String(n||"").replace(TAG,"").trim().toLowerCase()).filter(Boolean));
const plun2=()=>GUILD.plunder.match(INVALL||S.reports,S.plunder||[],r=>[r.base,(S.baseNames||{})[locKey(r)]],r=>{const m=mineAs(r);return r.players.some(p=>p.side==="defender"&&(isMe2(p)||m.has(String(p.name||"").trim().toLowerCase())))});
const given=v=>v!=null&&v!=="",plunOf=(r,PL)=>given(r.plunder)?num(r.plunder):PL.by.get(r.id)||0;let looseOpen=false;
const costBoxes=(x,PL)=>[["plunder","Plunder",x.pl],["repair","Repairs",x.rp]].map(([k,l,n])=>'<td class="n rc"><label><span>'+l+'</span><input data-rc="'+k+'" data-rcid="'+x.r.id+'" inputmode="numeric" autocomplete="off" placeholder="0" aria-label="'+esc(l+", battle "+(x.i+1)+" at "+x.name)+'" value="'+(n||k==="plunder"&&given(x.r.plunder)?fmt(n):"")+'"></label>'+(k==="plunder"&&given(x.r.plunder)&&PL.by.get(x.r.id)&&PL.by.get(x.r.id)!==n?"<small>Pasted: "+fmt(PL.by.get(x.r.id))+"</small>":"")+"</td>").join("");
const costMore=PL=>{const s=invSrv(),old=S.extras.filter(x=>(x.kind==="tr"||x.kind==="repair")&&!x.hid&&!isPillLine(x)&&num(x.amount)&&exOn(x)),sumK=k=>old.filter(x=>x.kind===k).reduce((a,x)=>a+num(x.amount),0),parts=[[sumK("tr"),"trade routes"],[sumK("repair"),"repair costs"]].filter(x=>x[0]).map(x=>fmt(x[0])+" "+x[1]);
const L=(S.plunder||[]).filter(x=>(!s||x.srv===s)&&!PL.auto.has(x.id)).sort((a,b)=>a.w<b.w?1:-1),has=new Set(S.reports.map(r=>r.id)),n=L.filter(x=>!has.has(x.r)).length,opts=L.length?S.reports.map(r=>[r.id,(locLabel2(locKey(r))||r.location||"Unknown location")+", "+shortT(r)]):[];
return{top:parts.length?'<p class="muted xold"><span>The totals you typed before, '+parts.join(" and ")+', are no longer counted. Type them on the battles they belong to.</span><button type="button" data-xold>Hide this</button></p>':"",
end:L.length?'<details class="xloose"'+(looseOpen?" open":"")+"><summary>"+(n?n+" plunder line"+(n===1?"":"s")+" without a battle, "+fmt(L.filter(x=>!has.has(x.r)).reduce((a,x)=>a+x.n,0))+" credits":"Plunder you placed by hand")+'</summary><p class="muted">These count once they are on a battle. Paste the missing battle report, or pick the battle here.</p><ul>'+L.map(x=>"<li><span>"+esc(shortT({time:x.w}))+", from "+esc(x.s)+": <b>"+fmt(x.n)+'</b></span><select data-xput="'+x.id+'" aria-label="Battle for this plunder"><option value="">No battle</option>'+opts.map(([id,t])=>'<option value="'+id+'"'+(x.r===id?" selected":"")+">"+esc(t)+"</option>").join("")+"</select></li>").join("")+"</ul></details>":""}};
const isPillLine=`));
  // the list: two more columns, and a box being typed in lives through a redraw
  swap(I, 'renderLocs02=function(){if(!S.reports.length){$("locs").innerHTML=\'<p class="muted">No battles yet.</p>\';return}', one(String.raw`renderLocs02=function(){const PL=plun2(),more=costMore(PL),act=document.activeElement,was=act&&act.dataset&&act.dataset.rc&&$("locs").contains(act)?[act.dataset.rc,act.dataset.rcid,act.value,act.selectionStart,act.selectionEnd]:null;
if(!S.reports.length){$("locs").innerHTML=more.top+'<p class="muted">No battles yet.</p>'+more.end;return}`));
  swap(I, 'lost:r.players.filter(p=>!isMe2(p)).reduce((a,p)=>a+lossOf2(p),0)}});L.sort(', 'lost:r.players.filter(p=>!isMe2(p)).reduce((a,p)=>a+lossOf2(p),0),pl:plunOf(r,PL),rp:num(r.repair)}});L.sort(');
  swap(I, 'end=(opp,a,b)=>"<td>"+(esc(opp)||"–")+\'</td><td class="n">\'+fmt(a)+\'</td><td class="n">\'+fmt(b)+"</td></tr>";', 'end=(opp,a,b,c)=>"<td>"+(esc(opp)||"–")+\'</td><td class="n">\'+fmt(a)+\'</td><td class="n">\'+fmt(b)+"</td>"+c+"</tr>",tot=(l,n)=>\'<td class="n rs" data-l="\'+l+\'">\'+fmt(n)+"</td>";');
  swap(I, 'end(x.opp,x.mine,x.lost)', 'end(x.opp,x.mine,x.lost,costBoxes(x,PL))');
  swap(I, 'sum(g,"mine"),sum(g,"lost"))', 'sum(g,"mine"),sum(g,"lost"),tot("Plunder",sum(g,"pl"))+tot("Repairs",sum(g,"rp")))');
  swap(I, 'th("lost","They lost","n")+"</tr></thead>"+body+"</table></div>";', one(String.raw`th("lost","They lost","n")+th("pl","Plunder","n")+th("rp","Repairs","n")+"</tr></thead>"+body+"</table></div>"+more.end;
if(was){const b=[...$("locs").querySelectorAll("[data-rc]")].find(x=>x.dataset.rc===was[0]&&x.dataset.rcid===was[1]);if(b){b.value=was[2];b.focus({preventScroll:true});b.setSelectionRange(was[3],was[4])}}`));
  swap(I, '$("locs").innerHTML=\'<div class="ibar">', '$("locs").innerHTML=more.top+\'<div class="ibar">');
  swap(I, '/^(name|date|opp|mine|lost)$/', '/^(name|date|opp|mine|lost|pl|rp)$/');
  swap(I, 'd.isort==="lost"||d.isort==="mine"', '/^(lost|mine|pl|rp)$/.test(d.isort)');
  // typing. Empty puts the pasted plunder back; 0 counts none. The redraw waits until the next box has the focus.
  cut(I, 'for(const b of document.querySelectorAll("#tab-inv [data-xsum]"))', '$("addOther").onclick', one(String.raw`$("locs").addEventListener("change",e=>{const b=e.target,d=b.dataset;
if(d.rc){const r=S.reports.find(x=>x.id===d.rcid),v=b.value.trim();if(!r)return;const n=!v?"":/^\s*0+\s*$/.test(v)?0:credits(v),bad=n==null;$("rcMsg").textContent=bad?"Type the credits as a number, like 12,500.":"";if(!bad){if(n==="")delete r[d.rc];else r[d.rc]=n;save2()}
const now=d.rc==="plunder"?plunOf(r,plun2()):num(r.repair);b.value=now||d.rc==="plunder"&&given(r.plunder)?fmt(now):"";setTimeout(render2)}
else if(d.xput){const x=S.plunder.find(y=>y.id===d.xput);if(x){if(b.value)x.r=b.value;else delete x.r;render2()}}});
$("locs").addEventListener("toggle",e=>{if(e.target.matches(".xloose"))looseOpen=e.target.open},true);
$("locs").addEventListener("click",e=>{if(e.target.closest("[data-xold]")){for(const x of S.extras)if((x.kind==="tr"||x.kind==="repair")&&exOn(x))x.hid=1;render2()}});`));
  swap(H, 'Nothing is deleted.</p><div id="inv-locs">', 'Nothing is deleted. Plunder fills in from your credits page, and you can type over it.</p><p id="inv-rcMsg" role="status" style="color:var(--bad);margin:0"></p><div id="inv-locs">');
  // starting over clears the lines too
  swap(I, 'reports:[],extras:[],seenFiles:[],guilds:{}', 'reports:[],extras:[],plunder:[],seenFiles:[],guilds:{}', 2);
  // the credits page, from the paste box at the top or the report's own
  swap(I, 'const bs=parsePage2(text);', one(String.raw`if(GUILD.plunder.isPage(text)){const g=GUILD.plunder.add(text,S.plunder||[],GUILD.server()),F=g.fresh,pl=n=>n+" plunder line"+(n===1?"":"s");S.plunder=[...S.plunder||[],...F];render2();const au=plun2().auto,no=F.filter(x=>!au.has(x.id)).length;
msg(F.length?"Added "+pl(F.length)+", "+fmt(F.reduce((a,x)=>a+x.n,0))+" credits, for "+g.srv+"."+(no?" "+no+" without a battle yet, listed under the battles.":"")+(g.again?" Skipped "+g.again+" already here.":""):g.again?"Nothing new: "+pl(g.again)+" already here.":"No trade route plunder on that credits page.");return 0}const bs=parsePage2(text);`));
  swap(H, '>Paste a whole page of battle reports</label>', '>Paste a whole page of battle reports, or your Credits History page</label>');
  swap(P, 'function sortOut(t){', 'if(GUILD.can("invasion"))Object.defineProperty(DEST,"cr",{value:{n:"Invasion report",send:t=>{const b=$("inv-paste");b.value=t;$("inv-pasteGo").click()},msg:["inv-pasteMsg"],open:"inv"}});function sortOut(t){if(GUILD.plunder.isPage(t))return{k:"cr",what:"your Credits History page"};');
  swap(P, 'if(r&&!DEST[r.k]){', 'if(r&&r.k==="cr"&&!DEST.cr){show("<p>That looks like your Credits History page. Only the Invasion report reads it, and your category doesn’t open that.</p>");return}if(r&&!DEST[r.k]){');
  // Attack history works a battle out the same way, and gives the amounts back when a battle is pasted again after starting over
  swap(I, '{key:keyOf2,loss:lossOf2,tag:guildOf2,num})', '{key:keyOf2,loss:lossOf2,tag:guildOf2,num,plun:(PL=>r=>plunOf(r,PL))(plun2()),again:()=>setTimeout(render2)})');
  swap(H, '<script src="js/store.js"></script>', '<script src="js/plunder.js"></script>\n<script src="js/store.js"></script>');
  for (const [f, s] of files) fs.writeFileSync(path.join(root, f), s);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
