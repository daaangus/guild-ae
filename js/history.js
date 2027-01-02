// "Attack history", a page under Plan and a beta feature (build/beta.js): who the member attacked, and what each player brought in.
// The battles come from the Invasion report (AEINV hands them over each time it saves). Each one is kept in a private record of its
// own, so clearing the Invasion report doesn't touch the history, and two open devices can't erase each other's battles.
// Profit and margin mean the same as on the Invasion report: loot, pillage, plunder and debris minus the fleet lost and repairs, and that profit divided by the fleet lost.
(() => {
  const G = window.GUILD, $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Math.round(n).toLocaleString('en-US'), sign = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + fmt(Math.abs(n));
  const bare = n => String(n || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim(), low = n => bare(n).toLowerCase();
  const srvOf = loc => /^\s*A\d/i.test(loc || '') ? 'Altair' : 'Cosmos';
  // a short name for a battle, the same whenever the same report is pasted (FNV-1a, twice)
  const hash = s => [0x811c9dc5, 0x1b873593].map(h => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); }).join('');
  let sort = { k: 'last', d: -1 }, open = new Set(), sure = '', drawn = '', srv = '';

  // the battles in the Invasion report as they are now. t: {key, loss, tag, num, plun, again} from that page.
  function take(reports, me, t) {
    const names = G.names(), set = new Map(), del = [], kept = new Map(G.hits()); let back = false;
    for (const r of reports) {
      if (r.hn) continue; // removed from the history by hand
      const srv = srvOf(r.location), mine = new Set([me, names[srv]].map(low).filter(Boolean)), named = r.players.filter(p => bare(p.name));
      const own = named.filter(p => p.side === 'attacker' && mine.has(low(p.name))), foe = named.find(p => p.side === 'defender');
      if (!own.length || !foe) { if (r.hk) del.push(r.hk); continue; }
      if (!r.hk) {
        r.hk = 'hit-' + (r.time && r.players.some(p => (p.units || []).length) ? hash(t.key(r)) : r.id);
        // the same battle pasted again after the report was started over: what was on it comes back
        const was = kept.get(r.hk); if (was && was.rep && r.repair == null) { r.repair = was.rep; back = true; } if (was && was.tr && r.plunder == null && !t.plun(r)) { r.plunder = was.tr; back = true; }
      }
      const g = t.tag(foe.name), tr = t.plun(r), rep = t.num(r.repair);
      set.set(r.hk, { srv, n: bare(foe.name), ...(g ? { g } : {}), loc: String(r.location || ''), base: String(r.base || ''), w: String(r.time || ''), loot: t.num(r.loot), pil: t.num(r.pillage), deb: t.num(r.debris), ...(tr ? { tr } : {}), ...(rep ? { rep } : {}), lost: own.reduce((a, p) => a + t.loss(p), 0) });
    }
    G.setHits(set, del.filter(k => !set.has(k))); if (back) t.again();
  }

  const debris = () => !window.AEINV || AEINV.debrisOn();
  const sum = l => { const o = { n: l.length, income: 0, lost: 0, rep: 0 }; for (const b of l) { o.income += b.income; o.lost += b.lost; o.rep += b.rep || 0; } o.profit = o.income - o.lost - o.rep; o.margin = o.lost > 0 ? o.profit / o.lost * 100 : null; return o; };
  function players(srv) {
    const on = debris(), m = new Map();
    for (const [id, b] of G.hits()) if (b.srv === srv) {
      const k = (window.AEN && AEN.who(b.n)) || low(b.n), p = m.get(k) || m.set(k, { k, name: b.n, l: [] }).get(k), ms = G.serverMs(b.w);
      p.l.push({ ...b, id, at: Number.isFinite(ms) ? ms : 0, income: b.loot + b.pil + (b.tr || 0) + (on ? b.deb : 0) });
    }
    return [...m.values()].map(p => { p.l.sort((a, b) => b.at - a.at); const g = (p.l.find(b => b.g) || {}).g; return { ...p, ...sum(p.l), last: p.l[0].at, name: window.AEN ? AEN.canon(p.name) : p.name, g: g && window.AEN ? AEN.tag(g) : g }; });
  }

  const tone = n => n > 0 ? 'h-up' : n < 0 ? 'h-dn' : '';
  const pct = s => s.margin == null ? '<span title="You lost no fleet, so there is nothing to divide by">No losses</span>' : `<span class="${tone(s.margin)}">${s.margin > 0 ? '+' : s.margin < 0 ? '\u2212' : ''}${Math.abs(s.margin).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</span>`;
  const when = (t, w) => t ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) : esc(w || 'No date');
  const money = s => `<td data-l="Income">${fmt(s.income)}</td><td data-l="Fleet lost">${fmt(s.lost)}</td><td data-l="Profit"><b class="${tone(s.profit)}">${sign(s.profit)}</b></td><td data-l="Margin">${pct(s)}</td>`;
  const COLS = [['name', 'Player'], ['n', 'Attacks'], ['last', 'Last attack'], ['income', 'Income'], ['lost', 'Fleet lost'], ['profit', 'Profit'], ['margin', 'Margin']];
  const battle = b => `<tr class="hb"><td><span>${esc(b.base || b.loc || 'Unknown base')}</span>${b.base && b.loc ? `<small>${esc(b.loc)}</small>` : ''}</td><td class="hx"><button type="button" data-hdel="${esc(b.id)}" aria-label="Remove this battle from the history">${sure === b.id ? 'Tap again' : 'Remove'}</button></td><td data-l="Date">${when(b.at, b.w)}${b.at ? `<small>${esc(new Date(b.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</small>` : ''}</td>${money({ ...b, ...sum([b]) })}</tr>`;
  const row = p => `<tbody><tr class="hp"><td><button type="button" data-hopen="${esc(p.k)}" aria-expanded="${open.has(p.k)}">${p.g ? `<small>[${esc(p.g)}]</small> ` : ''}${esc(p.name)}</button></td><td data-l="Attacks">${p.n}</td><td data-l="Last attack">${when(p.last, p.l[0].w)}</td>${money(p)}</tr>${open.has(p.k) ? p.l.map(battle).join('') : ''}</tbody>`;

  function draw() {
    const box = $('ev-hist'), bar = $('hi-srv'); if (!G.servers.includes(srv)) srv = G.servers[0];
    const tabs = G.servers.map(s => `<button type="button" data-v="${s}" aria-pressed="${s === srv}">${s}</button>`).join(''); if (bar.dataset.h !== srv) { bar.dataset.h = srv; bar.innerHTML = tabs; }
    const P = players(srv);
    const v = p => p[sort.k] ?? (sort.k === 'margin' ? Infinity : 0);
    P.sort((a, b) => (sort.k === 'name' ? a.name.localeCompare(b.name) : v(a) === v(b) ? 0 : v(a) < v(b) ? -1 : 1) * sort.d || b.last - a.last);
    const all = sum(P.flatMap(p => p.l)), how = 'Profit is loot, pillage' + (debris() ? ', trade route plunder and debris' : ' and trade route plunder') + ' minus the fleet you lost and your repairs. Margin is that profit divided by the fleet you lost, the same as on the Invasion report.';
    const html = !P.length ? `<p class="note">No attacks yet on ${esc(srv)}. Paste your battle reports in the paste box at the top, and every battle where you attacked is added here.</p>`
      : `<div class="h-sum"><div><small>Players</small><b>${P.length}</b></div><div><small>Attacks</small><b>${all.n}</b></div><div><small>Profit</small><b class="${tone(all.profit)}">${sign(all.profit)}</b></div><div><small>Margin</small><b>${pct(all)}</b></div></div>
<div class="h-s2"><label>Sort by <select id="ev-hsort">${COLS.map(([k, n]) => `<option value="${k}"${k === sort.k ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
<table class="h-t"><thead><tr>${COLS.map(([k, n]) => `<th aria-sort="${sort.k !== k ? 'none' : sort.d > 0 ? 'ascending' : 'descending'}"><button type="button" data-hsort="${k}">${n}${sort.k === k ? sort.d > 0 ? ' \u25b4' : ' \u25be' : ''}</button></th>`).join('')}</tr></thead>${P.map(row).join('')}</table>
<details class="at-how"><summary>How this is worked out</summary><p class="note">${how} ${debris() ? 'All of the debris counts as yours; you can leave debris out on the Invasion report.' : 'Debris is left out, as chosen on the Invasion report.'} Plunder and repairs are the ones on each battle in the Invasion report.</p><p class="note">Battles come from the reports you paste. They stay here when you start the Invasion report over, and only you can see them.</p></details>`;
    if (html === drawn && box.dataset.on) return;
    const kept = document.activeElement && box.contains(document.activeElement) ? document.activeElement : null, sel = kept && ['hopen', 'hsort', 'hdel'].map(k => kept.dataset[k] != null ? `[data-${k}="${CSS.escape(kept.dataset[k])}"]` : '').join('');
    const how0 = box.querySelector('details'), was = how0 && how0.open;
    drawn = html; box.dataset.on = 1; box.innerHTML = html;
    if (was && box.querySelector('details')) box.querySelector('details').open = true;
    if (sel) { const e = box.querySelector(sel); if (e) e.focus({ preventScroll: true }); }
  }

  let ready = false; // js/open.js sends this event a second time, once the tools are loaded
  document.addEventListener('DOMContentLoaded', () => {
    const tab = $('tab-hist'), again = () => { if (!tab.hidden) draw(); }; if (ready || !window.AEN) return; ready = true;
    document.addEventListener('guild-hits', () => setTimeout(again)); // pasted while this page is open
    new MutationObserver(again).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    // its set of the header's server buttons: js/server.js keeps every set on one server
    $('hi-srv').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { srv = b.dataset.v; draw(); } });
    $('ev-hist').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.hdel != null) { if (sure === d.hdel) { sure = ''; if (window.AEINV) AEINV.forget(d.hdel); G.setHits(new Map(), [d.hdel]); } else sure = d.hdel; again(); return; }
      sure = '';
      if (d.hopen != null) { if (!open.delete(d.hopen)) open.add(d.hopen); } else if (d.hsort) sort = { k: d.hsort, d: sort.k === d.hsort ? -sort.d : d.hsort === 'name' ? 1 : -1 };
      again();
    });
    $('ev-hist').addEventListener('change', e => { if (e.target.id === 'ev-hsort') { sort = { k: e.target.value, d: e.target.value === 'name' ? 1 : -1 }; again(); } });
    draw();
  });
  G.history = { take };
})();
