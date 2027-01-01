// A short tour for new members: one card each for the Target finder, the Attack planner and Execute, over the real pages. It opens once, after the first visit's questions.
// Only someone who just gave their player name for the first time gets it (GUILD.tourDue in js/open.js), so nobody who already uses the page sees it. Settings has a button to see it again.
// It never mentions sleep times: not everyone may know about those (build/sleep-access.js).
(() => {
  const G = window.GUILD, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props), root = document.documentElement;
  // the id is the page's own in the menus; css/tour.css rings its buttons
  const STEPS = [
    { id: 'tf', tab: 'tf', name: 'Target finder', text: () => ['Find bases you can attack. In the game, copy a galaxy\u2019s bases and fleets, and ' + (document.querySelector('#gtools.touch') ? 'tap Paste at the top.' : 'paste them into the box at the top.'), 'The tabs switch between the list, a map, and threats near a target.'] },
    { id: 'plan', tab: 'ev', name: 'Attack planner', text: () => ['Press New attack, then enter your target and the fleets you\u2019re sending. It works out when to launch each one so they land together, and which enemy fleets could reach you.', 'Only you can see your attacks.'] },
    { id: 'today', tab: 'ev', name: 'Execute', text: () => ['Events counts down your fleets, builds and attack launches. To fill it, paste your Empire > Events, Empire > Fleets and Fleets pages from the game.', G.canTab('inv') ? 'You can paste your messages too. It reads the battle reports in them, and the Invasion report adds up what you won and lost.' : 'You can paste your messages too. It reads the battle reports in them into Battle History.'] },
  ];
  let box = null, at = 0, list = [], from = '', here = '';
  const finish = () => {
    if (!box) return; box.remove(); box = null; delete root.dataset.tour; removeEventListener('resize', place); document.removeEventListener('click', left); document.removeEventListener('keydown', key);
    // back to where it began, unless the member went somewhere else meanwhile
    if (location.hash === here) location.hash = from;
    seen();
  };
  const seen = () => G.tourDone().catch(e => console.error(e)); // a save that fails waits in this browser and is sent again
  // whoever opens another page by themselves has started using the tools: the card stays, but a reload doesn't bring them back to it
  const left = () => setTimeout(() => { if (box && location.hash !== here && G.tourWaits()) seen(); }, 0);
  const key = e => { if (e.key === 'Escape' && !e.defaultPrevented && box.contains(document.activeElement)) { e.preventDefault(); finish(); } };
  // phones have the menus along the bottom: stay above them
  const place = () => { const r = document.getElementById('modes').getBoundingClientRect(); box.style.bottom = (r.top > innerHeight / 2 ? innerHeight - r.top : 0) + 14 + 'px'; };
  const show = n => {
    at = n; const s = list[n], last = n === list.length - 1, h = el('h2', s.name, { id: 'tour-h', tabIndex: -1 }), row = el('div', '', { className: 'tour-b' }), b = (text, f, c = '') => el('button', text, { type: 'button', className: c, onclick: f });
    AEMODE.go(AEMODE.byId(s.id)); here = location.hash; root.dataset.tour = s.id; scrollTo(0, 0);
    row.append(...(last ? [] : [b('Skip tour', finish)]), ...(n ? [b('Back', () => show(n - 1))] : []), b(last ? 'Done' : 'Next', () => last ? finish() : show(n + 1), 'go'));
    box.replaceChildren(el('small', 'Quick tour, ' + (n + 1) + ' of ' + list.length), h, ...s.text().map(t => el('p', t)), ...(last ? [el('p', 'To see this tour again, open Settings in the menu at the top right.', { className: 'tour-n' })] : []), row);
    place(); h.focus({ preventScroll: true });
  };
  const start = back => {
    list = STEPS.filter(s => G.canTab(s.tab)); if (box || !list.length) return;
    from = back; box = el('section', '', { id: 'tour' }); box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'tour-h');
    document.body.append(box); addEventListener('resize', place); document.addEventListener('click', left); document.addEventListener('keydown', key); show(0);
  };
  G.tourReady = () => {
    const again = document.getElementById('tour-again'); again.hidden = !G.can('tools'); again.onclick = () => start('#my-settings');
    if (G.can('tools') && G.tourWaits()) start('#home');
  };
})();
