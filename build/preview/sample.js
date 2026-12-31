// A made-up guild kept in memory, for previews. Nothing here reaches the real database, and a refresh starts over.
(() => {
  const store = () => { const m = new Map(); return new Proxy({ getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null },
    { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), enumerable: true, configurable: true } : undefined, get: (t, k) => k in t ? t[k] : k === 'length' ? m.size : m.get(k) }); };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: store() });
  Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
  const now = Date.now(), day = n => new Date(now - n * 864e5).toISOString().slice(0, 10), since = new Date(now).toISOString();
  let kept = {}; try { kept = JSON.parse(sessionStorage.getItem('pvw') || '{}'); sessionStorage.removeItem('pvw'); } catch (e) { /* starts over */ }
  const person = (user_id, name, role, signin = 'discord') => ({ user_id, name, role, signin, created_at: since });
  // look at the page as any of these people. Group changes and what each person saved live through the switch.
  const ME = kept.me || 'me';
  const T = { members: kept.members || [person('me', 'Preview tester', 'owner'), person('p1', 'Sample captain', 'officer'), person('p2', 'Sample helper', 'admin'), person('p3', 'Sample pilot', 'member'), person('p4', 'sample-trader', 'member', 'username'), person('p6', 'Sample recruit', 'member'), person('new', 'sample-kite', 'pending', 'username'), person('p5', 'Sample leaver', 'removed')], records: [], private_records: kept.mine || [],
    groups: kept.groups || [{ id: 'g1', name: 'Cosmos guild', servers: ['Cosmos'] }, { id: 'g2', name: 'Altair guild', servers: ['Altair'] }],
    group_members: kept.inside || [['g1', 'p1'], ['g2', 'p1'], ['g1', 'p2'], ['g1', 'p3'], ['g2', 'p4']].map(([group_id, user_id]) => ({ group_id, user_id })) };
  // everyone already gave their player names, so the preview opens on the tools
  if (!kept.mine) for (const [user_id, c, a] of [['me', 'Sample Lyra', 'Sample Altan'], ['p1', 'Sample Rigel', 'Sample Birch'], ['p2', 'Sample Nova', ''], ['p3', 'Sample Kite', ''], ['p4', '', 'Sample Altan'], ['p6', 'Recruit C', '']]) {
    const names = { ...(c ? { Cosmos: { me: c } } : {}), ...(a ? { Altair: { me: a } } : {}) };
    T.private_records.push({ user_id, coll: 'doc', id: 'targets', data: { servers: names } }, { user_id, coll: 'doc', id: 'techasked', data: {} });
  }
  const self = T.members.find(m => m.user_id === ME), role = self.role;
  const sees = who => { const m = T.members.find(x => x.user_id === who); return ['Cosmos', 'Altair'].filter(s => m.role === 'owner' || T.groups.some(g => g.servers.includes(s) && T.group_members.some(x => x.group_id === g.id && x.user_id === who))); };
  window.previewKeep = who => { try { sessionStorage.setItem('pvw', JSON.stringify({ me: who || ME, mine: T.private_records, members: T.members, groups: T.groups, inside: T.group_members })); } catch (e) { /* starts over */ } };
  const words = document.querySelector('#pvw span'), was = () => 'PREVIEW, sample data. View as:'; let t = 0;
  window.previewSay = s => { words.textContent = s; clearTimeout(t); t = setTimeout(() => { words.textContent = was(); }, 6000); };
  const pick = document.getElementById('pvw-r'); words.textContent = was();
  for (const m of T.members) if (m.role !== 'pending' && m.role !== 'removed') pick.append(Object.assign(document.createElement('option'), { value: m.user_id, textContent: m.name + ' (' + m.role + ')', selected: m.user_id === ME }));
  pick.onchange = () => { window.previewKeep(pick.value); location.reload(); };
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
  ['[ALT] Sample Altan', '[ALT] Sample Birch', '[OAK] Sample Cedar'].forEach((name, i) => {
    const w = day(i + 2) + ' 12:00', b = [], f = [], loc = 'A40:' + [31 + i * 8, 52, 11].join(':');
    add('tech', 'Altair|' + bare(name), { srv: 'Altair', key: bare(name), name, t: { Laser: { lv: 15 + i, w }, Plasma: { lv: 9 + i, w } }, p: { lv: 33 + i, w } });
    b.push([loc, 'Altair base ' + (i + 1), name, '', 80 + i]); f.push([loc, 'Altair fleet', name, 9000 * (i + 1), 0, 0]); (window.pvA = window.pvA || { b: [], f: [], m: {} }).b.push(...b); window.pvA.f.push(...f); window.pvA.m[bare(name)] = [name, 33 + i, now - 36e5, 1500 + 200 * i, now - 36e5];
  });
  add('tflv', 'Altair|other', { srv: 'Altair', m: window.pvA.m }); for (const k of ['b', 'f']) add('tfgal', 'Altair-A40-' + k, { srv: 'Altair', gal: 'A40', kind: k, d: { at: now - 36e5, l: window.pvA[k] } }); delete window.pvA;
  add('tflv', 'Cosmos|other', { srv: 'Cosmos', m: lv });
  add('tfgal', 'Cosmos-C01-b', { srv: 'Cosmos', gal: 'C01', kind: 'b', d: { at: now - 36e5, l: bases } }); add('tfgal', 'Cosmos-C01-f', { srv: 'Cosmos', gal: 'C01', kind: 'f', d: { at: now - 36e5, l: fleets } });
  // Blobwatch: one group that grows, one that has mostly left, and a small one
  const blob = (srv, loc, name, owner, h, f, coming = []) => { const at = now - Math.round(h * 36e5); add('blob', srv + '|' + loc + '|' + at, { srv, loc, at, name, owner, f, in: coming.map(([a, b, c, m]) => [a, b, c, at + m * 6e4]) }); };
  const [O, V, , R, N, K] = names;
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 52, [['Alpha', O, 410000], ['Beta', V, 265000]]);
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 27, [['Alpha', O, 410000], ['Beta', V, 390000], ['Wall', N, 520000]]);
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 2, [['Alpha', O, 610000], ['Escort', O, 85000], ['Wall', N, 520000], ['Hammer', R, 740000]], [['Reserve', V, 415000, 190], ['Late wing', K, 60000, 560]]);
  blob('Cosmos', 'C01:62:15:10', 'Sample outpost', N, 30, [['First', N, 330000], ['Second', K, 480000], ['Third', R, 295000]]);
  blob('Cosmos', 'C01:62:15:10', 'Sample outpost', N, 5, [['First', N, 330000]]);
  blob('Cosmos', 'C01:71:50:30', 'Sample yard', K, 8, [['Guard', K, 42000]]);
  blob('Altair', 'A40:52:18:20', 'Sample keep', '[OAK] Sample Cedar', 20, [['Oak one', '[OAK] Sample Cedar', 900000], ['Oak two', '[ALT] Sample Birch', 350000]]);
  // your own fleets on the way, so that Events has something before and after a night
  const own = [['Sample haulers', 3], ['Sample raiders', 9], ['Sample freighters', 20], ['Sample wing', 31]].map(([n, h], i) => [n, 'Sample port (C01:20:3' + i + ':10)', 'Sample harbor (C01:21:4' + i + ':20)', h + ':12:00', '6,' + i + '00'].join('\t'));
  // two recycler fleets parked, one with its debris entered, and the haulers above carry recyclers too
  own.push('Sample recyclers\tSample port (C01:20:30:10)\t\t\t2,400', 'Sample sweepers\tSample moon (C01:25:14:11)\t\t\t800');
  const kinds = ['FT', 'BO', 'HB', 'IB', 'CV', 'RC'], made = [['Sample haulers', 'C01:20:30:10*', 150, '6,000'], ['Sample recyclers', 'C01:20:30:10', 300, '2,400'], ['Sample sweepers', 'C01:25:14:11', 100, '800']]
    .map(([n, at, rc, size]) => [n, at, ...kinds.map(k => k === 'RC' ? rc : k === 'FT' && n === 'Sample haulers' ? 960 : ''), size].join('\t'));
  const comp = { raw: 'Server: Cosmos\nFleet\tLocation\n' + kinds.join('\t') + '\n' + made.join('\n') + '\n', at: now }, deb = { 'L:C01:20:30:10': { deb: '21000', at: now } };
  if (!kept.mine) T.private_records.push({ user_id: ME, coll: 'doc', id: 'events', data: { servers: { Cosmos: { flt: { raw: 'Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\n' + own.join('\n') + '\n', at: now }, comp, deb } }, cur: 'Cosmos', savedAt: now }, updated_at: since });
  const copy = v => JSON.parse(JSON.stringify(v));
  class Q {
    constructor(t) { this.t = t; this.f = []; this.op = 'read'; }
    select() { this.back = true; return this; } order() { return this; } limit(n) { this.n = n; return this; } range(a, b) { this.r = [a, b]; return this; }
    eq(k, v) { this.f.push(x => x[k] === v); return this; } gte(k, v) { this.f.push(x => x[k] >= v); return this; }
    upsert(v, o) { this.op = 'add'; this.v = [].concat(v); this.keep = o.ignoreDuplicates; this.keys = o.onConflict.split(','); return this; } update(v) { this.op = 'edit'; this.v = v; return this; } delete() { this.op = 'drop'; return this; }
    run() {
      const mine = sees(ME), rows = T[this.t], hit = rows.filter(x => this.t === 'records' ? !x.data.srv || mine.includes(x.data.srv) : this.t === 'private_records' ? x.user_id === ME : true).filter(x => this.f.every(f => f(x)));
      if (this.op === 'drop') { T[this.t] = rows.filter(x => !hit.includes(x)); return []; }
      if (this.op === 'edit') { for (const x of hit) Object.assign(x, copy(this.v), { updated_by: ME, updated_at: stamp() }); return hit; }
      if (this.op === 'add') return this.v.flatMap(v => { const o = rows.find(x => this.keys.every(k => x[k] === v[k])); if (o) { if (this.keep) return []; Object.assign(o, copy(v), { updated_at: stamp() }); return [o]; } const n = { deleted: false, added_by: ME, updated_by: ME, ...copy(v), updated_at: stamp() }; rows.push(n); return [n]; });
      const l = hit.sort((a, b) => a.updated_at < b.updated_at ? -1 : 1); return this.r ? l.slice(this.r[0], this.r[1] + 1) : this.n ? l.slice(0, this.n) : l;
    }
    then(a, b) { return new Promise(r => setTimeout(r, 40)).then(() => ({ data: copy(this.run()), error: null, status: 200 })).then(a, b); }
  }
  window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) }, from: t => new Q(t), rpc: async (f, a) => {
      await new Promise(r => setTimeout(r, 40)); const no = { data: null, error: null, status: 204 };
      if (f === 'reset_password') return { data: 'sample-4f9c21', error: null };
      if (f === 'set_role') T.members.find(m => m.user_id === a.target).role = a.new_role;
      if (f !== 'set_role' && role !== 'owner') return { data: null, status: 403, error: { message: 'Only the owner can do that' } };
      if (f === 'save_group') { const g = T.groups.find(x => x.id === a.gid); if (g) Object.assign(g, { name: a.new_name, servers: a.new_servers }); else T.groups.push({ id: 'g' + Date.now(), name: a.new_name, servers: a.new_servers }); }
      if (f === 'drop_group') { T.groups = T.groups.filter(g => g.id !== a.gid); T.group_members = T.group_members.filter(x => x.group_id !== a.gid); }
      if (f === 'set_group') { T.group_members = T.group_members.filter(x => !(x.group_id === a.gid && x.user_id === a.target)); if (a.inside) T.group_members.push({ group_id: a.gid, user_id: a.target }); }
      return no; } }) };
  window.GUILD = { url: '', key: '' };
})();
