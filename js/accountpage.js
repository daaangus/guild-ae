// The Account page: one game account at a time, picked with the server buttons in the top bar. Each has its player name and its tech.
// o: names() as they are now, who, signin and role of the sign-in, save(names) which stores every name and reloads the page.
window.GUILD.accountPage = o => {
  const G = window.GUILD, T = G.techPage, $ = i => document.getElementById(i), el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const tab = $('tab-me'), box = $('mt-list'), msg = $('mt-msg'), bar = $('me-srv'), clean = s => String(s || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const HOW = { username: 'Username', email: 'Email account', discord: 'Discord' }, ROLE = { owner: 'Owner', admin: 'Admin', officer: 'Officer', member: 'Member' };
  const draft = {}, name = s => clean(o.names()[s]); let cur = '', next = '', keepSaid = false;
  const say = (text, bad) => { msg.className = bad ? 'bad' : ''; msg.textContent = text; };
  const btn = s => [...bar.children].find(b => b.dataset.s === s);
  for (const s of G.servers) { const b = el('button', s, { type: 'button' }); b.dataset.s = s; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { if (cur !== s) { if (!keepSaid) say(''); pick(s); } }; bar.append(b); }
  const pick = s => { cur = s; for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.s === s)); if (!tab.hidden) draw(); };
  // pressing the button also moves the other tools to that server, as it does everywhere else
  const go = s => { if (cur !== s) btn(s).click(); else draw(); };

  async function take(text, srv) {
    let r; try { r = T.check(text, ''); } catch (e) { try { if (!srv) throw e; r = T.check(text, srv); } catch (x) { return say(x.message, true); } }
    const who = name(r.srv);
    say((srv && r.srv !== srv ? 'That page is from ' + r.srv + ', so it was saved to your ' + r.srv + ' account. ' : (who ? who + ' on ' : '') + r.srv + ': ') + r.said + T.filled(r.t));
    const w = T.keep(r, who); keepSaid = true;
    if (tab.hidden) next = r.srv; else { go(r.srv); keepSaid = false; }
    try { await w; } catch (e) { console.error(e); if (e.refused) say('The guild database didn\u2019t accept that. Refresh the page and paste it again.', true); }
  }
  // the paste box at the top of every page sends a Technologies page here
  G.takeTech = text => take(text, '');

  function nameCard(s) {
    const was = name(s), f = el('form', '', { className: 'mt-card', noValidate: true }), i = el('input', '', { id: 'mt-name', type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false, placeholder: 'Player name on ' + s, value: s in draft ? draft[s] : was }), b = el('button', was ? 'Save name' : 'Add account', { type: 'submit', className: 'go' }), row = el('div', '', { className: 'mt-row' });
    i.setAttribute('autocapitalize', 'off'); row.append(i, b);
    const sync = () => { b.disabled = clean(i.value) === was; }; i.oninput = () => { draft[s] = i.value; sync(); }; sync();
    f.append(el('h2', 'Player name'), el('label', 'Your name on ' + s + ', exactly as the game shows it', { htmlFor: 'mt-name' }), row, el('p', 'It keeps your own fleets and bases private when you paste a game page, and keeps you off your own target list.' + (was ? ' Leave it empty and save to remove this account.' : '')));
    f.onsubmit = async e => {
      e.preventDefault(); const v = clean(i.value); if (b.disabled) return;
      const all = Object.fromEntries(G.servers.map(x => [x, name(x)])); all[s] = v;
      if (!Object.values(all).some(Boolean)) { say('Keep a name on at least one server, so the page can tell which fleets and bases are yours.', true); i.focus(); return; }
      b.disabled = i.disabled = true; b.textContent = 'Saving\u2026'; say('');
      try {
        try { sessionStorage.setItem('guild-said', JSON.stringify([s, v ? 'Your name on ' + s + ' is now ' + v + '.' : 'Your ' + s + ' account is removed.'])); } catch (x) { /* no message after the reload */ }
        await o.save(all);
      } catch (x) { console.error(x); try { sessionStorage.removeItem('guild-said'); } catch (y) { /* nothing kept */ } i.disabled = false; b.textContent = was ? 'Save name' : 'Add account'; sync(); say('Your name didn\u2019t reach the guild database. Check your connection and try again.', true); }
    };
    return f;
  }
  function techCard(s) {
    const x = G.tech(s), c = el('section', '', { className: 'mt-card' }), b = T.pasteBox('Technologies page for ' + (name(s) || 'your account') + ' on ' + s);
    T.onPaste(b, t => { b.value = ''; take(t, s); });
    c.append(el('h2', 'Technology'), el('p', x ? 'Read ' + new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '. Paste the page again to update it.' : 'No tech yet. ' + T.HOW), b);
    if (!x) return c;
    const t = el('table'), h = el('tr'), body = el('tbody'), head = el('thead'); for (const k of ['Technology', 'Level', 'Bonus']) h.append(el('th', k, { scope: 'col' })); head.append(h);
    for (const k of T.NAMES) { const v = x.t[k], r = el('tr'); r.append(el('th', k, { scope: 'row' }), el('td', v ? String(v.lv) : '\u2013'), el('td', v ? v.b : '\u2013')); body.append(r); }
    t.append(head, body); t.setAttribute('aria-label', 'Technologies on ' + s);
    const d = el('button', 'Delete this tech', { type: 'button' }); let sure = false;
    d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Press again to delete it'; return; } say(s + ' tech deleted. The levels on the Attack planner stay as they are.'); const w = G.setTech(s, null); draw(); try { await w; } catch (e) { console.error(e); } };
    c.append(t, d); return c;
  }
  function draw() {
    const n = name(cur), side = el('div', '', { className: 'mt-side' }), sign = el('section', '', { className: 'mt-card' });
    $('mt-who').textContent = n ? n + ' on ' + cur : 'No account on ' + cur + ' yet';
    sign.append(el('h2', 'Sign-in'), el('p', (HOW[o.signin] || 'Discord') + ': ' + o.who + ', ' + ROLE[o.role] + '. It\u2019s the same for all your accounts.'));
    side.append(nameCard(cur), sign);
    box.replaceChildren(side, ...(n || G.tech(cur) ? [techCard(cur)] : []));
  }
  // it opens on the server the other tools are on, unless something asked for another
  const inView = () => { const b = document.querySelector('#tf-srv>button[aria-pressed="true"]'); return b && (b.dataset.v || b.dataset.s); };
  const shown = () => { if (!keepSaid) say(''); const s = next || cur || inView() || G.servers.find(name) || G.servers[0]; next = ''; go(s); keepSaid = false; };
  new MutationObserver(() => { if (!tab.hidden) shown(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
  try { const v = JSON.parse(sessionStorage.getItem('guild-said') || 'null'); sessionStorage.removeItem('guild-said'); if (v) { say(v[1]); keepSaid = true; next = v[0]; } } catch (e) { /* no message */ }
  if (!cur && inView()) pick(inView());
  if (!tab.hidden) shown();
  return { show: s => { if (tab.hidden) next = s; else go(s); } };
};
