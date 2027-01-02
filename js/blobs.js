// Blobwatch, under Scout: how big the group of fleets at a base is, and how that changed. Every pasted page of a base or its astro is kept as
// one reading. build/guild-only.js puts the page in the tools and hands over each base page (GUILD.blobPage).
(() => {
  const G = window.GUILD, LOC = /\b([A-Z]\d{2}:\d{2}:\d{2}:\d{2})\b/, CLOCK = /(?:(\d+)d\s*)?(\d+):(\d{2}):(\d{2})/, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Math.round(n).toLocaleString('en-US'), plus = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + fmt(Math.abs(n)), many = (n, w) => fmt(n) + ' ' + w + (n === 1 ? '' : 's');
  const num = s => +String(s).replace(/\(\s*\d+\s*\)\s*$/, '').replace(/[^\d]/g, '') || 0, canon = n => window.AEN ? window.AEN.canon(n) : n;
  const bare = n => canon(n).replace(/\[[^\]]*\]/g, '').trim() || 'Unknown player', tag = n => (canon(n).match(/\[([^\]]+)\]/) || [])[1] || '';
  // three players' fleets, or this much in all, counts as a blob. The Blob tag in the Target finder decides first.
  const PLAYERS = 3, SIZE = 1e6, sum = l => l.reduce((n, f) => n + f[2], 0);

  // ---- reading a base's own page, or the page of its astro: fleets parked there as [fleet, player, size], and those on their way as
  // [fleet, player, size, landing moment]. The moment is the one on the page (its first clock is server time), so an older copy lands in its place.
  const DATE = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4}),? (\d{1,2}:\d{2}:\d{2})/, MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec', ASTRO = /\bGalaxy\s+[A-Z]\d\d\b[^\n]*\(([A-Z]\d\d:\d\d:\d\d:\d\d)\)/;
  const moment = (t, now) => { const m = DATE.exec(t), at = m ? G.serverMs(m[3] + '-' + (MONTHS.indexOf(m[2]) / 3 + 1) + '-' + m[1] + ' ' + m[4].padStart(8, '0')) : 0; return at && at < now + 5 * 60000 ? Math.min(at, now) : now; };
  const parse = (text, now = Date.now()) => {
    const L = String(text).replace(/\u00a0/g, ' ').split(/\r?\n/), cells = l => l.split('\t').map(s => s.trim()), o = { at: 0, loc: '', name: '', owner: '', f: [], in: [] }, seen = now = moment(text, now);
    let i = L.findIndex(l => /^\s*Base Name\tLocation/.test(l));
    if (i >= 0 && L[i + 1]) { const c = cells(L[i + 1]), m = LOC.exec(c[1] || ''); o.name = c[0].slice(0, 60); if (m) o.loc = m[1]; }
    else if (ASTRO.test(text)) {
      // part: the page of an astro can't tell an empty base from one out of sight. old: what was recorded some time ago
      o.part = true; o.loc = ASTRO.exec(text)[1]; i = L.findIndex(l => /^\s*Base\t\s*Owner\t\s*Occupier\t\s*Economy\s*$/.test(l));
      if (i >= 0) { const c = cells(L[i + 1] || ''); o.name = c[0].slice(0, 60); o.owner = (c[1] || '').slice(0, 60); }
      const m = /Recorded data from\s+(\d+)\s*(minute|hour|day|week)/i.exec(text); if (m) o.old = m[1] * { minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5 }[m[2].toLowerCase()];
    }
    o.at = seen - (o.old || 0);
    if (!o.loc) { const m = LOC.exec(text); if (m) o.loc = m[1]; }
    { const m = /Base Owner\t([^\n\t\r]+)/.exec(text); if (m) o.owner = m[1].trim().slice(0, 60); }
    // the four column names come one per line or all on one line
    i = L.findIndex(l => /^\s*Fleet\s*\t\s*Player\s*\t.*Size\s*$/.test(l)); let from = i + 1;
    if (i < 0) { i = L.findIndex((l, j) => l.trim() === 'Fleet' && (L[j + 1] || '').trim() === 'Player' && (L[j + 3] || '').trim() === 'Size'); from = i + 4; }
    if (i >= 0) for (const l of L.slice(from, from + 400)) {
      const c = cells(l); if (c.length < 3 || !c[0]) break;
      const row = [c[0].slice(0, 60), c[1].slice(0, 60), num(c[c.length - 1])], when = c.length > 3 ? c[2] : '', m = CLOCK.exec(when);
      if (m) o.in.push([...row, now + ((+m[1] || 0) * 86400 + m[2] * 3600 + m[3] * 60 + +m[4]) * 1000]); else if (/\d/.test(when)) o.in.push([...row, 0]); else o.f.push(row);
    }
    return o;
  };

  // ---- comparing two readings, player by player, the biggest changes first. Fleet names repeat and change, so sizes are added up per player.
  const people = r => { const m = new Map(); for (const f of r.f) { const k = bare(f[1]).toLowerCase(), x = m.get(k) || { name: bare(f[1]), tag: tag(f[1]), size: 0, n: 0 }; x.size += f[2]; x.n++; m.set(k, x); } return m; };
  const diff = (now, was) => {
    const a = people(now), b = was ? people(was) : new Map();
    return [...new Set([...a.keys(), ...b.keys()])].map(k => { const x = a.get(k), y = b.get(k); return { ...(y || {}), ...(x || {}), size: x ? x.size : 0, n: x ? x.n : 0, was: y ? y.size : 0, kind: !was ? '' : !y ? 'new' : !x ? 'gone' : x.size === y.size ? 'same' : 'moved' }; }).sort((x, y) => (was ? Math.abs(y.size - y.was) - Math.abs(x.size - x.was) : 0) || y.size - x.size);
  };
  const guilds = l => { const m = new Map(); for (const p of l) { const x = m.get(p.tag) || { tag: p.tag, size: 0, was: 0, n: 0 }; x.size += p.size; x.was += p.was; if (p.n) x.n++; m.set(p.tag, x); } return [...m.values()].sort((x, y) => y.size - x.size || y.was - x.was); };
  const crowd = r => new Set([...r.f, ...r.in].map(f => bare(f[1]).toLowerCase())).size;
  const isBlob = (list, mark) => mark === 1 || mark !== 'n' && (mark === 'q' || list.slice(0, 5).some(r => crowd(r) >= PLAYERS || sum(r.f) + sum(r.in) >= SIZE));

  const lands = (s, now) => { const m = CLOCK.exec(s || ''); return m ? now + ((+m[1] || 0) * 86400 + m[2] * 3600 + m[3] * 60 + +m[4]) * 1000 : 0; };
  G.lands = (text, cell) => { const at = lands(cell, moment(text, Date.now())); return at ? [at] : []; };
  // ---- the fleets a galaxy's list names at one place, as one reading. A list can leave fleets out, so less in it never counts as gone
  G.blobOf = (l, now) => {
    const ages = l.filter(f => f.rec).map(f => { const m = /(\d+)\s*(min|hour|hr|day|week)/i.exec(f.name); return m ? m[1] * { min: 6e4, hou: 36e5, hr: 36e5, day: 864e5, wee: 6048e5 }[m[2].toLowerCase().slice(0, 3)] : 0; }), old = Math.max(0, ...ages);
    const o = { at: now - old, old, f: [], in: [], part: true, list: true, rec: ages.includes(0) };
    for (const f of l) { const row = [f.name.slice(0, 60), f.owner.slice(0, 60), f.size]; if (f.mv) o.in.push([...row, f.at || lands(f.arr, now)]); else o.f.push(row); }
    o.big = crowd(o) >= PLAYERS || sum(o.f) + sum(o.in) >= SIZE; return o;
  };
  // a galaxy's fleets list was pasted: a reading for every blob in it, and for the places Blobwatch already follows
  G.blobList = (text, fleets, base) => {
    if (!G.canTab('blob')) return '';
    const now = moment(text, Date.now()), by = {}, known = {}; let n = 0, kept = 0; for (const s of G.servers) known[s] = [G.blobs(s), G.blobMarks(s)]; for (const f of fleets) (by[f.loc] = by[f.loc] || []).push(f);
    for (const [loc, l] of Object.entries(by)) {
      const srv = G.serverOf(loc), o = G.blobOf(l, now); if (!srv || !G.servers.includes(srv) || !o.big && !known[srv][0][loc] && ![1, 'q'].includes(known[srv][1][loc])) continue;
      const b = base(loc) || [], r = G.addBlob(srv, { ...o, loc, name: b[1] || '', owner: b[2] || '', more: true }, x => crowd({ f: x.f, in: [] }) >= PLAYERS, sameAs); if (r.own) continue;
      n++; if (r.saved) kept++;
    }
    if (kept) { G.blobSave(); setTimeout(draw, 0); }
    return n ? ' Blobwatch: ' + many(n, 'place') + ' read' + (kept < n ? ', ' + (kept ? many(n - kept, 'place') : n === 1 ? 'it' : 'all') + ' unchanged' : '') + '.' : '';
  };

  // ---- the fleets on the move in a galaxy: player, destination, time left, size. Its five column names come one per line or all on one.
  // When each lands is the page's server clock plus the time left: the clock time beside it is in the player's own time zone.
  const MOVING = /\bPlayer\s+Destination\s+Arrival\s+Size\s+Date Seen\b/;
  G.isMoving = t => MOVING.test(t);
  G.movingPage = text => {
    const now = moment(text, Date.now()), by = {}, t = String(text).replace(/\u00a0/g, ' '); let n = 0, own = 0, srv = '';
    for (const l of t.slice(t.search(MOVING)).split(/\r?\n/)) {
      const c = l.split('\t').map(s => s.trim()), i = c.findIndex(s => LOC.test(s)), at = i > 0 && lands(c[i + 1], now); if (!at || !c[i - 1]) continue;
      const loc = LOC.exec(c[i])[1]; (by[loc.slice(0, 3)] = by[loc.slice(0, 3)] || []).push([loc, '', c[i - 1].slice(0, 60), num(c[i + 2] || ''), 1, 0, at, now]); n++;
    }
    if (!n) return { said: 'There are no fleets on the move on that page, so nothing was saved.' };
    for (const [g, l] of Object.entries(by)) { srv = G.serverOf(g); if (G.servers.includes(srv)) own += G.addMoving(srv, g, l, now); }
    G.blobSave().then(() => { draw(); if (window.AETF) AETF.render(); });
    return { srv, said: 'Saved ' + many(n - own, 'moving fleet') + ' in ' + Object.keys(by).join(', ') + '.' + (own ? ' Left out ' + (own === 1 ? 'one of your own' : own + ' of your own') + ', which stay private.' : '') + (G.canTab('blob') ? ' Blobwatch counts them as arriving.' : '') };
  };

  // ---- a base page was pasted anywhere on the page. Gives back a line to show under it.
  G.blobPage = text => {
    if (!G.canTab('blob')) return '';
    const o = parse(text), srv = G.serverOf(o.loc); if (!srv || !G.servers.includes(srv)) return '';
    const r = G.addBlob(srv, o, x => crowd({ f: x.f, in: [] }) >= PLAYERS, sameAs); if (r.own) return o.f.length ? ' Blobwatch skipped it, because it is your own base and not a blob.' : '';
    if (!$('tab-blob').hidden || r.saved) setTimeout(draw, 0);
    if (r.repeat) return ' Blobwatch already has this copy.'; if (r.same) return ' Blobwatch: no change since ' + ago(r.same.at) + '.'; if (!r.saved) return '';
    const was = r.before, now = sum(r.saved.f), d = was ? now - sum(was.f) : 0;
    return ' Blobwatch: ' + many(r.saved.f.length, 'fleet') + ', size ' + fmt(now) + (was ? d ? ', ' + plus(d) + ' since ' + ago(was.at) : ', no change since ' + ago(was.at) : '') + '.';
  };
  // nothing changed for ten minutes, or it is the same old recorded data: not worth a second reading
  const line = r => JSON.stringify([r.f, r.in.map(f => f.slice(0, 3))]);
  const sameAs = (a, b, old) => old ? JSON.stringify(a.f) === JSON.stringify(b.f) : line(a) === line(b) && a.at - b.at < 10 * 60000;

  // ---- the page
  const p2 = n => String(n).padStart(2, '0'), MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const when = t => { const d = new Date(t); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  G.when = when; G.mvText = (mv, at) => mv ? 'moving there' + (at ? ', lands ' + when(at) : '') : at ? 'landed ' + when(at) + ' by its timer' : '';
  const span = ms => { const m = Math.round(ms / 60000); return m < 1 ? 'under a minute' : m < 60 ? many(m, 'minute') : m < 2880 ? many(Math.round(m / 60), 'hour') : many(Math.round(m / 1440), 'day'); };
  const ago = t => Date.now() - t < 60000 ? 'just now' : span(Date.now() - t) + ' ago';
  const change = (d, was) => `<b class="${d > 0 ? 'bl-up' : d < 0 ? 'bl-down' : 'bl-flat'}">${d ? plus(d) + (was ? ' (' + plus(Math.round(d / was * 100)) + '%)' : '') : 'No change'}</b>`;
  const link = l => `<a href="https://${G.serverOf(l).toLowerCase()}.astroempires.com/map.aspx?loc=${encodeURIComponent(l)}" target="_blank" rel="noopener">${l}</a>`;
  let srv = '', only = { min: '', gal: '', guild: '' }; const open = new Set(), against = new Map();
  // less than before in a list, or more than an earlier list, may only be what the list left out: no color, and no "Gone"
  const soft = (d, r, x) => d < 0 && r.list || d > 0 && x && x.list, calm = (h, on) => on ? h.replace(/class="bl-(up|down)"/, 'class="bl-flat"') : h;
  const says = { new: 'New', gone: 'Gone', same: 'No change', '': '' };
  // on base, still on the way, and both together. js/store.js has already moved the fleets whose time is up to the ones on base (with the moment in f[3])
  const total = r => sum(r.f) + sum(r.in);
  // each guild as in the game's own Fleets Summary: size and number of fleets on base, arriving, and both. The biggest total first
  const sides = (r, T) => {
    const m = new Map(T.map(t => [t.tag, { ...t, f: 0, in: 0, c: 0 }]));
    for (const [l, k] of [[r.f, 'f'], [r.in, 'c']]) for (const f of l) { const g = tag(f[1]), x = m.get(g) || { tag: g, size: 0, was: 0, n: 0, f: 0, in: 0, c: 0 }; x[k]++; if (k === 'c') x.in += f[2]; m.set(g, x); }
    return [...m.values()].sort((x, y) => y.size + y.in - x.size - x.in || y.was - x.was);
  };
  const cell = (n, c) => `<td class="n">${fmt(n)}${c ? ` <small>(${fmt(c)})</small>` : ''}</td>`;
  function card(loc, list, now) {
    const r = list[0], pick = list.find(x => x.at === against.get(loc)) || list[1], size = sum(r.f), was = pick ? sum(pick.f) : 0, P = diff(r, pick), T = sides(r, guilds(P)), here = P.filter(p => p.n).length, o = open.has(loc);
    const landed = r.f.filter(f => f[3]), due = r.in, all = [...landed, ...due].sort((a, b) => a[3] - b[3]), next = all.find(f => f[3] > now), none = r.unread && !r.f.length, upto = Math.max(r.at, ...landed.map(f => f[3]));
    const row = (name, p, note, guild) => `<tr${p.kind === 'gone' && !r.list ? ' class="gone"' : ''}><td>${name}</td>${guild ? (none ? '<td class="n">\u2013</td>' : cell(p.size, p.f)) + cell(p.in, p.c) + cell(p.size + p.in, p.f + p.c) : cell(p.size)}<td class="n">${!pick ? '' : calm(p.kind === 'new' || p.kind === 'gone' ? `<b class="${p.kind === 'new' ? 'bl-up' : 'bl-down'}">${p.kind === 'gone' && r.list ? 'Not listed' : says[p.kind]}, ${plus(p.size - p.was)}</b>` : change(p.size - p.was), soft(p.size - p.was, r, pick))}</td>${note == null ? '' : `<td class="n">${note}</td>`}</tr>`;
    return `<section class="bl-card" data-loc="${loc}"><div class="bl-head"><h2>${esc(r.name || 'Base')} <span>${link(loc)}</span></h2><p>${r.owner ? 'Base of ' + esc(canon(r.owner)) + '. ' : ''}${r.unread ? 'Fleets on the way seen' : 'Last read'} ${ago(r.at)}, ${when(r.at)}.</p></div>
<dl class="bl-nums"><div><dt>On base</dt><dd>${none ? '<span class="bl-flat">Not read yet</span>' : `${fmt(size)} <small>${many(r.f.length, 'fleet')} from ${many(here, 'player')}</small>`}</dd></div><div><dt>Arriving</dt><dd>${fmt(sum(due))}${due.length ? ` <small>${many(due.length, 'fleet')}${next ? ', next lands ' + when(next[3]) : ''}</small>` : ''}</dd></div><div><dt>Total</dt><dd>${fmt(size + sum(due))}</dd></div><div><dt>${pick ? 'Change on base in ' + span(upto - pick.at) : 'Change on base'}</dt><dd>${pick ? calm(change(size - was, was), soft(size - was, r, pick)) : '<span class="bl-flat">Needs a second paste</span>'}</dd></div></dl>
${landed.length ? `<p class="bl-note">${many(landed.length, 'fleet')} of ${fmt(sum(landed))} in all ${landed.length === 1 ? 'is' : 'are'} counted on base because ${landed.length === 1 ? 'its' : 'their'} landing time has passed. Paste the base\u2019s page to confirm.</p>` : ''}${r.list ? `<p class="bl-note">Read from a list of fleets, which can leave some out.${r.rec ? ' Part of it was recorded earlier.' : ''} Less than before doesn\u2019t mean they left. The base\u2019s own page shows that.</p>` : pick && pick.list ? '<p class="bl-note">The earlier reading came from a list of fleets, which can leave some out.</p>' : ''}
<div class="bl-scroll"><table class="bl-g"><thead><tr><th>Guild</th><th class="n">On base</th><th class="n">Arriving</th><th class="n">Total</th><th class="n">Change</th></tr></thead><tbody>${T.map(t => row(t.tag ? '[' + esc(t.tag) + ']' + (t.n ? ' <small>' + many(t.n, 'player') + '</small>' : '') : 'No guild tag', { ...t, kind: !pick || !t.was && !t.size ? '' : !t.was ? 'new' : !t.size ? 'gone' : '' }, null, true)).join('') || `<tr><td colspan="5">${r.unread ? 'Paste the base\u2019s page to see who is there.' : 'No fleets were there.'}</td></tr>`}</tbody></table></div>
<button type="button" data-more="${loc}" aria-expanded="${o}">${o ? 'Hide' : 'Show'} players and earlier readings</button>${o ? more(loc, list, pick, P, all, row, now) : ''}</section>`;
  }
  function more(loc, list, pick, P, coming, row, now) {
    return `<div class="bl-more">${list.length > 2 ? `<label>Compare with <select data-against="${loc}">${list.slice(1).map(x => `<option value="${x.at}"${x === pick ? ' selected' : ''}>${when(x.at)} (${fmt(sum(x.f))})</option>`).join('')}</select></label>` : ''}
<h3>Players</h3><div class="bl-scroll"><table><thead><tr><th>Player</th><th class="n">On base</th><th class="n">Change</th><th class="n">Fleets</th></tr></thead><tbody>${P.map(p => row((p.tag ? '[' + esc(p.tag) + '] ' : '') + esc(p.name), p, fmt(p.n))).join('')}</tbody></table></div>
${coming.length ? `<h3>Arriving${coming.some(f => f[3] && f[3] <= now) ? ' and just landed' : ''}</h3><div class="bl-scroll"><table><thead><tr><th>Player</th><th class="n">Size</th><th class="n">Lands</th></tr></thead><tbody>${coming.map(f => `<tr><td>${esc(canon(f[1]))}</td><td class="n">${fmt(f[2])}</td><td class="n">${f[3] ? when(f[3]) + (f[3] <= now ? ', counted on base' : '') : 'Unknown'}</td></tr>`).join('')}</tbody></table></div>` : ''}
<h3>Readings</h3><div class="bl-scroll"><table><thead><tr><th>Read</th><th class="n">On base</th><th class="n">Change</th><th class="n">Fleets</th><th><span class="bl-sr">Delete</span></th></tr></thead><tbody>${list.map((x, i) => { const y = list[i + 1], s = sum(x.read || x.f); return `<tr><td class="d">${when(x.at)}${x.list ? ' <small>list</small>' : ''}</td><td class="n">${fmt(s)}</td><td class="n">${y ? calm(change(s - sum(y.f)), soft(s - sum(y.f), x, y)) : 'First'}</td><td class="n">${fmt((x.read || x.f).length)}</td><td class="n">${x.can ? `<button type="button" data-drop="${esc(x.id)}" aria-label="Delete the reading from ${when(x.at)}">Delete</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  // ---- the filters. A guild keeps the places where it has a fleet, parked or on its way, and hides nothing of the other guilds there.
  const NONE = 'none', size = s => { const m = /^\s*(\d[\d,\s]*(?:\.\d+)?)\s*([km])?\s*$/i.exec(s); return m ? m[1].replace(/[,\s]/g, '') * ({ k: 1e3, m: 1e6 }[(m[2] || '').toLowerCase()] || 1) : 0; };
  const tags = r => new Set([...r.f, ...r.in].map(f => { const t = tag(f[1]); return t ? '[' + t + ']' : NONE; }));
  // a cluster is ten galaxies: C00 to C09 are 00-09
  const cluster = loc => loc[1] + '0-' + loc[1] + '9';
  const fits = ([loc, l]) => total(l[0]) >= size(only.min) && (!only.gal || cluster(loc) === only.gal) && (!only.guild || tags(l[0]).has(only.guild));
  // the list is only touched when it changes, so it never closes while someone picks. What is picked stays in it, even when it is gone.
  const fill = (id, all, list, v) => { const s = $(id), o = [...new Set(v ? [...list, v] : list)].sort((a, b) => (a === NONE) - (b === NONE) || a.localeCompare(b, 'en', { sensitivity: 'base' })), key = o.join('\n'); if (s.dataset.key !== key) { s.dataset.key = key; s.innerHTML = `<option value="">${all}</option>` + o.map(x => `<option value="${esc(x)}">${x === NONE ? 'No guild tag' : esc(x)}</option>`).join(''); } s.value = v; };
  function draw() {
    const box = $('bl-list'); if (!box) return;
    if (!G.servers.includes(srv)) srv = G.servers[0];
    $('bl-srv').innerHTML = G.servers.map(s => `<button type="button" data-v="${s}" aria-pressed="${s === srv}">${s}</button>`).join('');
    const by = G.blobs(srv), marks = G.blobMarks(srv), now = Date.now(), all = Object.entries(by).filter(([, l]) => l.some(r => r.f.length || r.in.length));
    all.sort((a, b) => total(b[1][0]) - total(a[1][0])); // the biggest first, always
    fill('bl-gal', 'All clusters', all.map(x => cluster(x[0])), only.gal); fill('bl-guild', 'All guilds', all.flatMap(x => [...tags(x[1][0])]), only.guild);
    const odd = !!only.min.trim() && !size(only.min) && !/^[\s0]*$/.test(only.min), on = !!(size(only.min) || only.gal || only.guild), seen = all.filter(fits), every = all.filter(([k, l]) => isBlob(l, marks[k]));
    const blobs = seen.filter(x => every.includes(x)), rest = seen.filter(x => !every.includes(x)), was = box.querySelector('details'), shown = was && was.open;
    $('bl-filter').hidden = !all.length; $('bl-clear').hidden = !on && !only.min; $('bl-min').setAttribute('aria-invalid', String(odd));
    const count = odd ? 'Type the minimum as a number, such as 500,000, 500k or 2m.' : on ? `Showing ${blobs.length} of ${many(every.length, 'blob')}${rest.length ? ' and ' + many(rest.length, 'smaller group') : ''}.` : ''; if ($('bl-count').textContent !== count) $('bl-count').textContent = count;
    box.innerHTML = (blobs.map(([k, l]) => card(k, l, now)).join('') || (on ? `<p class="bl-none">No blobs on ${srv} match these filters.</p>` : `<p class="bl-none">No blobs on ${srv} yet. Open a base with fleets in the game, copy the whole page with Ctrl+A and Ctrl+C, and paste it in the box at the top. A galaxy\u2019s fleets list works too.</p>`))
      + (rest.length ? `<details${shown ? ' open' : ''}><summary>Smaller groups of fleets (${rest.length})</summary>${rest.map(([k, l]) => card(k, l, now)).join('')}</details>` : '');
  }
  // this comes twice: from the browser, and from js/open.js once the guild data is here
  let begun = false;
  document.addEventListener('DOMContentLoaded', () => {
    const tab = $('tab-blob'); if (begun || !tab || !window.AEN) return; begun = true;
    $('bl-srv').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (srv !== b.dataset.v) only.gal = only.guild = ''; srv = b.dataset.v; draw(); } }); // each server has its own clusters and guilds
    $('bl-min').addEventListener('input', e => { only.min = e.target.value; draw(); });
    for (const [id, k] of [['bl-gal', 'gal'], ['bl-guild', 'guild']]) $(id).addEventListener('change', e => { only[k] = e.target.value; draw(); });
    $('bl-clear').addEventListener('click', () => { only = { min: '', gal: '', guild: '' }; $('bl-min').value = ''; draw(); $('bl-min').focus(); });
    $('bl-list').addEventListener('change', e => { const l = e.target.dataset.against; if (l) { against.set(l, +e.target.value); draw(); const s = tab.querySelector(`[data-against="${l}"]`); if (s) s.focus(); } });
    $('bl-list').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.more) { const l = b.dataset.more; if (!open.delete(l)) open.add(l); draw(); const n = tab.querySelector(`[data-more="${l}"]`); if (n) n.focus({ preventScroll: true }); return; }
      if (!b.dataset.drop) return;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again'; return; }
      G.dropBlob(b.dataset.drop); draw();
    });
    new MutationObserver(() => { if (!tab.hidden) draw(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    // keep the ages right, but never redraw under someone who is choosing something
    setInterval(() => { if (!tab.hidden && !document.hidden && !$('bl-list').contains(document.activeElement)) draw(); }, 60000);
    draw();
  });
  G.blobRead = parse;
})();
