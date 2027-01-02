// Events: a launch of an attack plan that was cleared stays cleared. Its time is worked out from the plan, the drives and the jump gate, so a change to
// any of those moved it, and a cleared one, known by its time, came back. Once the launch time has passed it is known by the plan's landing time instead.
// A launch still to come that moves by more than 5 minutes does show again, because then it has to be sent at another time.
// build.js runs this after shared-events.js. It stops with an error if the source page changed too much. test/cleared-launches.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  const f = path.join(root, 'js/tools/09.js'); let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of [
    ['const same=(d,k,end)=>d.k===k&&(end?d.end&&Math.abs(d.end-end)<5*6e4:!d.end);', `const landOf=(x,k)=>{const m=/^l\\|([^|]+)\\|/.exec(k),p=m&&(x.plans||[]).find(q=>q.id===m[1]);return p?planOf(p,x,Date.now()).land:0};const same=(d,k,end,x)=>{if(d.k!==k)return false;if(!end||!d.end)return!end&&!d.end;if(Math.abs(d.end-end)<5*6e4)return true;if(end>Date.now()||k.slice(0,2)!=="l|")return false;const L=landOf(x,k);return d.land?!!L&&Math.abs(d.land-L)<5*6e4:Math.abs(d.end-end)<6*36e5};`],
    ['!l.some(d=>d.keep&&same(d,k,end))', '!l.some(d=>d.keep&&same(d,k,end,x))'],
    ['l.some(d=>!d.keep&&same(d,k,end))', 'l.some(d=>!d.keep&&same(d,k,end,x))'],
    ['S.dis.filter(d=>!same(d,k,end))', 'S.dis.filter(d=>!same(d,k,end,S))'],
    ['else if(!was)S.dis.push({k,end,at:now})', 'else if(!was){const land=landOf(S,k);S.dis.push({k,end,at:now,...land?{land}:{}})}'],
    ['({k:d.k,end:+d.end||0,at:+d.at||0,', '({k:d.k,end:+d.end||0,at:+d.at||0,...+d.land>0?{land:+d.land}:{},'],
  ]) { const n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in 09.js for ' + a); t = t.replace(a, () => b); }
  fs.writeFileSync(f, t);
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
