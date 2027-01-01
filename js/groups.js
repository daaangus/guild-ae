// The Data Access tab (groups) of the Admin page, for the owner and whoever may manage groups (only those for servers they see themselves): which people see which server. The database checks the same rules.
(() => {
  const el = (tag, text, cls, props) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const btn = (text, cls, onclick) => el('button', text, cls, { type: 'button', onclick });
  const join = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
  const IN = ['officer', 'admin', 'member'], own = () => document.documentElement.classList.contains('owner'), mine = g => own() || g.servers.every(s => window.GUILD.servers.includes(s));

  // the name and servers of a group, for a new one or a change. save(name, servers) gives false when it didn't work
  const form = (g, save, cancel) => {
    const f = el('form', '', 'gr-form', { noValidate: true }), name = el('input', '', '', { type: 'text', maxLength: 40, value: g ? g.name : '', placeholder: 'Such as Altair guild', autocomplete: 'off' }), set = el('fieldset'), msg = el('p', '', 'gr-bad'), acts = el('div', '', 'acts');
    const lab = el('label', 'Group name'); lab.append(name); set.append(el('legend', 'People in this group see'));
    for (const s of own() ? window.GUILD.allServers : window.GUILD.servers) { const l = el('label', '', 'gr-tick'), c = el('input', '', '', { type: 'checkbox', value: s, checked: !!g && g.servers.includes(s) }); l.append(c, s); set.append(l); }
    msg.setAttribute('role', 'alert');
    acts.append(el('button', g ? 'Save' : 'Create group', 'go', { type: 'submit' }), btn('Cancel', '', cancel)); f.append(lab, set, msg, acts);
    f.onsubmit = e => {
      e.preventDefault(); const n = name.value.replace(/\s+/g, ' ').trim(), s = [...set.querySelectorAll('input:checked')].map(c => c.value);
      if (!n) { msg.textContent = 'Give the group a name.'; name.focus(); return; }
      if (!s.length) { msg.textContent = 'Tick at least one server.'; set.querySelector('input').focus(); return; }
      save(n, s);
    };
    setTimeout(() => name.focus()); return f;
  };

  // groups: [{id, name, servers, people}], all: every member, act(fn): runs a change and draws this again
  window.GUILD.groupList = (box, { groups, all, act }) => {
    const G = window.GUILD, people = all.filter(m => IN.includes(m.role)).sort((a, b) => a.name.localeCompare(b.name));
    const run = (f, back) => { box.inert = true; box.dataset.back = back || ''; act(f).then(() => { box.inert = false; }); };
    const inside = (g, m) => g.people.includes(m.user_id), free = people.filter(m => !groups.some(g => inside(g, m)));
    box.classList.add('members', 'groups');
    const top = el('p', 'A group decides which server someone sees, and their category decides what they can do there. ' + (own() ? 'You always see everything.' : 'You can change groups for ' + join(G.servers) + ' only.'), 'gr-top'), parts = [top];

    // people in no group see nothing, so they come first
    if (free.length) {
      const s = el('section', '', 'gr-free'); s.append(el('h2', 'No group yet (' + free.length + ')'), el('p', 'They see no guild data until you add them to a group.'));
      for (const m of free) {
        const row = el('div', '', 'row'), acts = el('div', '', 'acts'); row.append(el('div', m.name, 'who'), acts);
        for (const g of groups.filter(mine)) acts.append(btn('Add to ' + g.name, '', () => run(() => G.setGroup(g.id, m.user_id, true), 'free')));
        s.append(row);
      }
      parts.push(s);
    }

    for (const g of groups) {
      const s = el('section', '', 'gr-card'), head = el('div', '', 'gr-head'), title = el('div', '', 'who'), acts = el('div', '', 'acts'), h = el('h2', g.name); h.tabIndex = -1; h.dataset.g = g.id;
      const list = people.filter(m => inside(g, m)), rest = people.filter(m => !inside(g, m));
      title.append(h, el('small', 'Sees ' + join(g.servers) + ', ' + list.length + (list.length === 1 ? ' person' : ' people')));
      const del = btn('Delete', '', () => {
        if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Press again to delete'; const lose = list.filter(m => !groups.some(x => x !== g && inside(x, m))); note.textContent = 'No guild data is deleted.' + (lose.length ? ' ' + join(lose.map(m => m.name)) + ' will be in no group and see nothing.' : ''); return; }
        run(() => G.dropGroup(g.id)); }), note = el('p', '', 'gr-note'); note.setAttribute('role', 'status');
      acts.append(btn('Edit', '', () => head.replaceWith(form(g, (n, v) => run(() => G.saveGroup(g.id, n, v), g.id), () => draw()))), del);
      head.append(title); if (mine(g)) head.append(acts); s.append(head, note);
      const ul = el('ul', '', 'gr-people');
      for (const m of list) {
        const li = el('li', m.name), x = btn('\u2715', '', () => run(() => G.setGroup(g.id, m.user_id, false), g.id)); x.setAttribute('aria-label', 'Take ' + m.name + ' out of ' + g.name);
        if (mine(g)) li.append(x); ul.append(li);
      }
      s.append(list.length ? ul : el('p', 'Nobody is in this group yet.', 'gr-note'));
      if (rest.length && mine(g)) {
        const pick = el('select'); pick.setAttribute('aria-label', 'Add someone to ' + g.name); pick.append(el('option', 'Add someone\u2026', '', { value: '' }));
        for (const m of rest) pick.append(el('option', m.name, '', { value: m.user_id }));
        pick.onchange = () => { if (pick.value) run(() => G.setGroup(g.id, pick.value, true), g.id); }; s.append(pick);
      }
      parts.push(s);
    }
    const add = btn('+ New group', 'gr-new', () => add.replaceWith(Object.assign(form(null, (n, v) => run(() => G.saveGroup(null, n, v)), () => draw()), { className: 'gr-form gr-card' })));
    parts.push(add);

    // the other way round, to check the result at a glance
    const t = el('table'), tb = el('tbody'), tr = el('tr'), th = el('thead'); for (const c of ['Person', ...G.allServers]) tr.append(el('th', c, '', { scope: 'col' })); th.append(tr);
    for (const m of [...all.filter(m => m.role === 'owner'), ...people]) { const r = el('tr'), v = G.sees(m); r.append(el('th', m.name, '', { scope: 'row' })); for (const c of G.allServers) r.append(el('td', v.includes(c) ? 'Yes' : 'No', v.includes(c) ? 'yes' : '')); tb.append(r); }
    t.append(th, tb); const sum = el('section', '', 'gr-sum'); sum.append(el('h2', 'Who sees what'), t); parts.push(sum);

    const draw = () => window.GUILD.groupList(box, { groups, all, act });
    const back = box.dataset.back; delete box.dataset.back; box.replaceChildren(...parts);
    if (back) { const h = [...box.querySelectorAll('h2')].find(x => x.dataset.g === back) || box.querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
  };
})();
