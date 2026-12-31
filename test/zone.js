// A picked time zone gives exactly what a device in that zone gives: js/zone.js against the browser's own dates, around daylight saving changes too.
//   node test/zone.js     (Node stands in for the browser; it starts itself once per device zone)
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const ZONES = ['America/New_York', 'Europe/Berlin', 'Asia/Kolkata', 'Australia/Lord_Howe', 'America/St_Johns', 'Pacific/Auckland', 'Asia/Tokyo', 'UTC'];
if (process.argv[2]) {
  global.window = global; if (process.argv[3]) { require('vm').runInThisContext(fs.readFileSync(path.join(__dirname, '../js/zone.js'), 'utf8')); GUILD.useZone(process.argv[3]); }
  let n = 7; const rnd = m => (n = (n * 48271) % 2147483647) % m, out = [], p2 = x => String(x).padStart(2, '0'), start = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 6000; i++) {
    const t = start + rnd(2 * 365 * 24 * 60) * 6e4, d = new Date(t), a = [2026 + rnd(2), rnd(12), 1 + rnd(28), rnd(24), rnd(60)];
    const e = new Date(t); e.setHours(a[3], a[4], 0, 0); const f = new Date(t); f.setDate(f.getDate() + 1 + rnd(40)); const g = new Date(t); g.setMonth(a[1], a[2]);
    const iso = `${a[0]}-${p2(a[1] + 1)}-${p2(a[2])}`, hm = p2(a[3]) + ':' + p2(a[4]), M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[a[1]];
    out.push([d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getTimezoneOffset(), +e, +f, +g, +new Date(...a), Date.parse(`${iso}T${hm}`), Date.parse(`${iso} ${hm}`), +new Date(`${M} ${a[2]}, ${a[0]} ${a[3] % 12 || 12}:${p2(a[4])} ${a[3] < 12 ? 'AM' : 'PM'}`), Date.parse(iso), Date.parse(`${iso}T${hm}Z`), Date.parse(`${iso}T${hm}:00+05:30`), Date.parse(d.toUTCString()),
      d.toLocaleString('en-US'), d.toLocaleDateString([], { month: 'short', day: 'numeric' }), d.toLocaleTimeString([], { timeZone: 'UTC' }), d.toDateString(), String(d).replace(/ \(.*/, ''), Date.parse(String(d)), d.toISOString(), new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'short' }).format(d)].join('|'));
  }
  const x = new Date(NaN); out.push(String(x), x.getHours(), x instanceof Date, new Date().constructor === Date, Math.abs(new Date() - Date.now()) < 50, typeof Date(), new Date(new Date(5)).getTime(), new Intl.DateTimeFormat().resolvedOptions().timeZone);
  process.stdout.write(out.join('\n'));
} else {
  let bad = 0; const run = (TZ, ...a) => execFileSync(process.execPath, [__filename, 'run', ...a], { env: { ...process.env, TZ }, maxBuffer: 1e9 }).toString().split('\n');
  for (const z of ZONES) { const want = run(z); for (const dev of ['America/New_York', 'Asia/Kolkata']) { const got = run(dev, z), l = want.map((w, i) => i).filter(i => want[i] !== got[i]); if (l.length) { bad++; console.error(z + ' on a device in ' + dev + ': ' + l.length + ' differ, such as\n' + want[l[0]] + '\n' + got[l[0]]); } } }
  if (bad) process.exit(1); console.log('zone: all good');
}
