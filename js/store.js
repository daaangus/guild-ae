// Where the tools save. Guild data goes to the shared table one row per item, so two people
// saving at once can't erase each other. Everything else goes to the member's private table.
(() => {
  const PAGE = 1000, POLL = 60000, RETRY = 30000;
  // browser copies of things the database holds: cleared at the start so the database always wins
  const COPIES = ['ae-renames-1', 'cosmos-tz-events-1', 'cosmos-tz-sleepnames', 'ae-techlist-1', 'ae-techchecks-1', 'ae-autoscout-settings-2',
    'ae-autoscout-log', 'ae-autoscout-warps', 'ae-autoscout-killed', 'ae-trade-sliders-1', 'ae-trade-sliders-2', 'ae-events-1', 'ae-events-2',
    'ae-events-prefs', 'ae-targets-1', 'ae-battlereports-1', 'ae-invasion'];
  const SKIP = ['ae-tools-tab', 'ae-mode-last'];           // where you were on this device
  const DROP = ['eventsTimers'];                           // only an outside timer check ever read this
  const sb = window.supabase.createClient(window.GUILD.url, window.GUILD.key, { auth: { flowType: 'pkce' } });
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(i => [i, x[i]])) : x);
  const same = (a, b) => canon(a) === canon(b);
  const K = (coll, id) => coll + '\n' + id, unK = k => { const i = k.indexOf('\n'); return [k.slice(0, i), k.slice(i + 1)]; };
  const err = (code, message) => Object.assign(new Error(message || code), { code });
  let uid = null, me = null, members = [], queueKey = '';
  // ---- which server a shared item belongs to, and which servers this member's groups open. The database checks the same thing.
  const ALL = ['Cosmos', 'Altair'], LETTER = { C: 'Cosmos', A: 'Altair' };
  let mineSrv = [];
  // the server an item says it is from and the one its location is on; the combat ticker (days) is read from Cosmos only
  const homes = (coll, id, d) => {
    const at = String((d && (d.loc || d.gal)) || (/^(warps|killed|landings)$/.test(coll) ? id : '')).match(/^([A-Z])\d{2}\b/);
    return [...new Set([d && d.srv, at && (LETTER[at[1]] || at[1]), coll === 'days' ? 'Cosmos' : ''].filter(Boolean))];
  };
  const open = (coll, id, d) => { const h = homes(coll, id, d); return h.length ? h.length === 1 && (mineSrv.includes(h[0]) || (coll === 'rename' && h[0] === 'Any')) : coll === 'rename'; };
  const closed = 'That page is from a server you\u2019re not in a group for, so it wasn\u2019t saved.';
  // for the paste box at the top: a message when every location in the text is on a server this member can't use
  window.GUILD.notMine = t => { const s = new Set([...String(t).matchAll(/\b([AC])\d{2}:\d{2}:\d{2}:\d{2}\b/g)].map(m => LETTER[m[1]])); return s.size && ![...s].some(x => mineSrv.includes(x)) ? closed : ''; };
  const rows = new Map();      // every shared row, as the database last gave it
  const priv = new Map();      // this member's private documents
  const given = new Map();     // per document: the items as the page last had them
  let queue = new Map(), flushing = null, lastPriv = '', ready = false;
  // ---- categories: what each person can do. The owner can do everything. The database checks the same rules (db/setup.sql, part 7).
  const PERMS = ['tools', 'invasion', 'sleep', 'notes', 'members', 'names', 'delete', 'approve', 'assign', 'reset', 'groups'], PLAIN = ['tools', 'invasion'], within = (a, b) => a.every(x => x === 'notes' || b.includes(x)); // reading the patch notes ('notes') says nothing about rank
  let cats = [];
  const catOf = m => cats.find(c => c.id === (m.category || m.role)), inside = m => ['member', 'admin', 'officer', 'owner'].includes(m.role);
  const permsOf = m => !m || !inside(m) ? [] : m.role === 'owner' ? PERMS : (catOf(m) || { perms: [] }).perms;
  // 'beta' is given to one person at a time and not to a category, so it isn't in permsOf and says nothing about rank
  const beta = m => !!m && inside(m) && (m.role === 'owner' || m.beta === true);
  const can = p => p === 'beta' ? beta(me) : permsOf(me).includes(p);
  async function readCats() {
    // in the owner's order (pos); before the owner moves any, the three fixed ones come first, and new ones go last
    const first = ['officer', 'admin', 'member'], at = c => (first.indexOf(c.id) + 1) || 9;
    // who sees when players sleep isn't in the list itself: the owner gets every category that allows it, anyone else at most their own
    const [c, s] = await Promise.all([sb.from('categories').select('id,name,perms,pos').order('name'), sb.rpc('sleep_categories')]), more = ok(s) || [];
    cats = ok(c).map(x => more.includes(x.id) ? { ...x, perms: [...x.perms, 'sleep'] } : x).sort((a, b) => (a.pos || 1e9) - (b.pos || 1e9) || at(a) - at(b) || a.name.localeCompare(b.name));
  }
  window.GUILD.can = can; window.GUILD.permsOf = permsOf; window.GUILD.cats = () => cats;
  window.GUILD.title = m => m.role === 'owner' ? 'Owner' : m.role === 'pending' ? 'Waiting' : m.role === 'removed' ? 'Removed' : (catOf(m) || { name: 'Member' }).name;
  // only the owner can give or take away 'sleep'. Otherwise only what allows less than your own category can be given, taken away or acted on; without 'assign' it also can't hold an admin permission
  const outranks = p => me.role === 'owner' || (!p.includes('sleep') && within(p, permsOf(me)) && !within(permsOf(me), p) && (can('assign') || within(p, PLAIN)));
  window.GUILD.outranks = outranks;
  window.GUILD.canReset = m => ['username', 'email'].includes(m.signin) && !['owner', 'removed'].includes(m.role) && m.user_id !== uid && can('reset')
    && (me.role === 'owner' || (within(permsOf(m), permsOf(me)) && !within(permsOf(me), permsOf(m)) && within(seen(m), mineSrv)));
  // which pages someone can open; every page that isn't here needs 'tools'
  const NEEDS = { tz: 'sleep', inv: 'invasion', members: 'members', names: 'names', groups: 'groups' };
  // the beta features, and what else each one needs (build/beta.js)
  const BETA = { blob: 'tools', hist: 'invasion' };
  const canTab = t => t === 'me' || t === 'about' || (t === 'cats' ? me.role === 'owner' : can(NEEDS[t] || 'tools') && (!BETA[t] || can('beta') && can(BETA[t])));
  window.GUILD.canTab = canTab;
  // the page in the address. Account was a page of its own until it became a part of Settings; its address leads there.
  window.GUILD.hash = () => { const h = location.hash.slice(1); if (h !== 'account') return h; window.GUILD.toAccount = true; return 'my-settings'; };
  window.GUILD.firstTab = () => ['home', 'inv', 'members', 'me'].find(canTab);
  window.GUILD.adminTab = () => ['members', 'names'].find(canTab);
  // the combat ticker holds when players were active, which is what the sleep guesses come from
  const shut = k => k.startsWith('days\n') && !can('sleep') || k.startsWith('blob\n') && !can('beta'); // and blobs are a beta feature
  // who can delete what others added
  const lead = () => can('delete');
  const live = coll => [...rows.values()].filter(r => r.coll === coll && !r.deleted);

  // ---- how two versions of the same item combine: the newer reading wins, per tech level where there are several
  const newer = f => (a, b) => (f(b) || 0) >= (f(a) || 0) ? b : a;
  const MERGE = {
    tech(a, b) {
      const o = { ...b, t: { ...obj(a.t) } };
      for (const [n, x] of Object.entries(obj(b.t))) if (!o.t[n] || String(x.w) >= String(o.t[n].w)) o.t[n] = x;
      if (a.p && (!b.p || String(a.p.w) > String(b.p.w))) o.p = a.p;
      return o;
    },
    tfgal: newer(x => x.d && x.d.at), tfbase: newer(x => x.d && x.d.at), tffleet: newer(x => x.d && x.d.at),
    gateguild: newer(x => x.at),
    // the later tag change wins; for the same one, whoever marked it last
    nameflag: (a, b) => (b.at - a.at || (b.s || 0) - (a.s || 0)) >= 0 ? b : a,
    landings: (a, b) => b, warps: newer(x => x.updated), killed: newer(x => x.at),
    // one row per member for the two big lists
    days: (a, b) => ({ ...b, ev: union(a.ev, b.ev) }),
    tflv: (a, b) => ({ ...b, m: maps(a.m, b.m, lvl) }),
    tfbe: (a, b) => ({ ...b, m: maps(a.m, b.m, (x, y) => (+y[2] || 0) >= (+x[2] || 0) ? y : x) }),
  };
  const union = (a, b) => { const m = new Map(); for (const e of [...(a || []), ...(b || [])]) m.set(JSON.stringify(e), e); return [...m.values()]; };
  const maps = (a, b, f) => { const o = { ...obj(a) }; for (const [k, v] of Object.entries(obj(b))) o[k] = o[k] ? f(o[k], v) : v; return o; };
  // [name, level, last change, economy, level read at]
  const lvl = (a, b) => {
    const [o, n] = (+b[2] || 0) >= (+a[2] || 0) ? [a, b] : [b, a], r = n.slice();
    if (o[1] != null && (r[1] == null || (+o[4] || 0) > (+r[4] || 0))) { r[1] = o[1]; r[4] = o[4]; }
    if (r[3] == null) r[3] = o[3];
    return r;
  };

  // ---- the member's own bases and fleets stay private
  const COORD = /\b[A-Z]\d{2}:\d{2}:\d{2}:\d{2}\b/g;
  function mine() {
    const locs = new Set(), names = new Set(), nm = s => String(s || '').replace(/\[[^\]]*\]/g, '').trim().toLowerCase();
    for (const x of Object.values(obj(obj(priv.get('events')).servers))) for (const m of String(x && x.emp && x.emp.raw || '').matchAll(COORD)) locs.add(m[0]);
    for (const x of Object.values(obj(obj(priv.get('targets')).servers))) if (nm(x && x.me)) names.add(nm(x.me));
    if (nm(obj(priv.get('invasion')).me)) names.add(nm(priv.get('invasion').me));
    return { name: n => names.has(nm(n)), base: (loc, b) => locs.has(loc) || names.has(nm(b && b.owner)), fleet: (loc, f) => locs.has(loc) || names.has(nm(f && f.player)) };
  }

  // ---- documents that mix many people's items: take apart when saving, put together when loading
  // split(doc) gives {items: Map(row key -> data), rest: what stays private}; join() is the reverse
  const DOCS = {
    renames: {
      split(v) {
        const m = new Map(); let known = null;
        for (const r of v.list || []) {
          const id = r.kind + '|' + String(r.from).toLowerCase(), has = [id, ...ALL.map(s => s + '|' + id)].map(i => rows.get(K('rename', i))).filter(x => x && !x.deleted);
          if (has.length) { for (const x of has) m.set(K('rename', x.id), x.data.srv ? { ...r, srv: x.data.srv } : r); continue; }
          // a new one belongs to the server where either name is known, so nobody else is shown it. 'Any' is both; no server at all is kept to people who see both.
          known = known || nameServers(); const s = mineSrv.length === 1 ? mineSrv : ALL.filter(x => [r.from, r.to].some(n => known[x].has((r.kind === 'guild' ? '[' : '') + String(n).toLowerCase())));
          m.set(K('rename', s.length === 1 ? s[0] + '|' + id : id), s.length ? { ...r, srv: s.length === 1 ? s[0] : 'Any' } : r);
        }
        return { items: m };
      },
      join() { const l = live('rename').map(r => r.data).sort((a, b) => a.at - b.at); return l.length ? { list: l } : null; },
    },
    techList: {
      split(v) {
        const m = new Map();
        for (const [srv, S] of Object.entries(obj(v.servers))) for (const [key, x] of Object.entries(obj(S))) m.set(K('tech', srv + '|' + key), { srv, key, name: x.name, t: x.t, ...(x.p ? { p: x.p } : {}) });
        return { items: m, rest: { v: v.v, cur: v.cur, sort: v.sort } };
      },
      join(rest) {
        const l = live('tech'); if (!l.length && !rest) return null;
        const servers = {};
        for (const { data: d } of l) (servers[d.srv] = servers[d.srv] || {})[d.key] = { name: d.name, t: d.t, ...(d.p ? { p: d.p } : {}) };
        return { v: 1, ...obj(rest), servers, savedAt: Date.now() };
      },
      // a player filed under an old name moves to the new one when the page loads: that isn't a deletion
      moved: d => !!(window.AEN && AEN.who(d.name) && AEN.who(d.name) !== d.key),
    },
    events: {
      split(v) {
        const m = new Map(), rest = copy(v);
        for (const [srv, x] of Object.entries(obj(rest.servers))) {
          for (const [loc, b] of Object.entries(obj(x.bonus))) if (b && (b.jg || b.wh || b.lc || b.t)) m.set(K('gate', srv + '|' + loc), { srv, loc, b });
          delete x.bonus;
        }
        return { items: m, rest };
      },
      join(rest) {
        const l = live('gate'); if (!l.length && !rest) return null;
        const v = { servers: {}, cur: '', ...copy(obj(rest)), savedAt: Date.now() };
        for (const { data: d } of l) { const x = v.servers[d.srv] = v.servers[d.srv] || {}; (x.bonus = x.bonus || {})[d.loc] = d.b; }
        return v;
      },
    },
    targets: {
      split(v) {
        const m = new Map(), rest = copy(v), own = mine();
        for (const [srv, x] of Object.entries(obj(rest.servers))) {
          const bi = {}, fi = {};
          for (const [loc, d] of Object.entries(obj(x.bi))) if (own.base(loc, d)) bi[loc] = d; else m.set(K('tfbase', srv + '|' + loc), { srv, loc, d: Array.isArray(d.fl) ? { ...d, fl: d.fl.filter(f => !own.name(f[1])) } : d });
          for (const [loc, F] of Object.entries(obj(x.fi))) for (const [p, d] of Object.entries(obj(F))) if (own.fleet(loc, d)) (fi[loc] = fi[loc] || {})[p] = d; else m.set(K('tffleet', srv + '|' + loc + '|' + p), { srv, loc, p, d });
          for (const [k, r] of Object.entries(obj(x.be))) m.set(K('=tfbe', srv + '|' + k), r);
          x.bi = bi; x.fi = fi; delete x.be; delete x.lv; delete x.gals; delete x.galKeys;
        }
        return { items: m, rest };
      },
      join(rest) {
        const v = { servers: {}, cur: '', ...copy(obj(rest)), split: 1, savedAt: Date.now() }; let any = !!rest;
        const S = n => { any = true; return v.servers[n] = v.servers[n] || {}; };
        for (const { data: { srv, loc, d } } of live('tfbase')) { const x = S(srv), b = x.bi = x.bi || {}; if (!b[loc] || b[loc].at < d.at) b[loc] = d; }
        for (const { data: { srv, loc, p, d } } of live('tffleet')) { const x = S(srv), f = x.fi = x.fi || {}, l = f[loc] = f[loc] || {}; if (!l[p] || l[p].at < d.at) l[p] = d; }
        for (const [srv, m] of Object.entries(perServer('tfbe'))) S(srv).be = m;
        for (const { data: { srv, gal } } of live('tfgal')) { const x = S(srv); x.galKeys = [...new Set([...(x.galKeys || []), gal])]; }
        for (const srv of Object.keys(perServer('tflv'))) S(srv);
        return any ? v : null;
      },
    },
  };
  // the player names and guild tags (written '[tag') known on each server
  const nameServers = () => {
    const o = Object.fromEntries(ALL.map(s => [s, new Set()])), add = (s, n) => { if (!o[s] || !n) return; const t = String(n).match(/\[([^\]]+)\]/); if (t) o[s].add('[' + t[1].trim().toLowerCase()); o[s].add(String(n).replace(/\[[^\]]*\]/g, '').trim().toLowerCase()); };
    for (const { data: d } of live('tech')) add(d.srv, d.name);
    for (const { data: d } of live('tflv')) for (const r of Object.values(obj(d.m))) add(d.srv, r[0]);
    for (const { data: d } of live('days')) for (const e of d.ev || []) add('Cosmos', e[1]);
    return o;
  };
  // lists made of one row per member: newest entry per name
  const perServer = coll => { const o = {}; for (const { data: d } of live(coll)) o[d.srv] = MERGE[coll]({ m: o[d.srv] }, { m: d.m }).m; return o; };

  // ---- the queue: every change waits here (and in this browser) until the database has it
  let keepT = 0;
  const keepQueue = () => { clearTimeout(keepT); keepT = setTimeout(storeQueue, 30); };
  const storeQueue = () => { clearTimeout(keepT); try { if (queue.size) localStorage.setItem(queueKey, JSON.stringify([...queue])); else localStorage.removeItem(queueKey); } catch (e) { /* storage full: the change still waits in memory */ } };
  function want(k, change) {
    ownersNow = null;
    if (!change.private && shut(k)) return;
    if (!can(change.private ? 'invasion' : 'tools') && (!change.private || k === '~doc\ninvasion')) return; // the database would refuse it
    if (!change.private && !change.del) { const [coll, id] = unK(k); if (!open(coll, id, change.data)) { tell(closed); return; } }
    const tags = change.private || change.del || adding ? [] : sight(unK(k)[0], change.data);
    queue.set(k, change); keepQueue();
    for (const f of tags) want(K('nameflag', f.srv + '|' + bareName(f.name)), { data: f });
    if (tags.length || k.startsWith('nameflag\n')) document.dispatchEvent(new Event('guild-flags'));
    if (TAGGED.includes(unK(k)[0])) document.dispatchEvent(new Event('guild-tags'));
  }

  // ---- players whose guild tag differs from the last one seen. One row per player, for an officer to look at on the Name changes tab (js/nameflags.js).
  const bareName = n => String(n || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase(), tagName = n => { const m = String(n || '').match(/\[([^\]]+)\]/); return m ? m[1].trim() : ''; };
  let adding = false, ownersNow = null, tagsNow = null; // tagsNow: server|player -> [tag, when it was seen, the name as written]
  const TAGGED = ['tflv', 'tfgal', 'tfbase', 'tffleet', 'tech', 'days']; // the shared items that can hold tagged names
  // every tagged name in a shared item, and when it was true: the game's own time for battles, the time of the paste for pages
  function sightings(coll, d) {
    const o = [], add = (n, at, srv = d.srv) => { if (srv && +at && tagName(n) && bareName(n)) o.push([srv, n, Math.min(+at, Date.now())]); };
    if (coll === 'tflv') for (const r of Object.values(obj(d.m))) add(r[0], r[2]);
    else if (coll === 'tfgal') for (const r of (d.d && d.d.l) || []) add(r[2], d.d.at);
    else if (coll === 'tfbase') { add(d.d.owner, d.d.at); for (const f of d.d.fl || []) add(f[1], d.d.at); }
    else if (coll === 'tffleet') add(d.d.player, d.d.at);
    else if (coll === 'tech') add(d.name, window.GUILD.serverMs([d.p, ...Object.values(obj(d.t))].map(x => String((x && x.w) || '')).sort().pop()));
    else if (coll === 'days') for (const e of d.ev || []) { add(e[1], e[0], 'Cosmos'); add(e[5], e[0], 'Cosmos'); }
    return o.sort((a, b) => a[2] - b[2]);
  }
  function tagIndex() {
    if (tagsNow) return tagsNow;
    const m = tagsNow = new Map(), put = (coll, d) => { for (const [srv, n, at] of sightings(coll, d)) { const k = srv + '|' + bareName(n), x = m.get(k); if (!x || at > x[1]) m.set(k, [tagName(n), at, n]); } };
    for (const r of rows.values()) if (!r.deleted) put(r.coll, r.data);
    for (const [k, c] of queue) if (!c.private && !c.del) put(unK(k)[0], c.data);
    return m;
  }
  // what a new item changes. Anything older than what is known is history, so an old page pasted late flags nothing. A name without a tag says nothing either: some pages leave it out.
  function sight(coll, d) {
    const seen = sightings(coll, d), out = new Map(); if (!seen.length) return [];
    const m = tagIndex();
    for (const [srv, n, at] of seen) {
      const id = srv + '|' + bareName(n), x = m.get(id), t = tagName(n);
      if (x && at <= x[1]) continue;
      m.set(id, [t, at, n]);
      if (!x || x[0].toLowerCase() === t.toLowerCase()) continue;
      // someone without the 'sleep' permission knows fewer names, so a change that was already noticed isn't a new one
      { const f = rows.get(K('nameflag', id)); if (f && !f.deleted && f.data.to.toLowerCase() === t.toLowerCase() && f.data.at >= x[1]) continue; }
      // a tag that goes back to what it was before anyone looked leaves nothing to check
      const k = K('nameflag', id), q = queue.get(k), r = rows.get(k), was = out.get(id) || (q && q.data) || (r && !r.deleted && r.data), back = was && !was.no && was.from.toLowerCase() === t.toLowerCase();
      out.set(id, { srv, name: n, from: back ? t : x[0], to: t, at });
    }
    return [...out.values()];
  }
  window.GUILD.tagFlags = () => {
    const m = new Map(live('nameflag').map(r => [r.id, r.data])); for (const [k, c] of queue) if (k.startsWith('nameflag\n') && c.data) m.set(unK(k)[1], c.data);
    return [...m].map(([id, d]) => ({ id, ...copy(d) }));
  };
  // ---- the guild each jump gate belongs to (js/gates.js): one shared item per gate, apart from the gate itself, so a paste or an edit of the gate can't lose it
  const gateRow = (srv, loc) => { const k = K('gateguild', srv + '|' + loc), q = queue.get(k), r = rows.get(k); return obj(q ? q.data : r && !r.deleted && r.data); };
  window.GUILD.gateTag = (srv, loc) => String(gateRow(srv, loc).g || '');
  window.GUILD.gateTags = srv => live('gate').filter(r => r.data.srv === srv).map(r => window.GUILD.gateTag(srv, r.data.loc)).filter(Boolean);
  window.GUILD.setGateTag = async (srv, loc, g) => { want(K('gateguild', srv + '|' + loc), { data: { srv, loc, g, at: Date.now() } }); await flush(); };
  // every guild tag known on a server
  window.GUILD.tags = srv => { const m = new Map(); for (const [k, x] of tagIndex()) if (x[0] && k.startsWith(srv + '|')) m.set(x[0].toLowerCase(), x[0]); return [...m.values()]; };
  // the players last seen with a tag on a server, and when
  window.GUILD.tagged = (srv, t) => { const o = []; for (const [k, x] of tagIndex()) if (k.startsWith(srv + '|') && x[0].toLowerCase() === t.toLowerCase()) o.push(x[1]); return o; };
  window.GUILD.markFlags = async (ids, no) => { const s = Date.now(), all = new Map(window.GUILD.tagFlags().map(f => [f.id, f])); for (const i of ids) { const { id, ...d } = all.get(i) || {}; if (id) want(K('nameflag', id), { data: { ...d, no: no ? 1 : 0, s } }); } await flush(); };
  const take = r => { rows.set(K(r.coll, r.id), r); cachePut([r]); return r; };
  const COLS = 'coll,id,data,deleted,added_by,updated_by,updated_at';
  const ok = ({ data, error, status }) => { if (error) throw Object.assign(err('unavailable', error.message), { refused: status >= 400 && status < 500 && ![401, 408, 429].includes(status) }); return data; };
  async function flush() {
    if (flushing) { await flushing.catch(() => {}); if (!queue.size) return; }
    if (flushing) return flush();
    flushing = (async () => {
      const work = [...queue], fresh = [], rest = [], mineToo = [];
      for (const [k, c] of work) (c.private ? mineToo : !c.del && !rows.has(k) ? fresh : rest).push([k, c]);
      const done = (k, c) => { if (queue.get(k) === c) queue.delete(k); };
      let bad = null;
      const guard = async (list, f) => { try { await f(); } catch (e) { bad = bad || e; if (e.refused) for (const [k, c] of list) done(k, c); } };
      // private documents: this member is the only writer
      // a page of battle reports adds many battles to the history at once
      const hits = mineToo.filter(([k, c]) => !c.del && unK(k)[1].startsWith(HIT));
      for (let i = 0; i < hits.length; i += 200) { const b = hits.slice(i, i + 200); await guard(b, async () => {
        ok(await sb.from('private_records').upsert(b.map(([k, c]) => ({ user_id: uid, coll: 'doc', id: unK(k)[1], data: c.data })), { onConflict: 'user_id,coll,id' }));
        for (const [k, c] of b) done(k, c);
      }); }
      for (const [k, c] of mineToo) if (!hits.some(h => h[1] === c)) await guard([[k, c]], async () => {
        const id = unK(k)[1], coll = 'doc';
        if (!c.del) { await putDoc(id, c.data); return done(k, c); }
        ok(await sb.from('private_records').delete().eq('coll', coll).eq('id', id)); seen1(id, undefined, '');
        done(k, c);
      });
      // new shared items, many at a time; any that someone else added first go through the careful path below
      let batch = [], size = 0; const batches = [batch];
      for (const x of fresh) { const n = JSON.stringify(x[1].data).length; if (batch.length >= 200 || size + n > 1e6) { batches.push(batch = []); size = 0; } batch.push(x); size += n; }
      for (const b of batches) if (b.length) await guard(b, async () => {
        const got = ok(await sb.from('records').upsert(b.map(([k, c]) => { const [coll, id] = unK(k); return { coll, id, data: c.data }; }), { onConflict: 'coll,id', ignoreDuplicates: true }).select(COLS));
        for (const r of got) take(r);
        for (const [k, c] of b) if (rows.has(k)) done(k, c); else rest.push([k, c]);
      });
      // items that already exist: combine with what is there, and only write if nobody changed it meanwhile
      const one = async ([k, c]) => guard([[k, c]], async () => {
        const [coll, id] = unK(k);
        for (let n = 0; n < 8; n++) {
          let r = rows.get(k);
          if (!r || n) { const got = ok(await sb.from('records').select(COLS).eq('coll', coll).eq('id', id)); r = got[0] && take(got[0]); }
          if (!r) { if (c.del) break; const got = ok(await sb.from('records').upsert({ coll, id, data: c.data }, { onConflict: 'coll,id', ignoreDuplicates: true }).select(COLS)); if (got[0]) { take(got[0]); break; } continue; }
          const next = c.wipe ? { deleted: true, data: {} } : c.del ? { deleted: true } : { data: r.deleted || !MERGE[coll] ? c.data : MERGE[coll](r.data, c.data), deleted: false };
          if (c.del ? r.deleted : !r.deleted && same(next.data, r.data)) break;
          const got = ok(await sb.from('records').update(next).eq('coll', coll).eq('id', id).eq('updated_at', r.updated_at).select(COLS));
          if (got[0]) { take(got[0]); break; }
          if (n === 7) throw err('unavailable', 'busy');
        }
        done(k, c);
      });
      const line = rest.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (line.length) await one(line.shift()); }));
      keepQueue();
      if (bad) throw bad;
    })();
    try { await flushing; unsaved(false); if (later || OPENED.some(n => savedAt.get(n) === '')) setTimeout(readOthers); } catch (e) { unsaved(!e.refused); throw e; } finally { flushing = null; }
  }

  // ---- the member's own records are often open on two devices at once, so a save never just replaces what is there: what this page changed since it
  // last had the record (base) is put into the newest copy. The open tools then take over what the other device did.
  const PAGES = ['emp', 'flt', 'comp'], OPENED = ['events', 'targets', 'invasion'], TAKE = window.GUILD.take = {}; // TAKE: how an open tool takes over a newer record (build/shared-events.js)
  const base = new Map(), savedAt = new Map(), opened = new Set(); let later = false; // savedAt: when the copy that base was made from was saved. '' means the database has something this page doesn't.
  const slim = (id, v) => { const o = copy(obj(v)); if (id === 'events') for (const x of Object.values(obj(o.servers))) for (const k of PAGES) if (x && x[k]) x[k] = { at: x[k].at }; return o; }; // pasted pages are told apart by their time
  const seen1 = (id, v, at) => { if (v === undefined) base.delete(id); else base.set(id, slim(id, v)); savedAt.set(id, at); };
  const itemKey = x => typeof x === 'string' ? '"' + x : !x || typeof x !== 'object' ? '' : x.id || (x.k ? x.k + '|' + (x.end || 0) : ''), keyed = a => Array.isArray(a) && a.every(itemKey);
  // b: before, t: the database's, m: this page's. What only one side changed wins. For the same thing changed on both, the newer one if it says when it is from, and else this page's.
  function merge3(b, t, m) {
    if (same(t, m) || same(b, t)) return m;
    if (same(b, m)) return t;
    if (keyed(t) && keyed(m)) {
      const [B, M, T] = [Array.isArray(b) ? b : [], m, t].map(a => new Map(a.map(x => [itemKey(x), x])));
      return [...new Set([...M.keys(), ...T.keys()])].map(k => merge3(B.get(k), T.get(k), M.get(k))).filter(x => x !== undefined);
    }
    if (!t || !m || obj(t) !== t || obj(m) !== m) return m;
    if (+t.at > 0 && +m.at > 0) return +t.at > +m.at ? t : m;
    const o = {}; for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) { const x = merge3(obj(b)[k], t[k], m[k]); if (x !== undefined) o[k] = x; }
    return o;
  }
  function join(id, b, t, m) {
    if (id === 'sleepnames') { const l = v => String(obj(v).names || '').split('\n').filter(x => x.trim()); return { ...m, names: merge3(l(b), l(t), l(m)).join('\n') }; } // one name a line
    if (!m || obj(m.servers) !== m.servers) return merge3(b, t, m);
    const { servers: B, ...b0 } = obj(b), { servers: T, ...t0 } = obj(t), { servers: M, ...m0 } = m, o = { ...merge3(b0, t0, m0), servers: { ...obj(T) } };
    for (const [n, y] of Object.entries(M)) { // a server that only the database knows stays
      const x = obj(obj(T)[n]), was = obj(obj(B)[n]), X = { ...x }, Y = { ...y }, P = id === 'events' ? PAGES : []; for (const k of P) { delete X[k]; delete Y[k]; }
      o.servers[n] = merge3(was, X, Y);
      for (const k of P) { const at = v => +obj(v).at || 0; o.servers[n][k] = at(y[k]) === at(was[k]) ? x[k] || y[k] || null : at(x[k]) === at(was[k]) || at(y[k]) >= at(x[k]) ? y[k] || x[k] || null : x[k]; }
    }
    return o;
  }
  async function putDoc(id, v) {
    const put = (data, t) => sb.from('private_records').update({ data }).eq('coll', 'doc').eq('id', id).eq('updated_at', t).select('updated_at');
    // usually nobody else saved since, so the first try needs no reading
    let got = savedAt.get(id) ? ok(await put(v, savedAt.get(id)))[0] : null, next = v;
    for (let n = 0; !got; n++) {
      if (n === 8) throw err('unavailable', 'busy');
      const r = ok(await sb.from('private_records').select('data,updated_at').eq('coll', 'doc').eq('id', id))[0];
      if (r) { next = join(id, base.get(id), r.data, v); got = ok(await put(next, r.updated_at))[0]; }
      else { next = v; got = ok(await sb.from('private_records').upsert({ user_id: uid, coll: 'doc', id, data: v }, { onConflict: 'user_id,coll,id', ignoreDuplicates: true }).select('updated_at'))[0]; }
    }
    seen1(id, v, same(next, v) ? got.updated_at : '');
  }
  // what another device saved since, for the three records that a tool keeps open. A tool says no while it is in the middle of a change.
  async function readOthers() {
    const busy = () => !ready || queue.size || flushing;
    later = !!flushing || queue.size > 0; if (busy()) return; // a save is under way: look right after it
    try {
      const now = ok(await sb.from('private_records').select('id,updated_at').eq('coll', 'doc'));
      for (const { id, updated_at } of now) {
        if (!OPENED.includes(id) || updated_at === savedAt.get(id) || opened.has(id) && !TAKE[id]) continue;
        const r = ok(await sb.from('private_records').select('data,updated_at').eq('coll', 'doc').eq('id', id))[0]; if (!r) continue;
        if (busy()) { later = true; return; }
        const D = DOCS[id], v = D ? D.join(r.data) : r.data; if (opened.has(id) && !TAKE[id](copy(v))) continue;
        priv.set(id, r.data); if (D && given.has(id)) given.set(id, D.split(copy(v)).items); seen1(id, r.data, r.updated_at);
      }
    } catch (e) { /* next time */ }
  }

  // ---- saving a document the page hands over
  function saveDoc(name, value) {
    const D = DOCS[name], now = D.split(copy(value)), was = given.get(name) || new Map(), mineRows = {}; let kept = 0;
    if (name === 'targets' && chosen) withNames(now.rest, chosen);
    if (now.rest) savePrivate(name, now.rest);
    for (const [k, d] of now.items) if (!was.has(k) || !same(was.get(k), d)) { if (k[0] === '=') { const [c, i] = unK(k); (mineRows[c.slice(1)] = mineRows[c.slice(1)] || []).push([i, d]); } else want(k, { data: d }); }
    const gone = [...was.keys()].filter(k => !now.items.has(k));
    for (const [coll, l] of Object.entries(mineRows)) addMine(coll, l);
    const some = gone.filter(k => k[0] !== '=' && !(D.moved && D.moved(was.get(k))));
    // the page never deletes this many at once, or everything there is, so a list this short means something went wrong: keep them all.
    // Galaxies and rankings can't be deleted on the page at all, so those missing from its copy are never deleted here
    if (some.length > 25 || (some.length > 1 && some.length === was.size)) kept = some.length; else for (const k of some) if (!remove(k, name === 'targets')) kept++;
    given.set(name, now.items);
    if (kept) tell('You don\u2019t have permission to delete what someone else added. It comes back when you refresh.');
  }
  // this member's own row in a list kept per member
  function addMine(coll, list) {
    const by = {}; for (const [i, d] of list) { const n = i.indexOf('|'); (by[i.slice(0, n)] = by[i.slice(0, n)] || {})[i.slice(n + 1)] = d; }
    for (const [srv, m] of Object.entries(by)) { const k = K(coll, srv + '|' + uid), q = queue.get(k); want(k, { data: MERGE[coll]({ srv, m: q && q.data ? q.data.m : {} }, { srv, m }) }); }
  }
  function remove(k, quiet) {
    const r = rows.get(k);
    if (!r) { queue.delete(k); keepQueue(); return true; }
    if (r.deleted) return true;
    if (r.added_by !== uid && !lead()) return !!quiet && mineNow(k);
    want(k, { del: 1 }); return true;
  }
  const mineNow = k => { const r = rows.get(k), o = mine(); return r.coll === 'tfbase' ? o.base(r.data.loc, r.data.d) : r.coll === 'tffleet' && o.fleet(r.data.loc, r.data.d); };
  // pages this member shared before their own bases and name were known here: take the private parts back
  function tidy() {
    for (const r of live('tfgal')) if (r.data.kind === 'f' && r.added_by === uid && !queue.has(K('tfgal', r.id))) LISTS.tfgals.set(r.data.srv + '-' + r.data.gal, { srv: r.data.srv, gal: r.data.gal, G: { f: r.data.d } });
    const back = [...live('tfbase'), ...live('tffleet')].filter(r => r.added_by === uid && mineNow(K(r.coll, r.id))); if (!back.length) return;
    const v = { servers: {}, ...copy(obj(priv.get('targets'))) };
    for (const { coll, id, data: { srv, loc, p, d } } of back) {
      const x = v.servers[srv] = v.servers[srv] || {};
      if (coll === 'tfbase') (x.bi = x.bi || {})[loc] = x.bi[loc] || d; else { const f = (x.fi = x.fi || {})[loc] = x.fi[loc] || {}; f[p] = f[p] || d; }
      want(K(coll, id), { del: 1, wipe: 1 });
    }
    savePrivate('targets', v);
  }
  // the member's own player name on each server, which is what keeps their fleets and bases private
  const NAMED = ALL;
  // the open Target finder has its own copy of this record, so what was just chosen wins until the page reloads
  let chosen = null;
  const withNames = (v, names) => { for (const n of NAMED) if (n in names) if (names[n] || obj(v.servers[n]).me) v.servers[n] = { ...obj(v.servers[n]), me: names[n] || '' }; };
  window.GUILD.servers = NAMED; // cut down to the member's own servers in start()
  window.GUILD.names = () => Object.fromEntries(NAMED.map(n => [n, String(obj(obj(obj(priv.get('targets')).servers)[n]).me || '')]));
  window.GUILD.named = () => mineSrv.map(n => obj(obj(priv.get('targets')).servers)[n]).some(x => String(x && x.me || '').replace(/\[[^\]]*\]/g, '').trim());
  window.GUILD.setNames = async names => {
    const v = { ...copy(obj(priv.get('targets'))) }; v.servers = obj(v.servers);
    withNames(v, chosen = { ...names });
    for (const n of NAMED) if (n in names && !names[n] && priv.get('myguild-' + n)) savePrivate('myguild-' + n, {}); // a removed account takes its typed guild along
    savePrivate('targets', v); tidy(); await flush();
  };
  // ---- Blobwatch: each pasted base page with fleets is one reading, kept as its own row (coll 'blob')
  const serverOf = window.GUILD.serverOf = l => LETTER[String(l || '')[0]] || '';
  const readings = srv => {
    const m = new Map(live('blob').map(r => [r.id, { id: r.id, can: r.added_by === uid || lead(), ...r.data }]));
    for (const [k, c] of queue) { const [coll, id] = unK(k); if (coll === 'blob') { if (c.del) m.delete(id); else m.set(id, { id, can: true, ...c.data }); } }
    return [...m.values()].filter(r => r.srv === srv);
  };
  // newest first per base
  // the fleets a galaxy's Reports page shows on the move: one row per galaxy (kind 'm') of [where it lands, fleet, player, size, 1, 0, when it lands, when it was seen]
  const twin = (a, b) => String(a[2]).replace(/\[[^\]]*\]/g, '').trim().toLowerCase() === String(b[2]).replace(/\[[^\]]*\]/g, '').trim().toLowerCase() && a[3] === b[3] && (!a[6] || !b[6] || Math.abs(a[6] - b[6]) < 120000);
  // what is in b and not in a; the same fleet on two pages counts once, and two equal fleets count twice
  const without = (b, a) => { const left = a.slice(); return b.filter(x => { const i = left.findIndex(y => y[0] === x[0] && twin(x, y)); if (i >= 0) left.splice(i, 1); return i < 0; }); };
  window.GUILD.addMoving = (srv, gal, l, now) => {
    const k = K('tfgal', srv + '-' + gal + '-m'), q = queue.get(k), r = rows.get(k), old = q && q.data ? q.data.d : r && !r.deleted ? r.data.d : { at: 0, l: [] }, own = mine().name, who = {};
    for (const f of l) (who[f[0]] = who[f[0]] || new Set()).add(f[2].toLowerCase());
    // the member's own fleets are only shared where they are part of a blob, as in Blobwatch
    const mineToo = f => who[f[0]].size >= 3, kept = l.filter(f => !own(f[2]) || mineToo(f));
    // a page can leave fleets out, so earlier ones stay. Once landed they count as on base until the base's own page is read: kept for that, a month at most
    const page = {}; for (const r of readings(srv)) if (!r.list) page[r.loc] = Math.max(page[r.loc] || 0, r.at);
    const d = now < old.at ? { at: old.at, l: [...old.l, ...without(kept, old.l)] } : { at: now, l: [...kept, ...without(old.l, kept)] };
    d.l = d.l.filter(f => f[6] > Date.now() - (page[f[0]] > f[6] ? 1 : 30) * 864e5); want(k, { data: { srv, gal, kind: 'm', d } }); return l.length - kept.length;
  };
  // ---- a galaxy's fleets, l (made at `at`), together with the ones seen on their way there: [place, fleet, player, size, 1 while it moves, recorded, when it lands, when it was seen].
  // Once its time is up a fleet counts as being there, until the base's own page (read at page(place)) says who is. Each fleet counts once.
  const movers = () => live('tfgal').filter(r => r.data.kind === 'm').map(r => r.data);
  window.GUILD.movingGals = srv => movers().filter(d => d.srv === srv).map(d => d.gal);
  window.GUILD.movingWith = (gal, l, at, page) => {
    const now = Date.now(), own = movers().find(d => d.gal === gal), rows = l.map(f => f[4] && f[6] && f[6] <= now ? [f[0], f[1], f[2], f[3], 0, f[5], f[6]] : f);
    let more = own ? own.d.l.filter(f => f[7] > page(f[0]) && f[6] > page(f[0])) : []; if (!more.length) return rows;
    more = without(more, rows.filter(f => f[4] || f[6]));
    const before = more.filter(f => f[6] <= at); // landed before the list was made: it may already be in it
    more = [...more.filter(f => f[6] > at), ...without(before, rows.filter(f => !f[4] && !f[6]))];
    return [...rows, ...more.map(f => [f[0], '', f[2], f[3], f[6] > now ? 1 : 0, 0, f[6], f[7]])];
  };
  window.GUILD.blobs = (srv, saved) => {
    const by = {};
    for (const r of readings(srv)) (by[r.loc] = by[r.loc] || []).push(r);
    for (const l of Object.values(by)) l.sort((a, b) => b.at - a.at);
    // the galaxy's saved fleets list is the newest reading of a blob when it holds something the readings don't (js/blobs.js says what counts as one)
    const key = f => f[1] + '|' + f[2];
    for (const { data: g } of live('tfgal')) if (g.srv === srv && g.kind === 'f') {
      const at = {}; for (const f of g.d.l) (at[f[0]] = at[f[0]] || []).push(f);
      for (const [loc, l] of Object.entries(at)) {
        const x = window.GUILD.blobOf(l.map(f => ({ name: f[1], owner: f[2], size: f[3], mv: f[4], rec: f[5], at: f[6] })), g.d.at), was = by[loc], last = was && was[0], had = last && new Set([...last.f, ...last.in].map(key));
        if (!was && !x.big || last && (last.at >= x.at || [...x.f, ...x.in].every(f => had.has(key(f))))) continue;
        const b = (window.GUILD.galBase || (() => null))(srv, loc) || [];
        (by[loc] = was || []).unshift({ id: '', can: false, listed: true, srv, loc, name: b[1] || '', owner: b[2] || '', at: x.at, f: x.f, in: x.in, list: 1, ...(x.rec ? { rec: 1 } : {}) });
      }
    }
    if (saved) return by;
    // what is on its way, and what has landed since. A fleet counts as on base the moment its time is up (f[3]: when that was), until the base's own
    // page shows who is there. A list of fleets can leave some out, so what an earlier page showed on its way still counts next to it.
    const to = {}, now = Date.now(); for (const { data: g } of live('tfgal')) if (g.srv === srv && g.kind === 'm') for (const f of g.d.l) (to[f[0]] = to[f[0]] || []).push(f);
    for (const loc of new Set([...Object.keys(by), ...Object.keys(to)])) {
      const list = by[loc], r = list && list[0], row = f => [loc, f[0], f[1], f[2], 1, 0, f[3] || 0]; let l = to[loc] || [], x = r;
      if (r) {
        const own = list.find(y => !y.list); // the newest page of the base itself
        if (own) l = l.filter(f => f[6] > own.at && f[7] > own.at);
        if (own && own !== r) l = [...l, ...without(own.in.filter(f => f[3]).map(row), l)];
        l = without(l, r.in.map(row)); const before = l.filter(f => f[6] <= r.at); // landed before the list was made: it may already be in it
        l = [...l.filter(f => f[6] > r.at), ...without(before, r.f.map(f => [loc, f[0], f[1], f[2], 0, 0, 0]))];
        if (l.length) x = { ...r, in: [...r.in, ...l.map(f => [f[1], f[2], f[3], f[6]])] };
      } else {
        const b = window.GUILD.galBase(srv, loc) || [], c = window.GUILD.blobOf(l.map(f => ({ name: f[1], owner: f[2], size: f[3], mv: 1, at: f[6] })), 0);
        if (!c.big) continue;
        x = { id: '', can: false, unread: true, srv, loc, name: b[1] || '', owner: b[2] || '', at: Math.max(...l.map(f => f[7] || 0)), f: [], in: c.in };
      }
      const due = x.in.filter(f => f[3] && f[3] <= now);
      if (due.length) x = { ...x, read: x.f, f: [...x.f, ...due], in: x.in.filter(f => !due.includes(f)) };
      if (x !== r) by[loc] = [x, ...(list || []).slice(1)];
    }
    return by;
  };
  // the member's own fleets and bases count only where it is a blob, now or at the reading before: anyone who opens that base in the game
  // sees them there. Anywhere else they stay private.
  window.GUILD.addBlob = (srv, o, blob, same) => {
    const own = mine(), list = window.GUILD.blobs(srv, true)[o.loc] || [], before = list.find(r => r.at < o.at), d = { srv, loc: o.loc, at: o.at, name: o.name || o.list && before && before.name || '', owner: o.owner || o.list && before && before.owner || '', f: o.f, in: o.in, ...(o.list ? { list: 1 } : {}), ...(o.rec ? { rec: 1 } : {}) };
    if (!blob(o) && !(before && blob(before))) {
      if (own.base(o.loc, o)) return { own: true };
      d.f = o.f.filter(f => !own.name(f[1])); d.in = o.in.filter(f => !own.name(f[1]));
    }
    if (!d.f.length && !d.in.length && (o.part || !before)) return {};
    if (list.some(r => r.at === o.at)) return { repeat: true };
    // an unchanged page is still worth keeping when it shows that a fleet seen on its way isn't there
    const [top] = window.GUILD.blobs(srv)[o.loc] || [], news = top && before && !o.list && !o.old && top.at === before.at && (top.read || top.in.length > before.in.length);
    if (before && !news && same(d, before, o.old)) return { same: before };
    // the next list takes the place of the one the earlier reading came from, so that reading is kept now
    if (before && before.listed) { const { id, can, listed, ...b } = before; want(K('blob', srv + '|' + b.loc + '|' + b.at), { data: b }); }
    want(K('blob', srv + '|' + d.loc + '|' + d.at), { data: d }); if (!o.more) flush().catch(() => {});
    return { saved: d, before };
  };
  window.GUILD.blobSave = async () => { try { await flush(); } catch (e) {} };
  window.GUILD.mineBase = (loc, b) => mine().base(loc, b);
  window.GUILD.galBase = (srv, loc) => { const r = rows.get(K('tfgal', srv + '-' + loc.slice(0, 3) + '-b')); return r && !r.deleted && r.data.d.l.find(x => x[0] === loc); };
  window.GUILD.dropBlob = id => { if (!remove(K('blob', id))) tell('Only an officer or admin can delete what someone else added.'); flush().catch(() => {}); };
  // the Blob tags this member set in the Target finder: 1 is a blob, 'q' maybe, 'n' not
  window.GUILD.blobMarks = srv => obj(obj(obj(priv.get('targets')).servers)[srv]).blob || {};
  // the member's own technology levels, one private record per server, and whether they were asked for them
  window.GUILD.tech = srv => { const v = priv.get('mytech-' + srv); return v && v.t ? copy(v) : null; };
  window.GUILD.setTech = async (srv, v) => { savePrivate('mytech-' + srv, v || {}); document.dispatchEvent(new Event('guild-tech')); await flush(); };
  // the member's own guild on a server: {g: its tag or '', typed: set by hand, auto: the tag pasted pages last showed next to their name, at: when}.
  // Only a tag typed by hand is saved, in one private record per server; it wins until it is taken away. '' typed means no guild.
  window.GUILD.guild = srv => {
    const me = bareName(window.GUILD.names()[srv]), v = priv.get('myguild-' + srv), x = me && tagIndex().get(srv + '|' + me); let auto = x ? x[0] : '', at = x ? x[1] : 0;
    // the member's own bases and fleets are in no shared item, so look at the private copies too
    const see = (coll, d) => { for (const [, n, t] of sightings(coll, d)) if (t > at && bareName(n) === me) { auto = tagName(n); at = t; } }, own = obj(obj(obj(priv.get('targets')).servers)[srv]);
    if (me) {
      for (const d of Object.values(obj(own.bi))) see('tfbase', { srv, d });
      for (const F of Object.values(obj(own.fi))) for (const d of Object.values(obj(F))) see('tffleet', { srv, d });
      for (const [k, d] of Object.entries(obj(priv.get('ownfleets')))) if (k.startsWith(srv + '-')) see('tfgal', { srv, d });
    }
    if (auto && window.AEN) auto = AEN.tag(auto); // a guild that was renamed since shows under its new tag
    const typed = !!v && typeof v.g === 'string'; return { g: typed ? v.g : auto, typed, auto, at };
  };
  // g: the tag, '' for no guild, or null to follow the pasted pages again
  window.GUILD.setGuild = async (srv, g) => { savePrivate('myguild-' + srv, g == null ? {} : { g }); await flush(); };
  // who held a base when a page last showed it: {at: when, mine: it was this member}, or null when no page did
  window.GUILD.baseOwner = (srv, loc) => {
    const me = bareName(window.GUILD.names()[srv]), x = obj(obj(obj(priv.get('targets')).servers)[srv]); let o = null;
    const see = (n, at) => { if (bareName(n) && +at && (!o || at > o.at)) o = { at: +at, mine: bareName(n) === me }; };
    if (!me) return null;
    for (const d of [obj(x.bi)[loc], obj((rows.get(K('tfbase', srv + '|' + loc)) || {}).data).d]) if (d) see(d.owner, d.at);
    for (const { data: { srv: s, kind, d } } of live('tfgal')) if (s === srv && kind === 'b' && d) for (const r of d.l || []) if (r[0] === loc) see(r[2], d.at);
    return o;
  };
  // the player who held a base when a page last showed it, without their guild tag, or '' when no page did
  window.GUILD.ownerName = (srv, loc) => {
    if (!ownersNow) {
      ownersNow = new Map(); const see = (s, l, n, at) => { const k = s + '|' + l, o = ownersNow.get(k); if (bareName(n) && +at && (!o || at > o[1])) ownersNow.set(k, [n, +at]); };
      const shared = (coll, d) => { if (!d || !d.d) return; if (coll === 'tfbase') see(d.srv, d.loc, d.d.owner, d.d.at); else if (coll === 'tfgal' && d.kind === 'b') for (const r of d.d.l || []) see(d.srv, r[0], r[2], d.d.at); };
      for (const r of rows.values()) if (!r.deleted) shared(r.coll, r.data);
      for (const [k, c] of queue) if (!c.private && !c.del) shared(unK(k)[0], c.data); // pasted a moment ago
      for (const [s, x] of Object.entries(obj(obj(priv.get('targets')).servers))) for (const [l, d] of Object.entries(obj(obj(x).bi))) if (d) see(s, l, d.owner, d.at);
    }
    const o = ownersNow.get(srv + '|' + String(loc || '').trim().toUpperCase()); if (!o) return '';
    return String(window.AEN ? AEN.canon(o[0]) : o[0]).replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  };
  // when anyone last pasted this server's player levels, counting pastes still waiting to be saved. 0 for never.
  window.GUILD.levelsAt = srv => {
    let at = 0; const see = d => { if (d && d.srv === srv) for (const r of Object.values(obj(d.m))) if (r[1] != null) at = Math.max(at, +r[4] || +r[2] || 0); };
    for (const r of live('tflv')) see(r.data); for (const [k, c] of queue) if (unK(k)[0] === 'tflv') see(c.data); return at;
  };
  // the member's own bedtime and wake time, in the record the Events page has always used, so times set there carry over
  window.GUILD.sleep = () => { const v = obj(priv.get('eventsPrefs')); return { bed: v.bed || '', wake: v.wake || '' }; };
  window.GUILD.setSleep = async v => { const p = { bed: v.bed, wake: v.wake, at: Date.now() }; savePrivate('eventsPrefs', p); if (window.AESLEEP) window.AESLEEP(p); await flush(); };
  // alerts (js/alerts.js): the member's choices, their devices, and the list of coming timers the database sends from
  window.GUILD.alertPrefs = () => copy(obj(priv.get('alerts')));
  window.GUILD.setAlertPrefs = async v => { savePrivate('alerts', v); await flush(); };
  window.GUILD.push = {
    key: async () => ok(await sb.rpc('alert_key')),
    add: async d => { ok(await sb.rpc('save_device', d)); },
    devices: async () => ok(await sb.from('alert_devices').select('id,endpoint,label').order('created_at')),
    drop: async id => { ok(await sb.from('alert_devices').delete().eq('id', id)); },
    save: async list => { ok(await sb.rpc('save_alerts', { list })); },
    test: async () => { ok(await sb.rpc('test_alert')); },
    tested: async () => ok(await sb.from('alerts').select('sent_at,problem').eq('id', 'test'))[0],
  };
  // the member's own display settings: {zone, ages}, one private record. Setting one keeps the other.
  window.GUILD.display = () => copy(obj(priv.get('display')));
  window.GUILD.setDisplay = async v => { savePrivate('display', { ...obj(priv.get('display')), ...v }); await flush(); };
  // the member's own drive levels in the Attack planner's record, for use before the planner is open
  window.GUILD.drives = srv => { const x = obj(obj(obj(priv.get('events')).servers)[srv]); return { warp: x.warp || '', stellar: x.stellar || '' }; };
  window.GUILD.setDrives = (srv, d) => { const v = { ...copy(obj(priv.get('events'))) }; v.servers = obj(v.servers); v.servers[srv] = { ...obj(v.servers[srv]), ...d }; savePrivate('events', v); };
  // the tour for new members (js/tour.js): due from the moment they first give their player name until they finish or skip it. Sent along with the name.
  window.GUILD.tourDue = () => { if (!priv.get('tour')) savePrivate('tour', { due: 1 }); };
  window.GUILD.tourWaits = () => !!obj(priv.get('tour')).due;
  window.GUILD.tourDone = () => { savePrivate('tour', { at: Date.now() }); return flush(); };
  window.GUILD.techAsked = set => { if (!set) return !!priv.get('techasked'); savePrivate('techasked', { at: Date.now() }); return flush(); };
  // the member's attack history (js/history.js): one private record per battle, so two open devices never write over each other's
  const HIT = 'hit-'; let hitsT = 0;
  window.GUILD.hits = () => [...priv].filter(([k]) => k.startsWith(HIT));
  window.GUILD.setHits = (set, del) => {
    let any = false;
    for (const [k, v] of set) if (!same(priv.get(k), v)) { savePrivate(k, v); any = true; }
    for (const k of del) if (priv.delete(k)) { want('~' + K('doc', k), { private: 1, del: 1 }); any = true; }
    if (any) { document.dispatchEvent(new Event('guild-hits')); clearTimeout(hitsT); hitsT = setTimeout(() => flush().catch(() => {}), 1500); }
  };
  function savePrivate(path, value) { if (same(priv.get(path), value)) return; priv.set(path, copy(value)); want('~' + K('doc', path), { private: 1, data: priv.get(path), ...(base.has(path) && !path.startsWith(HIT) ? { base: base.get(path) } : {}) }); }

  // ---- lists of documents
  const LISTS = {
    // one row per member per day, so nobody's paste replaces another's
    days: {
      all() { const m = {}; for (const { data: d } of live('days')) m[d.day] = union(m[d.day], d.ev); return Object.entries(m).map(([id, ev]) => [id, { ev }]); },
      set(id, v) {
        const had = new Set(live('days').filter(r => r.data.day === id).flatMap(r => r.data.ev.map(e => JSON.stringify(e)))), ev = (v.ev || []).filter(e => !had.has(JSON.stringify(e)));
        const k = K('days', id + '|' + uid), q = queue.get(k); if (ev.length) want(k, { data: { day: id, ev: union(q && q.data && q.data.ev, ev) } });
      },
      del(id) { for (const r of live('days')) if (r.data.day === id && !remove(K('days', r.id))) tell('You don\u2019t have permission to delete what someone else added.'); },
    },
    techchecks: {
      all() {
        const m = {};
        for (const { data: d } of live('techcheck')) { const x = m[d.doc] = m[d.doc] || { v: 1, srv: d.srv, key: d.key, name: d.name, c: {} }; x.c[d.rid] = d.h; }
        return Object.entries(m);
      },
      set(id, v) { for (const [rid, h] of Object.entries(obj(v.c))) this.one(id, v, rid, h); },
      one(id, v, rid, h) { const k = K('techcheck', id + '|' + rid); if (h) want(k, { data: { doc: id, srv: v.srv, key: v.key, name: v.name, rid, h } }); else if (!remove(k)) tell('You don\u2019t have permission to delete what someone else added. It comes back when you refresh.'); },
      update(id, v) { const o = live('techcheck').find(r => r.data.doc === id); if (!o) throw err('invalid_argument', 'no such document'); this.set(id, { srv: o.data.srv, key: o.data.key, name: v.name, c: v.c }); },
      del(id) { let no = 0; for (const r of live('techcheck')) if (r.data.doc === id && !remove(K('techcheck', r.id))) no++; if (no) tell('You don\u2019t have permission to delete what someone else added. It comes back when you refresh.'); },
    },
    tfgals: {
      all() { const m = {}; for (const { data: { srv, gal, kind, d } } of live('tfgal')) if (kind !== 'm') { const x = m[srv + '-' + gal] = m[srv + '-' + gal] || { v: 1, srv, gal, G: {} }, o = obj(priv.get('ownfleets'))[srv + '-' + gal]; x.G[kind] = kind === 'f' && o && o.at === d.at ? { ...d, l: [...d.l, ...o.l] } : d; } return Object.entries(m); },
      // a galaxy page also lists your own fleets: those stay with you
      set(id, v) { const own = mine().name; for (const kind of ['b', 'f']) { let d = v.G && v.G[kind]; const k = K('tfgal', id + '-' + kind), r = rows.get(k); if (d && kind === 'f' && d.l.some(f => own(f[2]))) { savePrivate('ownfleets', { ...obj(priv.get('ownfleets')), [id]: { at: d.at, l: d.l.filter(f => own(f[2])) } }); d = { ...d, l: d.l.filter(f => !own(f[2])) }; } if (d && !(r && !r.deleted && same(r.data.d, d))) want(k, { data: { srv: v.srv, gal: v.gal, kind, d } }); } },
    },
    tflv: {
      all() { return Object.entries(perServer('tflv')).map(([srv, m]) => [srv, { v: 1, srv, lv: { at: Math.max(0, ...Object.values(m).map(r => +r[2] || 0)), m } }]); },
      set(id, v) { const was = given.get('tflv/' + id) || {}, m = obj(v.lv && v.lv.m); addMine('tflv', Object.entries(m).filter(([k, r]) => !same(was[k], r)).map(([k, r]) => [v.srv + '|' + k, r])); given.set('tflv/' + id, copy(m)); },
    },
  };
  // plain lists: one row per document
  const plain = (coll, keep = () => true) => ({
    all: () => live(coll).filter(r => keep(r.data)).map(r => [r.id, r.data]),
    set(id, v) { want(K(coll, id), { data: v }); },
    del(id) { if (!remove(K(coll, id))) tell('You don\u2019t have permission to delete what someone else added. It comes back when you refresh.'); },
  });
  LISTS.battlereports = plain('battlereports');
  LISTS.landings = plain('landings', d => d.t > Date.now() - 3 * 864e5);
  LISTS.warps = plain('warps'); LISTS.killed = plain('killed');
  // ---- a page that didn't load its data must never save that blank copy over the real one. How much of the member's own work a record holds:
  const size = v => Array.isArray(v) ? v.length : Object.keys(obj(v)).length, PARTS = {
    targets: x => (x.me || x.lvl ? 1 : 0) + size(x.ign) + size(x.mark) + size(x.bmark) + size(x.blob) + size(x.bi) + size(x.fi),
    events: x => (x.emp ? 1 : 0) + (x.flt ? 1 : 0) + size(x.plans) + size(x.watch) + size(x.places),
  };
  const weight = (p, v) => Object.values(obj(obj(v).servers)).reduce((n, x) => n + PARTS[p](obj(x)), 0);
  // nobody empties all of it in one step, so that is a page gone wrong. Nothing of it is saved, and a reload brings everything back.
  function blanked(p, v) {
    if (!PARTS[p] || weight(p, v) || weight(p, priv.get(p)) < 2) return false;
    note('blank', 'Your saved data didn\u2019t load on this page, so nothing was saved over it. Reload the page to get it back.', 'Reload', () => location.reload()); return true;
  }

  // ---- what the tools call
  const snap = (id, v) => ({ id, exists: v != null, data: () => copy(v) });
  const send = () => flush();
  function doc(path) {
    const p = String(path).replace(/^data\/users\/[^/]+\//, ''), m = p.match(/^lists\/([^/]+)\/(.+)$/), L = m && LISTS[m[1]], id = m ? m[2] : p;
    if (L) return {
      id, get: async () => { const f = L.all().find(x => x[0] === id); return snap(id, f ? f[1] : null); },
      set: async v => { L.set(id, copy(v)); await send(); },
      update: async v => { if (!L.update) throw err('unimplemented'); L.update(id, copy(v)); await send(); },
      delete: async () => { L.del(id); await send(); },
    };
    const D = DOCS[p];
    return {
      id,
      async get() {
        opened.add(p); if (!D) return snap(id, priv.get(p));
        const v = D.join(priv.get(p)); given.set(p, v ? D.split(copy(v)).items : new Map());
        if (p === 'targets') for (const [k, x] of LISTS.tflv.all()) given.set('tflv/' + k, x.lv.m);
        return snap(id, v);
      },
      async set(v) { if (DROP.includes(p) || blanked(p, v)) return; if (D) { saveDoc(p, v); } else savePrivate(p, v); await send(); },
      async delete() { priv.delete(p); want('~' + K('doc', p), { private: 1, del: 1 }); await send(); },
    };
  }
  const collection = path => { const c = String(path).split('/').pop(), L = LISTS[c]; if (!L) throw err('unimplemented', c); return { doc: id => doc('lists/' + c + '/' + id), get: async () => ({ docs: L.all().map(([i, v]) => snap(i, v)), metadata: { fromCache: false } }) }; };
  window.claude = { use: async n => n === 'db' ? { doc, collection } : n === 'user' ? { id: async () => uid } : null };

  // ---- a copy of the shared rows in this browser, so each visit only downloads what changed
  let idb = null;
  // Signing out in one tab deletes this cache, and the browser makes every later opening wait until no tab holds it. So each tab
  // lets go when asked, and a tab that waits too long goes on without the cache.
  const openCache = () => new Promise(res => {
    try {
      const q = indexedDB.open('guild-ae', 1); let late = false; const t = setTimeout(() => { late = true; res(null); }, 3000), end = v => { clearTimeout(t); res(v); };
      q.onupgradeneeded = () => q.result.createObjectStore('rows'); q.onerror = q.onblocked = () => end(null);
      q.onsuccess = () => { const db = q.result; if (late) return db.close(); db.onversionchange = () => { db.close(); if (idb === db) idb = null; }; end(db); };
    } catch (e) { res(null); }
  });
  const cacheAll = () => new Promise(res => { if (!idb) return res([]); let q; try { q = idb.transaction('rows').objectStore('rows').getAll(); } catch (e) { return res([]); } q.onsuccess = () => res(q.result); q.onerror = () => res([]); });
  function cachePut(l) { if (!idb || !l.length) return; try { const s = idb.transaction('rows', 'readwrite').objectStore('rows'); for (const r of l) s.put(r, K(r.coll, r.id)); } catch (e) { /* the cache is only a shortcut */ } }
  function cacheDrop(l) { if (!idb || !l.length) return; try { const s = idb.transaction('rows', 'readwrite').objectStore('rows'); for (const k of l) s.delete(k); } catch (e) { /* they are skipped anyway */ } }
  async function pull() {
    // a minute of overlap catches saves that were still finishing last time
    let from = ''; for (const r of rows.values()) if (r.updated_at > from) from = r.updated_at;
    if (from) from = new Date(Date.parse(from) - 60000).toISOString();
    const news = [];
    for (;;) {
      let q = sb.from('records').select(COLS).order('updated_at').order('coll').order('id').limit(PAGE); if (from) q = q.gte('updated_at', from);
      const got = ok(await q), add = got.filter(r => { const o = rows.get(K(r.coll, r.id)); return !o || Date.parse(o.updated_at) < Date.parse(r.updated_at) || (o.updated_at !== r.updated_at && o.updated_at < r.updated_at); });
      for (const r of add) rows.set(K(r.coll, r.id), r);
      if (add.length) { tagsNow = ownersNow = null; document.dispatchEvent(new Event('guild-tags')); if (add.some(r => r.coll === 'nameflag')) document.dispatchEvent(new Event('guild-flags')); }
      cachePut(add); news.push(...add);
      const last = got.length && got[got.length - 1].updated_at;
      if (got.length < PAGE || last === from) return news;
      from = last;
    }
  }

  // ---- choices the page keeps only in the browser follow the member through their private table
  const ours = k => /^(ae-|cosmos-tz-)/.test(k), local = () => { const o = {}; for (const k of Object.keys(localStorage)) if (ours(k) && !COPIES.includes(k) && !SKIP.includes(k)) o[k] = localStorage.getItem(k); return o; };
  function saveChoices() { const v = local(), j = canon(v); if (j === lastPriv) return; lastPriv = j; savePrivate('browser', v); flush().catch(() => {}); }

  // ---- adding data saved on the earlier page. Whatever the guild page already has stays, and running it twice adds nothing twice.
  const both = (a, b, key) => { const has = new Set((a || []).map(key)); return [...(a || []), ...(b || []).filter(x => !has.has(key(x)))]; };
  const fill = (a, b) => { const o = { ...obj(b), ...obj(a) }; for (const k of Object.keys(obj(b))) if (o[k] == null || o[k] === '') o[k] = b[k]; return o; };
  const id = x => x.id, text = x => JSON.stringify(x);
  const JOIN = {
    events(a, b) {
      const o = { ...b, ...a, servers: { ...b.servers } };
      for (const [n, x] of Object.entries(obj(a.servers))) {
        const y = obj(b.servers[n]), s = o.servers[n] = fill(x, y);
        for (const k of ['emp', 'flt', 'comp']) s[k] = x[k] && y[k] ? (x[k].at >= y[k].at ? x[k] : y[k]) : x[k] || y[k] || null;
        for (const k of ['plans', 'watch', 'held']) s[k] = both(x[k], y[k], id);
        s.dis = both(x.dis, y.dis, d => d.k + '|' + d.end); s.places = both(x.places, y.places, p => p.loc);
        for (const k of ['deb', 'recArr']) s[k] = { ...obj(y[k]), ...obj(x[k]) };
      }
      return o;
    },
    targets(a, b) {
      const o = { ...b, ...a, servers: { ...b.servers } };
      for (const [n, x] of Object.entries(obj(a.servers))) {
        const y = obj(b.servers[n]), s = o.servers[n] = fill(x, y);
        s.ign = [...new Set([...(y.ign || []), ...(x.ign || [])])];
        for (const k of ['igt', 'mark', 'bmark', 'blob', 'bi', 'fi']) s[k] = { ...obj(y[k]), ...obj(x[k]) };
      }
      return o;
    },
    invasion: (a, b) => ({ ...fill(a, b), reports: both(a.reports, b.reports, r => [r.location, r.time, (r.players || []).map(p => p.name)].join()), extras: both(a.extras, b.extras, id), guilds: { ...obj(b.guilds), ...obj(a.guilds) }, seenFiles: both(a.seenFiles, b.seenFiles, text) }),
    sleepnames: (a, b) => ({ names: both(String(a.names || '').split('\n').filter(Boolean), String(b.names || '').split('\n').filter(Boolean), x => x.trim().toLowerCase()).join('\n') }),
  };
  const count = () => ({ players: live('tech').length, reports: live('battlereports').length, checks: live('techcheck').length, battles: LISTS.days.all().reduce((n, x) => n + x[1].ev.length, 0), galaxies: new Set(live('tfgal').map(r => r.data.srv + r.data.gal)).size, bases: live('tfbase').length, levels: Object.values(perServer('tflv')).reduce((n, m) => n + Object.keys(m).length, 0) });
  window.GUILD.add = async file => {
    if (!file || file.format !== 'guild-ae-import-1' || !file.docs) throw err('format', 'That isn\u2019t the saved data file.');
    if (!lead() || !can('names')) throw err('role', 'You don\u2019t have permission to add saved data.');
    const docs = copy(file.docs), again = !!priv.get('imported'), addShared = (k, data) => { if (!rows.has(k) || (!rows.get(k).deleted && MERGE[unK(k)[0]])) want(k, { data }); };
    // private documents first, so your own bases and fleets are known before anything is shared
    const shared = []; adding = true; try {
    for (const p of ['events', 'targets']) if (docs[p]) { const v = copy(docs[p]), x = obj(priv.get(p)); for (const s of Object.values(v.servers)) { delete s.bonus; delete s.be; delete s.lv; delete s.gals; delete s.galKeys; } priv.set(p, x.servers ? JOIN[p](x, v) : v); }
    for (const p of ['invasion', 'sleepnames']) if (docs[p]) savePrivate(p, priv.get(p) ? JOIN[p](priv.get(p), docs[p]) : docs[p]);
    if (!again) for (const p of ['settings2', 'tradeSliders', 'eventsPrefs']) if (docs[p]) savePrivate(p, docs[p]);
    for (const p of ['events', 'targets']) if (docs[p]) {
      // the joined private part goes through the usual split, which moves other players' bases to the guild
      for (const v of [priv.get(p), docs[p]]) shared.push(...DOCS[p].split(v).items);
      const rest = DOCS[p].split(priv.get(p)).rest; priv.delete(p); savePrivate(p, rest);
    }
    for (const p of ['renames', 'techList']) if (docs[p]) shared.push(...DOCS[p].split(docs[p]).items);
    if (docs.techList) { const x = obj(priv.get('techList')); savePrivate('techList', { v: 1, cur: x.cur || docs.techList.cur, sort: x.sort || docs.techList.sort }); }
    const lists = {};
    for (const [k, d] of shared) if (k[0] === '=') { const [c, i] = unK(k); (lists[c.slice(1)] = lists[c.slice(1)] || []).push([i, d]); } else addShared(k, d);
    for (const [c, l] of Object.entries(lists)) addMine(c, l);
    for (const [path, v] of Object.entries(docs)) {
      const m = path.match(/^lists\/([^/]+)\/(.+)$/); if (!m) continue;
      const [, c, i] = m;
      if (c === 'tflv') addMine('tflv', Object.entries(obj(v.lv && v.lv.m)).map(([n, r]) => [v.srv + '|' + n, r]));
      else if (c === 'techchecks') { for (const [rid, h] of Object.entries(obj(v.c))) if (h) addShared(K('techcheck', i + '|' + rid), { doc: i, srv: v.srv, key: v.key, name: v.name, rid, h }); }
      else if (c === 'days' || c === 'tfgals') LISTS[c].set(i, v);
      else if (['battlereports', 'landings', 'warps', 'killed'].includes(c)) addShared(K(c, i), v);
    }
    tidy();
    } finally { adding = false; tagsNow = ownersNow = null; }
    await flush();
    savePrivate('imported', { at: Date.now() }); await flush();
    return count();
  };

  // ---- messages
  let bar = null;
  const note = (id, text, label, act) => {
    bar = bar || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'gnote' })); bar.setAttribute('role', 'status');
    let e = bar.querySelector('[data-n="' + id + '"]'); if (!text) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('p'); e.dataset.n = id; bar.append(e); }
    e.textContent = text; if (label) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = act; e.append(b); }
  };
  let tellT = 0; const tell = t => { note('tell', t); clearTimeout(tellT); tellT = setTimeout(() => note('tell'), 8000); };
  let unsavedT = 0; const unsaved = on => { note('unsaved', on ? 'Not saved to the guild yet. It keeps trying, and your changes wait in this browser.' : ''); clearTimeout(unsavedT); if (on) unsavedT = setTimeout(() => flush().catch(() => {}), RETRY); };

  async function poll() {
    if (document.hidden || !ready) return;
    readOthers();
    try { const l = await pull(); if (l.some(r => r.updated_by !== uid && r.coll !== 'nameflag')) note('new', 'A guildmate added new data.', 'Refresh', async () => { try { saveChoices(); await flush(); } catch (e) { /* waits in this browser */ } location.reload(); }); } catch (e) { /* next time */ }
  }

  const wipe = window.GUILD.wipe = async () => {
    clearTimeout(keepT); ready = false;
    for (const k of Object.keys(localStorage)) if (ours(k) || k.startsWith('guild-')) localStorage.removeItem(k);
    if (idb) { idb.close(); idb = null; }
    await new Promise(r => { try { const q = indexedDB.deleteDatabase('guild-ae'); q.onsuccess = q.onerror = q.onblocked = r; } catch (e) { r(); } });
  };

  window.GUILD.start = async () => {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return { go: 'login' };
    uid = session.user.id; queueKey = 'guild-queue-' + uid;
    members = ok(await sb.from('members').select('*')); me = members.find(m => m.user_id === uid);
    if (!me || !inside(me)) { await wipe(); return { go: 'login' }; }
    if (localStorage.getItem('guild-user') !== uid) { await wipe(); localStorage.setItem('guild-user', uid); }
    await Promise.all([readGroups(), readCats()]);
    if (!mineSrv.length) { await wipe(); return { go: 'group', me }; }
    // someone taken out of a group, or put in one, starts with a clean copy: old rows would stay, and new ones would be missed
    // and so does someone whose category no longer opens the guild's data
    const key = can('tools') ? mineSrv.join() : 'none';
    if (localStorage.getItem('guild-servers') !== key) { const had = localStorage.getItem('guild-servers'); if (had !== null) { await wipe(); localStorage.setItem('guild-user', uid); } localStorage.setItem('guild-servers', key); }
    idb = await openCache();
    // someone who gets the 'sleep' permission reads everything again once, because those items are older than the newest one here; someone who loses it loses this copy too
    // and so does someone who becomes a beta tester, or stops being one
    const more = can('sleep'), tests = can('beta'), fresh = more && localStorage.getItem('guild-more') !== '1' || tests && localStorage.getItem('guild-beta') !== '1', gone = [];
    if (!more) localStorage.removeItem('guild-more'); if (!tests) localStorage.removeItem('guild-beta');
    for (const r of await cacheAll()) { const k = K(r.coll, r.id); if (shut(k)) gone.push(k); else if (!fresh && open(r.coll, r.id, r.data)) rows.set(k, r); }
    cacheDrop(gone);
    const privately = async () => { for (let n = 0; ; n += PAGE) { const l = ok(await sb.from('private_records').select('coll,id,data,updated_at').order('coll').order('id').range(n, n + PAGE - 1)); for (const r of l) { priv.set(r.id, r.data); if (!r.id.startsWith(HIT)) seen1(r.id, r.data, r.updated_at); } if (l.length < PAGE) return; } };
    await Promise.all([pull(), privately()]); if (more) localStorage.setItem('guild-more', '1'); if (tests) localStorage.setItem('guild-beta', '1');
    // changes that never reached the database last time
    try { queue = new Map(JSON.parse(localStorage.getItem(queueKey) || '[]')); } catch (e) { queue = new Map(); }
    for (const k of [...queue.keys()]) if (shut(k)) queue.delete(k);
    for (const [k, c] of queue) if (c.private && !c.del) { priv.set(unK(k)[1], c.data); if (c.base) { base.set(unK(k)[1], c.base); savedAt.set(unK(k)[1], ''); } } // made before that page closed, so maybe from an older copy
    tidy();
    if (queue.size) await flush().catch(() => {});
    for (const k of COPIES) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(obj(priv.get('browser')))) if (ours(k) && !COPIES.includes(k)) localStorage.setItem(k, v);
    lastPriv = canon(local());
    // the newest battle reports, which the page looks up without asking
    const B = {}; let n = 0; for (const r of live('battlereports').sort((a, b) => b.data.at - a.data.at)) { n += (r.data.text || '').length; if (n > 1.5e6) break; const { v, ...x } = r.data; B[r.id] = { ...x, sync: 1 }; }
    try { localStorage.setItem('ae-battlereports-1', JSON.stringify(B)); } catch (e) { /* opened one by one instead */ }
    window.GUILD.useZone(window.GUILD.display().zone); window.GUILD.showZone(); // before the tools open
    ready = true; addEventListener('pagehide', () => { storeQueue(); if (idb) { idb.close(); idb = null; } }); // a page kept for the Back button must not hold the cache
    setInterval(poll, POLL); setInterval(saveChoices, 5000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveChoices(); else poll(); }); addEventListener('pageshow', e => { if (e.persisted) poll(); });
    addEventListener('online', () => flush().catch(() => {}));
    return { me, waiting: can('approve') ? members.filter(m => m.role === 'pending').length : 0, add: lead() && can('names') };
  };
  // ---- groups: each opens one or more servers. The owner sees every server; everyone else sees the servers of their groups.
  let groups = [];
  async function readGroups() {
    const [g, m] = await Promise.all([sb.from('groups').select('id,name,servers').order('name'), sb.from('group_members').select('group_id,user_id')]), who = ok(m);
    groups = ok(g).map(x => ({ ...x, people: who.filter(p => p.group_id === x.id).map(p => p.user_id) }));
    mineSrv = seen(me); window.GUILD.servers = mineSrv;
  }
  const seen = m => ALL.filter(s => m.role === 'owner' || groups.some(g => g.people.includes(m.user_id) && g.servers.includes(s)));
  window.GUILD.allServers = ALL;
  window.GUILD.groups = async () => { await readGroups(); return groups; };
  window.GUILD.sees = seen;
  window.GUILD.saveGroup = async (id, name, servers) => { ok(await sb.rpc('save_group', { gid: id, new_name: name, new_servers: servers })); };
  window.GUILD.dropGroup = async id => { ok(await sb.rpc('drop_group', { gid: id })); };
  window.GUILD.setGroup = async (id, who, inside) => { ok(await sb.rpc('set_group', { gid: id, target: who, inside })); };
  window.GUILD.saveCat = async (id, name, perms) => { ok(await sb.rpc('save_category', { cid: id, new_name: name, new_perms: perms })); };
  window.GUILD.orderCats = async ids => { ok(await sb.rpc('order_categories', { ids })); };
  window.GUILD.dropCat = async id => { ok(await sb.rpc('drop_category', { cid: id })); };
  // the Admin page: the member list as it is now, and changing someone's category (role is a category's id, or 'removed')
  window.GUILD.members = async () => { await readCats(); members = ok(await sb.from('members').select('*')); me = members.find(m => m.user_id === uid) || me; return { all: members, me }; };
  window.GUILD.setRole = async (id, role) => { ok(await sb.rpc('set_role', { target: id, new_role: role })); };
  // makes someone a beta tester, or ends it: the owner only
  window.GUILD.setBeta = async (id, on) => { ok(await sb.rpc('set_beta', { target: id, enabled: on })); };
  // gives a temporary password, for someone who forgot theirs
  window.GUILD.resetPassword = async id => ok(await sb.rpc('reset_password', { target: id }));
  window.GUILD.leave = async () => { saveChoices(); try { await flush(); } catch (e) { return false; } return true; };
})();
