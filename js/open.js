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
    if (!window.GUILD.named()) await askName(r.me.name);
    // the tools expect to start while the page is still being read
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    for (const f of files) await load(f);
    delete document.readyState; document.dispatchEvent(new Event('DOMContentLoaded'));
    if (window.AEN && AEN.tab === 'home') AEN.show('home', true);
    account(r);
    document.body.classList.remove('starting'); box.remove();
  }
  // the account button at the top right. Its letter follows the server in view.
  function account(r) {
    const G = window.GUILD, host = el('div', '', { id: 'acct' }), bar = document.getElementById('srvbar'), on = '[aria-pressed="true"]';
    document.querySelector('.appbar .in').append(host);
    // the Target finder's own field changes the same names, so ask it first
    const names = () => window.AETF && AETF.me ? { Cosmos: AETF.me('Cosmos'), Altair: AETF.me('Altair') } : G.names();
    const server = () => { const b = bar.querySelector('div:not([hidden])>button' + on) || bar.querySelector('#tf-srv>button' + on); return b ? b.dataset.v || b.dataset.s || '' : ''; };
    const settings = () => G.settings({ names, save: async v => { await G.setNames(v); await G.leave(); location.reload(); } });
    const draw = G.account(host, {
      who: r.me.name, role: r.me.role, waiting: r.waiting, names, server, settings,
      out: async sure => { if (!await G.leave() && !sure) return false; location.href = './#out'; },
    });
    new MutationObserver(draw).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
    document.addEventListener('input', e => { if (e.target.id === 'tf-me') draw(); });
    if (location.search === '?settings') { history.replaceState(null, '', location.pathname + location.hash); settings(); }
  }
  // the first visit: your player name, before anything can be pasted
  const askName = who => new Promise(done => {
    const f = el('form', '', { id: 'gname', noValidate: true }), msg = el('p', '', { id: 'gname-msg' }), go = el('button', 'Save and open the tools', { type: 'submit' }), ins = {};
    msg.setAttribute('role', 'alert');
    f.append(el('h1', 'What\u2019s your player name?'), el('p', 'Welcome, ' + who + '. Enter the name you play under in Astro Empires.'), el('h2', 'Why we ask'), el('p', 'Most of what you paste here is shared with the guild. Some game pages, like a galaxy page, also list your own fleets. Your player name lets the page spot your fleets, and pages of your own bases, so they stay private to you. It also keeps you off your own target list.'));
    for (const n of ['Cosmos', 'Altair']) {
      const l = el('label', 'Player name on ' + n, { htmlFor: 'gname-' + n }), i = ins[n] = el('input', '', { id: 'gname-' + n, type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false });
      i.setAttribute('autocapitalize', 'off'); i.setAttribute('aria-describedby', 'gname-hint'); f.append(l, i);
    }
    f.append(el('p', 'Type it exactly as the game shows it. You can leave out your guild tag. If you don\u2019t play on a server, leave it blank.', { id: 'gname-hint' }), msg, go);
    f.onsubmit = async e => {
      e.preventDefault(); const names = {}; for (const n in ins) names[n] = ins[n].value.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      if (!names.Cosmos && !names.Altair) { msg.textContent = 'Fill in your player name on at least one server.'; ins.Cosmos.focus(); return; }
      go.disabled = true; go.textContent = 'Saving…'; msg.textContent = '';
      try { await window.GUILD.setNames(names); box.classList.remove('form'); box.replaceChildren(el('p', 'Opening the tools…')); done(); } catch (x) {
        console.error(x); go.disabled = false; go.textContent = 'Save and open the tools'; msg.textContent = 'Your name wasn\u2019t saved. Check your connection and try again.';
      }
    };
    box.classList.add('form'); box.replaceChildren(f); ins.Cosmos.focus();
  });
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
