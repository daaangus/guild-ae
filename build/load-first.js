// What the database holds always wins when a tool opens. The tools start out blank, and used to compare times with the saved record: anything that saved
// in the moment before the record arrived, such as a server button pressed by js/server.js, made the blank copy look newer and it was saved over the record.
// build.js runs this on the files it just wrote. It stops with an error if the source page changed too much. test/load-first.js checks it.
const fs = require('fs'), path = require('path');
module.exports = root => {
  for (const [name, a, b] of [
    ['05.js', 'if(r&&r.savedAt>TL.savedAt){', 'if(r){'],
    ['08.js', 'if(r&&(+r.savedAt||0)>(+S.savedAt||0)){', 'if(r){'],
    ['09.js', 'if(r&&r.savedAt>(+ALL.savedAt||0)){', 'if(r){'],
    ['10.js', 'if(r&&r.savedAt>ALL.savedAt){', 'if(r){'],
  ]) { const f = path.join(root, 'js/tools', name), t = fs.readFileSync(f, 'utf8'), n = t.split(a).length - 1; if (n !== 1) throw new Error(n + ' matches in ' + name + ' for ' + a); fs.writeFileSync(f, t.replace(a, () => b)); }
};
if (require.main === module) module.exports(path.join(__dirname, '..'));
