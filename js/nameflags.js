// Guild tag changes to check, on the Name changes tab. js/store.js notices them in what people paste; nothing is renamed until someone says so here.
(() => {
  const G = window.GUILD, $ = i => document.getElementById(i), lead = () => document.documentElement.classList.contains('lead');
  const el = (tag, text, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; e.append(...kids); return e; };
  const day = t => new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }), pl = n => n + ' player' + (n === 1 ? '' : 's'), low = s => String(s).toLowerCase();
  const bare = n => String(n).replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  let said = '', undo = null, last = -1, open = false;
  // one entry per server and pair of tags. A pair that a saved name change already covers is settled.
  function groups() {
    const m = new Map();
    for (const f of G.tagFlags()) {
      if (f.no) continue;
      const a = AEN.tag(f.from), b = AEN.tag(f.to); if (low(a) === low(b)) continue;
      const k = [f.srv, low(a), low(b)].join('|'), g = m.get(k) || { k, srv: f.srv, a, b, at: f.at, who: [], ids: [] };
      g.at = Math.min(g.at, f.at); g.who.push(bare(f.name)); g.ids.push(f.id); m.set(k, g);
    }
    // a guild that changed its tag takes several players along and leaves nobody behind
    for (const g of m.values()) { g.left = G.tagged(g.srv, g.a).filter(t => t >= g.at).length; g.guild = g.who.length > 1 && !g.left; }
    return [...m.values()].sort((x, y) => y.who.length - x.who.length || y.at - x.at);
  }
  G.flagCount = () => window.AEN && lead() ? groups().filter(g => g.guild).length : 0;
  const mark = async (ids, text) => {
    said = text; undo = ids; const saved = G.markFlags(ids, true);
    try { await saved; } catch (e) { /* the page already says that it isn't saved yet */ }
  };
  function row(g) {
    const few = g.who.sort((x, y) => x.localeCompare(y)).slice(0, 6).join(', ') + (g.who.length > 6 ? ' and ' + (g.who.length - 6) + ' more' : '');
    const left = g.left ? pl(g.left) + (g.left === 1 ? ' still has [' : ' still have [') + g.a + '].' : 'Nobody has been seen with [' + g.a + '] since.';
    const pair = '[' + g.a + '] to [' + g.b + ']';
    return el('li', '', {},
      el('span', '', {}, el('b', pair), el('span', ' ' + pl(g.who.length) + ' on ' + g.srv + ', first seen ' + day(g.at) + ': ' + few + '. ' + left, { className: 'note' })),
      el('span', '', { className: 'rfb' },
        el('button', 'Guild renamed', { type: 'button', ariaLabel: 'Guild renamed, ' + pair + ' on ' + g.srv, onclick: () => {
          // the form above does the rest, the same as typing it in
          $('nm-old').value = '[' + g.a + ']'; $('nm-new').value = '[' + g.b + ']'; undo = null; said = pair + ' is now a name change. You can delete it below.'; $('nm-form').requestSubmit(); draw(); focus();
        } }),
        el('button', 'Not a rename', { type: 'button', ariaLabel: 'Not a rename, ' + pair + ' on ' + g.srv, onclick: () => { mark(g.ids, pair + ' is marked as not a rename.'); focus(); } })));
  }
  const focus = () => { const h = $('nf-h'); if (h) h.focus({ preventScroll: true }); };
  function draw() {
    const box = $('nf-box'); if (!box || !window.AEN || !lead()) return;
    const above = box.previousElementSibling; if (above && above.id === 'rf-box') above.before(box); // that list puts itself right under the form
    const all = groups(), big = all.filter(g => g.guild), rest = all.filter(g => !g.guild);
    if (big.length !== last) { last = big.length; document.dispatchEvent(new Event('ae-flags')); }
    if ($('tab-names').hidden) return;
    const had = box.contains(document.activeElement) && document.activeElement.id === 'nf-h', msg = el('p', said, { className: 'note' }); msg.setAttribute('role', 'status');
    if (undo) msg.append(' ', el('button', 'Undo', { type: 'button', onclick: () => { const ids = undo; undo = null; said = 'Put back.'; G.markFlags(ids, false).catch(() => {}); focus(); } }));
    box.replaceChildren(
      el('h2', 'Guild tag changes to check ', { id: 'nf-h', tabIndex: -1 }, el('span', big.length ? '(' + big.length + ')' : '', { className: 'note' })),
      el('p', 'Players whose guild tag changed in something the guild pasted. These look like a guild that changed its name, because several players moved together and nobody kept the old tag. Nothing is renamed until you say so.', { className: 'note' }),
      el('ul', '', { className: 'rfl' }, ...(big.length ? big.map(row) : [el('li', 'Nothing to check right now.', { className: 'note' })])));
    if (rest.length) box.append(el('details', '', { open, ontoggle: e => { open = e.target.open; } },
      el('summary', 'Probably just players changing guild (' + rest.reduce((n, g) => n + g.who.length, 0) + ')'),
      el('p', '', {}, el('button', 'Clear these', { type: 'button', onclick: () => { mark(rest.flatMap(g => g.ids), 'Cleared.'); focus(); } })),
      el('ul', '', { className: 'rfl' }, ...rest.map(row))));
    box.append(msg); if (had) focus();
  }
  let soon = 0; const later = () => { clearTimeout(soon); soon = setTimeout(draw, 50); };
  document.addEventListener('guild-flags', later);
  document.addEventListener('DOMContentLoaded', () => { if (!window.AEN) return; AEN.onChange(later); new MutationObserver(later).observe($('tab-names'), { attributes: true, attributeFilter: ['hidden'] }); later(); });
})();
