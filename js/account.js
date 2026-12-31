// The account button: a circle with the first letter of your player name, and its menu. Used by the tools and the sign-in page.
(() => {
  // only the servers this member's groups open; the sign-in page doesn't know them yet
  const SERVERS = { get all() { return window.GUILD.servers || ['Cosmos', 'Altair']; } };
  const LABEL = { owner: 'Owner', admin: 'Admin', officer: 'Officer', member: 'Member', pending: 'Waiting for approval', removed: 'No access' };
  const el = (tag, text, props) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; return e; };
  const clean = s => String(s || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const initial = s => ((s.match(/[\p{L}\p{N}]/u) || [...s])[0] || '?').toUpperCase();
  let stop = null;

  // o: who (the name they signed up with), signin ('username', 'discord', or 'email' for the first password accounts), role, waiting, names() per server, server() in view, page(server) and admin() to open the Account page on that server, and the Admin page, without a reload, out() which gives false when changes would be lost
  window.GUILD.account = (host, o) => {
    if (stop) stop.abort(); stop = new AbortController(); const on = { signal: stop.signal };
    const lead = ['owner', 'officer', 'admin'].includes(o.role), inside = lead || o.role === 'member';
    const btn = el('button', '', { type: 'button', id: 'acct-b' }), face = el('span'), menu = el('div', '', { id: 'acct-m', hidden: true });
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'acct-m'); face.setAttribute('aria-hidden', 'true'); btn.append(face);
    const badge = el('b'); btn.append(badge);
    const names = () => { const n = o.names ? o.names() : {}; return Object.fromEntries(SERVERS.all.map(s => [s, clean(n[s])])); };
    const shown = n => n[o.server ? o.server() : ''] || SERVERS.all.map(s => n[s]).find(Boolean) || o.who;
    const draw = () => { const n = shown(names()), t = initial(n), l = 'Account, ' + n + (lead && o.waiting ? ', ' + o.waiting + ' waiting for approval' : ''); if (face.textContent !== t) face.textContent = t; if (btn.getAttribute('aria-label') !== l) btn.setAttribute('aria-label', l); const w = lead && o.waiting ? String(o.waiting) : ''; badge.hidden = !w; if (badge.textContent !== w) { badge.textContent = w; badge.title = w ? w + ' waiting for approval' : ''; } };
    const items = () => [...menu.querySelectorAll('[role=menuitem]')];
    const close = back => { if (menu.hidden) return; menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (back) btn.focus(); };
    const item = (tag, text, props) => { const e = el(tag, text, props); e.setAttribute('role', 'menuitem'); e.tabIndex = -1; return e; };
    function open() {
      const n = names(), top = el('div', '', { className: 'who' }), list = el('div'); draw();
      top.append(el('strong', shown(n)));
      top.append(el('small', ({ username: 'Username: ', email: 'Email account: ' }[o.signin] || 'Discord: ') + o.who + ', ' + LABEL[o.role]));
      list.setAttribute('role', 'menu'); list.setAttribute('aria-label', 'Account');
      // one line per game account: it opens that account's name and tech
      if (inside && o.page) {
        const own = el('div', '', { className: 'own' }), cap = el('small', 'Your accounts', { id: 'acct-own' }); own.setAttribute('role', 'group'); own.setAttribute('aria-labelledby', 'acct-own'); own.append(cap);
        for (const s of SERVERS.all) { const e = item('a', '', { href: 'tools.html#account' }); e.append(el('span', s), document.createTextNode(' '), el('strong', n[s] || 'Add account', { className: n[s] ? '' : 'none' })); e.onclick = x => { x.preventDefault(); close(); o.page(s); }; own.append(e); }
        list.append(own);
      }
      if (lead) { const e = item('a', 'Admin', { href: 'tools.html#members' }); if (o.waiting) e.append(el('b', o.waiting + ' waiting')); e.onclick = x => { close(); if (o.admin) { x.preventDefault(); o.admin(); } }; list.append(e); }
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
})();
