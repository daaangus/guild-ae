// Idle bases on Events: research with nothing running counts as idle, as construction and production already did, and the member can ignore idle construction and idle research (js/idle.js).
// Only bases that are idle on the pasted page are ignored. A timer that runs out after the paste stays and turns red, until it is dismissed or a newer page is pasted.
// build.js runs this last, after event-colors.js. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => {
    const f = path.join(root, name); let t = fs.readFileSync(f, 'utf8');
    for (const [a, b] of swaps) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a.slice(0, 80)); t = t.split(a).join(b); }
    fs.writeFileSync(f, t);
  };
  edit('js/tools/09.js', [
    ['idle=[],stalled=[],noRes=[];', 'idle=[],stalled=[];'],
    // the Empire page leaves the research cell empty at a base without research; a base whose other two queues can't be read says nothing
    ['if(!q){if(k==="res")noRes.push(b.name);continue}if(q.idle){if(k!=="res")idle.push({k,b});continue}', 'if(!q||q.idle){if((q||k==="res"&&b.con&&b.prod)&&!GUILD.idleOff(k))idle.push({k,b});continue}'],
    ['ev.sort((a,b)=>a.end-b.end);return{bases,fleets,ev,idle,stalled,noRes,', 'ev.sort((a,b)=>a.end-b.end);return{bases,fleets,ev,idle,stalled,'],
    ['for(const k of["con","prod"]){const l=by(k);', 'for(const k of["con","prod","res"]){const l=by(k);'],
    ['KIND[k]+" has nothing building at "', 'KIND[k]+(k==="res"?" has nothing running at ":" has nothing building at ")'],
    ['if(D.noRes.length)foot.push("No research running at "+D.noRes.length+" of "+D.bases.length+" bases.");', ''],
    // dismissing one asks about the rest
    ['{const live=new Set;try{const D0=data(S);', 'const kind=(k.match(/^idle\\|(con|res)\\|/)||[])[1];{const live=new Set;try{const D0=data(S);'],
    ['else if(!was)S.dis.push({k,end,at:now});save();render()});', 'else if(!was)S.dis.push({k,end,at:now});save();render();if(!was&&kind)GUILD.askIdle(kind)});document.addEventListener("ae-idle",()=>render());'],
  ]);
  edit('tools.html', [
    ['<div id="mt-alerts"></div></section>', '<div id="mt-alerts"></div><div id="mt-idle"></div></section>'],
    ['<script src="js/alerts.js"></script>', '<script src="js/alerts.js"></script>\n<script src="js/idle.js"></script>'],
  ]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
