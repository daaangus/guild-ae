// The Permissions tab (categories) of the Admin page, for the owner: what each kind of member can do. The database checks the same rules.
(() => {
  const el = (tag, text, cls, props) => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const btn = (text, cls, onclick) => el('button', text, cls, { type: 'button', onclick });
  // [permission, name, what it means, what it can't work without]
  const PARTS = [
    ['What they can open', [
      ['tools', 'Guild tools', 'See and add guild data: Home, Scout, Plan and Events'],
      ['invasion', 'Invasion report', 'Their own reports. Works without the guild tools'],
      ['sleep', 'Sleep data', 'When other players are likely asleep. Anyone without it sees no sign of it, and only you can put people in a category that has it', 'tools'],
      ['notes', 'Patch notes', 'What changed in each version, on the About page'],
    ]],
    ['Admin permissions', [
      ['members', 'See the member list', 'Everyone\u2019s name, category and groups'],
      ['names', 'Edit name changes', 'Player and guild renames, for everyone', 'tools'],
      ['delete', 'Delete what others added', 'Everyone can always delete what they added', 'tools'],
      ['approve', 'Approve and remove people', 'Let new people in, turn them away, take people out', 'members'],
      ['assign', 'Change people\u2019s category', 'Only between categories that allow less than their own', 'members'],
      ['reset', 'Reset passwords', 'Only for people who can do less than they can', 'members'],
      ['groups', 'Manage groups', 'Only for servers they see themselves', 'members'],
    ]],
  ], ALL = PARTS.flatMap(p => p[1]), NAME = Object.fromEntries(ALL.map(a => [a[0], a[1]])), FIXED = ['officer', 'admin', 'member'];
  const pl = n => n + (n === 1 ? ' person' : ' people');

  const form = (c, save, cancel) => {
    const f = el('form', '', 'gr-form', { noValidate: true }), name = el('input', '', '', { type: 'text', maxLength: 40, value: c ? c.name : '', placeholder: 'Such as Allies', autocomplete: 'off' }), msg = el('p', '', 'gr-bad'), acts = el('div', '', 'acts'), box = {};
    const lab = el('label', 'Category name'); lab.append(name); f.append(lab);
    const picked = new Set(c ? c.perms : []);
    // a permission that others need is ticked for them and can't be taken away until they are
    const sync = () => { for (const [p] of ALL) { const by = ALL.filter(a => a[3] === p && picked.has(a[0])); box[p].checked = picked.has(p) || by.length > 0; box[p].disabled = by.length > 0; } };
    for (const [title, list] of PARTS) {
      const set = el('fieldset', '', 'ct-set'); set.append(el('legend', title));
      for (const [p, n, what] of list) {
        const l = el('label', '', 'gr-tick'), i = box[p] = el('input', '', '', { type: 'checkbox', value: p }), t = el('span', n); t.append(el('small', what));
        i.onchange = () => { if (i.checked) picked.add(p); else picked.delete(p); msg.textContent = ''; sync(); }; l.append(i, t); set.append(l);
      }
      f.append(set);
    }
    sync(); msg.setAttribute('role', 'alert');
    acts.append(el('button', c ? 'Save' : 'Create category', 'go', { type: 'submit' }), btn('Cancel', '', cancel)); f.append(msg, acts);
    f.onsubmit = e => {
      e.preventDefault(); const n = name.value.replace(/\s+/g, ' ').trim(), p = ALL.map(a => a[0]).filter(x => box[x].checked);
      if (!n) { msg.textContent = 'Give the category a name.'; name.focus(); return; }
      if (!p.length) { msg.textContent = 'Tick at least one thing they can do.'; box.tools.focus(); return; }
      save(n, p);
    };
    setTimeout(() => name.focus()); return f;
  };

  // all: every member, act(fn): runs a change and draws this again
  window.GUILD.catList = (box, { all, act }) => {
    const G = window.GUILD, run = (f, back, by) => {
      box.inert = true;
      // everything is drawn again, and nothing can have the keyboard while inert, so it goes back to where it was afterwards
      act(f).then(() => {
        box.inert = false; const h = back && [...box.querySelectorAll('h2')].find(x => x.dataset.g === back); if (!h) return;
        const b = by && [...h.closest('.gr-card').querySelectorAll('.ct-mv')].filter(x => !x.disabled).sort((x, y) => (y.dataset.by == by) - (x.dataset.by == by))[0];
        (b || h).focus({ preventScroll: !b });
      });
    };
    const draw = () => G.catList(box, { all, act }), isIn = m => !['owner', 'pending', 'removed'].includes(m.role);
    box.classList.add('members', 'groups');
    const top = el('p', '', 'gr-top'), link = el('a', 'Members', '', { href: '#members', onclick: e => { e.preventDefault(); AEMODE.go(AEMODE.byId('members')); } });
    top.append('A category decides what someone can do, and their group decides on which server. You pick each person\u2019s category on the ', link, ' tab. As the owner you can always do everything, and only you can change categories. The arrows set the order they\u2019re listed in.');
    const parts = [top];
    // one place up or down. The new order is saved at once and counts for every list of categories.
    const ids = G.cats().map(c => c.id), move = (c, by) => {
      const i = ids.indexOf(c.id), up = by < 0, b = btn(up ? '\u2191' : '\u2193', 'ct-mv', () => { const l = ids.slice(); l.splice(i, 1); l.splice(i + by, 0, c.id); run(() => G.orderCats(l), c.id, by); });
      b.disabled = !ids[i + by]; b.dataset.by = by; b.title = up ? 'Move up' : 'Move down'; b.setAttribute('aria-label', 'Move ' + c.name + (up ? ' up' : ' down')); return b;
    };
    for (const c of G.cats()) {
      const people = all.filter(m => isIn(m) && (m.category || m.role) === c.id), s = el('section', '', 'gr-card'), head = el('div', '', 'gr-head'), title = el('div', '', 'who'), acts = el('div', '', 'acts'), h = el('h2', c.name), note = el('p', '', 'gr-note'); h.tabIndex = -1; h.dataset.g = c.id; note.setAttribute('role', 'status');
      title.append(h, el('small', people.length ? pl(people.length) + ': ' + people.map(m => m.name).sort((a, b) => a.localeCompare(b)).join(', ') : 'Nobody yet'));
      acts.append(move(c, -1), move(c, 1), btn('Edit', '', () => head.parentNode.replaceChildren(form(c, (n, p) => run(() => G.saveCat(c.id, n, p), c.id), draw))));
      if (!FIXED.includes(c.id)) {
        const del = btn('Delete', '', () => {
          if (people.length) { note.textContent = 'Move ' + pl(people.length) + ' to another category on the Members tab first.'; return; }
          if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Press again to delete'; return; }
          run(() => G.dropCat(c.id));
        }); acts.append(del);
      }
      head.append(title, acts); const ul = el('ul', '', 'ct-can'); for (const [p] of ALL) if (c.perms.includes(p)) ul.append(el('li', NAME[p]));
      s.append(head, ul, note); parts.push(s);
    }
    const add = btn('+ New category', 'gr-new', () => add.replaceWith(Object.assign(form(null, (n, p) => run(() => G.saveCat(null, n, p)), draw), { className: 'gr-form gr-card' })));
    parts.push(add);
    box.replaceChildren(...parts);
  };
})();
