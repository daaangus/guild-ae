// Your own technology levels: reading the game's Technologies page, the page that asks for them after the first visit's names, and the Account page.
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

  // the Attack planner and the Target finder's profitability list both use this level
  const stealth = (srv, lv) => {
    if (window.AEPP_PAGE) { AEPP_PAGE.setStealth(srv, lv); return; }
    let o = {}; try { o = JSON.parse(localStorage.getItem('ae-pp-stealth') || '{}') || {}; } catch (e) { /* starts empty */ }
    o[srv] = lv; localStorage.setItem('ae-pp-stealth', JSON.stringify(o));
  };
  // a member who clears the level gets it back from their tech on the next visit, as an empty one hides every threat
  const fill = () => { for (const s of G.servers) { const x = G.tech(s), l = x && x.t.Stealth; let o = {}; try { o = JSON.parse(localStorage.getItem('ae-pp-stealth') || '{}') || {}; } catch (e) { /* starts empty */ } if (l && (o[s] == null || o[s] === '')) stealth(s, l.lv); } };

  // checks a paste for one server ('' takes the page's own). Gives {srv, t, said}, or throws an Error whose message can be shown.
  const check = (text, srv) => {
    const r = read(text), n = size(r.t);
    if (!n) throw new Error('That doesn\u2019t look like the Technologies page. ' + HOW);
    if (r.srv && !G.servers.includes(r.srv)) throw new Error('That page is from ' + r.srv + '. This site covers ' + G.servers.join(' and ') + '.');
    if (srv && r.srv && r.srv !== srv) throw new Error('That page is from ' + r.srv + ', and this box is for ' + srv + '. Nothing was saved.');
    if (!srv && !r.srv) throw new Error('I couldn\u2019t see which server that page is from. Paste it in the right box on your Account page.');
    return { srv: srv || r.srv, t: r.t, said: n === NAMES.length ? 'All ' + n + ' technologies read.' : 'Read ' + n + ' of ' + NAMES.length + ' technologies. Missing: ' + NAMES.filter(x => !r.t[x]).join(', ') + '. Copy the whole page to get the rest.' };
  };
  // levels missing from a partial paste keep what was there
  const keep = async (r, name) => {
    const was = G.tech(r.srv), l = r.t.Stealth; if (l) stealth(r.srv, l.lv);
    await G.setTech(r.srv, { v: 1, srv: r.srv, name: name || '', at: Date.now(), t: { ...(was && was.t), ...r.t } });
  };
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
    f.append(el('h1', list.length > 1 ? 'Paste your tech for each account' : 'Paste your tech'), el('p', 'Your technology levels stay private: other members can\u2019t see them. Your Stealth level goes into the Attack planner, so it can work out when your attack is seen and which fleets can reach you in time.'), el('p', HOW));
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
    f.append(el('p', 'You can add or update it later: open Account in the menu at the top right.', { className: 'mt-hint' }), msg, go, skip);
    box.classList.add('form'); box.replaceChildren(f); box.scrollTop = 0;
  });

  // ---- the Account page. names() gives the player names as they are now.
  const page = names => {
    const tab = document.getElementById('tab-me'), box = document.getElementById('mt-list'), msg = document.getElementById('mt-msg');
    const save = async (r, who) => {
      const l = r.t.Stealth; msg.className = '';
      msg.textContent = (who ? who + ' on ' : '') + r.srv + ': ' + r.said + (l ? ' Your Stealth level, ' + l.lv + ', is filled in on the Attack planner.' : '');
      const w = keep(r, who); draw();
      try { await w; } catch (e) { console.error(e); if (e.refused) { msg.className = 'bad'; msg.textContent = 'The guild database didn\u2019t accept that. Refresh the page and paste it again.'; } }
    };
    const bad = x => { msg.className = 'bad'; msg.textContent = x.message; };
    function draw() {
      const n = names(), list = G.servers.filter(s => n[s] || G.tech(s)).map(s => ({ srv: s, name: String(n[s] || '').replace(/\[[^\]]*\]/g, '').trim() }));
      box.replaceChildren(...list.map(a => {
        const x = G.tech(a.srv), c = el('section', '', { className: 'mt-card' }), b = pasteBox('Technologies page for ' + (a.name || 'your account') + ' on ' + a.srv);
        onPaste(b, t => { b.value = ''; let r; try { r = check(t, a.srv); } catch (e) { return bad(e); } save(r, a.name); });
        c.append(el('h2', a.srv + (a.name ? ': ' + a.name : '')));
        c.append(el('p', x ? 'Read ' + new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '. Paste the page again to update it.' : 'No tech yet. ' + HOW), b);
        if (x) {
          const t = el('table'), h = el('tr'), body = el('tbody'), head = el('thead'); for (const s of ['Technology', 'Level', 'Bonus']) h.append(el('th', s, { scope: 'col' })); head.append(h);
          for (const k of NAMES) { const v = x.t[k], r = el('tr'); r.append(el('th', k, { scope: 'row' }), el('td', v ? String(v.lv) : '\u2013'), el('td', v ? v.b : '\u2013')); body.append(r); }
          t.append(head, body); t.setAttribute('aria-label', 'Technologies on ' + a.srv);
          const d = el('button', 'Delete this tech', { type: 'button' }); let sure = false;
          d.onclick = async () => { if (!sure) { sure = true; d.textContent = 'Press again to delete it'; return; } msg.className = ''; msg.textContent = a.srv + ' tech deleted. The Stealth level on the Attack planner stays as it is.'; const w = G.setTech(a.srv, null); draw(); try { await w; } catch (e) { console.error(e); } };
          c.append(t, d);
        }
        return c;
      }));
    }
    // the paste box at the top of every page sends a Technologies page here
    G.takeTech = text => { let r; try { r = check(text, ''); } catch (e) { return bad(e); } save(r, String(names()[r.srv] || '').replace(/\[[^\]]*\]/g, '').trim()); };
    new MutationObserver(() => { if (!tab.hidden) { msg.textContent = ''; draw(); } }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    draw();
  };

  G.techPage = { read, isPage: t => size(read(t).t) >= 3, ask, page, fill };
})();
