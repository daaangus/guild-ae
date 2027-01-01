// The Settings page, every setting on a line of its own, in three groups, each with a tab under Settings that jumps to it. Alerts (js/alerts.js). Time: sleep times, time zone and the ages for colors (js/display.js). Account: player name, guild and tech, one server below the other.
// the small, quiet line a tool shows with the times it uses, or that they aren't set; its link opens this page at the times
window.GUILD.clock = t => new Date(2000, 0, 1, ...t.split(':')).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
window.GUILD.sleepBox = (box, bed, wake) => {
  const key = bed + '|' + wake; if (box.dataset.k === key) return; box.dataset.k = key; // redrawn only when a time changes, so the link keeps its focus
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props), show = t => t ? window.GUILD.clock(t) : 'not set';
  const part = (n, t) => { const s = el('span', n + ' '); s.append(el('b', show(t))); return s; }, a = el('a', bed && wake ? 'Change' : 'Set', { href: '#my-settings' });
  a.setAttribute('aria-label', a.textContent + ' bedtime and wake time in Settings');
  a.dataset.sleep = ''; box.className = 'sleep-box'; box.replaceChildren(part('Bedtime', bed), part('Wake time', wake), a);
};
document.addEventListener('click', e => { if (e.target.closest('[data-sleep]')) window.GUILD.toSleep = true; });
// o: names() as they are now, who and signin, role (the name of their category), save(names) and zone(zone), which store them and reload the page.
window.GUILD.accountPage = o => {
  const G = window.GUILD, T = G.techPage, $ = i => document.getElementById(i), el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const tab = $('tab-me'), msg = $('mt-msg'), clean = s => String(s || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
  const HOW = { username: 'Username', email: 'Email account', discord: 'Discord' };
  const draft = {}, guilds = {}, levels = {}, name = s => clean(o.names()[s]), part = {}; let kept = false;
  const put = (e, text, bad) => { e.classList.toggle('bad', !!bad); e.textContent = text; };
  // messages about one server show under its heading; those from the paste box at the top show above both
  const tell = (s, text, bad) => put(part[s].msg, text, bad);
  const hush = () => { put(msg, ''); for (const s of G.servers) tell(s, ''); };
  // levels: tech typed by hand and not saved yet, per server. guilds: the same for guild tags.
  // names typed for the other servers and not saved yet, so that saving one doesn't lose them in the reload
  const others = s => Object.fromEntries(Object.entries(draft).filter(([k]) => k !== s));
  for (const s of G.servers) { const box = el('section', '', { className: 'mt-srv' }), h = el('h3', ''), m = el('p', ''); h.id = 'mt-h-' + s; box.dataset.s = s; box.setAttribute('aria-labelledby', h.id); m.setAttribute('role', 'status'); box.append(h, m); part[s] = { box, h, msg: m }; $('mt-list').append(box); }

  // srv: the server whose box it was pasted in, or '' for the paste box at the top
  async function take(text, srv) {
    const say = (t, bad) => { hush(); if (srv) tell(srv, t, bad); else put(msg, t, bad); };
    let r; try { r = T.check(text, ''); } catch (e) { try { if (!srv) throw e; r = T.check(text, srv); } catch (x) { return say(x.message, true); } }
    const who = name(r.srv);
    say((srv && r.srv !== srv ? 'That page is from ' + r.srv + ', so it was saved to your ' + r.srv + ' account. ' : (who ? who + ' on ' : '') + r.srv + ': ') + r.said + T.filled(r.t));
    const w = T.keep(r, who); delete levels[r.srv]; if (tab.hidden) kept = true; else draw(r.srv);
    try { await w; } catch (e) { console.error(e); if (e.refused) say('The guild database didn\u2019t accept that. Refresh the page and paste it again.', true); }
  }
  // the paste box at the top of every page sends a Technologies page here
  G.takeTech = text => take(text, '');

  function nameCard(s) {
    const was = name(s), f = el('form', '', { className: 'mt-card', noValidate: true }), i = el('input', '', { id: 'mt-name-' + s, type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false, placeholder: 'Player name on ' + s, value: s in draft ? draft[s] : was }), b = el('button', was ? 'Save name' : 'Add account', { type: 'submit', className: 'go' }), row = el('div', '', { className: 'mt-row' });
    i.setAttribute('autocapitalize', 'off'); row.append(i, b);
    const sync = () => { b.disabled = clean(i.value) === was; }; i.oninput = () => { draft[s] = i.value; sync(); }; sync();
    f.append(el('h4', 'Player name'), el('label', 'Your name on ' + s + ', exactly as the game shows it', { htmlFor: 'mt-name-' + s }), row, el('p', 'It keeps your own fleets and bases private when you paste a game page, and keeps you off your own target list.' + (was ? ' Leave it empty and save to remove this account.' : '')));
    f.onsubmit = async e => {
      e.preventDefault(); const v = clean(i.value); if (b.disabled) return;
      const all = Object.fromEntries(G.servers.map(x => [x, name(x)])); all[s] = v;
      if (!Object.values(all).some(Boolean)) { tell(s, 'Keep a name on at least one server, so the page can tell which fleets and bases are yours.', true); i.focus(); return; }
      b.disabled = i.disabled = true; b.textContent = 'Saving\u2026'; tell(s, '');
      try {
        try { sessionStorage.setItem('guild-said', JSON.stringify([s, v ? 'Your name on ' + s + ' is now ' + v + '.' : 'Your ' + s + ' account is removed.', others(s), levels, night, colors, guilds])); } catch (x) { /* no message after the reload */ }
        await o.save(all);
      } catch (x) { console.error(x); try { sessionStorage.removeItem('guild-said'); } catch (y) { /* nothing kept */ } i.disabled = false; b.textContent = was ? 'Save name' : 'Add account'; sync(); tell(s, 'Your name didn\u2019t reach the guild database. Check your connection and try again.', true); }
    };
    return f;
  }
  // the guild: filled in from pasted pages until a tag is typed, which then stays
  function guildCard(s) {
    const x = G.guild(s), f = el('form', '', { className: 'mt-card mt-guild', noValidate: true }), i = el('input', '', { id: 'mt-guild-' + s, type: 'text', maxLength: 30, autocomplete: 'off', spellcheck: false, placeholder: x.typed ? 'No guild' : 'Guild tag on ' + s, value: s in guilds ? guilds[s] : x.g }), go = el('button', 'Save guild', { type: 'submit', className: 'go' }), row = el('div', '', { className: 'mt-row' });
    const tag = () => i.value.replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim(), day = x.at ? new Date(x.at).toLocaleDateString([], { dateStyle: 'medium' }) : '';
    i.setAttribute('autocapitalize', 'off'); i.setAttribute('aria-describedby', 'mt-guild-p-' + s); row.append(i, go);
    const sync = () => { go.disabled = tag() === x.g; if (go.disabled) delete guilds[s]; else guilds[s] = i.value; }; i.oninput = sync; sync();
    const save = async (g, text) => {
      delete guilds[s]; hush(); const w = G.setGuild(s, g); draw(s); tell(s, text); part[s].msg.scrollIntoView({ block: 'nearest' });
      try { await w; } catch (e) { console.error(e); tell(s, e.refused ? 'The guild database didn\u2019t accept that. Refresh the page and try again.' : 'Not saved to the guild database yet. It keeps trying.', true); }
    };
    const seen = x.auto ? 'Pasted pages last showed you in ' + x.auto + ', on ' + day + '.' : 'No pasted page shows your name with a guild tag yet.';
    f.append(el('h4', 'Guild'), el('label', 'Your guild\u2019s tag on ' + s, { htmlFor: 'mt-guild-' + s }), row, el('p', x.typed ? (x.g ? 'Set by you' : 'Set by you to no guild') + ', so pasted pages don\u2019t change it. ' + seen : x.auto ? 'Filled in from pasted pages, last seen ' + day + '. Type over it to set it yourself.' : seen + ' It fills in once one does, or type it here.', { id: 'mt-guild-p-' + s }));
    if (x.typed) { const b = el('button', 'Fill in automatically', { type: 'button' }), r = el('div', '', { className: 'mt-row' }); b.onclick = () => save(null, 'Your guild on ' + s + ' follows pasted pages again.'); r.append(b); f.append(r); }
    f.onsubmit = e => { e.preventDefault(); if (go.disabled) return; const g = tag(); save(g, g ? 'Your guild on ' + s + ' is now ' + g + '.' : 'You\u2019re set to no guild on ' + s + '.'); };
    return f;
  }
  // a paste or a guildmate's new page can show a newer tag while this page is open; a box in use is left alone
  let tagT = 0;
  document.addEventListener('guild-tags', () => { clearTimeout(tagT); tagT = setTimeout(() => { if (!tab.hidden) for (const s of G.servers) { const c = part[s].box.querySelector('.mt-guild'); if (c && !(s in guilds) && !c.contains(document.activeElement)) c.replaceWith(guildCard(s)); } }, 300); });
  function techCard(s) {
    const x = G.tech(s), c = el('form', '', { className: 'mt-card mt-tech', noValidate: true }), b = T.pasteBox('Technologies page for ' + (name(s) || 'your account') + ' on ' + s);
    T.onPaste(b, t => { b.value = ''; take(t, s); });
    c.append(el('h4', 'Technology'), el('p', (x ? 'Updated ' + new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '. Paste the page again to update it' : 'No tech yet. ' + T.HOW.replace(/\.$/, '')) + ', or type your levels below.'), b);
    const t = el('table'), h = el('tr'), body = el('tbody'), head = el('thead'), typed = levels[s] || (levels[s] = {}); for (const k of ['Technology', 'Level', 'Bonus']) h.append(el('th', k, { scope: 'col' })); head.append(h);
    const go = el('button', 'Save levels', { type: 'submit', className: 'go' }), sync = () => { go.disabled = !Object.keys(typed).length; };
    for (const k of T.NAMES) {
      const v = x && x.t[k], was = v ? String(v.lv) : '', r = el('tr'), td = el('td'), out = el('td'), i = el('input', '', { type: 'text', inputMode: 'numeric', maxLength: 2, autocomplete: 'off', placeholder: '\u2013', ariaLabel: k + ' level on ' + s, value: k in typed ? typed[k] : was });
      const show = () => { out.textContent = i.value === was && v ? v.b : T.bonus(k, i.value); };
      i.oninput = () => { const n = i.value.replace(/\D/g, ''); if (i.value !== n) i.value = n; if (n === was) delete typed[k]; else typed[k] = n; show(); sync(); };
      i.onfocus = () => i.select(); show(); td.append(i); r.append(el('th', k, { scope: 'row' }), td, out); body.append(r);
    }
    t.append(head, body); t.setAttribute('aria-label', 'Technologies on ' + s); sync();
    c.onsubmit = async e => {
      e.preventDefault(); if (go.disabled) return;
      const set = { ...typed }, now = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== '').map(([k, v]) => [k, { lv: +v }]));
      hush(); tell(s, 'Your ' + s + ' levels are saved.' + T.filled(now)); const w = T.type(s, set, name(s)); delete levels[s]; draw(s); part[s].msg.scrollIntoView({ block: 'nearest' });
      try { await w; } catch (x) { console.error(x); if (x.refused) tell(s, 'The guild database didn\u2019t accept that. Refresh the page and try again.', true); }
    };
    const row = el('div', '', { className: 'mt-row' }); row.append(go); c.append(t, row); if (!x) return c;
    const d = el('button', 'Delete this tech', { type: 'button' }); let sure = false;
    d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Press again to delete it'; return; } delete levels[s]; hush(); tell(s, s + ' tech deleted. The levels on the Attack planner stay as they are.'); const w = G.setTech(s, null); draw(s); part[s].msg.scrollIntoView({ block: 'nearest' }); try { await w; } catch (e) { console.error(e); } };
    row.append(d); return c;
  }
  // bedtime and wake time: one pair for both servers. night: times changed and not saved yet
  let night = {};
  // A typed time, in the usual ways to write one. Gives HH:MM, '' for nothing, or null when it can't be read; 'half' when AM or PM is missing.
  // A text box and not a time box: Safari shows an empty time box as if it held a time.
  const half = new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12;
  const time = text => {
    const s = text.toLowerCase().replace(/[\s\u202f]+/g, '').replace(/([ap])\.?m?\.?$/, '$1'); if (!s) return '';
    if (s === 'noon') return '12:00'; if (s === 'midnight') return '00:00';
    const m = s.match(/^(\d{1,2})(?:[:.]?(\d{2}))?([ap])?$/); if (!m) return null;
    let h = +m[1]; const n = +(m[2] || 0); if (n > 59 || h > 23 || (m[3] && (h < 1 || h > 12))) return null;
    if (m[3]) h = h % 12 + (m[3] === 'p' ? 12 : 0); else if (half && h > 0 && h < 13 && m[1][0] !== '0') return 'half';
    return String(h).padStart(2, '0') + ':' + String(n).padStart(2, '0');
  };
  function sleepCard() {
    const was = G.sleep(), f = el('form', '', { className: 'mt-card', noValidate: true }), row = el('div', '', { className: 'mt-row' }), lines = [], go = el('button', 'Save times', { type: 'submit', className: 'go' }), said = el('p', '', { className: 'mt-ok', id: 'mt-said' }), sync = () => { go.disabled = !Object.keys(night).length; };
    said.setAttribute('role', 'status');
    const boxes = {}, NAME = { bed: 'Bedtime', wake: 'Wake time' }, shown = v => v ? window.GUILD.clock(v) : '';
    // reads both boxes, shows each time as it will be saved, and says which one can't be read
    const check = () => {
      const got = {}, say = [];
      for (const k in boxes) {
        const i = boxes[k], v = time(i.value), bad = v === null || v === 'half'; i.classList.toggle('bad', bad); i.setAttribute('aria-invalid', bad);
        if (v === 'half') say.push(NAME[k] + ': add AM or PM, like ' + i.value.trim() + ' ' + (k === 'bed' ? 'PM' : 'AM') + '.'); else if (bad) say.push(NAME[k] + ': I can\u2019t read \u201c' + i.value.trim() + '\u201d as a time. Type it like ' + shown(k === 'bed' ? '23:30' : '07:15') + '.');
        else { got[k] = v; i.value = shown(v); if (v === was[k]) delete night[k]; else night[k] = i.value; }
      }
      if (say.length) put(said, say.join(' '), true); else if (said.classList.contains('bad')) put(said, ''); sync(); return say.length ? null : got;
    };
    for (const k in NAME) {
      const l = el('label', NAME[k], { className: 'mt-line' }), i = boxes[k] = el('input', '', { type: 'text', id: 'mt-' + k, maxLength: 12, autocomplete: 'off', spellcheck: false, placeholder: 'Not set', value: k in night ? night[k] : shown(was[k]) });
      i.setAttribute('aria-describedby', 'mt-said'); i.oninput = () => { if (i.value === shown(was[k])) delete night[k]; else night[k] = i.value; sync(); }; i.onchange = check;
      l.append(i); lines.push(l);
    }
    row.append(go); sync();
    f.append(el('h3', 'Sleep times'), el('p', 'Events, under Execute, uses these to show only what finishes before you wake up. Type a time, or empty the box for none. They ' + (G.servers.length > 1 ? 'count for both servers and ' : '') + 'follow your time zone.'), ...lines, row, said);
    f.onsubmit = async e => {
      e.preventDefault(); if (go.disabled) return;
      const got = check(); if (!got) { f.querySelector('input.bad').focus(); return; } if (go.disabled) return;
      const w = G.setSleep(got); night = {}; $('mt-sleep').replaceChildren(sleepCard()); const out = $('mt-sleep').querySelector('[role=status]'); put(out, 'Your sleep times are saved.');
      try { await w; } catch (x) { console.error(x); put(out, x.refused ? 'The guild database didn\u2019t accept that. Refresh the page and try again.' : 'Not saved to the guild database yet. It keeps trying.', true); }
    };
    return f;
  }
  // the time zone and the ages for colors. colors: ages typed and not saved yet
  const colors = {}; let zoneSaid = '';
  const showColors = () => { const c = G.colorCard(colors, showColors); $('mt-colors').replaceChildren(c); return c; };
  const showZone = () => { const c = G.zoneCard(async z => {
    try { sessionStorage.setItem('guild-said', JSON.stringify(['zone', z ? 'All times are now in ' + G.zoneLabel(z) + '.' : 'Times follow this device again.', draft, levels, night, colors, guilds])); } catch (x) { /* no message after the reload */ }
    try { await o.zone(z); } catch (x) { try { sessionStorage.removeItem('guild-said'); } catch (y) { /* nothing kept */ } throw x; }
  }); $('mt-zoneb').replaceChildren(c); c.say(zoneSaid); if (zoneSaid) setTimeout(() => G.toSetting(c, 'center'), 0); zoneSaid = ''; };
  // Opens the page at one setting. The list of devices arrives later and pushes what is below it down, so the place is kept until then, or until the member moves.
  let held = null; const drop = () => { held = null; };
  G.toSetting = (x, block = 'start') => { x.scrollIntoView({ block }); held = [x, block, Date.now() + 5000]; };
  G.holdSetting = () => { if (held && Date.now() < held[2] && !tab.hidden) held[0].scrollIntoView({ block: held[1] }); held = null; };
  for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, drop, { passive: true, capture: true });
  const showSleep = () => { G.toSleep = false; const l = [...$('mt-sleep').querySelectorAll('input')], i = l.find(x => !x.value) || l[0]; setTimeout(() => { G.toSetting($('mt-sleep'), 'center'); i.focus({ preventScroll: true }); }, 0); };
  function draw(s) {
    const n = name(s), p = part[s]; p.h.replaceChildren(s, el('span', n ? ' ' + n : ' No account yet'));
    p.box.replaceChildren(p.h, p.msg, nameCard(s), ...(n ? [guildCard(s)] : []), ...(n || G.tech(s) ? [techCard(s)] : []));
  }
  // The groups, in the list of tools under Settings, jump to their place (js/tools/16.js); the one in view is marked there.
  const rail = $('rail'), groups = ['mt-push', 'mt-time', 'mt-account'], mark = id => { G.settingsAt = id; for (const g of groups) { const a = rail.querySelector('[data-i="' + g.replace('mt', 'me') + '"]'); if (!a) continue; if (g === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } };
  const spy = () => { if (tab.hidden) return; const d = document.documentElement, line = (parseFloat(getComputedStyle(d).scrollPaddingTop) || 0) + 40, end = scrollY > 0 && scrollY + innerHeight >= d.scrollHeight - 2; mark(end ? groups[2] : groups.filter((g, i) => !i || $(g).getBoundingClientRect().top <= line).pop()); };
  const jumped = id => { $(id + '-h').focus({ preventScroll: true }); mark(id); G.toSetting($(id)); };
  const toAccount = () => { if (!G.toAccount) return; G.toAccount = false; try { history.replaceState(null, '', '#my-settings'); } catch (e) { /* the old address stays */ } if (G.can('tools')) setTimeout(() => jumped('mt-account'), 0); };
  rail.addEventListener('click', e => { const a = e.target.closest('[data-i^="me-"]'), id = a && a.dataset.i.replace('me', 'mt'); if (id) requestAnimationFrame(() => requestAnimationFrame(() => jumped(id))); });
  addEventListener('scroll', spy, { passive: true }); mark('mt-push');
  const shown = () => { if (!kept) hush(); kept = false; $('mt-sleep').replaceChildren(sleepCard()); showZone(); showColors(); G.servers.forEach(draw); spy(); if (G.toSleep) showSleep(); toAccount(); };
  $('mt-who').textContent = (HOW[o.signin] || 'Discord') + ': ' + o.who + ', ' + o.role;
  new MutationObserver(() => { if (!tab.hidden) shown(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
  try { const v = JSON.parse(sessionStorage.getItem('guild-said') || 'null'); sessionStorage.removeItem('guild-said'); if (v) { Object.assign(draft, v[2]); Object.assign(levels, v[3]); Object.assign(night, v[4]); Object.assign(colors, v[5]); Object.assign(guilds, v[6]); if (v[0] === 'zone') zoneSaid = v[1]; else { tell(v[0], v[1]); kept = true; setTimeout(() => G.toSetting(part[v[0]].box), 0); } } } catch (e) { /* no message */ }
  // without the guild tools only the time zone means anything
  if (!G.can('tools')) for (const i of ['mt-push', 'mt-sleep', 'mt-colors', 'mt-account']) $(i).hidden = true;
  if (!tab.hidden) shown();
  addEventListener('hashchange', () => { if (!tab.hidden) toAccount(); });
};
