// Parts of the tools page that only the guild version has: the Admin page, with Members and Name changes as its tabs, and the Account page.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
const tools = root => {
  const edit = (f, list) => { const p = path.join(root, f); let t = fs.readFileSync(p, 'utf8'); for (const [a, b] of list) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + f + ' for ' + a); t = t.replace(a, () => b); } fs.writeFileSync(p, t); };
  const find = s => { const l = fs.readdirSync(path.join(root, 'js/tools')).filter(f => fs.readFileSync(path.join(root, 'js/tools', f), 'utf8').includes(s)); if (l.length !== 1) throw new Error(l.length + ' files with ' + s); return 'js/tools/' + l[0]; };
  return [edit, find];
};
module.exports = root => {
  const [edit, find] = tools(root);
  // an Admin mode. It has no button beside Home and Scout: the account menu opens it.
  const NAMES = '{id:"names",m:"scout",n:"Name changes"';
  edit(find(NAMES), [['act:"Execute"};', 'act:"Execute",admin:"Admin"};'], [NAMES, '{id:"members",m:"admin",n:"Members",t:"members"},{id:"names",m:"admin",n:"Name changes"']]);
  // only the owner, officers and admins can open its tabs
  const TABS = 'names:"names",prof:"player-profiles"};', SHOW = 'if(!TABS[t])t="tz";';
  edit(find(TABS), [[TABS, 'names:"names",members:"members",prof:"player-profiles"};'], [SHOW, SHOW + 'if((t==="names"||t==="members")&&!document.documentElement.classList.contains("lead"))t="home";']]);
  edit('tools.html', [['<div id="tab-names" class="tool" hidden>', '<div id="tab-members" class="tool" hidden>\n<header><h1>Members</h1></header>\n<main><div id="mb-list"><p>Loading…</p></div><p id="mb-msg" role="status"></p></main>\n</div>\n<div id="tab-names" class="tool" hidden>'], ['<a href="#names" data-t="names">Name changes</a>\n', '']]);
  account(edit, find);
  sleep(edit, find);
  groups(edit, find, root);
  times(edit, find);
  display(edit, find);
  threats(edit, find);
  uploads(edit, find);
  flags(edit, find);
  cats(edit, find);
  invasion(edit, find);
  pastes(edit, find);
  range(edit, find);
  settingTabs(edit, find);
  alerts(edit, find);
  settings(edit, find);
};
// alerts (js/alerts.js): their card, and every coming timer on Events handed over whenever that list is drawn or saved
const alerts = (edit, find) => {
  const FROM = 'const out=[],gone=[];for(const[n,x]of Object.entries(ALL.servers)){if(!x)continue;let D;try{D=data(x)}catch(e){continue}for(const e of D.ev){if(!e.end||e.end<=now||e.end-now>48*36e5)continue;if(isDis(x,e.id,e.end)){gone.push({id:String(e.id).slice(0,160),server:n,title:String(e.title).slice(0,140),end:e.end});continue}out.push({id:String(e.id).slice(0,160),server:n,title:String(e.title).slice(0,140),end:e.end,kind:e.type})}}';
  const page = require('fs').readFileSync(path.join(__dirname, '..', find(FROM)), 'utf8'), a = page.indexOf(FROM), z = page.indexOf('},1500)}', a); if (z < 0) throw new Error('pushTimers changed');
  edit(find(FROM), [[page.slice(a, z + 8), 'const out=[];for(const n of GUILD.servers){const x=ALL.servers[n];if(!x)continue;let D;try{D=data(x)}catch(e){continue}for(const e of D.ev)if(e.end>now&&!isDis(x,e.id,e.end))out.push({id:e.id,server:n,title:e.title,sub:e.sub,end:e.end,type:e.type,launch:e.launch})}GUILD.alertsFrom(out)}'],
    ['aebFire();if(!db||!uid||!loaded)return;clearTimeout(timer);', 'aebFire();if(!db||!uid||!loaded)return;pushTimers(Date.now());clearTimeout(timer);'], ['let lastTimers="",timersT=null;function pushTimers', 'function pushTimers']]);
  edit('tools.html', [['<div id="mt-sleep"></div>', '<div id="mt-sleep"></div><div id="mt-alerts"></div>'], ['<link rel="stylesheet" href="css/tech.css">', '<link rel="stylesheet" href="css/tech.css">\n<link rel="stylesheet" href="css/alerts.css">'], ['<script src="js/names.js"></script>', '<script src="js/alerts.js"></script>\n<script src="js/names.js"></script>']]);
};
module.exports.alerts = root => alerts(...tools(root));
// One page for everything a member sets, called Settings: the page that was Account, with its groups Alerts, Time and Account (js/accountpage.js). Its old address, #account, still works (GUILD.hash in js/store.js).
const settings = (edit, find) => {
  const TIME = '{id:"me-time",m:"me",n:"Time",', SERVER = '{id:"me-server",m:"me",n:"Server",t:"me",jump:"mt-server",kid:1},', ME = '{id:"me",m:"me",n:"Account",t:"me"},';
  edit(find(ME), [['me:"Account"};', 'me:"Settings"};'], [ME, ME.replace('Account', 'Settings')], [TIME, '{id:"me-push",m:"me",n:"Alerts",t:"me",jump:"mt-push",kid:1},' + TIME], [SERVER, '{id:"me-account",m:"me",n:"Account",t:"me",jump:"mt-account",kid:1},'], ['n:"your Account page"', 'n:"your settings"']]);
  edit(find('me:"account",prof:'), [['me:"account",prof:', 'me:"my-settings",prof:'], ['const h=location.hash.slice(1);', 'const h=GUILD.hash();'], ['TABS[x]===location.hash.slice(1))', 'TABS[x]===GUILD.hash())']]);
  const TOP = '<section id="mt-time" ', SRV = '<section id="mt-server" class="mt-group" aria-labelledby="mt-server-h"><h2 id="mt-server-h" tabindex="-1">Server</h2>';
  edit('tools.html', [['<p id="gtz"></p>', '<p id="gtz"></p>\n<div id="al-ask" hidden></div>'], ['<div id="mt-alerts"></div>', ''], ['<h1>Account</h1>', '<h1>Settings</h1>'],
    [TOP, '<section id="mt-push" class="mt-group" aria-labelledby="mt-push-h"><h2 id="mt-push-h" tabindex="-1">Alerts</h2><div id="mt-alerts"></div></section>' + TOP], [SRV, SRV.replace(/mt-server/g, 'mt-account').replace('Server', 'Account')]]);
};
module.exports.settings = root => settings(...tools(root));
// the Account page with the member's own names and tech (js/accountpage.js). The account menu opens it, so it has no button either.
const account = (edit, find) => {
  const MEMBERS = '{id:"members",m:"admin",n:"Members",t:"members"}', KIND = 'function sortOut(t){', DEST = 'const DEST={', JW = 'if(window.AEJW)jwn=AEJW.scan(t).note';
  edit(find(MEMBERS), [['admin:"Admin"};', 'admin:"Admin",me:"Account"};'], [MEMBERS, '{id:"me",m:"me",n:"Account",t:"me"},' + MEMBERS],
    // the paste box at the top knows the Technologies page, and never looks for jump gates in it: it lists the member's own bases
    [KIND, KIND + 'if(GUILD.techPage.isPage(t))return{k:"me",what:"your Technologies page"};'], [DEST, DEST + 'me:{n:"your Account page",send:t=>GUILD.takeTech(t),msg:["mt-msg"],open:"me"},'], [JW, 'if(window.AEJW&&!(r&&r.k==="me"))jwn=AEJW.scan(t).note']]);
  // an attack plan without a Stealth level says so where its threats would be, instead of looking as if there were none
  const THREATS = '${lead==null?"<p>Threats show once I know when the attack is seen.</p>":', INIT = 'd.id="ev-pp";ev.prepend(d);';
  edit(find(THREATS), [[THREATS, '${lead==null?st===""?`<p class="pp-ask"><b>Enter your Stealth level to see threats.</b> Until then I can’t tell which enemy fleets could reach you in time. <button type="button" data-ppask="1">Enter it</button></p>`:"<p>Threats show once I know when the attack is seen.</p>":'], [INIT, INIT + 'd.addEventListener("click",e=>{if(e.target.closest("[data-ppask]")){const i=d.querySelector("[data-ppst]");if(i){i.scrollIntoView({block:"center"});i.focus({preventScroll:true})}}});']]);
  // a pasted Technologies page also sets the planner's own drive levels
  const PLANS = 'window.AEPLANS={list(){';
  edit(find(PLANS), [[PLANS, 'window.AEPLANS={setDrives(n,d){Object.assign(ensureSrv(n),d);save();$("ev-plEd").innerHTML="";render()},list(){']]);
  edit(find('members:"members",prof:'), [['members:"members",prof:', 'members:"members",me:"account",prof:']]);
  edit('tools.html', [['<div id="tab-members" class="tool" hidden>', '<div id="tab-me" class="tool" hidden>\n<header><h1>Account</h1><p id="mt-who"></p><p>Only you can see your tech.</p></header>\n<main><p id="mt-msg" role="status"></p><div id="mt-list"></div></main>\n</div>\n<div id="tab-members" class="tool" hidden>']]);
};
// bedtime and wake time are set on the Account page. The list on Events uses them, and a small box at its top shows them with a link there.
const sleep = (edit, find) => {
  const DEF = 'PREFS=p||{bed:ALL.bed||"23:00",', SAVE = 'function savePrefs(){PREFS={bed:HM(ALL.bed),wake:HM(ALL.wake),at:Date.now()};try{localStorage.setItem(PK,JSON.stringify(PREFS))}catch(e){}if(db&&uid)db.doc("data/users/"+uid+"/eventsPrefs").set(PREFS).catch(()=>{})}';
  const on = (i, k) => '$("' + i + '").addEventListener("change",e=>{const v=e.target.value;if(v&&!HM(v))return;ALL.' + k + '=HM(v);showLater=false;savePrefs();render()});';
  edit(find(DEF), [
    // nobody gets a made-up bedtime any more: without one the list shows everything and asks
    [DEF, 'PREFS=p||{bed:ALL.bed||"",'], [SAVE, ''],
    [on('ev-bed', 'bed') + on('ev-wake', 'wake'), 'window.AESLEEP=v=>{if(takePrefs(okPrefs(v))){showLater=false;render()}};$("tab-ev").addEventListener("input",e=>{if(e.target.dataset.f==="landat")e.target.classList.toggle("no",!e.target.value)});'],
    ['const bedAt=cutoff(now),bi=$("ev-bed"),wi=$("ev-wake"),cw=', 'const bedAt=cutoff(now);GUILD.sleepBox($("ev-sleep"),ALL.bed,ALL.wake);const cw='],
    ['if(document.activeElement!==bi)bi.value=ALL.bed||"";if(document.activeElement!==wi)wi.value=ALL.wake||"";$("ev-bedNote").hidden=!!ALL.wake;', ''],
  ]);
  // Safari fills an empty date box with the current date in blue, so an empty landing time says that it isn't set (colors in css/tech.css)
  const LAND = '"Main fleets land at (your time)"}<input data-f="landat" type="datetime-local"';
  edit(find(LAND), [[LAND, '"Main fleets land at (your time)"}<span class="unset">, not set yet</span><input data-f="landat"${p.landAt>0?"":\' class="no"\'} type="datetime-local"']]);
  const page = require('fs').readFileSync(path.join(__dirname, '../tools.html'), 'utf8'), a = page.indexOf('<details class="panel" id="ev-setP">'), z = page.indexOf('</details>\n', a) + 11;
  if (a < 0 || z < 11) throw new Error('the bedtime panel is gone from tools.html');
  edit('tools.html', [[page.slice(a, z), ''], ['<div id="ev-mainv" style="display:grid;gap:18px">\n', '<div id="ev-mainv" style="display:grid;gap:18px">\n<div id="ev-sleep"></div>\n'], ['<p>Only you can see your tech.</p>', '<p>Only you can see your tech and sleep times.</p>'], ['<div id="mt-list"></div>', '<div id="mt-sleep"></div><div id="mt-list"></div>']]);
};
module.exports.sleep = root => sleep(...tools(root));
// the Data Access tab (groups) on the Admin page, and only the servers of the member's own groups everywhere in the tools
const groups = (edit, find, root) => {
  const MEMBERS = '{id:"members",m:"admin",n:"Members",t:"members"}';
  edit(find(MEMBERS), [[MEMBERS, MEMBERS + ',...(document.documentElement.classList.contains("owner")?[{id:"groups",m:"admin",n:"Groups",t:"groups"}]:[])'],
    ['if(!t.trim())return;const r=sortOut(t);', 'if(!t.trim())return;const no=GUILD.notMine(t);if(no){show("<p>"+esc(no)+"</p>");return}const r=sortOut(t);']]);
  edit(find('names:"names",members:"members",'), [['names:"names",members:"members",', 'names:"names",members:"members",groups:"groups",'], ['t="home";', 't="home";if(t==="groups"&&!document.documentElement.classList.contains("owner"))t="home";']]);
  edit('tools.html', [['<div id="tab-members" class="tool" hidden>', '<div id="tab-groups" class="tool" hidden>\n<header><h1>Data Access</h1></header>\n<main><div id="gr-list"><p>Loading\u2026</p></div><p id="gr-msg" role="status"></p></main>\n</div>\n<div id="tab-members" class="tool" hidden>'],
    ['<script src="js/members.js"></script>', '<script src="js/members.js"></script>\n<script src="js/groups.js"></script>']]);
  { const H = 'Where things stand on both servers. The server buttons above pick which galaxy map shows.', f = fs.readFileSync(path.join(root, 'tools.html'), 'utf8').includes(H) ? 'tools.html' : find(H); edit(f, [[H, 'Where things stand on your servers.']]); }
  // every tool keeps its own list of servers and falls back to Cosmos: use the member's list and its first server instead
  const M = 'GUILD.servers', F = 'GUILD.servers[0]', SWAPS = [['[["Cosmos","C"],["Altair","A"]]', '[["Cosmos","C"],["Altair","A"]].filter(x=>' + M + '.includes(x[0]))'], ['["Cosmos","Altair"]', M], ['||"Cosmos"', '||' + F],
    ['cur:"Cosmos"', 'cur:' + F], ['b.dataset.v:"Cosmos"', 'b.dataset.v:' + F], ['f.srv="Cosmos"', 'f.srv=' + F], ['return"Cosmos"', 'return ' + F], ['?v:"Cosmos"', '?v:' + F], ['v==="Cosmos"||v==="Altair"', M + '.includes(v)'],
    ['[...new Set([...SERVERS,...Object.keys(ALL.servers)])]', 'SERVERS'], ['okName(v.cur)&&out.servers[v.cur]?v.cur:Object.keys(out.servers)[0]', 'SERVERS.includes(v.cur)&&out.servers[v.cur]?v.cur:SERVERS[0]']];
  const seen = SWAPS.map(() => 0), dir = path.join(root, 'js/tools');
  for (const f of fs.readdirSync(dir)) { let t = fs.readFileSync(path.join(dir, f), 'utf8'); const was = t; SWAPS.forEach(([a, b], i) => { const p = t.split(a); seen[i] += p.length - 1; t = p.join(b); }); if (t !== was) fs.writeFileSync(path.join(dir, f), t); }
  seen.forEach((n, i) => { if (!n) throw new Error('no match for ' + SWAPS[i][0]); });
};
// every time in the viewer's own time zone, and a line under the top bar that says so (js/times.js)
const times = (edit, find) => {
  const page = require('fs').readFileSync(path.join(__dirname, '../tools.html'), 'utf8'), SRV = '<div><label for="sc-srv">Server time, hours ahead of UTC</label><input id="sc-srv" type="number" value="1" step="0.5"></div>';
  if (page.split('<nav id="rail" aria-label="Tools"></nav>\n</div>\n').length !== 2) throw new Error('the top bar changed');
  edit('tools.html', [['<nav id="rail" aria-label="Tools"></nav>\n</div>\n', '<nav id="rail" aria-label="Tools"></nav>\n</div>\n<p id="gtz"></p>\n'],
    ['<script src="js/store.js"></script>', '<script src="js/times.js"></script>\n<script src="js/store.js"></script>'],
    [' Times are server time (<span class="srvz">UTC+1</span>).', ''], [' Times shown are server time (<span class="srvz">UTC+1</span>).', ''],
    ['Landing time (your clock, or a countdown)', 'Landing time (your local time, or a countdown)'],
    ['Time as the game shows it (server time), for example 2026-12-17', 'For example 2026-12-17'],
    [SRV, '<input id="sc-srv" type="hidden" value="1">'], ['when you ticked it, in Eastern time.', 'when you ticked it.']]);
  // Scout tracker
  const SC = 'const x=new Date(d.getTime()+srvOff()*36e5);return`${MON[x.getUTCMonth()]} ${x.getUTCDate()}, ${p2(x.getUTCHours())}:${p2(x.getUTCMinutes())}:${p2(x.getUTCSeconds())}`';
  edit(find(SC), [[SC, 'return`${MON[d.getMonth()]} ${d.getDate()}, ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`'], ['+" server time"}.`', '+""}.`']]);
  // Target finder: it was always Eastern time
  const TF = '"en-US",{timeZone:"America/New_York",month:"short"';
  edit(find(TF), [[TF, '"en-US",{month:"short"']]);
  // Battle History: report times are saved in server time, so a paste without a time is stamped in server time too, whoever pastes it
  const NOW = 'const nowStamp=()=>{const d=new Date;return stamp2(d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),p2(d.getMinutes()))};';
  edit(find(NOW), [[NOW, 'const nowStamp=()=>GUILD.serverStamp(Date.now());'],
    ['const d=new Date(x.at);m.set(k,{lv:x.lv,w:x.at?stamp2(d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),p2(d.getMinutes())):"",', 'm.set(k,{lv:x.lv,w:x.at?GUILD.serverStamp(+x.at):"",'],
    ['const showWhen=(w,time)=>{const m=/^(\\d{4})-(\\d{2})-(\\d{2})(?: (\\d{2}:\\d{2}))?$/.exec(w||"");if(!m)return"";return MONS[+m[2]-1]+" "+ +m[3]+", "+m[1]+(time&&m[4]?" "+m[4]:"")};', 'const showWhen=(w,time)=>GUILD.localTime(w,{time:!!time});'],
    ['const dayOf=w=>String(w||"").slice(0,10);', 'const dayOf=w=>showWhen(w);'],
    ['const T=w=>Date.parse(String(w).replace(" ","T"))||0;', 'const T=GUILD.serverMs;']]);
  // Invasion report
  const INV = 'const m=t.match(/(\\d{4})-(\\d{2})-(\\d{2})[ T]+(\\d{1,2}:\\d{2})/);return m?["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][m[2]-1]+" "+ +m[3]+", "+m[4]:t||"No date"';
  edit(find(INV), [[INV, 'return GUILD.localTime(t,{year:false})||t||"No date"'], ['<span class="muted">${esc(r.time||"")} ', '<span class="muted">${esc(shortT(r))} ']]);
  // the pop-up with a whole battle report
  const POP = '[x.srv,x.loc,x.when].filter(Boolean)';
  edit(find(POP), [[POP, '[x.srv,x.loc,GUILD.localTime(x.when)].filter(Boolean)'], ['}else if(/^location$/i.test(k))h=', '}else if(/^time$/i.test(k)&&GUILD.localTime(v))h=E(GUILD.localTime(v));else if(/^location$/i.test(k))h=']]);
  const EV = 'foot.push("Times are in your time zone.");';
  edit(find(EV), [[EV, ''], ['when you want the fleets to land, in server time, and', 'when you want the fleets to land, and']]);
};
// Blobwatch under Scout (js/blobs.js): its page, and every pasted page of a base or its astro handed to it. build.js runs this last, after
// build/keep-galaxy.js, which adds the reader of astro pages.
const blobs = (edit, find) => {
  const JW = '{id:"jw",m:"scout"', TABS = 'names:"names",members:"members",', PUT = 'if(!o.def.length&&!o.tr.length&&o.eco==null)return`<span class="warn">I couldn\'t read the defenses', SAVED = '${fp?"Fleet":"Base page"} saved for ${esc(o.loc)}.';
  edit(find(JW), [[JW, '{id:"blob",m:"scout",n:"Blobwatch",t:"blob"},' + JW],
    // after a base page, the paste box at the top also offers Blobwatch
    ['function send(k,what,t,jwn){const d=DEST[k];', 'function send(k,what,t,jwn){const d=/^(a base page|the page of one astro)$/.test(what)?{...DEST[k],also:"blob"}:DEST[k];']]);
  edit(find(TABS), [[TABS, TABS + 'blob:"blobwatch",']]);
  edit(find(PUT), [['else{' + PUT, 'else{bw=GUILD.blobPage(t);' + PUT], ['function addPage(t,want){', 'function addPage(t,want){let bw="";'], [SAVED, SAVED + '${esc(bw)}'],
    ['function addAstro(t){const o=parseAstro(t),', 'function addAstro(t){const bw=GUILD.blobPage(t),o=parseAstro(t),'], ['Everything else saved in ${g} was kept.', 'Everything else saved in ${g} was kept.${esc(bw)}']]);
  // its set of the header's server buttons: js/server.js keeps every set on one server
  edit('tools.html', [['<div data-for="tf" id="tf-srv"', '<div data-for="blob" id="bl-srv" role="group" aria-label="Server" hidden></div><div data-for="tf" id="tf-srv"'],
    ['<div id="tab-members" class="tool" hidden>', '<div id="tab-blob" class="tool" hidden>\n<header><h1>Blobwatch</h1><p>How big each group of fleets is, and how it changed since the last paste. A blob is fleets from 3 or more players at one base, or a total size of 1,000,000 or more. A Blob or Not blob tag in the Target finder wins. Your own fleets count only at bases with fleets from 3 or more players.</p></header>\n<main><div id="bl-filter" role="group" aria-label="Filters" hidden><label>Minimum total fleet<input id="bl-min" inputmode="text" autocomplete="off" placeholder="Any, or 500k, 2m"></label><label>Galaxy<select id="bl-gal"></select></label><label>Guild<select id="bl-guild"></select></label><button type="button" id="bl-clear" hidden>Clear filters</button></div><p id="bl-count" role="status"></p><div id="bl-list"></div></main>\n</div>\n<div id="tab-members" class="tool" hidden>'],
    ['<link rel="stylesheet" href="css/tech.css">', '<link rel="stylesheet" href="css/tech.css">\n<link rel="stylesheet" href="css/blobs.css">'],
    ['<script src="js/links.js"></script>', '<script src="js/blobs.js"></script>\n<script src="js/links.js"></script>']]);
};
module.exports.blobs = root => blobs(...tools(root));
// the member's own time zone and ages for colors, set on the Account page (js/zone.js and js/display.js)
const display = (edit, find) => {
  edit('tools.html', [['<script src="js/times.js"></script>', '<script src="js/zone.js"></script>\n<script src="js/display.js"></script>\n<script src="js/times.js"></script>'],
    ['<div id="mt-sleep"></div><div id="mt-list"></div>', '<section id="mt-time" class="mt-group" aria-labelledby="mt-time-h"><h2 id="mt-time-h" tabindex="-1">Time</h2><div id="mt-sleep"></div><div id="mt-zoneb"></div><div id="mt-colors"></div></section><section id="mt-server" class="mt-group" aria-labelledby="mt-server-h"><h2 id="mt-server-h" tabindex="-1">Server</h2><div id="mt-list"></div></section>'], ['Only you can see your tech and sleep times.', 'Only you can see your tech and settings.']]);
  // the galaxy circles on Home, which the Target finder's ages use too
  const TONE = 'const tone=ms=>ms==null?"no":ms<6*H?"ok":ms<24*H?"mid":"old";const toneB=ms=>ms==null?"no":ms<7*24*H?"ok":ms<14*24*H?"mid":"old";';
  edit(find(TONE), [[TONE, 'const tone=ms=>GUILD.colorTone("fleets",ms);const toneB=ms=>GUILD.colorTone("bases",ms);']]);
  // the clock in a pasted ticker page is the game's, so it is compared with this device and not with the picked zone
  const OFF = 'new Date().getTimezoneOffset()', f = find(OFF), DEV = '(this device)';
  edit(f, [['loc=now-' + OFF + '*6e4', 'loc=now-GUILD.deviceOffset()*6e4'], ['(a-b)/36e5-' + OFF + '/60', '(a-b)/36e5-GUILD.deviceOffset()/60'], ['x===ME?" ' + DEV + '":""', 'x===ME?GUILD.zone?" (your setting)":" ' + DEV + '":""']]);
};
// Time and Server, the two groups of settings, sit indented under Account beside the tools and jump to their group. js/accountpage.js says which one is in view (GUILD.settingsAt).
const settingTabs = (edit, find) => {
  const ME = '{id:"me",m:"me",n:"Account",t:"me"},', SHOWN = '!x.hide&&GUILD.canTab(x.t)).map(', MARK = 'const it=byId(a.dataset.i);cA(a,';
  edit(find(ME), [[ME, ME + '{id:"me-time",m:"me",n:"Time",t:"me",jump:"mt-time",kid:1},{id:"me-server",m:"me",n:"Server",t:"me",jump:"mt-server",kid:1},'], [SHOWN, '!x.hide&&GUILD.canTab(x.t)&&(x.m!=="me"||!x.jump||GUILD.can("tools"))).map('], [MARK, 'const it=byId(a.dataset.i);if(it.m==="me"&&it.jump){const v=it.jump===GUILD.settingsAt?"true":null;if(a.getAttribute("aria-current")!==v)v?a.setAttribute("aria-current",v):a.removeAttribute("aria-current");continue}cA(a,']]);
};
module.exports.display = root => display(...tools(root));
// Threats is a view of the Target finder's page, but has its own heading and description. The other views keep the page's.
const threats = (edit, find) => {
  const SHOW = 'th.hidden=!isThr;';
  edit(find(SHOW), [[SHOW, SHOW + '{const h=$("tab-tf").querySelector("header h1"),p=$("tab-tf").querySelector("header p");if(!h.dataset.own){h.dataset.own=h.textContent;p.dataset.own=p.textContent}h.textContent=isThr?"Threats":h.dataset.own;p.textContent=isThr?"See which enemy fleets could reach a location you want to attack.":p.dataset.own}']]);
};
module.exports.threats = root => threats(...tools(root));
// Home says how long ago the levels and the member's own tech were uploaded (js/uploads.js)
const uploads = (edit, find) => {
  const GAL = '<section class="panel"><h2>How old your galaxy data is</h2>';
  edit(find(GAL), [[GAL, '${GUILD.uploads()}\n    ' + GAL],
    // a redraw keeps the keyboard on the same button
    ['f.dataset.gal||f.dataset.pp||f.dataset.today:""', 'f.dataset.gal||f.dataset.pp||f.dataset.today||f.dataset.up:""'], ['#hm-body [data-today="${k}"]`', '#hm-body [data-today="${k}"],#hm-body [data-up="${k}"]`']]);
  edit('tools.html', [['<script src="js/accountpage.js"></script>', '<script src="js/accountpage.js"></script>\n<script src="js/uploads.js"></script>']]);
};
module.exports.uploads = root => uploads(...tools(root));
// players whose guild tag changed, on the Name changes tab (js/nameflags.js)
const flags = (edit, find) => {
  const CNT = 'cnt:()=>window.AERF?AERF.count():0', OLD = '<h2>Names to check <span id="rf-count" class="note"></span></h2>';
  edit(find(CNT), [[CNT, 'cnt:()=>(window.AERF?AERF.count():0)+GUILD.flagCount()'], [OLD, '<h2>New names to check <span id="rf-count" class="note"></span></h2>']]);
  edit('tools.html', [['<section class="panel" style="margin-top:18px">\n<h2>Changes so far ', '<section class="panel" id="nf-box" style="margin-top:18px"></section>\n<section class="panel" style="margin-top:18px">\n<h2>Changes so far '],
    ['<script src="js/links.js"></script>', '<script src="js/nameflags.js"></script>\n<script src="js/links.js"></script>']]);
};
// the Permissions tab (categories), and every page, button and paste only for those whose category opens it (GUILD.can and GUILD.canTab in js/store.js)
const cats = (edit, find) => {
  const GROUPS = '...(document.documentElement.classList.contains("owner")?[{id:"groups",m:"admin",n:"Groups",t:"groups"}]:[])';
  const all = 'Object.entries(DEST).map(([k,d])=>', BR = 'br:{n:"Battle History and Invasion report",send:t=>{const a=$("tech-rep");a.value=t;a.dispatchEvent(new Event("paste"));const b=$("inv-paste");b.value=t;$("inv-pasteGo").click()},msg:["tech-saved","inv-pasteMsg"],open:"tech",also:"inv"}';
  edit(find(GROUPS), [[GROUPS, '{id:"cats",m:"admin",n:"Permissions",t:"cats"},{id:"groups",m:"admin",n:"Data Access",t:"groups"}'],
    ['ITEMS.filter(x=>x.m===m&&!x.hide)', 'ITEMS.filter(x=>x.m===m&&!x.hide&&GUILD.canTab(x.t))'],
    ['go(byId(last[m])&&byId(last[m]).m===m?byId(last[m]):ITEMS.find(x=>x.m===m))', 'const ok=x=>x&&x.m===m&&GUILD.canTab(x.t);go(ok(byId(last[m]))?byId(last[m]):ITEMS.find(ok))'],
    ['if(!it||!window.AEN)return;document', 'if(!it||!window.AEN||!GUILD.canTab(it.t))return;document'],
    ['function playerAt(t){', 'function playerAt(t){if(!GUILD.can("tools"))return null;'],
    ['function start(){$("modes").addEventListener("click"', 'function start(){for(const b of document.querySelectorAll("#modes [data-mode]"))b.hidden=!ITEMS.some(x=>x.m===b.dataset.mode&&GUILD.canTab(x.t));$("modes").addEventListener("click"'],
    // the paste box: battle reports go to whichever of their two tools is open to this person, and nothing goes to a closed one
    [BR, 'br:GUILD.can("tools")?GUILD.can("invasion")?{' + BR.slice(4) + ':{n:"Battle History",send:t=>{const a=$("tech-rep");a.value=t;a.dispatchEvent(new Event("paste"))},msg:["tech-saved"],open:"tech"}:{n:"Invasion report",send:t=>{const b=$("inv-paste");b.value=t;$("inv-pasteGo").click()},msg:["inv-pasteMsg"],open:"inv"}'],
    ['const LOCG=', 'if(!GUILD.can("tools"))for(const k of Object.keys(DEST))if(k!=="br"||!GUILD.can("invasion"))delete DEST[k];document.documentElement.classList.toggle("no-paste",!Object.keys(DEST).length);const LOCG='],
    ['if(k!=="tz"&&window.AETZ&&AETZ.feed)', 'if(k!=="tz"&&GUILD.can("tools")&&window.AETZ&&AETZ.feed)'],
    ['const r=sortOut(t);let jwn="";try{if(window.AEJW&&', 'const r=sortOut(t);if(r&&!DEST[r.k]){show("<p>That looks like "+esc(r.what)+". Your category only opens the Invasion report, which reads battle reports.</p>");return}let jwn="";try{if(GUILD.can("tools")&&window.AEJW&&'],
  ]);
  const GATE = 'if((t==="names"||t==="members")&&!document.documentElement.classList.contains("lead"))t="home";if(t==="groups"&&!document.documentElement.classList.contains("owner"))t="home";';
  edit(find(GATE), [[GATE, 'if(!GUILD.canTab(t))t=GUILD.firstTab();'], ['groups:"groups",', 'groups:"groups",cats:"categories",']]);
  edit('tools.html', [['<div id="tab-groups" class="tool" hidden>', '<div id="tab-cats" class="tool" hidden>\n<header><h1>Permissions</h1></header>\n<main><div id="ct-list"><p>Loading\u2026</p></div><p id="ct-msg" role="status"></p></main>\n</div>\n<div id="tab-groups" class="tool" hidden>'],
    ['<script src="js/groups.js"></script>', '<script src="js/groups.js"></script>\n<script src="js/categories.js"></script>']]);
};
// The Invasion report draws itself empty, stamped with the current time, before the saved one arrives, and then took the saved one for older: a reload lost it.
// The database always wins here, so the times aren't compared.
const invasion = (edit, find) => { const OLD = '&&(+r.savedAt||0)>=(+S.savedAt||0)&&(r.reports.length||!S.reports.length)'; edit(find(OLD), [[OLD, '&&(r.reports.length||!S.reports.length)']]); };
module.exports.invasion = root => invasion(...tools(root));
module.exports.cats = root => cats(...tools(root));
module.exports.flags = root => flags(...tools(root));
// The Target finder has no list of saved pastes. The pastes themselves stay saved, and the line beside the paste box still shows how old they are.
const pastes = (edit, find) => {
  const cut = (f, a, z) => { const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0) throw new Error('the saved pastes changed in ' + f); return [t.slice(i, j), '']; };
  const f = find('$("tf-g-list").innerHTML=');
  edit(f, [cut(f, '$("tf-lv-st").innerHTML=', 'const gl=Object.keys(S.gals).sort();'), cut(f, '$("tf-g-list").innerHTML=', 'const{out,cnt,'), cut(f, '$("tf-lv-clr").addEventListener(', 'const inp=(id,k)=>'),
    [',ne=V.filter(r=>r[3]!=null).length,nbe=Object.keys(S.be).length;', ';']]);
  edit('tools.html', [cut('tools.html', '<details class="panel" id="tf-saved">', '<details class="panel" id="tf-range">'), cut('tools.html', '#tab-tf .gl{', '#tab-tf .head{')]);
};
module.exports.pastes = root => pastes(...tools(root));
// Your range is one slim line at the top of the Target finder, and opens to a single row of boxes
const range = (edit, find) => {
  const page = fs.readFileSync(path.join(__dirname, '../tools.html'), 'utf8'), a = page.indexOf('<details class="panel" id="tf-range">'), z = page.indexOf('</details>\n', a) + 11, TOP = '<main>\n<section class="panel" aria-live="polite">\n<div class="head"><h2 style="margin:0">Targets ';
  if (a < 0 || z < 11) throw new Error('the range panel changed in tools.html');
  const box = `<details class="panel" id="tf-range"><summary>Your range <span class="note" id="tf-rng"></span></summary>
<div class="rg-in">
<div><label for="tf-me">Your player name</label><input id="tf-me" type="text" autocomplete="off" spellcheck="false" placeholder="Leaves your bases out"></div>
<div><label for="tf-lvl">Your level</label><input id="tf-lvl" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Not set"></div>
<div><label for="tf-skip">Guild tags to leave out</label><input id="tf-skip" type="text" autocomplete="off" spellcheck="false" placeholder="Separated by commas"></div>
<div class="rg-ck"><label class="chk"><input type="checkbox" id="tf-showf" checked> Show bases with a fleet</label>
<label class="chk"><input type="checkbox" id="tf-showo" checked> Show occupied bases</label></div>
</div>
<p class="st" id="tf-me-st"></p>
</details>
`;
  edit('tools.html', [[page.slice(a, z), ''], [TOP, TOP.replace('<main>\n', '<main>\n' + box)]]);
  const WAS = 'You can attack players above level ${(Math.floor(min*100)/100).toFixed(2)}, which is your level ${ml.toFixed(2)} divided by 1.5. Levels from ${(Math.ceil(ml*150)/100).toFixed(2)} up show in red: those players can\'t attack you, since your level is at or below theirs divided by 1.5.', f = find(WAS);
  edit(f, [[WAS, 'Levels in red, ${(Math.ceil(ml*150)/100).toFixed(2)} and up, can\'t attack you.'], ['rk.toFixed(2)+" from the ranking":"From the Level ranking"', 'rk.toFixed(2):"Not set"'],
    ['under Your range at the bottom of the page to see', 'under Your range at the top of the page to see'], ['Check Your range at the bottom of the page.', 'Check Your range at the top of the page.']]);
};
module.exports.range = root => range(...tools(root));
module.exports.times = root => times(...tools(root));
module.exports.groups = root => groups(...tools(root), root);
module.exports.account = root => account(...tools(root));
if (require.main === module) module.exports(path.join(__dirname, '..'));
