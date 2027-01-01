// Idle construction and idle research on Events can be ignored, each with its own switch on the Settings page. Dismissing one asks whether to ignore them all.
// Kept with the member's display settings as idle: { con: { off, quiet }, res: { off, quiet } }. off: ignored. quiet: don't ask when one is dismissed.
// build/idle-bases.js has the side in the Events tool. It listens to 'ae-idle' to draw again.
(() => {
  const G = window.GUILD, $ = id => document.getElementById(id), el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const KINDS = { con: { n: 'construction', what: 'with nothing building', run: 'Construction' }, res: { n: 'research', what: 'with no research running', run: 'Research' } };
  const all = () => (G.display() || {}).idle || {}, of = k => all()[k] || {};
  G.idleOff = k => !!of(k).off;
  const set = (k, v) => { const w = G.setDisplay({ idle: { ...all(), [k]: { ...of(k), ...v } } }); document.dispatchEvent(new Event('ae-idle')); return w; };

  // after one was dismissed; the dismissal itself is already done
  G.askIdle = k => {
    if (!KINDS[k] || of(k).off || of(k).quiet || $('idle-ask')) return;
    const { n, what, run } = KINDS[k], d = el('dialog', '', { id: 'idle-ask' }), h = el('h2', 'Ignore all idle ' + n + '?', { id: 'idle-h' }), l = el('label', ''), i = el('input', '', { type: 'checkbox', id: 'idle-quiet' }), row = el('div', '', { className: 'idle-b' });
    const yes = el('button', 'Ignore all idle ' + n, { type: 'button', className: 'go' }), no = el('button', 'Only dismiss this one', { type: 'button' });
    d.setAttribute('aria-labelledby', h.id); l.append(i, 'Don\u2019t ask again'); row.append(yes, no);
    d.append(h, el('p', 'This one is dismissed. You can also ignore every base ' + what + (G.servers.length > 1 ? ', on both servers' : '') + '. ' + run + ' timers that run out after you paste still show.'), l, el('p', 'You can change this later in Settings.', { className: 'idle-note' }), row);
    const end = v => { d.close(); if (i.checked) v.quiet = true; if (Object.keys(v).length) set(k, v).catch(e => console.error(e)); };
    yes.onclick = () => end({ off: true }); no.onclick = () => end({}); d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal(); no.focus();
  };

  // ---- the card on the Settings page
  const box = $('mt-idle'), tab = $('tab-me');
  function draw(text, bad) {
    const c = el('section', '', { className: 'mt-card' }), said = el('p', text || '', { className: 'mt-ok' + (bad ? ' bad' : '') }), at = box.contains(document.activeElement) && document.activeElement.id; said.setAttribute('role', 'status');
    c.append(el('h3', 'Idle bases'), el('p', 'Events shows a base as overdue if your Empire page has nothing running there. Ignored ones aren\u2019t shown or counted. Timers that run out after you paste still show.'));
    const tick = (id, on, label, off, save) => { const l = el('label', '', { className: 'idle-t', htmlFor: id }), i = el('input', '', { type: 'checkbox', id, checked: on, disabled: !!off }); l.append(i, el('span', label)); i.onchange = () => save(i.checked); c.append(l); return l; };
    const keep = async (k, v, t) => { const w = set(k, v); draw(t); try { await w; } catch (e) { console.error(e); draw(e.refused ? 'The guild database didn\u2019t accept that. Refresh the page and try again.' : 'Not saved to the guild database yet. It keeps trying.', true); } };
    for (const [k, { n }] of Object.entries(KINDS)) {
      const x = of(k);
      tick('idle-' + k, !!x.off, 'Ignore idle ' + n, false, on => keep(k, { off: on }, on ? 'Idle ' + n + ' is ignored.' : 'Idle ' + n + ' shows on Events again.'));
      tick('idle-a-' + k, !x.quiet, 'Ask when I dismiss idle ' + n, x.off, on => keep(k, { quiet: !on }, on ? 'You\u2019ll be asked when you dismiss idle ' + n + '.' : 'You won\u2019t be asked about idle ' + n + '.')).classList.add('sub');
    }
    c.append(said); box.replaceChildren(c); if (at && $(at)) $(at).focus();
  }
  draw(); new MutationObserver(() => { if (!tab.hidden) draw(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
})();
