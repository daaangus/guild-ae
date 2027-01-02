// A made-up guild kept in memory, for previews. Nothing here reaches the real database, and a refresh starts over.
(() => {
  const store = () => { const m = new Map(); return new Proxy({ getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null },
    { ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => m.has(k) ? { value: m.get(k), enumerable: true, configurable: true } : undefined, get: (t, k) => k in t ? t[k] : k === 'length' ? m.size : m.get(k) }); };
  Object.defineProperty(window, 'localStorage', { configurable: true, value: store() });
  Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
  const now = Date.now(), day = n => new Date(now - n * 864e5).toISOString().slice(0, 10), since = new Date(now).toISOString();
  let kept = {}; try { kept = JSON.parse(sessionStorage.getItem('pvw') || '{}'); sessionStorage.removeItem('pvw'); } catch (e) { /* starts over */ }
  const person = (user_id, name, role, signin = 'discord', category = null) => ({ user_id, name, role, signin, category, created_at: since });
  const PERMS = ['tools', 'invasion', 'sleep', 'notes', 'members', 'names', 'delete', 'approve', 'assign', 'reset', 'groups'];
  // look at the page as any of these people. Group changes and what each person saved live through the switch.
  const ME = kept.me || 'me';
  const T = { members: kept.members || [person('me', 'Preview tester', 'owner'), person('p1', 'Sample captain', 'officer'), person('p2', 'Sample helper', 'admin'), { ...person('p3', 'Sample pilot', 'member'), beta: true }, person('p4', 'sample-trader', 'member', 'username'), person('p6', 'Sample recruit', 'member'), person('p7', 'Sample ally', 'member', 'discord', 'c1'), person('p8', 'Sample scout', 'member', 'discord', 'c2'), person('p9', 'Sample newcomer', 'member'), person('new', 'sample-kite', 'pending', 'username'), person('p5', 'Sample leaver', 'removed')], records: [], private_records: kept.mine || [], alert_devices: [], alerts: [],
    categories: kept.cats || [{ id: 'officer', name: 'Officer', perms: ['tools', 'invasion', 'notes', 'members', 'names', 'delete', 'approve'] }, { id: 'admin', name: 'Admin', perms: ['tools', 'invasion', 'members', 'names', 'delete'] }, { id: 'member', name: 'Member', perms: PERMS.slice(0, 2) }, { id: 'c1', name: 'Invasion only', perms: ['invasion'] }, { id: 'c2', name: 'Trusted', perms: ['tools', 'invasion', 'sleep', 'notes'] }],
    groups: kept.groups || [{ id: 'g1', name: 'Cosmos guild', servers: ['Cosmos'] }, { id: 'g2', name: 'Altair guild', servers: ['Altair'] }],
    group_members: kept.inside || [['g1', 'p1'], ['g2', 'p1'], ['g1', 'p2'], ['g1', 'p3'], ['g2', 'p4'], ['g1', 'p7'], ['g1', 'p8'], ['g1', 'p9'], ['g2', 'p9']].map(([group_id, user_id]) => ({ group_id, user_id })) };
  // everyone but the newcomer already gave their player names, so the preview opens on the tools. The newcomer gets the whole first visit.
  if (!kept.mine) for (const [user_id, c, a] of [['me', 'Sample Lyra', 'Sample Altan'], ['p1', 'Sample Rigel', 'Sample Birch'], ['p2', 'Sample Nova', ''], ['p3', 'Sample Kite', ''], ['p4', '', 'Sample Altan'], ['p6', 'Recruit C', ''], ['p8', 'Sample Owl', '']]) {
    const names = { ...(c ? { Cosmos: { me: c, bi: { 'C01:20:30:10': { owner: c, at: now, fl: [] } } } } : {}), ...(a ? { Altair: { me: a } } : {}) };
    if (user_id === 'me') Object.assign(names.Cosmos, { ign: ['sample vega', 'sample kite'], igt: { 'sample vega': now - 9 * 864e5, 'sample kite': now - 4 * 864e5 } }); // from before 1.54: no longer counts
    T.private_records.push({ user_id, coll: 'doc', id: 'targets', data: { servers: names } }, { user_id, coll: 'doc', id: 'techasked', data: {} });
  }
  if (!kept.mine) T.private_records.push({ user_id: 'p7', coll: 'doc', id: 'invasion', data: { me: 'Sample Ally', debrisOn: '1', extras: [], guilds: {}, savedAt: now, reports: [['C01:23:40:21', 1, 'Sample Rigel', 'DEMO', 60, 25], ['C01:32:47:21', 2, 'Sample Vega', 'SMP', 40, 12]].map(([location, d, name, guild, a, b], i) => ({ id: 'r' + i, location, time: day(d) + ' 14:20', pillage: 4200 * d, debris: 900 * d, players: [{ id: 'a' + i, name: 'Sample Ally', guild: '', side: 'attacker', units: [{ name: 'Cruisers', start: 80, end: 71 }, { name: 'Heavy Cruisers', start: 20, end: 18 }] }, { id: 'd' + i, name, guild, side: 'defender', units: [{ name: 'Cruisers', start: a, end: b }, { name: 'Fighters', start: 900, end: 0 }] }] })) } });
  const self = T.members.find(m => m.user_id === ME), role = self.role;
  const cat = m => T.categories.find(c => c.id === (m.category || m.role)), title = m => m.role === 'owner' ? 'owner' : cat(m).name.toLowerCase(), can = p => role === 'owner' || cat(self).perms.includes(p);
  const sees = who => { const m = T.members.find(x => x.user_id === who); return ['Cosmos', 'Altair'].filter(s => m.role === 'owner' || T.groups.some(g => g.servers.includes(s) && T.group_members.some(x => x.group_id === g.id && x.user_id === who))); };
  window.previewKeep = who => { try { sessionStorage.setItem('pvw', JSON.stringify({ me: who || ME, mine: T.private_records, members: T.members, groups: T.groups, cats: T.categories, inside: T.group_members })); } catch (e) { /* starts over */ } };
  const words = document.querySelector('#pvw span'), was = () => 'PREVIEW, sample data. View as:'; let t = 0;
  window.previewSay = s => { words.textContent = s; clearTimeout(t); t = setTimeout(() => { words.textContent = was(); }, 6000); };
  const pick = document.getElementById('pvw-r'); words.textContent = was();
  for (const m of T.members) if (m.role !== 'pending' && m.role !== 'removed') pick.append(Object.assign(document.createElement('option'), { value: m.user_id, textContent: m.name + ' (' + title(m) + ')', selected: m.user_id === ME }));
  pick.onchange = () => { window.previewKeep(pick.value); location.reload(); };
  // the sign-in page is a separate page with its own made-up guild, shown over the tools
  const frame = document.getElementById('pvw-f'), inOut = document.getElementById('pvw-s');
  window.previewSignIn = () => { const on = frame.hidden; if (on) frame.src = 'signin/index.html'; else frame.removeAttribute('src'); frame.hidden = !on; document.getElementById('pvw').classList.toggle('in', on); inOut.textContent = on ? 'Back to the tools' : 'Sign-in page'; clearTimeout(t); words.textContent = on ? 'PREVIEW of the sign-in page' : was(); };
  inOut.onclick = window.previewSignIn;
  // Home's Last uploads shows every color: levels are fresh on Cosmos and 9 days old on Altair; the owner's tech is 23 days old on Cosmos and was never uploaded on Altair
  if (!kept.mine) for (const [user_id, srv, days] of [['me', 'Cosmos', 23], ['p1', 'Cosmos', 2], ['p1', 'Altair', 10], ['p2', 'Cosmos', 12]]) T.private_records.push({ user_id, coll: 'doc', id: 'mytech-' + srv, data: { v: 1, srv, name: '', at: now - days * 864e5, t: { Energy: { lv: 15, b: '+75%' }, Laser: { lv: 12, b: '+60%' }, Stealth: { lv: 14, b: '+70%' }, 'Warp Drive': { lv: 12, b: '+60%' }, 'Stellar Drive': { lv: 14, b: '+70%' } } } });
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
    b.push([loc, 'Altair base ' + (i + 1), name, '', 80 + i]); f.push([loc, 'Altair fleet', name, 9000 * (i + 1), 0, 0]); (window.pvA = window.pvA || { b: [], f: [], m: {} }).b.push(...b); window.pvA.f.push(...f); window.pvA.m[bare(name)] = [name, 33 + i, now - 9 * 864e5, 1500 + 200 * i, now - 9 * 864e5];
  });
  add('tflv', 'Altair|other', { srv: 'Altair', m: window.pvA.m }); for (const k of ['b', 'f']) add('tfgal', 'Altair-A40-' + k, { srv: 'Altair', gal: 'A40', kind: k, d: { at: now - 36e5, l: window.pvA[k] } }); delete window.pvA;
  // tag changes to check: a whole guild under a new tag, and one player who moved while the old guild goes on
  [['Sample Fern', 'OLD', 'NEW'], ['Sample Gale', 'OLD', 'NEW'], ['Sample Heath', 'OLD', 'NEW'], ['Sample Iris', 'TEST', 'DEMO']].forEach(([n, from, to], i) => {
    const name = '[' + to + '] ' + n; lv[bare(name)] = [name, 24 + i, now - 36e5, 700 + 50 * i, now - 36e5]; add('nameflag', 'Cosmos|' + bare(name), { srv: 'Cosmos', name, from, to, at: now - 36e5 });
  });
  // a month of battles from the combat ticker, each player active at their own hours, which the sleep guesses come from
  { const days = {}; names.forEach((name, i) => { for (let d = 1; d <= 28; d++) for (let h = 0; h < 17; h += 2 + (d + i) % 3) { const t = Math.floor(now / 864e5 - d) * 864e5 + ((h + 13 + i * 3) % 24) * 36e5 + (d * 7 + h * 11) % 60 * 6e4, k = new Date(t).toISOString().slice(0, 10); (days[k] = days[k] || []).push([t, name, 100 + i, 40 + d * 3 + h, 2]); } });
    for (const [k, ev] of Object.entries(days)) add('days', k + '|other', { day: k, ev }); }
  add('tflv', 'Cosmos|other', { srv: 'Cosmos', m: lv });
  add('tfgal', 'Cosmos-C01-b', { srv: 'Cosmos', gal: 'C01', kind: 'b', d: { at: now - 36e5, l: bases } }); add('tfgal', 'Cosmos-C01-f', { srv: 'Cosmos', gal: 'C01', kind: 'f', d: { at: now - 36e5, l: fleets } });
  // a second galaxy, in another cluster, with some of the same players
  add('tfgal', 'Cosmos-C14-b', { srv: 'Cosmos', gal: 'C14', kind: 'b', d: { at: now - 36e5, l: names.filter((n, i) => i !== 2).map((n, i) => ['C14:' + (30 + i * 9) + ':44:20', 'Far base ' + (i + 1), n, '', 70 + i]) } });
  // Blobwatch: one group that grows, one that has mostly left, and a small one
  const blob = (srv, loc, name, owner, h, f, coming = []) => { const at = now - Math.round(h * 36e5); add('blob', srv + '|' + loc + '|' + at, { srv, loc, at, name, owner, f, in: coming.map(([a, b, c, m]) => [a, b, c, at + m * 6e4]) }); };
  const [O, V, , R, N, K] = names;
  // fleets on the move: one lands before the planned hit on its base, one after it, one is on its way to an empty spot and one has landed since
  add('tfgal', 'Cosmos-C01-m', { srv: 'Cosmos', gal: 'C01', kind: 'm', d: { at: now - 72e5, l: [['C01:59:40:21', R, 640000, 2], ['C01:59:40:21', K, 90000, 8], ['C01:60:33:10', V, 38000, 5], ['C01:50:40:21', N, 120000, -1]].map(([l, p, s, h]) => [l, '', p, s, 1, 0, now + h * 36e5, now - 72e5]) } });
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 52, [['Alpha', O, 410000], ['Beta', V, 265000]]);
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 27, [['Alpha', O, 410000], ['Beta', V, 390000], ['Wall', N, 520000]]);
  blob('Cosmos', 'C01:44:32:20', 'Sample stronghold', O, 2, [['Alpha', O, 610000], ['Escort', O, 85000], ['Wall', N, 520000], ['Hammer', R, 740000]], [['Reserve', V, 415000, 190], ['Late wing', K, 60000, 560]]);
  blob('Cosmos', 'C02:62:15:10', 'Sample outpost', N, 30, [['First', N, 330000], ['Second', K, 480000], ['Third', R, 295000]]);
  blob('Cosmos', 'C02:62:15:10', 'Sample outpost', N, 5, [['First', N, 330000]]);
  blob('Cosmos', 'C14:36:52:10', 'Sample far gate', V, 11, [['North', V, 450000], ['South', O, 380000], ['Gate', K, 170000]]);
  blob('Cosmos', 'C01:71:50:30', 'Sample yard', K, 8, [['Guard', K, 42000]]);
  blob('Altair', 'A40:52:18:20', 'Sample keep', '[OAK] Sample Cedar', 20, [['Oak one', '[OAK] Sample Cedar', 900000], ['Oak two', '[ALT] Sample Birch', 350000]]);
  // jump gates, some with their guild picked, and a wormhole
  [['Cosmos', 'C01:23:40:21', '7', 'SMP'], ['Cosmos', 'C01:32:47:21', '5', 'SMP'], ['Cosmos', 'C01:41:40:21', '9', 'DEMO'], ['Cosmos', 'C01:59:54:21', '4', ''], ['Altair', 'A40:31:52:11', '6', 'ALT'], ['Altair', 'A40:47:52:11', '3', '']].forEach(([srv, loc, jg, g]) => {
    add('gate', srv + '|' + loc, { srv, loc, b: { jg, wh: '', lc: '', t: 'jg' } }); if (g) add('gateguild', srv + '|' + loc, { srv, loc, g, at: now - 864e5 });
  });
  add('gate', 'Cosmos|C01:77:15:30', { srv: 'Cosmos', loc: 'C01:77:15:30', b: { jg: '', wh: '300', lc: '', t: 'wh' } });
  // your own fleets on the way, so that Events has something before and after a night
  const own = [['Sample haulers', 3], ['Sample raiders', 9], ['Sample freighters', 20], ['Sample wing', 31]].map(([n, h], i) => [n, 'Sample port (C01:20:3' + i + ':10)', 'Sample harbor (C01:21:4' + i + ':20)', h + ':12:00', '6,' + i + '00'].join('\t'));
  // recyclers parked at the member's own base (the port) stay out of the panel; the two parked elsewhere and the haulers on their way are listed
  own.push('Sample recyclers\tSample port (C01:20:30:10)\t\t\t2,400', 'Sample sweepers\tSample moon (C01:25:14:11)\t\t\t800', 'Sample scrappers\tNova capital (C01:59:40:21)\t\t\t1,600');
  const kinds = ['FT', 'BO', 'HB', 'IB', 'CV', 'RC'], made = [['Sample haulers', 'C01:20:30:10*', 150, '6,000'], ['Sample recyclers', 'C01:20:30:10', 300, '2,400'], ['Sample sweepers', 'C01:25:14:11', 100, '800'], ['Sample scrappers', 'C01:59:40:21', 200, '1,600']]
    .map(([n, at, rc, size]) => [n, at, ...kinds.map(k => k === 'RC' ? rc : k === 'FT' && n === 'Sample haulers' ? 960 : ''), size].join('\t'));
  const comp = { raw: 'Server: Cosmos\nFleet\tLocation\n' + kinds.join('\t') + '\n' + made.join('\n') + '\n', at: now }, deb = { 'L:C01:59:40:21': { deb: '21000', at: now } };
  // attacks at every stage: about to launch, tomorrow, on its way, without fleets, switched off and landed
  const H = 36e5, places = [['Home port', 'C01:20:30:10'], ['Sample moon', 'C01:25:14:11'], ['Nova capital', 'C01:59:40:21']].map(([name, loc], i) => ({ id: 'place' + i, name, loc })), bonus = { 'C01:20:30:10': { jg: '5', wh: '', lc: '10' }, 'C01:25:14:11': { jg: '3', wh: '', lc: '' } };
  const plan = (id, name, target, o, ...rows) => ({ id, name, target, type: 'invasion', active: true, tick: 0, auto: false, before: 300, gap: 120, ...o, rows: rows.map(([from, ship, role = 'main', dur = ''], i) => ({ id: id + i, fleet: '', from, ship, role, dur })) });
  const plans = [plan('hit', 'Hit on Nova capital', 'C01:59:40:21', { tick: now + 3.6 * H }, ['C01:20:30:10', 'BS'], ['C01:25:14:11', 'CR'], ['C01:20:30:10', 'RC', 'rec']), plan('ninja', 'Quick ninja on Kite', 'C01:68:47:21', { type: 'ninja', manual: true, landAt: now + 30 * H }, ['C01:25:14:11', 'CR']),
    plan('way', 'Orion outpost', 'C01:21:40:20', { tick: now + 3 * H }, ['C01:20:30:10', 'CR', 'main', '5:00:00']), plan('new', 'Vega moon', 'C01:32:54:21', {}), plan('off', 'Backup hit on Rigel', 'C01:50:40:21', { active: false, tick: now + 9 * H }, ['C01:25:14:11', 'BS']), plan('old', 'First strike', 'C01:41:47:21', { tick: now - 20 * H }, ['C01:25:14:11', 'CR'])];
  // what already passed is dismissed, so Execute starts without a count. A dismissal needs the moment it was for, give or take five minutes.
  const mark = t => Math.ceil((t - 18e5) / H) * H + 18e5, landed = mark(now - 20 * H) - 3e5, dis = [['l|old|old0', landed - 6325e3], ['a|old', landed], ['l|way|way0', mark(now + 3 * H) - 3e5 - 5 * H]].map(([k, end]) => ({ k, end, at: now }));
  // one base builds nothing and one researches nothing, to try the Idle bases settings
  const emp = { raw: 'Server: Cosmos\nBase\tLocation\tEconomy\tConstruction\tProduction\tResearch\nSample port\tC01:20:30:10\t60 / 60\t (0)\n-\n Fighters (0)\n9:00:00\n Laser (0)\n8:00:00\nSample moon\tC01:25:14:11\t40 / 40\tShipyards (0)\n7:00:00\n Cruiser (0)\n10:00:00\n\n', at: now };
  if (!kept.mine) for (const user_id of ['me', 'p3']) T.private_records.push({ user_id, coll: 'doc', id: 'events', data: { servers: { Cosmos: { emp, flt: { raw: 'Server: Cosmos\nFleet\tLocation\tDestination\tArrival\tSize\n' + own.join('\n') + '\n', at: now }, comp, deb, dis, warp: '12', stellar: '14', plans, places, bonus } }, cur: 'Cosmos', savedAt: now }, updated_at: since });
  if (!kept.mine) T.private_records.push({ user_id: ME, coll: 'doc', id: 'browser', data: { 'ae-pp-size': JSON.stringify({ 'Cosmos|hit': 61000, 'Cosmos|ninja': 9000 }) } });
  // battles for the attack history: a few still in the Invasion report, older ones kept after it was started over
  const fight = (i, d, me, name, guild, location, base, loot, pillage, debris, lost, repair) => ({ id: 'h' + i, ...(repair ? { repair } : {}), file: 'Pasted page', location, base, time: day(d) + ' 14:2' + i % 10 + ':00', notes: '', loot, pillage, debris, players: [{ id: 'ha' + i, name: me, guild: '', side: 'attacker', lost, units: [{ name: 'Cruiser', start: 80 + i, end: 80 + i - Math.round(lost / 200) }] }, { id: 'hd' + i, name, guild, side: 'defender', lost: loot * 2, units: [{ name: 'Fighters', start: 900 + i, end: 0 }] }] });
  if (!kept.mine) {
    T.private_records.push({ user_id: 'me', coll: 'doc', id: 'invasion', data: { me: 'Sample Lyra', debrisOn: '1', extras: [{ id: 'x1', kind: 'repair', name: '', amount: 2400, srv: 'Cosmos' }, { id: 'x2', kind: 'tr', name: '', amount: 3500, srv: 'Cosmos' }], plunder: [{ id: 'pa', srv: 'Cosmos', w: day(3) + ' 15:40:12', s: 'Sample base 10 to Home port', n: 1850, b: 30210 }, { id: 'pb', srv: 'Cosmos', w: day(2) + ' 03:10:41', s: 'Sample moon to Sample base 5', n: 740, b: 28110 }], guilds: {}, savedAt: now, reports: [fight(1, 1, 'Sample Lyra', 'Sample Nova', 'TEST', 'C01:41:47:21', 'Sample base 13', 9400, 6200, 5100, 7800), fight(2, 2, 'Sample Lyra', 'Sample Vega', 'SMP', 'C01:32:47:21', 'Sample base 5', 3100, 1800, 900, 0), fight(3, 3, 'Sample Lyra', 'Sample Rigel', 'DEMO', 'C01:50:40:21', 'Sample base 10', 4200, 0, 3600, 11400, 650), fight(4, 4, 'Sample Rigel', 'Sample Lyra', 'DEMO', 'C01:20:30:10', 'Home port', 5000, 0, 2000, 3000), fight(5, 5, 'Sample Altan', 'Sample Birch', 'ALT', 'A40:39:52:11', 'Altair base 2', 2600, 3900, 1200, 2400), fight(6, 4, 'Sample Nova', 'Sample Lyra', 'DEMO', 'C01:20:30:10', 'Home port', 1700, 0, 1100, 900), fight(7, 2, 'Sample Kite', 'Sample Lyra', 'DEMO', 'C01:20:30:10', 'Home port', 2300, 0, 700, 1500)] } });
    [['Sample Nova', 'TEST', 'C01:59:47:21', 'Sample base 14', 12800, 9100, 7400, 9600, 16], ['Sample Nova', 'TEST', 'C01:59:40:21', 'Sample base 13', 7600, 4300, 2900, 5200, 27], ['Sample Kite', 'TEST', 'C01:68:47:21', 'Sample base 17', 2200, 1500, 800, 3900, 34], ['Sample Orion', 'SMP', 'C01:23:40:21', 'Sample base 1', 18500, 12400, 9800, 14200, 41]]
      .forEach(([n, g, loc, base, loot, pil, deb, lost, d], i) => T.private_records.push({ user_id: 'me', coll: 'doc', id: 'hit-old' + i, data: { srv: 'Cosmos', n, g, loc, base, w: day(d) + ' 20:1' + i + ':00', loot, pil, deb, lost } }));
  }
  const copy = v => JSON.parse(JSON.stringify(v));
  class Q {
    constructor(t) { this.t = t; this.f = []; this.op = 'read'; }
    select() { this.back = true; return this; } order() { return this; } limit(n) { this.n = n; return this; } range(a, b) { this.r = [a, b]; return this; }
    eq(k, v) { this.f.push(x => x[k] === v); return this; } gte(k, v) { this.f.push(x => x[k] >= v); return this; }
    upsert(v, o) { this.op = 'add'; this.v = [].concat(v); this.keep = o.ignoreDuplicates; this.keys = o.onConflict.split(','); return this; } update(v) { this.op = 'edit'; this.v = v; return this; } delete() { this.op = 'drop'; return this; }
    run() {
      const mine = sees(ME), rows = T[this.t], hit = rows.filter(x => this.t === 'records' ? can('tools') && (x.coll !== 'days' || can('sleep')) && (x.coll !== 'blob' || role === 'owner' || self.beta) && (!x.data.srv || mine.includes(x.data.srv)) : ['private_records', 'alert_devices', 'alerts'].includes(this.t) ? x.user_id === ME : true).filter(x => this.f.every(f => f(x)));
      if (this.op === 'drop') { T[this.t] = rows.filter(x => !hit.includes(x)); return []; }
      if (this.op === 'edit') { for (const x of hit) Object.assign(x, copy(this.v), { updated_by: ME, updated_at: stamp() }); return hit; }
      if (this.op === 'add') return this.v.flatMap(v => { const o = rows.find(x => this.keys.every(k => x[k] === v[k])); if (o) { if (this.keep) return []; Object.assign(o, copy(v), { updated_at: stamp() }); return [o]; } const n = { deleted: false, added_by: ME, updated_by: ME, ...copy(v), updated_at: stamp() }; rows.push(n); return [n]; });
      const l = hit.sort((a, b) => a.updated_at < b.updated_at ? -1 : 1); return this.r ? l.slice(this.r[0], this.r[1] + 1) : this.n ? l.slice(0, this.n) : l;
    }
    then(a, b) { return new Promise(r => setTimeout(r, 40)).then(() => ({ data: copy(this.run()).map(x => this.t === 'categories' ? { ...x, perms: x.perms.filter(p => p !== 'sleep') } : x), error: null, status: 200 })).then(a, b); }
  }
  // the banner's button: clears the first timer on Events as another device of this member would, in the saved copy only. The page has to notice it by itself.
  window.previewOther = () => {
    const b = [...document.querySelectorAll('#tab-ev [data-dk]')].find(x => x.title === 'Dismiss'), r = T.private_records.find(x => x.user_id === ME && x.id === 'events'), on = document.querySelector('#ev-srv [aria-pressed="true"]'); if (!b || !r) return;
    const d = copy(r.data), s = (on && on.dataset.s) || d.cur, x = d.servers[s] = d.servers[s] || {}; x.dis = [...(x.dis || []), { k: b.dataset.dk, end: +b.dataset.de || 0, at: Date.now() }];
    Object.assign(r, { data: d, updated_at: stamp() }); setTimeout(() => document.dispatchEvent(new Event('visibilitychange')), 600);
  };
  window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) }, from: t => new Q(t), rpc: async (f, a) => {
      await new Promise(r => setTimeout(r, 40)); const no = { data: null, error: null, status: 204 };
      // alerts: a made-up device, and the test shows how one looks. No notification is really sent from a preview.
      const mine = x => x.user_id === ME;
      if (f === 'alert_key') return { data: 'sample', error: null };
      if (f === 'save_device') { T.alert_devices.push({ id: 'd' + Date.now(), user_id: ME, endpoint: a.endpoint, label: a.label, updated_at: stamp() }); return no; }
      if (f === 'save_alerts') { T.alerts = a.list; return no; }
      if (f === 'test_alert') { T.alerts = [{ user_id: ME, id: 'test', sent_at: since, updated_at: stamp() }]; setTimeout(window.previewAlert, 1200); return no; }
      if (f === 'sleep_categories') return { data: T.categories.filter(c => c.perms.includes('sleep') && (role === 'owner' || cat(self) === c)).map(c => c.id), error: null, status: 200 };
      if (f === 'reset_password') return { data: 'sample-4f9c21', error: null };
      if (f === 'set_role') { const m = T.members.find(m => m.user_id === a.target), own = ['removed', 'member', 'admin', 'officer'].includes(a.new_role); m.role = own ? a.new_role : 'member'; m.category = own ? null : a.new_role; }
      if (f === 'save_category' && T.categories.some(c => c.id !== a.cid && c.name.toLowerCase() === a.new_name.toLowerCase())) return { data: null, status: 400, error: { message: 'That name is already used' } };
      if (f !== 'set_role' && !(can('groups') && f.endsWith('_group')) && role !== 'owner') return { data: null, status: 403, error: { message: 'Only the owner can do that' } };
      if (f === 'set_beta') T.members.find(m => m.user_id === a.target).beta = a.enabled;
      if (f === 'save_category') { const c = T.categories.find(x => x.id === a.cid); if (c) Object.assign(c, { name: a.new_name, perms: a.new_perms }); else T.categories.push({ id: 'c' + Date.now(), name: a.new_name, perms: a.new_perms }); }
      if (f === 'order_categories') for (const c of T.categories) c.pos = a.ids.indexOf(c.id) + 1 || null;
      if (f === 'drop_category') T.categories = T.categories.filter(c => c.id !== a.cid);
      if (f === 'save_group') { const g = T.groups.find(x => x.id === a.gid); if (g) Object.assign(g, { name: a.new_name, servers: a.new_servers }); else T.groups.push({ id: 'g' + Date.now(), name: a.new_name, servers: a.new_servers }); }
      if (f === 'drop_group') { T.groups = T.groups.filter(g => g.id !== a.gid); T.group_members = T.group_members.filter(x => x.group_id !== a.gid); }
      if (f === 'set_group') { T.group_members = T.group_members.filter(x => !(x.group_id === a.gid && x.user_id === a.target)); if (a.inside) T.group_members.push({ group_id: a.gid, user_id: a.target }); }
      return no; } }) };
  let sub = null;
  window.GUILD = { url: '', key: '', phone: { no: () => '', sub: async () => sub, on: async () => sub = { endpoint: 'sample', toJSON: () => ({ endpoint: 'sample', keys: {} }), unsubscribe: async () => { sub = null; } } } };
  window.previewAlert = () => {
    const n = document.createElement('div'), t = (tag, s) => Object.assign(document.createElement(tag), { textContent: s });
    n.id = 'pvw-n'; n.setAttribute('role', 'status'); n.style.cssText = 'position:fixed;top:46px;left:50%;transform:translateX(-50%);z-index:1001;width:min(380px,calc(100% - 24px));box-sizing:border-box;display:flex;gap:12px;align-items:center;padding:12px 14px;border-radius:18px;background:#f2f4f7;color:#101418;font:15px/1.35 system-ui,sans-serif;box-shadow:0 8px 30px #0008';
    const i = Object.assign(document.createElement('img'), { src: 'img/icon-192.png', alt: '', width: 40, height: 40 }), d = document.createElement('div'); i.style.borderRadius = '9px'; d.append(t('strong', 'Launch Raid A to C01:59 in 5 min'), t('div', 'from Guild AE'), t('small', 'Example of an alert. This preview can\u2019t send real ones.')); n.append(i, d); document.body.append(n); setTimeout(() => n.remove(), 9000);
  };
})();
