function recsUI(D,now){const box=$("ev-recs"),rcOf=f=>{const c=D.comp.get(key(f.name));return c&&c.units.RC||0};
// parked ones first, then the ones on their way in the order they land; a dismissed trip comes back once the fleet is parked
// recyclers parked at one of your own bases are left out; the newer of the Empire page and any page naming the base's owner decides
const atHome=L=>{const o=GUILD.baseOwner(ALL.cur,L);return o&&o.at>(S.emp&&S.emp.at||0)?o.mine:D.bases.some(b=>b.loc===L)};
const every=[...D.recs.map(r=>({f:r.f,rc:r.rc,L:r.f.loc,where:r.where,k:"rp|"+r.fk,end:0})),...D.fleets.filter(f=>f.dst&&rcOf(f)).map(f=>({f,rc:rcOf(f),L:f.dst,where:D.place(f.dst,f.dstName),k:"rm|"+key(f.name)+"|"+f.dst,end:f.end||0,go:true})).sort((a,b)=>(a.end||Infinity)-(b.end||Infinity))],all=every.filter(r=>r.go&&!(r.end&&r.end<=now)||!atHome(r.L));
const off=r=>isDis(S,r.k,r.end),gone=all.filter(off),list=recShow?all:all.filter(r=>!off(r));
$("ev-recSum").textContent="Recycler fleets ("+(all.length-gone.length)+")";
// not redrawn under someone typing a debris number, but as soon as they leave the box or press Enter
if(!box.__on){box.__on=1;box.addEventListener("focusout",()=>setTimeout(render));box.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset.deb!==void 0)e.target.blur()})}
{const a=document.activeElement;if(a&&a.dataset.deb!==void 0&&box.contains(a))return}
const more=gone.length?`<p class="note" style="margin-top:10px">${gone.length} dismissed. <button type="button" id="ev-recShow">${recShow?"Hide dismissed":"Show them"}</button></p>`:"";
box.innerHTML=(list.length?list.map(r=>{const g=off(r),G=(D.groups||{})[r.L],C=G&&G.clear,moving=r.go&&!(r.end&&r.end<=now),t=moving?r.end:C?C.end:0;if(moving&&r.end)nextFlip=Math.min(nextFlip,r.end);
const st=moving?"On the way from "+esc(D.place(r.f.loc,r.f.locName))+(r.end?", lands <b>"+esc(clock(r.end))+"</b>":""):r.go?"Landed "+esc(clock(r.end)):"Parked";
return`<div class="row${g?" gone":""}"><span class="cd"${t?` data-end="${t}"`:""}>${t?esc(cd(t-now)):"–"}</span><span>${esc(r.f.name)} ${moving?"to":"at"} ${esc(r.where)}<small>${st} · size ${esc(fmt(r.f.size))}</small>${debIn("L:"+r.L,r.rc,shareNote(r.L)||(C?`<span>All collected at <b>${esc(clock(C.end))}</b> after ${C.ticks} ${C.ticks===1?"tick":"ticks"}</span>`:""))}</span><span class="at"><button type="button" class="dk" data-dk="${esc(r.k)}" data-de="${r.end}">${g?"Bring back":"Dismiss"}</button></span></div>`}).join(""):`<p class="note">${gone.length?"All of them are dismissed.":every.length?"All your recyclers are at your own bases.":S.comp?"None of your fleets carry recyclers.":"Paste your Empire &gt; Fleets page so I can see which fleets carry recyclers."}</p>`)+more}
