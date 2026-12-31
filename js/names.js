// The list of servers and player names, used on the first visit and in Settings. One line per server, with a plus to add another.
// nameList({Cosmos, Altair}) gives {node, read()}. read() returns a name for every server ('' where there is no line),
// without guild tags, or throws an Error whose message can be shown to the member.
window.GUILD.nameList = (names = {}) => {
  const SERVERS = window.GUILD.servers, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const node = el('div', '', { className: 'names' }), list = el('div', '', { className: 'names-list' }), plus = el('button', '+ Add another server', { type: 'button', className: 'names-add' });
  const lines = () => [...list.children], server = l => l.querySelector('select').value, input = l => l.querySelector('input');
  // a server can be on one line only, and the plus goes once every server has a line
  const sync = () => {
    const used = lines().map(server);
    lines().forEach((l, k) => {
      const s = server(l), x = l.querySelector('button');
      for (const o of l.querySelectorAll('option')) o.disabled = o.value !== s && used.includes(o.value);
      l.querySelector('select').setAttribute('aria-label', 'Server, line ' + (k + 1));
      input(l).setAttribute('aria-label', 'Player name on ' + s); input(l).placeholder = 'Player name on ' + s;
      x.hidden = used.length < 2; x.setAttribute('aria-label', 'Remove ' + s);
    });
    plus.hidden = used.length >= SERVERS.length;
  };
  const line = (srv, name) => {
    const l = el('div', '', { className: 'names-row' }), pick = el('select'), i = el('input', '', { type: 'text', maxLength: 60, autocomplete: 'off', spellcheck: false, value: name || '' }), x = el('button', '\u2715', { type: 'button' });
    for (const n of SERVERS) pick.append(el('option', n, { value: n }));
    pick.value = srv; pick.onchange = sync; i.setAttribute('autocapitalize', 'off');
    x.onclick = () => { l.remove(); sync(); plus.focus(); };
    l.append(pick, i, x); list.append(l); sync(); return i;
  };
  plus.onclick = () => { const used = lines().map(server); line(SERVERS.find(n => !used.includes(n))).focus(); };
  const known = SERVERS.filter(n => names[n]); for (const n of known.length ? known : SERVERS.slice(0, 1)) line(n, names[n]);
  node.append(list, plus);
  const read = () => {
    const out = Object.fromEntries(SERVERS.map(n => [n, '']));
    for (const l of lines()) {
      const v = out[server(l)] = input(l).value.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      if (!v) { input(l).focus(); throw new Error('Fill in your player name on ' + server(l) + (lines().length > 1 ? ', or remove that line.' : '.')); }
    }
    return out;
  };
  return { node, read };
};
