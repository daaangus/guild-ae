// The Attack planner's front page: every attack on the picked server in one place, as a list by stage or as a timeline.
// It only shows and sorts. The plans live in the Events tool (AEPLANS), and what an attack faces comes from its own page (AEPP_PAGE.facts).
// build/attack-list.js puts this in the tools.
(() => {
  const G = window.GUILD, KEY = 'ae-attack-view', HOT = 36e5, HOUR = 36e5, $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
  const cd = ms => { if (ms < 0) return 'Done'; const s = Math.floor(ms / 1e3), z = n => String(n).padStart(2, '0'); return Math.floor(s / 3600) + ':' + z(Math.floor(s % 3600 / 60)) + ':' + z(s % 60); };
  const noon = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); return d.getTime(); };
  const day = t => { const n = Math.round((noon(t) - noon(Date.now())) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : new Date(t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }); };
  const time = (t, secs = true) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...(secs ? { second: '2-digit' } : {}) });
  const view = () => { try { return localStorage.getItem(KEY) === 'time' ? 'time' : 'list'; } catch (e) { return 'list'; } };
  let drawn = '', facts = new Map();

  // what the attack's own page works out: the real landing once the fleets are on their way, and the threats. Kept for a moment, because the list redraws often.
  function look(q) {
    const k = q.srv + '|' + q.id, sig = JSON.stringify([q.target, q.land, q.rows, q.incoming, window.AEPP_PAGE && AEPP_PAGE.stealth(q.srv), window.AEPP_PAGE && AEPP_PAGE.drive(q.srv)]), had = facts.get(k);
    if (had && had.sig === sig && Date.now() - had.at < 15e3) return had.f;
    let f = null; try { f = q.target && window.AEPP_PAGE ? AEPP_PAGE.facts(q.srv, q.id) : null; } catch (e) { console.error(e); }
    facts.set(k, { sig, at: Date.now(), f }); return f;
  }
  const stealth = srv => { const v = window.AEPP_PAGE ? AEPP_PAGE.stealth(srv) : ''; return v != null && v !== ''; };
  const word = v => String(v || '').trim().toLowerCase();
  // 'todo' can't launch yet and shows under Not active. 'done' has landed: it stays saved and leaves the page.
  function stage(q, now) {
    const f = look(q) || {}, inc = q.incoming || [], sent = r => inc.some(i => r.fleet ? word(i.fleet) === word(r.fleet) : r.from && word(i.from) === word(r.from));
    const main = q.rows.filter(r => r.role !== 'rec'), rec = q.rows.filter(r => r.role === 'rec'), land = f.land || q.land || 0, last = rec.some(r => r.launch) ? Math.max(land, q.landRec || 0) : land;
    const next = q.rows.filter(r => r.launch > now && !sent(r)).sort((a, b) => a.launch - b.launch)[0], blank = q.rows.filter(r => !(r.d > 0) && !sent(r)).length;
    const set = inc.length || q.rows.some(r => r.launch);
    const is = !q.active ? 'off' : !q.target || !set || !land ? 'todo' : last <= now ? 'done' : next ? 'next' : 'way';
    const late = (is === 'next' || is === 'way') && q.rows.some(r => r.launch && r.launch <= now && !sent(r));
    return { q, is, late, land, last, next, blank, main, rec, inc, sent: inc.length > 0, threats: f.lead == null ? null : f.threats };
  }
  const todo = a => !a.q.target ? 'No target yet' : a.blank || !a.q.rows.length ? a.q.rows.some(r => r.from) ? 'Needs a travel time' : 'Needs a fleet' : 'No landing time yet';
  const fleets = a => { const n = Math.max(a.main.length, a.inc.length); return n ? many(n, 'fleet') + (a.rec.length ? ' + recyclers' : '') : a.rec.length ? 'Recyclers only' : 'No fleets yet'; };
  // the same colors as on Events: red when a launch has passed and its fleet isn't on the Fleets page, yellow when one is within the hour
  const tone = a => a.late ? ' late' : a.next && a.next.launch - Date.now() <= HOT ? ' due' : '';
  const count = t => `<span class="at-cd" data-end="${t}"></span>`;

  function row(a, place) {
    const { q } = a, id = esc(q.id), open = a.is === 'todo' ? 'edit' : 'look';
    const first = a.is === 'next' ? [`Launch ${esc(time(a.next.launch))}`, `${esc(day(a.next.launch))}, in ${count(a.next.launch)}`]
      : a.is === 'way' ? [a.sent ? 'On its way' : 'Launch times passed', a.sent ? 'seen on your Fleets page' : 'not seen on your Fleets page yet']
      : a.is === 'todo' ? [esc(todo(a)), ''] : ['Left out of Events', ''];
    const second = a.is === 'next' || a.is === 'way' ? a.land > Date.now() ? [`Lands ${esc(time(a.land))}`, `${esc(day(a.land))}, in ${count(a.land)}`] : [`Landed ${esc(time(a.land))}`, 'recyclers still to land'] : ['', ''];
    const live = a.is === 'next' || a.is === 'way';
    const third = [esc(fleets(a)), live && a.blank ? `<span class="at-warn">${many(a.blank, 'fleet')} without a travel time</span>` : live ? a.threats == null ? (stealth(q.srv) ? 'threats show once its size is known' : 'threats need your Stealth level') : a.threats ? `<span class="at-bad">${many(a.threats, 'threat')}</span>` : 'no threats seen' : ''];
    const cell = c => c[0] ? `<div><b>${c[0]}</b>${c[1] ? `<small>${c[1]}</small>` : ''}</div>` : '<div></div>';
    return `<div class="at-row ${a.is}${tone(a)}" data-act="${open}" data-p="${id}"><div class="at-n"><button type="button" data-act="${open}" data-p="${id}">${esc(q.name)}</button><small>${esc(q.type === 'ninja' ? 'Ninja' : 'Invasion')}${q.target ? ' · ' + esc(place(q.target)) : ''}</small></div>
<div class="at-f">${cell(first)}${cell(second)}${cell(third)}</div>
<div class="at-b"><label class="on"><input type="checkbox" data-on="${id}"${q.active ? ' checked' : ''} aria-label="${esc(q.name)} is active"> Active</label><button type="button" data-act="edit" data-p="${id}" aria-label="Edit ${esc(q.name)}">Edit</button><button type="button" data-act="del-plan" data-p="${id}" aria-label="Delete ${esc(q.name)}">Delete</button></div></div>`;
  }
  const group = (title, l, place) => l.length ? `<h3>${title} <span>(${l.length})</span></h3>${l.map(a => row(a, place)).join('')}` : '';

  // marks on whole hours of the viewer's clock, at most five steps apart
  function ticks(from, to) {
    const span = (to - from) / HOUR, step = [1, 2, 3, 6, 12, 24, 48, 96, 168].find(s => span / s <= 5) || Math.ceil(span / 120) * 24, out = [];
    for (let i = 0; i < 400; i++) { const d = new Date(from); d.setHours(i * step, 0, 0, 0); const t = d.getTime(); if (t > to) break; if (t > from) out.push([t, d.getHours() ? d.toLocaleTimeString([], { hour: 'numeric' }) : d.toLocaleDateString([], { weekday: 'short' }) + ' ' + d.getDate()]); }
    return out;
  }
  function chart(l, now) {
    if (!l.length) return '<p class="note">No launch or landing coming up.</p>';
    const from = now - now % 6e4, to = from + Math.max(6 * HOUR, (Math.max(...l.map(a => a.last)) - from) * 1.06), at = t => (Math.min(1, Math.max(0, (t - from) / (to - from))) * 100).toFixed(2) + '%', marks = ticks(from, to);
    const lines = marks.map(([t]) => `<i style="left:${at(t)}"></i>`).join('');
    return `<div class="at-tl"><div class="at-t at-ax" aria-hidden="true"><div></div><div><span style="left:0">Now</span>${marks.filter(([t]) => (t - from) / (to - from) > .09 && (t - from) / (to - from) < .95).map(([t, s]) => `<span style="left:${at(t)}">${esc(s)}</span>`).join('')}</div></div>
${l.map(a => { const go = a.q.rows.filter(r => r.launch).map(r => r.launch), start = Math.min(...(go.length ? go : [now]), a.land); const say = (a.next ? `Launch ${time(a.next.launch, false)}${day(a.next.launch) === day(a.land) ? '' : ' ' + day(a.next.launch)}, lands ` : a.land > now ? 'Lands ' : 'Landed ') + time(a.land, false) + ' ' + day(a.land);
      return `<div class="at-t${tone(a)}" data-act="look" data-p="${esc(a.q.id)}"><div class="at-n"><button type="button" data-act="look" data-p="${esc(a.q.id)}">${esc(a.q.name)}</button><small>${esc(say)}</small></div><div class="at-bar" aria-hidden="true">${lines}<u style="left:${at(start)};right:calc(100% - ${at(Math.max(a.land, now))})"></u>${a.last > a.land ? `<s style="left:${at(a.last)}"></s>` : ''}</div></div>`; }).join('')}
<p class="note at-key"><span class="k1"></span> first launch to landing ${l.some(a => a.last > a.land) ? '<span class="k2"></span> recyclers land' : ''}</p></div>`;
  }

  // the top of an opened attack, the same on its two pages: the editor, and its own page with the threats and the summary
  const two = (q, page) => `<div class="at-sw" role="group" aria-label="Show">${[['edit', 'Attack details', !page], ['look', 'Threats and summary', page]].map(([a, n, on]) => `<button type="button" data-act="${a}" data-p="${esc(q.id)}" aria-pressed="${on}">${n}</button>`).join('')}</div>`;
  const bar = (q, page) => `<button type="button" data-act="all">‹ All attacks</button>${q ? two(q, page) : ''}${page || !q ? '' : `<span class="at-sp"></span><label class="on"><input type="checkbox" data-on="${esc(q.id)}"${q.active ? ' checked' : ''}> Active</label><button type="button" data-act="del-plan" data-p="${esc(q.id)}">Delete</button>`}`;
  const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };

  // Draws the front page, or the bar above the attack being edited. Returns when it next has to change by itself.
  function draw(srv, sel, place) {
    const now = Date.now(), all = window.AEPLANS ? AEPLANS.list().filter(q => q.srv === srv) : [], cur = all.find(q => q.id === sel), v = view(), top = $('ev-plBar'), box = $('ev-plAll');
    top.hidden = !cur; box.hidden = !!cur; if (cur) put(top, bar(cur));
    if (cur || $('ev-planv').hidden) return Infinity;
    const L = all.map(q => stage(q, now)), of = (s, by) => L.filter(a => a.is === s).sort(by), next = of('next', (a, b) => a.next.launch - b.next.launch), way = of('way', (a, b) => a.last - b.last), rest = group('Not active', [...of('todo'), ...of('off')], place);
    $('ev-plH').textContent = 'Attacks on ' + srv;
    for (const b of $('ev-plSw').children) b.setAttribute('aria-pressed', String(b.dataset.av === v));
    const html = !L.some(a => a.is !== 'done') ? `<p class="note">No attacks ${L.length ? 'coming up' : 'yet'} on ${esc(srv)}.</p>` : (v === 'time' ? chart([...way, ...next].sort((a, b) => (a.next ? a.next.launch : 0) - (b.next ? b.next.launch : 0) || a.last - b.last), now) : group('On the way', way, place) + group('Launching next', next, place)) + rest;
    if (html !== drawn || !$('ev-plList').firstChild) { drawn = html; $('ev-plList').innerHTML = html; }
    for (const e of $('ev-plList').querySelectorAll('[data-end]')) e.textContent = cd(+e.dataset.end - now);
    return Math.min(Infinity, ...L.filter(a => a.is === 'next' || a.is === 'way').flatMap(a => [a.next && a.next.launch, a.next && a.next.launch - HOT, a.land, a.last]).filter(t => t > now));
  }

  // the way back from an attack's own page, which has no tabs to other attacks
  function back(tab) {
    const d = document.createElement('div'); d.id = 'ev-back'; d.className = 'at-bar0'; d.innerHTML = bar(null, true); tab.prepend(d);
    d.addEventListener('click', e => { const b = e.target.closest('button'), a = b && b.dataset.act, q = at; if (a === 'all' || a === 'edit') AEMODE.go(AEMODE.byId('plan')); if (a === 'edit' && q) AEPLANS.edit(q.srv, q.id); });
  }
  let at = null;
  function top(srv, id) { at = (window.AEPLANS ? AEPLANS.list() : []).find(q => q.srv === srv && q.id === id) || null; put($('ev-back'), bar(at, true)); }
  document.addEventListener('DOMContentLoaded', () => {
    $('ev-plSw').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; try { localStorage.setItem(KEY, b.dataset.av); } catch (x) { /* storage full */ } AEPLANS.redraw(); });
  });
  G.attacks = { draw, back, top };
})();
