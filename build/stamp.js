// Gives every script and style sheet an address that changes with its contents (js/store.js?v=1a2b3c4d). Browsers keep each file for ten minutes,
// so without this a new page could run together with older scripts right after a release. js/open.js checks the page itself (data-build).
//   node build/stamp.js          after ANY change to css, js, tools.html or index.html, before committing
//   node build/stamp.js off      takes the stamps out again, which the other build steps need when one is run by itself
//   node build/stamp.js check    says whether the stamps are right (test/fresh.js does this too)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const bare = t => t.replace(/(\.(?:js|css))\?v=[0-9a-f]{8}/g, '$1').replace(/ data-build="[0-9a-f]{8}"/, '');
const run = (root, how) => {
  const hash = t => crypto.createHash('sha1').update(t).digest('hex').slice(0, 8), of = f => f + '?v=' + hash(fs.readFileSync(path.join(root, f))), stale = [];
  for (const page of ['index.html', 'tools.html']) {
    const p = path.join(root, page), was = fs.readFileSync(p, 'utf8'); let t = bare(was);
    if (how !== 'off') {
      t = t.replace(/(<script src="|<link rel="stylesheet" href=")((?:js|css)\/[^"?]+)"/g, (m, a, f) => a + of(f) + '"')
        .replace(/ data-files="([^"]+)"/, (m, l) => ' data-files="' + l.split(' ').map(f => of('js/tools/' + f).slice('js/tools/'.length)).join(' ') + '"');
      t = t.replace(/(<script src="js\/open\.js[^"]*")/, (m, a) => a + ' data-build="' + hash(t) + '"');
    }
    if (t !== was) { stale.push(page); if (how !== 'check') fs.writeFileSync(p, t); }
  }
  return stale;
};
module.exports = run; module.exports.bare = bare;
if (require.main === module) { const how = process.argv[2], s = run(path.join(__dirname, '..'), how); if (how === 'check' && s.length) { console.error('Run node build/stamp.js: the stamps in ' + s.join(' and ') + ' are out of date.'); process.exit(1); } }
