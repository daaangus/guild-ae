// The "Paste help" button at the paste box: every game page the box reads, and what each one fills in.
// Keep it in step with sortOut and DEST in js/tools/16.js, which tell the pages apart. It lists only what the member's category opens,
// so nobody without the 'sleep' permission sees a page about that (build/sleep-access.js). test/paste-help.js pastes one of each.
(() => {
  const G = window.GUILD, $ = id => document.getElementById(id), el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const btn = $('ph-b'), box = $('ph'), paste = $('gpaste');
  const groups = () => {
    const tools = G.can('tools'), inv = G.can('invasion'), l = [];
    if (tools) l.push(
      ['Events', [
        ['Empire > Events', 'what your bases are building, producing and researching'],
        ['Empire > Fleets', 'which ships each of your fleets has'],
        ['Fleets', 'where your fleets are and when they land'],
      ]],
      ['Target finder', [
        ['Ranks > Players > Level', 'player levels'],
        ['Empire > Reports > Galaxy', 'a galaxy\u2019s bases, its fleets, or its moving fleets. Copy each list separately'],
        ['A base\u2019s page', 'its defenses, economy and jump gate'],
        ['A fleet\u2019s page', 'its size and ships'],
        ['An astro\u2019s page, from the map', 'the base and fleets there'],
      ]]);
    if (G.canTab('blob')) l.push(
      ['Blobwatch (Beta)', [
        ['A base\u2019s page', 'the fleets there, compared with your guild\u2019s earlier pastes'],
        ['An astro\u2019s page, from the map', 'the same, for a base you can only see on the map'],
        ['Empire > Reports > Galaxy', 'the fleets there and the ones on the move, for every blob in that galaxy'],
      ]]);
    if (tools || inv) l.push([[tools && 'Battle History', inv && 'Invasion report'].filter(Boolean).join(' and '), [['Messages', 'the battle reports in them are read, one or a whole page']]]);
    if (inv) l.push(['Invasion report', [['Credits History', 'your trade route plunder, put with the battle at that base. Click your credits at the top of the game']]]);
    if (tools) l.push(['Settings', [['Empire > Technologies', 'your own tech levels']]]);
    if (tools && G.can('sleep')) l.push(['Sleep Profile', [['Combat ticker', 'the ticker in the game, or the ticker history on AE Bits']]]);
    return l;
  };
  const draw = () => {
    const x = el('button', '\u2715', { type: 'button', className: 'px', ariaLabel: 'Close', onclick: () => close(true) });
    box.replaceChildren(el('h2', 'Pages you can paste', { id: 'ph-h' }), x, el('p', 'In the game, open one of these, copy the whole page and paste it in the box above.'));
    for (const [name, pages] of groups()) {
      const ul = el('ul', ''); for (const [page, what] of pages) { const li = el('li', ''); li.append(el('b', page), el('span', what[0].toUpperCase() + what.slice(1) + '.')); ul.append(li); }
      box.append(el('h3', 'For ' + name), ul);
    }
  };
  const out = e => { if (!box.contains(e.target) && !btn.contains(e.target)) close(); };
  const key = e => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(true); } };
  const close = back => { if (box.hidden) return; box.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', key); if (back) btn.focus(); };
  btn.onclick = () => {
    if (!box.hidden) return close();
    draw(); $('gpp').hidden = true; box.hidden = false; btn.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', key); box.scrollTop = 0; box.focus({ preventScroll: true });
  };
  // what was just pasted shows its own message in the same place
  paste.addEventListener('paste', () => close()); addEventListener('hashchange', () => close());
  // where the button sits inside a narrow box, the longer words would be cut off
  new ResizeObserver(() => { const s = getComputedStyle(paste), t = paste.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) < 100 ? 'Paste' : 'Paste anything'; if (paste.placeholder !== t) paste.placeholder = t; }).observe(paste);
})();
