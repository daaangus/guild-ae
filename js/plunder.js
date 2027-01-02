// Trade route plunder from the game's Credits History page, and which battle each one belongs to. The Invasion report saves the lines
// (S.plunder, private to the member) and asks here; it is worked out again each time, so a battle pasted after the credits page gets its plunder too.
// A line names the two bases of the route, never coordinates, and the plundered base can be either one. The page also has pillage, combat loot and
// debris, which the battle reports already bring, so those lines only help to tell where a base with that name is.
(() => {
  const G = window.GUILD, NEAR = 6 * 36e5; // Alex's rule: plunder within 6 hours of a battle at the same base belongs to it
  const MON = 'janfebmaraprmayjunjulaugsepoctnovdec', p2 = n => String(n).padStart(2, '0'), low = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(), int = s => +String(s).replace(/\D/g, '');
  // the day and time as the game's reports write them, in server time. A line from exactly midnight has no time on it.
  const stamp = s => {
    const d = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), e = !d && /(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})/i.exec(s), m = e ? MON.indexOf(e[2].toLowerCase()) / 3 + 1 : 0;
    if (!d && (!e || m < 1 || m % 1)) return '';
    const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s) || [0, 0, 0, 0];
    return (d ? d[1] + '-' + p2(d[2]) + '-' + p2(d[3]) : e[3] + '-' + p2(m) + '-' + p2(e[1])) + ' ' + p2(t[1]) + ':' + p2(t[2]) + ':' + p2(t[3] || 0);
  };
  const isPage = t => /^\s*Credits History\s*$/im.test(t) || /Date\s+Description\s+Credits\s+Balance/i.test(t);
  // "6 to 2": a base name can have " to " in it as well
  const ends = (s, name) => { const a = low(s), b = low(name); return !!b && (a.startsWith(b + ' to ') || a.endsWith(' to ' + b)); };
  const ROW = /^(.*?)[\s,]*\b(Plunder of trade routes? from|Pillage of|Combat loot at)\s+(.+?)\s+\+\s*([\d.,]+)\s+([\d.,]+)$/i;
  // adds the plunder lines of a page to those already saved. The balance behind a line tells two equal ones apart, so the same line never counts twice.
  const add = (text, have, server) => {
    const rows = [], at = {}, srv = ((/^.*\bServer:\s*(Cosmos|Altair)\b/im.exec(text) || [])[1] || '').replace(/^./, c => c.toUpperCase()) || (/\bA\d\d:\d\d:\d\d:\d\d\b/.test(text) ? 'Altair' : /\bC\d\d:\d\d:\d\d:\d\d\b/.test(text) ? 'Cosmos' : server);
    for (const l of String(text).split(/\r?\n/)) { const m = ROW.exec(l.trim()), w = m && stamp(m[1]); if (w) rows.push({ w, k: m[2][0].toLowerCase() + m[2][1].toLowerCase(), s: m[3].replace(/\s+/g, ' '), n: int(m[4]), b: int(m[5]) }); }
    // pillage of a base and the loot at its coordinates come in the same second
    for (const r of rows) if (r.k !== 'pl') (at[r.w] = at[r.w] || { pi: [], co: [] })[r.k].push((/[AC]\d\d:\d\d:\d\d:\d\d/.exec(r.s) || [r.s])[0]);
    const known = Object.entries(at).filter(([, x]) => x.pi.length === 1 && x.co.length === 1).map(([w, x]) => ({ t: G.serverMs(w), name: x.pi[0], loc: x.co[0] }));
    const key = x => [x.srv, x.w, low(x.s), x.n, x.b].join('|'), seen = new Set(have.map(key)), fresh = []; let again = 0;
    for (const r of rows) if (r.k === 'pl') {
      const x = { id: 'p' + Math.random().toString(36).slice(2, 10), srv, w: r.w, s: r.s, n: r.n, b: r.b };
      if (seen.has(key(x))) { again++; continue; } seen.add(key(x));
      const locs = [...new Set(known.filter(k => ends(r.s, k.name) && Math.abs(k.t - G.serverMs(r.w)) <= NEAR).map(k => k.loc))]; if (locs.length) x.at = locs;
      fresh.push(x);
    }
    return { fresh, again, srv };
  };
  // by: battle id -> credits. auto: line id -> battle id. skip(battle): one where the member defended; their own bases can have the same short names.
  const match = (reports, lines, names, skip) => {
    const by = new Map(), auto = new Map(), ids = new Set(reports.map(r => r.id)), B = lines.length ? reports.filter(r => !skip(r)).map(r => ({ id: r.id, t: G.serverMs(r.time) || G.serverMs(stamp(r.time || '')), srv: /^\s*A\d/i.test(r.location || '') ? 'Altair' : /^\s*C\d/i.test(r.location || '') ? 'Cosmos' : '', loc: String(r.location || '').trim(), names: names(r) })) : [];
    for (const x of lines) {
      let id = ids.has(x.r) ? x.r : '';
      if (!id) { const t = G.serverMs(x.w); let best = NEAR + 1; for (const b of B) { const d = Math.abs(b.t - t); if (b.t && d < best && (!b.srv || b.srv === x.srv) && (b.names.some(n => ends(x.s, n)) || (x.at || []).includes(b.loc))) { best = d; id = b.id; } } if (id) auto.set(x.id, id); }
      if (id) by.set(id, (by.get(id) || 0) + x.n);
    }
    return { by, auto };
  };
  G.plunder = { isPage, add, match };
})();
