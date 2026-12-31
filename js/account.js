// The account button: a circle with the first letter of your player name, and its menu. Used by the tools and the Members page.
(() => {
  const SERVERS = ['Cosmos', 'Altair'];
  const LABEL = { owner: 'Owner', officer: 'Officer', member: 'Member', pending: 'Waiting for approval', removed: 'No access' };
  const el = (tag, text, props) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; return e; };
  const clean = s => String(s || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const initial = s => ((s.match(/[\p{L}\p{N}]/u) || [...s])[0] || '?').toUpperCase();
  let stop = null;

  // o: who (Discord name), role, waiting, names() per server, server() in view, settings(), out() which gives false when changes would be lost
  window.GUILD.account = (host, o) => {
    if (stop) stop.abort(); stop = new AbortController(); const on = { signal: stop.signal };
    const lead = o.role === 'owner' || o.role === 'officer', inside = lead || o.role === 'member';
    const btn = el('button', '', { type: 'button', id: 'acct-b' }), face = el('span'), menu = el('div', '', { id: 'acct-m', hidden: true });
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'acct-m'); face.setAttribute('aria-hidden', 'true'); btn.append(face);
    if (lead && o.waiting) btn.append(el('b', o.waiting, { title: o.waiting + ' waiting for approval' }));
    const names = () => { const n = o.names ? o.names() : {}; return Object.fromEntries(SERVERS.map(s => [s, clean(n[s])])); };
    const shown = n => n[o.server ? o.server() : ''] || SERVERS.map(s => n[s]).find(Boolean) || o.who;
    const draw = () => { const n = shown(names()), t = initial(n), l = 'Account, ' + n + (lead && o.waiting ? ', ' + o.waiting + ' waiting for approval' : ''); if (face.textContent !== t) face.textContent = t; if (btn.getAttribute('aria-label') !== l) btn.setAttribute('aria-label', l); };
    const items = () => [...menu.querySelectorAll('[role=menuitem]')];
    const close = back => { if (menu.hidden) return; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (back) btn.focus(); };
    const item = (tag, text, props) => { const e = el(tag, text, props); e.setAttribute('role', 'menuitem'); e.tabIndex = -1; return e; };
    function open() {
      const n = names(), top = el('div', '', { className: 'who' }), list = el('div'); draw();
      top.append(el('strong', shown(n)));
      if (inside) { const dl = el('dl'); for (const s of SERVERS) dl.append(el('dt', s), el('dd', n[s] || 'No name', { className: n[s] ? '' : 'none' })); top.append(dl); }
      top.append(el('small', 'Discord: ' + o.who + ', ' + LABEL[o.role]));
      list.setAttribute('role', 'menu'); list.setAttribute('aria-label', 'Account');
      if (inside && o.settings) { const e = item('button', 'Settings', { type: 'button' }); e.onclick = () => { close(true); o.settings(); }; list.append(e); }
      if (lead) { const e = item('a', 'Members', { href: './#members' }); if (o.waiting) e.append(el('b', o.waiting + ' waiting')); e.onclick = () => close(); list.append(e); }
      const out = item('button', 'Sign out', { type: 'button' }); let sure = false;
      out.onclick = async () => { out.disabled = true; const ok = await o.out(sure); out.disabled = false; if (ok === false) { sure = true; out.textContent = 'Sign out and lose unsaved changes'; out.focus(); } };
      list.append(out); menu.replaceChildren(top, list); menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); items()[0].focus({ preventScroll: true });
    }
    btn.onclick = () => menu.hidden ? open() : close();
    host.onkeydown = e => {
      if (menu.hidden) { if (e.key === 'ArrowDown' && e.target === btn) { e.preventDefault(); open(); } return; }
      const l = items(), i = l.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? -1 : i - 1, Home: 0, End: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); close(true); } else if (e.key === 'Tab') close(); else if (to != null) { e.preventDefault(); l[(to + l.length) % l.length].focus(); }
    };
    document.addEventListener('pointerdown', e => { if (!host.contains(e.target)) close(); }, on);
    host.replaceChildren(btn, menu); draw();
    return draw;
  };

  // Settings: your player name on each server. save() stores them and throws if that fails.
  window.GUILD.settings = ({ names, save }) => {
    const d = el('dialog', '', { id: 'acct-s' }), f = el('form', '', { noValidate: true }), msg = el('p', '', { className: 'msg' }), go = el('button', 'Save', { type: 'submit', className: 'go' }), no = el('button', 'Cancel', { type: 'button' }), row = el('div', '', { className: 'acts' }), ins = {}, now = names();
    d.setAttribute('aria-labelledby', 'acct-h'); msg.setAttribute('role', 'alert');
    f.append(el('h2', 'Settings', { id: 'acct-h' }), el('p', 'Your player name on each server. It keeps your own fleets and bases private when you paste a game page, and keeps you off your own target list.'));
    for (const s of SERVERS) {
      const i = ins[s] = el('input', '', { id: 'acct-' + s, type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false, value: clean(now[s]) });
      i.setAttribute('autocapitalize', 'off'); f.append(el('label', 'Player name on ' + s, { htmlFor: i.id }), i);
    }
    row.append(no, go); f.append(el('p', 'Type it exactly as the game shows it, without your guild tag. Leave a server blank if you don\u2019t play there.'), msg, row); d.append(f);
    no.onclick = () => d.close(); d.onclose = () => d.remove();
    d.oncancel = e => { if (go.disabled) e.preventDefault(); };
    f.onsubmit = async e => {
      e.preventDefault(); const v = Object.fromEntries(SERVERS.map(s => [s, clean(ins[s].value)]));
      if (!SERVERS.some(s => v[s])) { msg.textContent = 'Fill in your player name on at least one server.'; ins.Cosmos.focus(); return; }
      if (SERVERS.every(s => v[s] === clean(now[s]))) return d.close();
      go.disabled = no.disabled = true; go.textContent = 'Saving…'; msg.textContent = '';
      try { await save(v); } catch (x) { console.error(x); go.disabled = no.disabled = false; go.textContent = 'Save'; msg.textContent = 'Your names didn\u2019t reach the guild database. Check your connection and try again.'; }
    };
    document.body.append(d); d.showModal();
  };
})();
