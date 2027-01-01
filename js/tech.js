// Your own technology levels: reading the game's Technologies page, the page that asks for them after the first visit's names, and filling them in on the tools. js/accountpage.js shows them.
// One record per server, as there is one player name per server. js/store.js keeps them where only that member can read them.
(() => {
  const NAMES = ['Energy', 'Computer', 'Armour', 'Laser', 'Missiles', 'Stellar Drive', 'Plasma', 'Warp Drive', 'Shielding', 'Ion', 'Stealth', 'Photon', 'Artificial Intelligence', 'Disruptor', 'Cybernetics', 'Tachyon Communications', 'Anti-Gravity'];
  const G = window.GUILD, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const HOW = 'In the game, open Empire, then Technologies. Select the whole page, copy it and paste it here.';
  // a row starts with the name and its description; then cost, labs, technologies required (sometimes empty), level, bonus
  const START = new RegExp('\\b(' + NAMES.join('|') + ')\\s+(?=(?:Increases|Decreases|Allows)\\b)', 'g');
  const ROW = /\.\s*[\d.,]+\s+\d+\s+(?:[A-Z][A-Za-z -]*?\s\d+(?:\s*\+\s*[A-Z][A-Za-z -]*?\s\d+)*\s+)?(\d{1,2})\s+(\+?\d+(?:\s?%)?)(?![\d.,])/;
  // gives {srv: the server named on the page or '', t: {name: {lv, b}}}
  const read = text => {
    const s = String(text || '').replace(/\s+/g, ' '), at = [...s.matchAll(START)], t = {};
    at.forEach((m, i) => { const r = s.slice(m.index, i + 1 < at.length ? at[i + 1].index : s.length).split('Bases Research')[0].match(ROW); if (r) t[m[1]] = { lv: +r[1], b: r[2] }; });
    return { srv: (s.match(/\bServer: ?([A-Z][a-z]+)/) || [])[1] || '', t };
  };
  const size = o => Object.keys(o).length;

  // Every box that asks for your own levels: Stealth on the Attack planner and in the Target finder's vulnerability list, and Warp and Stellar Drive on the Attack planner.
  // Before the tools are open the levels go where they will read them; js/store.js holds the drives.
  const typed = () => { try { return JSON.parse(localStorage.getItem('ae-pp-stealth') || '{}') || {}; } catch (e) { return {}; } };
  const put = (srv, t) => {
    const l = t.Stealth, d = {}; if (t['Warp Drive']) d.warp = String(t['Warp Drive'].lv); if (t['Stellar Drive']) d.stellar = String(t['Stellar Drive'].lv);
    if (l && window.AEPP_PAGE) AEPP_PAGE.setStealth(srv, l.lv); else if (l) localStorage.setItem('ae-pp-stealth', JSON.stringify({ ...typed(), [srv]: l.lv }));
    if (size(d)) (window.AEPLANS ? AEPLANS.setDrives : G.setDrives)(srv, d);
    if (l && window.AETF && AETF.render) AETF.render();
  };
  // on each visit, boxes that are empty are filled from the saved tech. A level typed by hand stays until the next paste.
  const fill = () => {
    const st = typed();
    for (const s of G.servers) {
      const x = G.tech(s); if (!x) continue;
      const has = G.drives(s), t = { ...x.t }; if (st[s] != null && st[s] !== '') delete t.Stealth; if (has.warp) delete t['Warp Drive']; if (has.stellar) delete t['Stellar Drive'];
      put(s, t);
    }
  };
  const filled = t => { const l = ['Stealth', 'Warp Drive', 'Stellar Drive'].filter(k => t[k]).map(k => k + ' ' + t[k].lv); return l.length ? ' Filled in on the Attack planner: ' + l.join(', ') + '.' : ''; };

  // checks a paste for one server ('' takes the page's own). Gives {srv, t, said}, or throws an Error whose message can be shown.
  const check = (text, srv) => {
    const r = read(text), n = size(r.t);
    if (!n) throw new Error('That doesn\u2019t look like the Technologies page. ' + HOW);
    if (r.srv && !G.servers.includes(r.srv)) throw new Error('That page is from ' + r.srv + '. This site covers ' + G.servers.join(' and ') + '.');
    if (srv && r.srv && r.srv !== srv) throw new Error('That page is from ' + r.srv + ', and this box is for ' + srv + '. Nothing was saved.');
    if (!srv && !r.srv) throw new Error('I couldn\u2019t see which server that page is from. Open Settings in the menu at the top right and paste it under that server.');
    { const was = G.tech(srv || r.srv); if (was && G.older(was.at)) throw new Error('Not changed: newer tech for ' + (srv || r.srv) + ' is already here.'); }
    return { srv: srv || r.srv, t: r.t, said: n === NAMES.length ? 'All ' + n + ' technologies read.' : 'Read ' + n + ' of ' + NAMES.length + ' technologies. Missing: ' + NAMES.filter(x => !r.t[x]).join(', ') + '. Copy the whole page to get the rest.' };
  };
  // levels missing from a partial paste keep what was there
  const keep = async (r, name) => {
    const was = G.tech(r.srv); put(r.srv, r.t);
    await G.setTech(r.srv, { v: 1, srv: r.srv, name: name || '', at: G.readAt(), t: { ...(was && was.t), ...r.t } });
  };
  // levels typed by hand: {name: level, or '' for not known}. Only the ones that changed go to the tools' boxes.
  const type = async (srv, levels, name) => {
    const was = G.tech(srv), t = { ...(was && was.t) }, set = {};
    for (const [k, v] of Object.entries(levels)) if (v === '') delete t[k]; else set[k] = t[k] = { lv: +v, b: bonus(k, v) };
    put(srv, set); await G.setTech(srv, size(t) ? { v: 1, srv, name: name || '', at: Date.now(), t } : null);
  };
  // the game gives 5% a level, except where the level itself is what counts
  const bonus = (k, lv) => lv === '' ? '\u2013' : k === 'Computer' || k === 'Tachyon Communications' ? String(+lv) : '+' + lv * 5 + '%';
  const onPaste = (box, f) => {
    const go = () => setTimeout(() => { const t = box.value; if (t.trim()) f(t); }, 0);
    box.addEventListener('input', e => { if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop' || box.value.length > 200) go(); });
  };
  const pasteBox = (label) => el('textarea', '', { rows: 2, spellcheck: false, autocomplete: 'off', placeholder: 'Paste your Technologies page', ariaLabel: label, className: 'mt-in' });

  // ---- the second page of the first visit. Members who gave their names before it existed see it once too.
  const accounts = names => G.servers.filter(s => names[s]).map(s => ({ srv: s, name: names[s] }));
  const ask = box => new Promise(done => {
    const list = accounts(G.names()); if (G.techAsked() || !list.some(a => !G.tech(a.srv))) return done();
    const f = el('form', '', { id: 'gtech', noValidate: true }), msg = el('p', '', { className: 'msg' }), go = el('button', 'Save and open the tools', { type: 'submit', disabled: true }), skip = el('button', 'Skip for now', { type: 'button' }), got = new Map();
    msg.setAttribute('role', 'alert');
    f.append(el('h1', list.length > 1 ? 'Paste your tech for each account' : 'Paste your tech'), el('p', 'Your technology levels stay private: other members can\u2019t see them. Your drive and Stealth levels fill in the Attack planner, so it can work out travel times, when your attack is seen and which fleets can reach you in time.'), el('p', HOW));
    for (const a of list) {
      const b = pasteBox('Technologies page for ' + a.name + ' on ' + a.srv), out = el('p', '', { className: 'mt-said' }); out.setAttribute('role', 'status');
      onPaste(b, t => {
        try { const r = check(t, a.srv); got.set(a.srv, r); out.className = 'mt-said ok'; out.textContent = '\u2713 ' + r.said + ' Paste again to replace it.'; } catch (x) { out.className = 'mt-said bad'; out.textContent = x.message + (got.has(a.srv) ? ' The page you pasted before is kept.' : ''); }
        b.value = ''; go.disabled = !got.size;
      });
      f.append(el('h2', a.srv + ': ' + a.name), b, out);
    }
    const end = async save => {
      go.disabled = skip.disabled = true; (save ? go : skip).textContent = save ? 'Saving\u2026' : 'Opening\u2026'; msg.textContent = '';
      try { if (save) for (const a of list) if (got.has(a.srv)) await keep(got.get(a.srv), a.name); await G.techAsked(true); } catch (x) {
        console.error(x);
        if (save) { go.disabled = skip.disabled = false; go.textContent = 'Save and open the tools'; msg.textContent = 'Your tech wasn\u2019t saved. Check your connection and try again.'; return; }
      }
      box.classList.remove('form'); box.replaceChildren(el('p', 'Opening the tools\u2026')); done();
    };
    f.onsubmit = e => { e.preventDefault(); if (got.size) end(true); }; skip.onclick = () => end(false);
    f.append(el('p', 'You can add or update it later: open Settings in the menu at the top right.', { className: 'mt-hint' }), msg, go, skip);
    box.classList.add('form'); box.replaceChildren(f); box.scrollTop = 0;
  });

  G.techPage = { NAMES, HOW, check, keep, type, bonus, onPaste, pasteBox, filled, isPage: t => size(read(t).t) >= 3, ask, fill };
})();
