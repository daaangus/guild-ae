// Alerts: a push notification for every timer on Events, also when the page is closed. This file has the card on the Settings page and
// hands the list of coming timers to the database, which calls the sender (db/guild-alerts.js). sw.js shows what arrives.
(() => {
  const G = window.GUILD, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  // Everything is on until the member turns it off. Each device still has to be allowed once, with a tap: askHere() offers that on every page.
  // the categories, and how many minutes before the end each one goes out unless the member changes it. A category can have up to MOST times, kept longest first.
  const CATS = [['res', 'Research', 1], ['prod', 'Production', 1, 'When a base runs out of it'], ['con', 'Construction', 1], ['land', 'Fleet landings', 1], ['launch', 'Fleet launches', 5, 'From your attack plans'], ['own', 'Other timers', 1, 'Your own, and recyclers done']], MOST = 5;
  const tidy = l => [...new Set(l)].filter(n => Number.isInteger(n) && n >= 0 && n <= 1440).sort((a, b) => b - a).slice(0, MOST);
  const prefs = () => { const v = G.alertPrefs(), c = v.cats || {}; return { on: v.on !== false, cats: Object.fromEntries(CATS.map(([k, , lead]) => { const x = c[k] || {}, l = Array.isArray(x.leads) ? tidy(x.leads) : []; return [k, { on: x.on !== false, leads: l.length ? l : [lead] }]; })) }; };
  // which category a line on Events belongs to
  const catOf = e => e.launch ? 'launch' : e.type === 'atk' ? 'land' : e.type === 'fleet' ? (String(e.id).startsWith('d|') ? 'own' : 'land') : ['res', 'prod', 'con'].includes(e.type) ? e.type : 'own';

  // ---- the wording. A phone shows only the title, with the time sw.js puts in front, and adds a line with the page's name: two lines in all.
  // A computer also gets the details, on one line. Names too long for a title of WIDE characters are cut, the longest first, but never coordinates.
  const WIDE = 27, LOC = /^[A-Z]\d{2}(:\d{2}){3}$/;
  const fit = (say, ...names) => {
    const size = names.map(n => LOC.test(n) ? 0 : n.length), now = () => say(...names.map((n, i) => size[i] && size[i] < n.length ? n.slice(0, size[i] - 1).trimEnd() + '\u2026' : n));
    if (now().length > WIDE && names.some(n => LOC.test(n))) { const long = say; say = (...l) => long(...l).replace(/ (at|to) (?=[A-Z]\d{2}(:\d{2}){3}$)/, (t, w) => w === 'to' ? ': ' : ' '); }
    for (let big; now().length > WIDE && (big = Math.max(...size)) > 4;) size[size.indexOf(big)]--;
    return now();
  };
  // a place as Events writes it, "Name (C10:22:33:10)", without the coordinates when it has a name
  const spot = t => String(t || '').replace(/^(.+) \([A-Z]\d{2}(:\d{2}){3}\)$/, '$1');
  // [title, details] for a line on Events. What it is about comes from its id and title; a title that reads differently is used as it is.
  const brief = e => {
    const t = String(e.title), sub = String(e.sub || ''), id = String(e.id).split('|'), kind = id[0], end = ' at ' + id[2]; let m;
    if (kind === 'q' && t.endsWith(end)) return [fit((a, b) => a + ' at ' + b, t.slice(0, -end.length), id[2]), (sub.match(/\d+ more queued|nothing queued/) || [''])[0]];
    if (kind === 'pg') { const l = id.slice(1).join('|').split(','); return ['Production ends at ' + l.length + ' bases', l.join(', ')]; }
    if (kind === 'f' && (m = t.match(/^(.+) lands at (.+)$/))) { const from = sub.match(/^From (.+?) · size ([^ ]+)/); return [fit((a, b) => a + ' lands at ' + b, m[1], spot(m[2])), from ? 'size ' + from[2] + ' from ' + spot(from[1]) : '']; }
    if (kind === 'd' && (m = t.match(/^Move recyclers off (.+ \([A-Z]\d{2}(?::\d{2}){3}\)|[A-Z]\d{2}(?::\d{2}){3})/))) return [fit(a => 'Recyclers done at ' + a, spot(m[1])), (sub.match(/^\S+ debris/) || [''])[0]];
    if (kind === 'l' && (m = t.match(/^(?:.*: )?Launch (.+?)(?: from (.+))? to (.+)$/))) return [fit((a, b) => 'Launch ' + a + ' to ' + b, m[1] === 'recyclers' && spot(m[3]).length > 7 ? 'RC' : m[1], spot(m[3])), m[2] ? 'from ' + spot(m[2]) : ''];
    if ((kind === 'a' || kind === 'r') && (m = t.match(/(Attack lands|Recyclers land) at (.+)$/))) return [fit(a => m[1] + ' at ' + a, spot(m[2])), (sub.match(/\d+ fleets?/) || [''])[0]];
    return [fit(a => a, t), ''];
  };

  // ---- the list. The Events tool calls alertsFrom each time it draws or saves, with every timer that isn't dismissed.
  let last = null, sent = '', wait = 0, tried = 0, any = null; // any: whether some device of the member gets alerts, once known. Without one the list stays here.
  const list = () => {
    const p = prefs(), now = Date.now(); if (!p.on || !last) return [];
    // One alert per time, each with its own id. A time that passed is left out, or the database would send it at the end instead; the shortest one may do that.
    // One that passed just now stays, because it can still be waiting for the sender, which comes by every minute.
    return last.filter(e => e.end > now && p.cats[catOf(e)].on).map(e => [e, brief(e)]).flatMap(([e, b]) => p.cats[catOf(e)].leads.filter((n, i, l) => i === l.length - 1 || e.end - n * 6e4 > now - 9e4)
      .map(lead => ({ id: (e.server + '|' + e.id).slice(0, 190) + '|' + lead, title: b[0], body: [G.servers.length > 1 ? e.server : '', b[1]].filter(Boolean).join(' · ').slice(0, 280), at: Math.round(e.end), lead, ...(G.zone ? { zone: G.zone } : {}) })))
      .sort((a, b) => (a.at - a.lead * 6e4) - (b.at - b.lead * 6e4)).slice(0, 300);
  };
  // Compared without the alerts whose time came meanwhile, so a page left open on another device sends nothing until something is changed there.
  const mark = (l, now) => JSON.stringify(l.filter(x => x.at - x.lead * 6e4 > now));
  async function push() {
    clearTimeout(wait); const now = Date.now(), l = list(), m = mark(l, now); if (any === false && l.length) return; if (sent && mark(JSON.parse(sent), now) === m) return; const was = sent; sent = JSON.stringify(l);
    try { await G.push.save(l); tried = 0; } catch (e) { sent = was; if (++tried < 10) wait = setTimeout(() => push().catch(() => {}), 30000); throw e; }
  }
  G.alertsFrom = l => { last = l; if (!prefs().on) return; clearTimeout(wait); wait = setTimeout(() => push().catch(e => console.error(e)), 1500); };

  // ---- this device
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const label = () => {
    const d = /iPhone/.test(ua) ? 'iPhone' : ios ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'device';
    if (ios) return d; const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'; return b + ' on ' + d;
  };
  const HERE = 'guild-alerts-here', LATER = 'guild-alerts-later', bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const oops = m => Object.assign(new Error(m), { say: m });
  const phone = G.phone || {
    // why alerts can't be turned on here, or ''
    no() {
      if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return Notification.permission === 'denied' ? 'Notifications from this page are blocked on this device. Allow them in your ' + (ios ? 'iPhone or iPad settings, under Notifications' : 'browser\u2019s settings for this page') + ', then open this page again.' : '';
      return ios && !app ? 'To get alerts on an iPhone or iPad, add this page to your Home Screen first: tap Share, then Add to Home Screen. Open it from there, sign in, and turn alerts on here.' : ios ? 'Alerts need iOS 16.4 or newer. Update this device, then come back.' : 'This browser can\u2019t show alerts. Try Chrome, Edge, Firefox or Safari, and not a private window.';
    },
    async sub() { if (!('serviceWorker' in navigator)) return null; const r = await navigator.serviceWorker.getRegistration(); return r && r.pushManager ? r.pushManager.getSubscription() : null; },
    // asking has to come first, straight from the tap, or the browser won't show its question
    async on() {
      const say = await Notification.requestPermission(); if (say !== 'granted') throw oops(say === 'denied' ? phone.no() : 'Alerts stay off, because notifications weren\u2019t allowed. Try again and choose Allow.');
      const key = await G.push.key(); if (!key) throw oops('Alerts aren\u2019t set up for the guild yet. Tell the page owner.');
      await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const r = await navigator.serviceWorker.ready, old = await r.pushManager.getSubscription(); if (old) await old.unsubscribe();
      return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    },
  };
  const join = async () => { const s = await phone.on(), j = s.toJSON(); await G.push.add({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, label: label() }); localStorage.setItem(HERE, j.endpoint); any = true; };
  const part = async () => { const s = await phone.sub(); localStorage.removeItem(HERE); localStorage.setItem(LATER, '1'); if (s) await s.unsubscribe(); };
  // A browser can change its address: tell the database. One that was removed from another device goes quiet here too.
  const check = async () => {
    const s = await phone.sub(), had = localStorage.getItem(HERE), all = await G.push.devices(); any = all.length > 0; if (!s && !had) return all;
    const here = s && s.endpoint;
    if (here && all.some(d => d.endpoint === here)) { if (had !== here) localStorage.setItem(HERE, here); return all; }
    if (had && here !== had && !phone.no() && (!('Notification' in window) || Notification.permission === 'granted')) { await join(); return G.push.devices(); }
    await part(); return all;
  };

  // ---- the card
  const tab = document.getElementById('tab-me'), box = document.getElementById('mt-alerts'); let devices = null, here = '', busy = false, said = ['', false], run = 0, next = ''; // next: what gets the focus when the card is drawn again
  const say = (t, bad) => { said = [t, !!bad]; const p = box.querySelector('[role=status]'); if (p) { p.textContent = t; p.classList.toggle('bad', !!bad); } };
  const why = e => e.say || (e.refused ? 'The guild database didn\u2019t accept that: ' + e.message : 'That didn\u2019t work. Check your connection and try again.');
  // one thing at a time; the card is drawn again after it
  const act = async (f, doing = '') => { if (busy) return; busy = true; say(doing); for (const b of box.querySelectorAll('button,input')) b.disabled = true; let t = '', bad = false; try { t = await f() || ''; } catch (e) { console.error(e); t = why(e); bad = true; } busy = false; await load(); say(t, bad); };
  const save = async p => { await G.setAlertPrefs(p); await push(); };
  const tick = (id, on, text, more, big) => { const l = el('label', '', { className: 'al-t' + (big ? ' big' : ''), htmlFor: id }), i = el('input', '', { type: 'checkbox', id, checked: on }), s = el('span', text); if (more) s.append(el('small', more)); l.append(i, s); return [l, i]; };
  const when = l => { const a = l.filter(n => n).map(String), s = a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; return (a.length ? s + (s === '1' ? ' minute' : ' minutes') + ' before' : '') + (a.length < l.length ? (a.length ? ', and ' : '') + 'when the time is up' : '') + '.'; };
  function draw() {
    const p = prefs(), no = phone.no(), mine = devices && devices.find(d => d.endpoint === here), c = el('section', '', { className: 'mt-card' }), focus = next || (box.contains(document.activeElement) && document.activeElement.id); next = '';
    c.append(el('h3', 'Notifications'), el('p', 'A notification for every timer on Events before it runs out, even when this page is closed. It can come up to a minute late, and only you get yours.'));
    const [main, sw] = tick('al-on', p.on, 'Send me alerts', !p.on ? 'Off on every device' : devices && !devices.length ? 'On, but no device gets them yet' : 'On for all your devices listed below', true);
    // turning alerts on also adds this device, so one tap is enough
    sw.onchange = () => { const on = sw.checked; act(async () => { if (on && !no && !mine) await join(); await save({ ...p, on }); return !on ? 'Alerts are off.' : no && !(devices || []).length ? 'Alerts are on, but none of your devices gets them yet.' : 'Alerts are on.'; }, on ? 'Turning alerts on\u2026' : 'Turning alerts off\u2026'); };
    c.append(main, el('p', said[0], { className: 'al-said' + (said[1] ? ' bad' : '') })); c.lastChild.setAttribute('role', 'status');
    if (p.on || (devices && devices.length)) {
      const d = el('div', '', { className: 'al-dev' }); d.append(el('h4', 'Devices'));
      if (!devices) d.append(el('p', 'The guild database did not answer. Open this page again to see your devices.'));
      else {
        const ul = el('ul'); for (const x of devices) { const li = el('li'), t = el('span', x.label), b = el('button', 'Remove', { type: 'button', ariaLabel: 'Remove ' + x.label }); if (x === mine) t.append(el('small', 'This device')); b.onclick = () => act(async () => { await G.push.drop(x.id); if (x === mine) await part(); return x.label + ' gets no more alerts.'; }); li.append(t, b); ul.append(li); }
        if (devices.length) d.append(ul); else d.append(el('p', 'No device gets your alerts yet.'));
        const row = el('div', '', { className: 'mt-row' });
        if (!mine && !no) { const b = el('button', 'Add this device', { type: 'button', className: 'go' }); b.onclick = () => act(async () => { await join(); await save({ ...p, on: true }); return 'This device gets your alerts now.'; }, 'Adding this device\u2026'); row.append(b); }
        if (devices.length && p.on) { const b = el('button', 'Send a test', { type: 'button' }); b.onclick = () => act(test, 'Sending\u2026'); row.append(b); }
        if (row.children.length) d.append(row);
      }
      c.append(d);
    }
    if (no && !mine) c.append(el('p', no, { className: 'al-no' }));
    const f = el('fieldset', '', { disabled: !p.on }), t = el('div', '', { className: 'al-cats' }); f.append(el('legend', 'What to alert me about'), t);
    for (const [k, name, , more] of CATS) {
      const x = p.cats[k], r = el('div', '', { className: 'al-row' }), [l, i] = tick('al-' + k, x.on, name, more), n = el('div', '', { className: 'al-min' }), id = v => 'al-m-' + k + '-' + v;
      const keep = (v, text, at) => act(async () => { const q = prefs(); next = at; await save({ ...q, cats: { ...q.cats, [k]: { ...q.cats[k], ...v } } }); return name + text; });
      // what the boxes say now, also one that is still being typed in; nothing when one of them can't be read
      const boxes = () => [...n.querySelectorAll('input')], read = skip => { const l = boxes().filter(m => m !== skip).map(m => m.value.trim()); if (l.every(v => /^\d+$/.test(v) && +v <= 1440)) return l.map(Number); say(name + ': type a number of minutes from 0 to 1440.', true); return null; };
      const times = (v, at) => keep({ leads: tidy(v) }, ': ' + when(tidy(v)), at), hold = b => { b.onmousedown = e => e.preventDefault(); return b; };
      i.onchange = () => keep({ on: i.checked }, ': alerts ' + (i.checked ? 'on.' : 'off.'), i.id);
      for (const lead of x.leads) {
        const s = el('span', '', { className: 'al-one' }), m = el('input', '', { type: 'text', inputMode: 'numeric', maxLength: 4, value: String(lead), id: id(lead), disabled: !x.on, ariaLabel: name + ', minutes before', autocomplete: 'off' }); s.append(m);
        m.onfocus = () => m.select(); m.onkeydown = e => { if (e.key === 'Enter') m.blur(); };
        m.onchange = () => { if (busy) return; const v = read(); if (!v) { m.value = String(lead); return; } if (new Set(v).size < v.length) { say(name + ': you already have an alert at ' + m.value.trim() + '.', true); m.value = String(lead); return; } times(v); };
        if (x.leads.length > 1) { const b = hold(el('button', '\u00d7', { type: 'button', disabled: !x.on, ariaLabel: 'Remove the ' + name + ' alert at ' + lead })); b.onclick = () => { const v = read(m); if (v) times(v, 'al-p-' + k); }; s.append(b); }
        n.append(s);
      }
      if (x.leads.length < MOST) {
        const b = hold(el('button', '+', { type: 'button', className: 'al-plus', id: 'al-p-' + k, disabled: !x.on, ariaLabel: 'Add another ' + name + ' alert', title: 'Add another alert' }));
        b.onclick = () => { const v = read(); if (!v) return; const top = Math.max(...v), STEPS = [1, 5, 10, 15, 30, 60, 120, 240, 480, 720, 1440], add = STEPS.find(s => s > top) || STEPS.find(s => !v.includes(s)); times([...v, add], id(add)); };
        n.append(b);
      }
      n.append(el('span', 'min before')); r.append(l, n); t.append(r);
    }
    c.append(f); box.replaceChildren(c); if (focus && document.getElementById(focus)) document.getElementById(focus).focus({ preventScroll: true });
  }
  async function load() { const mine = ++run; let d = null; try { d = await check(); const s = await phone.sub(); here = s ? s.endpoint : ''; } catch (e) { console.error(e); } if (mine !== run || busy) return; devices = d; draw(); G.holdSetting(); askHere(); }
  // sends one now and waits to hear what became of it
  async function test() {
    await G.push.test();
    for (let i = 0; i < 12; i++) { await new Promise(r => setTimeout(r, 1500)); const r = await G.push.tested(); if (r && r.sent_at) return 'Sent. It should show up in a few seconds.'; if (r && r.problem) throw oops('It didn\u2019t go out: ' + r.problem); }
    throw oops('The sender didn\u2019t answer, so nothing went out. Tell the page owner.');
  }
  // ---- the line under the top bar, until this device gets alerts or the member says not now
  const ask = document.getElementById('al-ask');
  function askHere(t) {
    const no = phone.no(), home = ios && !app, show = t || (G.can('tools') && prefs().on && !localStorage.getItem(LATER) && !localStorage.getItem(HERE) && (!no || home));
    ask.hidden = !show; if (!show) return;
    const b = (text, f, go) => el('button', text, { type: 'button', className: go ? 'go' : '', onclick: f }), bye = b(t ? 'Close' : 'Not now', () => { localStorage.setItem(LATER, '1'); askHere(); }), p = el('p', t || (home ? 'To get a notification before your timers run out, add this page to your Home Screen.' : 'Get a notification on this device before your timers run out?'));
    p.setAttribute('role', 'status');
    const yes = b('Turn on here', async () => { if (busy) return; busy = true; yes.disabled = bye.disabled = true; let say = 'This device gets your alerts now. Settings has a switch for each kind.'; try { await join(); await save({ ...G.alertPrefs(), on: true }); } catch (e) { console.error(e); say = why(e); } busy = false; if (!tab.hidden) await load(); askHere(say); }, true);
    ask.replaceChildren(p, ...(t ? [] : [home ? b('Show me how', () => { location.hash = 'my-settings'; }, true) : yes]), bye);
  }
  const open = () => { if (tab.hidden) return; said = ['', false]; if (!busy) draw(); load(); };
  G.alertsReady = () => {
    new MutationObserver(open).observe(tab, { attributes: true, attributeFilter: ['hidden'] }); open();
    try { navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'events') location.hash = 'events'; }); } catch (e) { /* none in this browser */ }
    if (prefs().on && tab.hidden) check().catch(e => console.error(e)).then(() => askHere());
  };
})();
