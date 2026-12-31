// Which guild a jump gate belongs to: a dropdown in each gate's row on Jump gates & wormholes. build/gate-guilds.js puts it there.
// js/store.js keeps the pick as a shared item of its own, so pasting or editing the gate never touches it.
(() => {
  const G = window.GUILD, OTHER = '\nother', low = s => s.toLowerCase();
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // a guild that was renamed on the Name changes tab shows its new tag
  const now = t => t && window.AEN ? AEN.tag(t) : t;
  const uniq = l => [...new Map(l.filter(Boolean).map(t => [low(t), t])).values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  G.gateGuild = (srv, loc) => now(G.gateTag(srv, loc));
  let lists = null; // the same for every row of one drawing
  function tags(srv) {
    if (lists && lists.srv === srv) return lists;
    const used = uniq(G.gateTags(srv).map(now)), has = new Set(used.map(low));
    lists = { srv, used, rest: uniq(G.tags(srv).map(now)).filter(t => !has.has(low(t))) };
    setTimeout(() => { lists = null; }); return lists;
  }
  G.gateSelect = (srv, loc) => {
    const cur = G.gateGuild(srv, loc), { used, rest } = tags(srv);
    const opt = t => `<option value="${esc(t)}"${low(t) === low(cur) ? ' selected' : ''}>${esc(t)}</option>`, group = (label, l) => l.length ? `<optgroup label="${label}">${l.map(opt).join('')}</optgroup>` : '';
    return `<select data-gg="${esc(loc)}" data-srv="${esc(srv)}" aria-label="Guild at ${esc(loc)}"><option value="">Not set</option>${group('Already has a gate here', used)}${group(used.length ? 'Other guilds' : 'Guilds', rest)}<option value="${OTHER}">Type another guild…</option></select>`;
  };
  const redraw = (loc, focus) => { lists = null; AEJW.draw(); const s = focus && document.querySelector(`#tf-jwp [data-gg="${loc}"]`); if (s) s.focus({ preventScroll: true }); };
  const save = (srv, loc, t) => { G.setGateTag(srv, loc, t).catch(() => { /* the page already says that it isn't saved yet */ }); };
  // a guild that isn't in the list: the dropdown turns into a box to type in
  function type(sel) {
    const { gg: loc, srv } = sel.dataset, box = Object.assign(document.createElement('input'), { type: 'text', maxLength: 20, placeholder: 'Guild tag', autocomplete: 'off', spellcheck: false, ariaLabel: 'Guild tag at ' + loc });
    let over = false;
    const done = (keep, focus) => {
      if (over) return; over = true;
      const t = box.value.replace(/[[\]]/g, '').trim(), { used, rest } = tags(srv);
      if (keep && t) save(srv, loc, [...used, ...rest].find(x => low(x) === low(t)) || t);
      redraw(loc, focus);
    };
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); done(e.key === 'Enter', true); } });
    // after the click that took the focus away, or redrawing would swallow it
    box.addEventListener('blur', () => setTimeout(() => { const a = document.activeElement, next = a && a.closest('#tf-jwp') && a.dataset.gg; done(true); if (next) redraw(next, true); }, 200));
    sel.replaceWith(box); box.focus();
  }
  document.addEventListener('change', e => {
    const s = e.target.closest && e.target.closest('select[data-gg]'); if (!s) return;
    if (s.value === OTHER) { type(s); return; }
    save(s.dataset.srv, s.dataset.gg, s.value); redraw(s.dataset.gg, true);
  });
})();
