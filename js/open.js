// Opens the tools once the member is approved and the guild data is here.
(() => {
  const files = document.currentScript.dataset.files.split(' '), box = document.getElementById('gload');
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const load = f => new Promise(res => { const s = document.createElement('script'); s.src = 'js/tools/' + f; s.onload = s.onerror = res; document.body.append(s); });
  async function open() {
    box.replaceChildren(el('p', 'Loading guild data…'));
    let r; try { r = await window.GUILD.start(); } catch (e) {
      console.error(e); box.replaceChildren(el('p', 'The guild database did not answer. Check your connection and try again.'), el('button', 'Try again', { type: 'button', onclick: () => location.reload() })); return;
    }
    if (r.go) return location.replace('./');
    document.documentElement.classList.toggle('officer', r.officer);
    if (location.search === '?add' && r.officer) return add();
    // the tools expect to start while the page is still being read
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    for (const f of files) await load(f);
    delete document.readyState; document.dispatchEvent(new Event('DOMContentLoaded'));
    if (window.AEN && AEN.tab === 'home') AEN.show('home', true);
    const nav = el('div', '', { id: 'gwho' }), m = el('a', 'Members', { href: './#members' }), out = el('button', 'Sign out', { type: 'button' });
    if (r.waiting) m.append(el('b', r.waiting, { title: r.waiting + ' waiting for approval' }));
    out.onclick = async () => {
      if (!await window.GUILD.leave() && out.dataset.sure !== '1') { out.dataset.sure = '1'; out.textContent = 'Sign out and lose unsaved changes'; return; }
      location.href = './#out';
    };
    nav.append(el('span', r.me.name), m, out); const small = matchMedia('(max-width:900px)'), place = () => (small.matches ? document.body : document.querySelector('.appbar .in')).append(nav);
    place(); small.addEventListener('change', place);
    document.body.classList.remove('starting'); box.remove();
  }
  // tools.html?add: add the data saved on the earlier page
  function add() {
    const f = el('input', '', { type: 'file', accept: '.json,application/json', id: 'addf' }), msg = el('p', 'Choose the saved data file. It is added to what is already here.', { id: 'addm' });
    f.setAttribute('aria-label', 'Saved data file'); box.replaceChildren(msg, f);
    f.onchange = async () => {
      if (!f.files[0]) return; f.disabled = true; msg.textContent = 'Adding your saved data. Keep this page open…';
      try {
        const n = await window.GUILD.add(JSON.parse(await f.files[0].text())), t = x => x.toLocaleString();
        msg.textContent = 'Done. The guild page now has ' + t(n.players) + ' players\u2019 tech, ' + t(n.reports) + ' battle reports, ' + t(n.battles) + ' ticker battles, ' + t(n.levels) + ' player levels and ' + t(n.galaxies) + ' galaxies.';
        f.replaceWith(el('button', 'Open the tools', { type: 'button', onclick: () => location.replace('tools.html') }));
      } catch (e) {
        console.error(e); f.disabled = false; f.value = '';
        msg.textContent = (e instanceof SyntaxError ? 'That isn\u2019t the saved data file.' : 'It didn\u2019t finish: ' + e.message) + ' Choose the file again. Nothing is added twice.';
      }
    };
  }
  open();
})();
