// Which guild a jump gate belongs to: a box to type in, in each gate's row on Jump gates & wormholes, that suggests and fills in known guild tags. build/gate-guilds.js puts it there.
// js/store.js keeps the pick as a shared item of its own, so pasting or editing the gate never touches it.
(() => {
  const G = window.GUILD, low = s => s.toLowerCase();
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
  G.gateBox = (srv, loc) => `<input type="text" data-gg="${esc(loc)}" data-srv="${esc(srv)}" value="${esc(G.gateGuild(srv, loc))}" maxlength="20" placeholder="Guild tag" aria-label="Guild at ${esc(loc)}" role="combobox" aria-autocomplete="both" aria-expanded="false" aria-controls="gg-list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">`;
  const clean = v => v.replace(/[[\]]/g, '').trim(), known = (srv, t) => { const { used, rest } = tags(srv); return [...used, ...rest].find(x => low(x) === low(t)) || t; };
  // ---- the suggestions, in one list under whichever box is being typed in
  let box = null, list = null, items = [], at = -1;
  const mark = i => {
    at = i; [...list.querySelectorAll('li')].forEach((li, n) => { li.setAttribute('aria-selected', n === i); if (n === i) li.scrollIntoView({ block: 'nearest' }); });
    if (i < 0) box.removeAttribute('aria-activedescendant'); else box.setAttribute('aria-activedescendant', 'gg-' + i);
  };
  function show(typed) {
    const t = low(typed), { used, rest } = tags(box.dataset.srv), all = [...used, ...rest];
    // tags that start with what was typed come before tags that only contain it
    items = [...all.filter(x => low(x).startsWith(t)), ...all.filter(x => t && !low(x).startsWith(t) && low(x).includes(t))].slice(0, 60).map(x => [x, x]);
    if (t && !all.some(x => low(x) === t)) items.push([typed, 'Use “' + typed + '”']);
    if (!list) {
      list = document.body.appendChild(Object.assign(document.createElement('ul'), { id: 'gg-list' })); list.setAttribute('role', 'listbox'); list.setAttribute('aria-label', 'Guilds');
      list.addEventListener('mousedown', e => e.preventDefault()); // the box keeps the focus
      list.addEventListener('click', e => { const li = e.target.closest('li'); if (li && box) { box.value = items[+li.dataset.i][0]; box.blur(); } });
    }
    list.innerHTML = items.map((x, i) => `<li role="option" id="gg-${i}" data-i="${i}" aria-selected="false">${esc(x[1])}</li>`).join('');
    const r = box.getBoundingClientRect(); list.hidden = !items.length; box.setAttribute('aria-expanded', !list.hidden);
    Object.assign(list.style, { left: r.left + scrollX + 'px', top: r.bottom + scrollY + 4 + 'px', minWidth: r.width + 'px' }); list.scrollTop = 0; at = -1; box.removeAttribute('aria-activedescendant');
  }
  const hide = () => { if (list) list.hidden = true; if (box) { box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); } };
  const mine = e => e.target.matches && e.target.matches('input[data-gg]');
  document.addEventListener('focusin', e => { if (!mine(e)) return; box = e.target; box.select(); show(''); });
  document.addEventListener('input', e => {
    if (!mine(e)) return; box = e.target; const typed = clean(box.value); show(typed);
    // the rest of the first match is filled in and selected, so typing on or deleting replaces it
    const fits = items[0] && low(items[0][0]).startsWith(low(typed)) && items[0][0];
    if (typed && fits && fits.length > typed.length && /^insert/.test(e.inputType || '') && !e.isComposing && box.selectionStart === box.value.length) { box.value = typed + fits.slice(typed.length); box.setSelectionRange(typed.length, fits.length); mark(0); }
  });
  document.addEventListener('keydown', e => {
    if (!mine(e) || e.isComposing) return; box = e.target;
    if (e.key === 'Enter') { e.preventDefault(); box.blur(); }
    else if (e.key === 'Escape') { e.preventDefault(); box.value = G.gateGuild(box.dataset.srv, box.dataset.gg); box.blur(); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) { e.preventDefault(); if (list.hidden) show(''); mark((at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + items.length) % items.length); box.value = items[at][0]; }
  });
  // leaving the box saves what is in it; an empty box means no guild
  document.addEventListener('focusout', e => {
    if (!mine(e)) return; const b = e.target, { gg: loc, srv } = b.dataset, t = known(srv, clean(b.value)); hide(); box = null; b.value = t;
    if (t === G.gateGuild(srv, loc)) return;
    lists = null; G.setGateTag(srv, loc, t).catch(() => { /* the page already says that it isn't saved yet */ });
  });
})();
