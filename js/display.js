// The member's own display settings on the Settings page: the time zone (applied by js/zone.js) and the ages at which colors change.
(() => {
  const G = window.GUILD, H = 36e5, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  // green until the first number, yellow until the second, then red
  const KINDS = {
    fleets: { n: 'Fleets', where: 'Galaxy circles on Home, and the Target finder', unit: 'hours', ms: H, ok: 6, mid: 24, max: 8760 },
    bases: { n: 'Bases', where: 'Galaxy circles on Home, and the Target finder', unit: 'days', ms: 24 * H, ok: 7, mid: 14, max: 365 },
    uploads: { n: 'Player levels and your tech', where: 'Last uploads on Home', unit: 'days', ms: 24 * H, ok: 7, mid: 14, max: 365 },
  };
  const good = (k, ok, mid) => ok > 0 && mid > ok && mid <= KINDS[k].max;
  // the limits in use, in the kind's own unit
  G.colorAges = k => { const a = ((G.display() || {}).ages || {})[k] || {}, d = KINDS[k]; return good(k, +a.ok, +a.mid) ? { ok: +a.ok, mid: +a.mid } : { ok: d.ok, mid: d.mid }; };
  G.colorTone = (k, ms) => { if (ms == null) return 'no'; const a = G.colorAges(k), u = KINDS[k].ms; return ms < a.ok * u ? 'ok' : ms < a.mid * u ? 'mid' : 'old'; };

  // ---- finding a zone by city, country, name or offset
  const MORE = {
    'America/New_York': 'Eastern ET EST EDT USA Boston Washington Atlanta Miami Philadelphia Ohio Florida', 'America/Chicago': 'Central CT CST CDT USA Texas Dallas Houston Austin Minneapolis', 'America/Denver': 'Mountain MT MST MDT USA Colorado Utah',
    'America/Phoenix': 'Arizona USA MST', 'America/Los_Angeles': 'Pacific PT PST PDT USA California Seattle San Francisco San Diego Las Vegas Portland', 'America/Anchorage': 'Alaska USA', 'Pacific/Honolulu': 'Hawaii USA', 'America/Toronto': 'Eastern Canada Ottawa Montreal', 'America/Vancouver': 'Pacific Canada',
    'America/Edmonton': 'Mountain Canada Calgary', 'America/Winnipeg': 'Central Canada', 'America/Halifax': 'Atlantic Canada', 'America/Mexico_City': 'Mexico', 'America/Sao_Paulo': 'Brazil Rio', 'America/Bogota': 'Colombia', 'America/Lima': 'Peru', 'America/Santiago': 'Chile',
    'Europe/London': 'UK Britain England Scotland Wales GMT BST', 'Europe/Dublin': 'Ireland', 'Europe/Lisbon': 'Portugal', 'Europe/Paris': 'France CET CEST', 'Europe/Berlin': 'Germany Munich Hamburg Frankfurt CET CEST', 'Europe/Madrid': 'Spain Barcelona CET', 'Europe/Rome': 'Italy Milan CET', 'Europe/Amsterdam': 'Netherlands Holland CET',
    'Europe/Brussels': 'Belgium', 'Europe/Zurich': 'Switzerland', 'Europe/Vienna': 'Austria', 'Europe/Warsaw': 'Poland', 'Europe/Prague': 'Czech', 'Europe/Budapest': 'Hungary', 'Europe/Stockholm': 'Sweden', 'Europe/Oslo': 'Norway', 'Europe/Copenhagen': 'Denmark', 'Europe/Helsinki': 'Finland EET', 'Europe/Athens': 'Greece EET', 'Europe/Bucharest': 'Romania EET',
    'Europe/Istanbul': 'Turkey', 'Europe/Moscow': 'Russia MSK', 'Africa/Cairo': 'Egypt', 'Africa/Johannesburg': 'South Africa', 'Africa/Lagos': 'Nigeria', 'Africa/Nairobi': 'Kenya', 'Asia/Dubai': 'UAE Emirates', 'Asia/Jerusalem': 'Israel Tel Aviv', 'Asia/Karachi': 'Pakistan', 'Asia/Kolkata': 'India IST Mumbai Delhi Bangalore Calcutta', 'Asia/Calcutta': 'India IST Mumbai Delhi Bangalore Kolkata',
    'Asia/Dhaka': 'Bangladesh', 'Asia/Bangkok': 'Thailand', 'Asia/Jakarta': 'Indonesia', 'Asia/Ho_Chi_Minh': 'Vietnam Saigon Hanoi', 'Asia/Saigon': 'Vietnam Ho Chi Minh Hanoi', 'Asia/Shanghai': 'China Beijing', 'Asia/Hong_Kong': 'HKT', 'Asia/Taipei': 'Taiwan', 'Asia/Manila': 'Philippines', 'Asia/Kuala_Lumpur': 'Malaysia', 'Asia/Tokyo': 'Japan JST', 'Asia/Seoul': 'Korea KST',
    'Australia/Sydney': 'AEST AEDT Canberra', 'Australia/Melbourne': 'AEST AEDT', 'Australia/Brisbane': 'AEST Queensland', 'Australia/Adelaide': 'ACST', 'Australia/Perth': 'AWST', 'Pacific/Auckland': 'New Zealand NZST NZDT Wellington', UTC: 'GMT universal',
  };
  const city = z => z.split('/').slice(1).reverse().join(', ').replace(/_/g, ' ') || z, plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const part = (z, style) => (new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: style }).formatToParts(new Date()).find(p => p.type === 'timeZoneName') || {}).value || '';
  const label = z => { const s = part(z, 'short'); return city(z) + (s && s !== city(z) ? ' (' + s + ')' : ''); };
  const clock = z => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: z });
  let list = null;
  const zones = () => {
    if (list) return list; let l; try { l = Intl.supportedValuesOf('timeZone'); } catch (e) { l = Object.keys(MORE).filter(G.goodZone); }
    return list = [...new Set([...l.filter(z => !/^Etc\//.test(z)), 'UTC', G.deviceZone])].map(z => {
      let long = '', off = 0; try { long = part(z, 'long'); off = G.zoneAhead(z)(Date.now()) / 6e4; } catch (e) { /* found by its city alone */ }
      const a = Math.abs(off), h = Math.floor(a / 60), m = a % 60;
      return { z, city: plain(city(z)), words: plain([z.replace(/[_/]/g, ' '), MORE[z] || '', long].join(' ')), off: (off < 0 ? '-' : '+') + h + (m ? ':' + String(m).padStart(2, '0') : ''), big: !!MORE[z] };
    });
  };
  const find = text => {
    const q = plain(text).replace(/[_/,()]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!q) return [];
    const o = q.match(/^(?:gmt|utc)? ?([+\-\u2212])0?(\d{1,2})(?::?(\d{2}))?$/), off = o && (o[1] === '+' ? '+' : '-') + +o[2] + (+o[3] ? ':' + o[3] : '');
    const score = x => {
      if (o) return x.off === off || (off === '-0' && x.off === '+0') ? 1 : 0;
      if (x.city === q || x.z.toLowerCase() === q) return 5; if (x.city.startsWith(q)) return 4;
      const w = ' ' + x.words; return w.includes(' ' + q + ' ') || w.endsWith(' ' + q) ? 3 : q.split(' ').every(k => w.includes(' ' + k)) ? 2 : 0;
    };
    return zones().map(x => [score(x) + (x.big ? .5 : 0), x]).filter(r => r[0] >= 1).sort((a, b) => b[0] - a[0] || (a[1].city < b[1].city ? -1 : 1)).map(r => r[1].z);
  };
  G.zoneLabel = label; G.findZones = find;

  const card = (title, text) => { const f = el('form', '', { className: 'mt-card', noValidate: true }), said = el('p', '', { className: 'mt-ok' }); said.setAttribute('role', 'status'); f.append(el('h3', title), el('p', text)); return { f, said, say: (t, bad) => { said.classList.toggle('bad', !!bad); said.textContent = t; } }; };
  // save(zone) stores it ('' for the device's own) and reloads the page, because the open tools hold times already written out
  G.zoneCard = save => {
    const now = G.zone, dev = G.deviceZone, { f, said, say } = card('Time zone', now ? 'You chose ' + label(now) + '. This device is in ' + label(dev) + '.' : 'Automatic: this device\u2019s zone, ' + label(dev) + '.');
    const i = el('input', '', { type: 'text', id: 'mt-zone', maxLength: 60, autocomplete: 'off', spellcheck: false, placeholder: 'City, country or GMT+2' }), hits = el('div', '', { className: 'mt-hits' }), row = el('div', '', { className: 'mt-row' });
    let busy = false;
    const go = async (z, b) => {
      if (busy) return; busy = true; for (const x of f.querySelectorAll('button,input')) x.disabled = true; say('Saving\u2026');
      try { await save(z); } catch (e) { console.error(e); busy = false; for (const x of f.querySelectorAll('button,input')) x.disabled = false; say('Your time zone didn\u2019t reach the guild database. Check your connection and try again.', true); b.focus(); }
    };
    const show = () => {
      const l = find(i.value); say(i.value.trim() && !l.length ? 'No zone found. Try a big city nearby, or an offset like GMT+2.' : '');
      hits.replaceChildren(...l.slice(0, 6).map(z => { const b = el('button', '', { type: 'button' }); b.dataset.z = z; b.append(el('span', label(z)), el('b', clock(z))); b.onclick = () => go(z, b); return b; }));
      if (l.length > 6) hits.append(el('small', 'and ' + (l.length - 6) + ' more. Keep typing to narrow it down.'));
    };
    i.setAttribute('autocapitalize', 'off'); i.oninput = show; row.append(i);
    f.onsubmit = e => { e.preventDefault(); const b = hits.querySelector('button'); if (b) b.focus(); else show(); };
    f.append(el('label', 'Find another zone, then press it to use it everywhere', { htmlFor: 'mt-zone' }), row, hits);
    if (now) { const b = el('button', 'Go back to automatic', { type: 'button', id: 'mt-auto' }); b.onclick = () => go('', b); f.append(b); }
    f.append(said); f.say = say; return f;
  };

  // draft: numbers typed and not saved yet, by the id of their box
  G.colorCard = (draft, redraw) => {
    const { f, said, say } = card('When colors change', 'Data starts green, turns yellow, then red as it gets older.'), box = {}, go = el('button', 'Save colors', { type: 'submit', className: 'go' }), row = el('div', '', { className: 'mt-row' });
    const sync = () => { go.disabled = !Object.keys(draft).length; };
    for (const [k, d] of Object.entries(KINDS)) {
      const now = G.colorAges(k), s = el('fieldset', '', { className: 'mt-ages' }); s.append(el('legend', d.n), el('small', d.where)); const line = el('div', '');
      for (const [c, w] of [['ok', 'Yellow after'], ['mid', 'Red after']]) {
        const id = 'mt-' + k + '-' + c, l = el('label', '', { htmlFor: id }), i = box[id] = el('input', '', { type: 'text', inputMode: 'decimal', id, maxLength: 6, autocomplete: 'off', value: id in draft ? draft[id] : String(now[c]) });
        l.append(el('i', '', { className: 'mt-dot ' + (c === 'ok' ? 'mid' : 'old') }), w); i.setAttribute('aria-label', d.n + ': ' + w.toLowerCase() + ', in ' + d.unit);
        i.oninput = () => { if (i.value.trim() === String(now[c])) delete draft[id]; else draft[id] = i.value; sync(); }; i.onfocus = () => i.select();
        const g = el('span', '', { className: 'mt-age' }); g.append(l, i, el('span', d.unit)); line.append(g);
      }
      s.append(line); f.append(s);
    }
    const num = t => /^\d+([.,]\d+)?$/.test(t.trim()) ? +t.trim().replace(',', '.') : NaN;
    const store = async (ages, text) => {
      for (const k in draft) delete draft[k];
      const w = G.setDisplay({ ages }), next = redraw(); next.say(text); document.dispatchEvent(new Event('ae-data')); if (window.AETF && AETF.render) AETF.render();
      try { await w; } catch (e) { console.error(e); next.say(e.refused ? 'The guild database didn\u2019t accept that. Refresh the page and try again.' : 'Not saved to the guild database yet. It keeps trying.', true); }
    };
    f.onsubmit = e => {
      e.preventDefault(); if (go.disabled) return; const ages = {}, no = []; let first = null;
      for (const [k, d] of Object.entries(KINDS)) {
        const a = box['mt-' + k + '-ok'], b = box['mt-' + k + '-mid'], ok = num(a.value), mid = num(b.value), badA = !(ok > 0), badB = !(mid > 0) || mid > d.max || (!badA && mid <= ok);
        for (const [i, bad] of [[a, badA], [b, badB]]) { i.classList.toggle('bad', bad); i.setAttribute('aria-invalid', bad); if (bad) first = first || i; }
        if (badA || !(mid > 0)) no.push(d.n + ': type a number of ' + d.unit + ' above 0.'); else if (mid > d.max) no.push(d.n + ': red can be ' + d.max + ' ' + d.unit + ' at most.'); else if (badB) no.push(d.n + ': red has to come after yellow.');
        ages[k] = { ok, mid };
      }
      if (no.length) { say(no.join(' '), true); first.focus(); return; }
      store(ages, 'Your colors are saved.');
    };
    row.append(go);
    if (Object.entries(KINDS).some(([k, d]) => { const a = G.colorAges(k); return a.ok !== d.ok || a.mid !== d.mid; })) { const b = el('button', 'Use the standard ages', { type: 'button', id: 'mt-std' }); b.onclick = () => store(null, 'The standard ages are back.'); row.append(b); }
    sync(); f.append(row, said); f.say = say; return f;
  };
})();
