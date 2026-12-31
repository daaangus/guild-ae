// The time zone a member picked in account settings. Every tool reads and shows times with the browser's Date, so the zone is changed there,
// once, before the tools open: getHours, setHours, toLocaleString, new Date(2026, 11, 31) and typed dates all follow it. Without a picked
// zone nothing is touched and the device's own zone counts. Moments (milliseconds) are never changed.
(() => {
  const G = window.GUILD = window.GUILD || {}, D = window.Date, P = D.prototype, F = Intl.DateTimeFormat, utc = D.UTC, own = P.getTimezoneOffset, Q = 9e5;
  G.zone = '';
  // the device's own offset, for the clock in a pasted game page
  G.deviceOffset = () => own.call(new D());
  G.deviceZone = new F().resolvedOptions().timeZone || 'UTC';
  G.goodZone = z => { try { return !!z && typeof z === 'string' && !!new F('en-US', { timeZone: z }); } catch (e) { return false; } };
  // how far a zone is ahead of UTC at a moment, in milliseconds. Zones only change on a quarter of an hour, so each quarter is looked up once.
  G.zoneAhead = z => {
    const f = new F('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short' }), seen = new Map();
    return t => {
      const q = Math.floor(t / Q); let o = seen.get(q); if (o !== undefined) return o;
      const p = {}; for (const x of f.formatToParts(q * Q)) p[x.type] = x.value;
      const w = new D(0); w.setUTCFullYear(p.era === 'BC' ? 1 - p.year : +p.year, p.month - 1, +p.day); w.setUTCHours(+p.hour, +p.minute, +p.second);
      o = w.getTime() - q * Q; if (seen.size > 5e4) seen.clear(); seen.set(q, o); return o;
    };
  };
  G.useZone = z => {
    if (G.zone || !G.goodZone(z)) return; G.zone = z;
    const ahead = G.zoneAhead(z), p2 = n => String(n).padStart(2, '0'), get = P.getTime, set = P.setTime, bare = P.toLocaleString;
    // the moment as if its clock time were UTC, and back. A clock time that daylight saving skips moves on; one that comes twice is the first.
    const wall = d => { const t = get.call(d); return new D(t + (isNaN(t) ? 0 : ahead(t))); };
    const moment = w => { if (isNaN(w)) return NaN; const a = ahead(w - 864e5), b = ahead(w + 864e5); return ahead(w - a) === a ? w - a : ahead(w - b) === b ? w - b : w - a; };
    const def = (n, f) => Object.defineProperty(P, n, { configurable: true, writable: true, value: f });
    for (const k of ['FullYear', 'Month', 'Date', 'Hours', 'Minutes', 'Seconds', 'Milliseconds']) {
      const g = P['getUTC' + k], s = P['setUTC' + k];
      def('get' + k, function () { return g.call(wall(this)); });
      def('set' + k, function (...a) { let w = wall(this); if (isNaN(get.call(w)) && k === 'FullYear') w = new D(0); s.apply(w, a); return set.call(this, moment(get.call(w))); });
    }
    def('getDay', function () { return P.getUTCDay.call(wall(this)); });
    def('getTimezoneOffset', function () { const t = get.call(this); return isNaN(t) ? NaN : -ahead(t) / 6e4; });
    for (const k of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) { const f = k === 'toLocaleString' ? bare : P[k]; def(k, function (l, o) { return f.call(this, l, o && o.timeZone ? o : { ...o, timeZone: z }); }); }
    const day = d => { const [w, n, m, y] = P.toUTCString.call(wall(d)).replace(',', '').split(' '); return [w, m, n, y].join(' '); };
    const time = d => { const w = P.toISOString.call(wall(d)).split('T')[1].slice(0, 8), o = ahead(get.call(d)) / 6e4, a = Math.abs(o); return w + ' GMT' + (o < 0 ? '-' : '+') + p2(Math.floor(a / 60)) + p2(a % 60); };
    const say = f => function () { return isNaN(get.call(this)) ? 'Invalid Date' : f(this); };
    def('toDateString', say(day)); def('toTimeString', say(time)); def('toString', say(d => day(d) + ' ' + time(d)));
    // text without a zone of its own is a time in the picked zone. A date alone, written 2026-12-31, is UTC, as everywhere in JavaScript.
    const parse = D.parse, parsed = s => {
      s = String(s); const t = parse.call(D, s), iso = /^\s*[+-]?\d{4,6}-\d{2}(-\d{2})?/.test(s);
      if (isNaN(t) || /(Z|\b(GMT|UTC?|[ECMP][SD]T)\b.*|:\d{2}(\.\d+)?\s*[+-]\d{2}:?\d{2}(\s*\(.*\))?)\s*$/i.test(s) || (iso && /^\s*[+-]?\d{4,6}(-\d{2}){0,2}\s*$/.test(s))) return t;
      const w = parse.call(D, s + (iso ? 'Z' : ' UTC')); return moment(isNaN(w) ? t - own.call(new D(t)) * 6e4 : w);
    };
    const At = window.Date = new Proxy(D, {
      construct(T, a, N) {
        if (a.length > 1) { const y = +a[0], w = utc(...a); a = [moment(y >= 0 && y < 100 ? utc(1900 + y, ...a.slice(1)) : w)]; } else if (typeof a[0] === 'string') a = [parsed(a[0])];
        return Reflect.construct(T, a, N === At ? T : N);
      },
      apply: () => new At().toString(),
      get: (T, k) => k === 'parse' ? parsed : Reflect.get(T, k),
    });
    Object.defineProperty(P, 'constructor', { configurable: true, writable: true, value: At });
    const withZone = a => a[1] && a[1].timeZone ? a : [a[0], { ...a[1], timeZone: z }];
    Intl.DateTimeFormat = new Proxy(F, { construct: (T, a, N) => Reflect.construct(T, withZone(a), N === Intl.DateTimeFormat ? T : N), apply: (T, me, a) => T(...withZone(a)) });
  };
})();
