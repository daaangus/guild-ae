// One color rule for timers, on Events, Home, the Attack planner and the counts in the top bar:
//   red (late): the time has passed, or nothing is running there. Yellow (due): it ends within the next hour. Anything else has no color.
// A count shows the red ones, or the yellow ones in a yellow circle when nothing is red. Dismissed items have no color and don't count.
// The colors are in css/events.css. js/attacks.js follows the same rule by itself.
// build.js runs this last, on the files it just wrote. It stops with an error if the source page changed too much.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const edit = (name, swaps) => {
    const f = path.join(root, name); let t = fs.readFileSync(f, 'utf8');
    for (const [a, b, many] of swaps) { const n = t.split(a).length - 1; if (!n || (n > 1 && !many)) throw new Error(n + ' matches in ' + name + ' for ' + a.slice(0, 80)); t = t.split(a).join(b); }
    fs.writeFileSync(f, t);
  };
  edit('js/tools/09.js', [
    ['const HOT_LAUNCH=15*6e4;', 'const HOT_LAUNCH=36e5,DUE=36e5,toneOf=(n,now)=>n.end?n.end<=now?"late":n.end-now<=DUE?"due":"":n.cd==="Idle"?"late":"";'],
    [',hot:true', '', true], [',hot:false', '', true],
    // what a passed launch or landing says stays as long as it is red
    ['left<=HOT_FLEET&&left>-15*6e4', 'left<=HOT_FLEET', true], ['left<=HOT_LAUNCH&&left>-5*6e4', 'left<=HOT_LAUNCH'],
    // red first, then queues without a timer, then by time
    ['need.sort((a,b)=>(a.end?1:0)-(b.end?1:0)||(a.end||0)-(b.end||0));return need', 'const rk=n=>toneOf(n,now)==="late"?0:n.end?2:1;need.sort((a,b)=>rk(a)-rk(b)||(a.end||0)-(b.end||0));return need'],
    // drawn again at the moment something turns yellow or red
    ['inNeed=new Set(need.map(n=>n.id));', 'inNeed=new Set(need.map(n=>n.id));for(const n of need)if(n.end>now)nextFlip=Math.min(nextFlip,n.end-DUE>now?n.end-DUE:n.end);'],
    ['<li class="${n.hot?"hot":""}${g?" gone":""}">', '<li class="${g?"gone":toneOf(n,now)}">'],
    ['soon=!g&&!done&&(e.type==="fleet"?e.tier==="key"&&left<=HOT_FLEET:e.type==="watch"?left<=HOT_FLEET:e.type==="atk"?e.launch&&left<=HOT_LAUNCH:e.last&&left<=HOT_IDLE);', 'soon=!g&&!done&&left<=DUE;'],
    ['${done?"done":soon?"soon":', '${done?"done":soon?"due":'], ['<span class="cd${soon?" hot":""}"', '<span class="cd"'],
    ['<span class="chip idle">then empty</span>', '<span class="chip">then empty</span>'], ['<span class="chip${e.tier==="key"?" idle":""}">', '<span class="chip">'],
    ['r.launch-now<=HOT_LAUNCH?" hot":""', 'r.launch-now<=HOT_LAUNCH?" due":""'],
    ['exp:need.filter(q=>q.end&&q.end<=now).length,need:need.map(q=>({', 'late:need.filter(q=>toneOf(q,now)==="late").length,due:need.filter(q=>toneOf(q,now)==="due").length,need:need.map(q=>({tone:toneOf(q,now),'],
  ]);
  edit('js/tools/16.js', [
    ['<div class="hm-row hot"><span class="hm-k">Now</span>', '<div class="hm-row ${top.tone}"><span class="hm-k">Now</span>'],
    ['cnt:()=>needAll()}', 'cnt:()=>needAll().n,tone:()=>needAll().w}'],
    ['const needBy=()=>{const S=sumBy();if(!S)return null;const o={};for(const[k,v]of Object.entries(S))o[k]=v&&v.exp||0;return o};',
      'const tally=(late,due)=>late?{n:late,w:"late"}:due?{n:due,w:"due"}:{n:0,w:""};const needBy=()=>{const S=sumBy();if(!S)return null;const o={};for(const[k,v]of Object.entries(S))o[k]=tally(v&&v.late||0,v&&v.due||0);return o};'],
    // the counts also follow the clock while another page is open
    ['setInterval(()=>{try{srvTimers()}catch(e){}},1e3);const needAll=()=>{const o=needBy();return o?Object.values(o).reduce((a,b)=>a+b,0):needN()};',
      'let cntWas="";setInterval(()=>{try{srvTimers();const k=JSON.stringify(needBy());if(k!==cntWas){cntWas=k;soon()}}catch(e){}},1e3);const needAll=()=>{const o=needBy();if(!o)return tally(needN(),0);const sum=w=>Object.values(o).reduce((a,b)=>a+(b.w===w?b.n:0),0);return tally(sum("late"),sum("due"))};'],
    ['const n=o[k]||0,v=n?String(n):"";if((b.getAttribute("data-n")||"")!==v){if(v){b.setAttribute("data-n",v);b.setAttribute("aria-label",k+", "+n+" waiting")}else{b.removeAttribute("data-n");b.removeAttribute("aria-label")}}',
      'const{n,w}=o[k]||tally(0,0),v=n?String(n):"";if((b.getAttribute("data-n")||"")!==v||(b.getAttribute("data-w")||"")!==w){if(v){b.setAttribute("data-n",v);b.setAttribute("data-w",w);b.setAttribute("aria-label",k+", "+n+(w==="late"?" overdue":" within the next hour"))}else{b.removeAttribute("data-n");b.removeAttribute("data-w");b.removeAttribute("aria-label")}}'],
    ['if(b.textContent!==n2)b.textContent=n2}', 'if(b.textContent!==n2)b.textContent=n2;if(it.tone)b.classList.toggle("due",it.tone()==="due")}'],
    ['n=needAll(),nt=n?String(n):"";', '{n,w:nw}=needAll(),nt=n?String(n):"";an.classList.toggle("due",nw==="due");'],
  ]);
  edit('tools.html', [['<link rel="stylesheet" href="css/attacks.css">', '<link rel="stylesheet" href="css/attacks.css">\n<link rel="stylesheet" href="css/events.css">']]);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
