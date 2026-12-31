// A made-up guild kept in memory, for previews. Nothing here reaches the real database, and a refresh starts over.
(() => {
  const store = () => { const m = new Map(); return new Proxy({ getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null },
    { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), enumerable: true, configurable: true } : undefined, get: (t, k) => k in t ? t[k] : k === 'length' ? m.size : m.get(k) }); };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: store() });
  Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
  const ME = 'me', now = Date.now(), day = n => new Date(now - n * 864e5).toISOString().slice(0, 10), since = new Date(now).toISOString();
  let kept = {}; try { kept = JSON.parse(sessionStorage.getItem('pvw') || '{}'); sessionStorage.removeItem('pvw'); } catch (e) { /* starts over */ }
  const VIEWS = ['owner', 'officer', 'admin', 'member'], role = kept.role || 'owner', person = (user_id, name, role, signin = 'discord') => ({ user_id, name, role, signin, created_at: since });
  const T = { members: kept.members || [person(ME, 'Preview tester', role), person('p1', 'Sample captain', role === 'owner' ? 'officer' : 'owner'), person('p2', 'Sample helper', 'admin'), person('p3', 'Sample pilot', 'member'), person('p4', 'sample-trader', 'member', 'username'), person('new', 'sample-kite', 'pending', 'username'), person('p5', 'Sample leaver', 'removed')], records: [], private_records: kept.mine || [] };
  window.previewKeep = r => { try { sessionStorage.setItem('pvw', JSON.stringify({ role: r || role, mine: T.private_records, members: r ? null : T.members })); } catch (e) { /* starts over */ } };
  const words = document.querySelector('#pvw span'), was = () => 'PREVIEW, sample data. You are: ' + role; let t = 0;
  window.previewSay = s => { words.textContent = s; clearTimeout(t); t = setTimeout(() => { words.textContent = was(); }, 6000); };
  const swapRole = document.getElementById('pvw-r'), next = VIEWS[(VIEWS.indexOf(role) + 1) % VIEWS.length];
  words.textContent = 'PREVIEW, sample data. You are: ' + role; swapRole.textContent = 'View as ' + next;
  swapRole.onclick = () => { window.previewKeep(next); location.reload(); };
  // the sign-in page is a separate page with its own made-up guild, shown over the tools
  const frame = document.getElementById('pvw-f'), inOut = document.getElementById('pvw-s');
  window.previewSignIn = () => { const on = frame.hidden; if (on) frame.src = 'signin/index.html'; else frame.removeAttribute('src'); frame.hidden = !on; document.getElementById('pvw').classList.toggle('in', on); inOut.textContent = on ? 'Back to the tools' : 'Sign-in page'; clearTimeout(t); words.textContent = on ? 'PREVIEW of the sign-in page' : was(); };
  inOut.onclick = window.previewSignIn;
  let tick = now - 1e6; const stamp = () => new Date(tick += 1000).toISOString();
  const add = (coll, id, data) => T.records.push({ coll, id, data, deleted: false, added_by: 'other', updated_by: 'other', updated_at: stamp() });
  const names = ['[SMP] Sample Orion', '[SMP] Sample Vega', '[DEMO] Sample Lyra', '[DEMO] Sample Rigel', '[TEST] Sample Nova', '[TEST] Sample Kite'], bare = n => n.replace(/\[[^\]]*\]\s*/, '').toLowerCase();
  const lv = {}, bases = [], fleets = [];
  names.forEach((name, i) => {
    const w = day(i + 1) + ' 12:00', t = {}; ['Laser', 'Armour', 'Missiles', 'Shielding', 'Plasma'].slice(0, 3 + i % 3).forEach((n, j) => { t[n] = { lv: 12 + i + j, w }; });
    add('tech', 'Cosmos|' + bare(name), { srv: 'Cosmos', key: bare(name), name, t, p: { lv: 28.5 + i, w } });
    lv[bare(name)] = [name, 28.5 + i, now - 36e5, 900 + 150 * i, now - 36e5];
    for (let j = 0; j < 3; j++) { const loc = 'C01:' + [23 + i * 9, 40 + j * 7, 21].join(':'); bases.push([loc, 'Sample base ' + (i * 3 + j + 1), name, '', 60 + 10 * j + i]); if (j < 2) fleets.push([loc, 'Sample fleet', name, 4000 * (i + 1) + 900 * j, 0, 0]); }
  });
  add('tflv', 'Cosmos|other', { srv: 'Cosmos', m: lv });
  add('tfgal', 'Cosmos-C01-b', { srv: 'Cosmos', gal: 'C01', kind: 'b', d: { at: now - 36e5, l: bases } }); add('tfgal', 'Cosmos-C01-f', { srv: 'Cosmos', gal: 'C01', kind: 'f', d: { at: now - 36e5, l: fleets } });
  // your own fleets on the way, so that Events has something before and after a night
  const own = [['Sample haulers', 3], ['Sample raiders', 9], ['Sample freighters', 20], ['Sample wing', 31]].map(([n, h], i) => [n, 'Sample port (C01:20:3' + i + ':10)', 'Sample harbor (C01:21:4' + i + ':20)', h + ':12:00', '6,' + i + '00'].join('\t'));
  if (!kept.mine) T.private_records.push({ user_id: ME, coll: 'doc', id: 'events', data: { servers: { Cosmos: { flt: { raw: 'Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\n' + own.join('\n') + '\n', at: now } } }, cur: 'Cosmos', savedAt: now }, updated_at: since });
  const copy = v => JSON.parse(JSON.stringify(v));
  class Q {
    constructor(t) { this.t = t; this.f = []; this.op = 'read'; }
    select() { this.back = true; return this; } order() { return this; } limit(n) { this.n = n; return this; } range(a, b) { this.r = [a, b]; return this; }
    eq(k, v) { this.f.push(x => x[k] === v); return this; } gte(k, v) { this.f.push(x => x[k] >= v); return this; }
    upsert(v, o) { this.op = 'add'; this.v = [].concat(v); this.keep = o.ignoreDuplicates; this.keys = o.onConflict.split(','); return this; } update(v) { this.op = 'edit'; this.v = v; return this; } delete() { this.op = 'drop'; return this; }
    run() {
      const rows = T[this.t], hit = rows.filter(x => this.f.every(f => f(x)));
      if (this.op === 'drop') { T[this.t] = rows.filter(x => !hit.includes(x)); return []; }
      if (this.op === 'edit') { for (const x of hit) Object.assign(x, copy(this.v), { updated_by: ME, updated_at: stamp() }); return hit; }
      if (this.op === 'add') return this.v.flatMap(v => { const o = rows.find(x => this.keys.every(k => x[k] === v[k])); if (o) { if (this.keep) return []; Object.assign(o, copy(v), { updated_at: stamp() }); return [o]; } const n = { deleted: false, added_by: ME, updated_by: ME, ...copy(v), updated_at: stamp() }; rows.push(n); return [n]; });
      const l = hit.sort((a, b) => a.updated_at < b.updated_at ? -1 : 1); return this.r ? l.slice(this.r[0], this.r[1] + 1) : this.n ? l.slice(0, this.n) : l;
    }
    then(a, b) { return new Promise(r => setTimeout(r, 40)).then(() => ({ data: copy(this.run()), error: null, status: 200 })).then(a, b); }
  }
  window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) }, from: t => new Q(t), rpc: async (f, { target, new_role }) => { await new Promise(r => setTimeout(r, 40)); if (f === 'reset_password') return { data: 'sample-4f9c21', error: null }; T.members.find(m => m.user_id === target).role = new_role; return { data: null, error: null, status: 204 }; } }) };
  window.GUILD = { url: '', key: '' };
})();
