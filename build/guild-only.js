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
};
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
    [on('ev-bed', 'bed') + on('ev-wake', 'wake'), 'window.AESLEEP=v=>{if(takePrefs(okPrefs(v))){showLater=false;render()}};'],
    ['const bedAt=cutoff(now),bi=$("ev-bed"),wi=$("ev-wake"),cw=', 'const bedAt=cutoff(now);GUILD.sleepBox($("ev-sleep"),ALL.bed,ALL.wake);const cw='],
    ['if(document.activeElement!==bi)bi.value=ALL.bed||"";if(document.activeElement!==wi)wi.value=ALL.wake||"";$("ev-bedNote").hidden=!!ALL.wake;', ''],
  ]);
  const page = require('fs').readFileSync(path.join(__dirname, '../tools.html'), 'utf8'), a = page.indexOf('<details class="panel" id="ev-setP">'), z = page.indexOf('</details>\n', a) + 11;
  if (a < 0 || z < 11) throw new Error('the bedtime panel is gone from tools.html');
  edit('tools.html', [[page.slice(a, z), ''], ['<div id="ev-mainv" style="display:grid;gap:18px">\n', '<div id="ev-mainv" style="display:grid;gap:18px">\n<div id="ev-sleep"></div>\n'], ['<p>Only you can see your tech.</p>', '<p>Only you can see your tech and sleep times.</p>'], ['<div id="mt-list"></div>', '<div id="mt-sleep"></div><div id="mt-list"></div>']]);
};
module.exports.sleep = root => sleep(...tools(root));
module.exports.account = root => account(...tools(root));
if (require.main === module) module.exports(path.join(__dirname, '..'));
