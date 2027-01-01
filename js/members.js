// The member list with its approve, change and remove buttons. It is the Members tab of the Admin page.
(() => {
  const HOW = { username: 'username', email: 'email account', discord: 'Discord' };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  // a list of categories to choose from on a person's row
  const pick = (label, cats, now, acts) => {
    const s = el('select'); s.setAttribute('aria-label', label);
    for (const c of cats) { const o = el('option', c.name); o.value = c.id; s.append(o); }
    s.value = now; acts.append(s); return s;
  };

  // all: every member, me: the one looking, change(member, category id or 'removed'): saves it, reset(member): gives a temporary password.
  // beta(member, on): makes them a beta tester or ends it, and says whether it was saved. Only the owner gets it.
  // What is offered follows the same rules as set_role in the database.
  window.GUILD.memberList = (box, { all, me, groups = [], change, reset, beta }) => {
    const G = window.GUILD, gives = G.cats().filter(c => G.outranks(c.perms)), lead = G.can('approve'), in_ = m => !['pending', 'removed'].includes(m.role), cat = m => m.category || m.role;
    const rank = m => m.role === 'owner' ? -1 : G.cats().findIndex(c => c.id === cat(m)), back = box.dataset.back; delete box.dataset.back; box.classList.add('members'); box.replaceChildren();
    const parts = [['Waiting for approval', m => m.role === 'pending'], ['In the guild', in_], ['Removed', m => m.role === 'removed']];
    for (const [title, test] of parts) {
      const ms = all.filter(test).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
      if (!ms.length || (!lead && title !== 'In the guild')) continue;
      box.append(el('h2', title + ' (' + ms.length + ')'));
      for (const m of ms) {
        const row = el('div', '', 'row'), who = el('div', m.name + (m.user_id === me.user_id ? ' (you)' : ''), 'who'), acts = el('div', '', 'acts');
        who.append(el('small', G.title(m) + (HOW[m.signin] ? ', ' + HOW[m.signin] : '') + ', first signed in ' + new Date(m.created_at).toLocaleDateString()));
        if (in_(m)) { const l = groups.filter(g => g.people.includes(m.user_id)).map(g => g.name); who.append(el('small', m.role === 'owner' ? 'Sees every server' : l.length ? 'Groups: ' + l.join(', ') : 'No group yet, so they see nothing', m.role === 'owner' || l.length ? '' : 'care')); }
        if (m.signin !== 'discord' && m.signin && m.role === 'pending') who.append(el('small', 'This is a name they made up. Approve it only if a guildmate told you it\u2019s theirs.', 'care'));
        const send = role => { for (const x of box.querySelectorAll('button,select')) x.disabled = true; change(m, role); };
        const add = (label, role, cls, confirm) => {
          const b = el('button', label, cls); b.type = 'button';
          b.onclick = () => {
            if (confirm && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again to remove'; return; }
            send(typeof role === 'function' ? role() : role);
          };
          acts.append(b); };
        if (m.user_id !== me.user_id) {
          if (!in_(m) && lead) {
            const first = gives.find(c => c.id === 'member') || gives[0]; let s = null;
            if (gives.length > 1) s = pick('Category for ' + m.name, gives, first.id, acts);
            if (first) add(m.role === 'pending' ? 'Approve' : 'Add back', () => s ? s.value : first.id, m.role === 'pending' ? 'go' : '');
            if (m.role === 'pending') add('Turn away', 'removed');
          }
          if (in_(m) && m.role !== 'owner' && G.outranks(G.permsOf(m))) {
            if (G.can('assign') && gives.length > 1) { const s = pick('Category for ' + m.name, gives, cat(m), acts); s.dataset.now = cat(m); s.onchange = () => { box.dataset.back = m.user_id; send(s.value); }; }
            if (lead) add('Remove', 'removed', '', true);
          }
        }
        if (reset && G.canReset(m)) {
          const b = el('button', 'Reset password'); b.type = 'button'; acts.append(b);
          b.onclick = async () => {
            if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again to reset'; return; }
            b.disabled = true; const said = row.querySelector('.temp') || el('p', '', 'temp'); said.setAttribute('role', 'status'); row.append(said);
            try { const t = await reset(m); said.replaceChildren('Temporary password: ', el('code', t), el('small', 'Send it to ' + m.name + ' privately. Their old password has stopped working, and they pick a new one when they sign in. It\u2019s shown only once.')); }
            catch (e) { said.textContent = 'The password was not reset: ' + e.message; }
            b.disabled = false; b.classList.remove('sure'); b.textContent = 'Reset password';
          };
        }
        if (beta && in_(m) && m.role !== 'owner') {
          const l = el('label', '', 'beta'), c = el('input'); c.type = 'checkbox'; c.checked = m.beta === true; c.setAttribute('aria-label', m.name + ' is a beta tester'); l.append(c, 'Beta tester'); acts.append(l);
          c.onchange = async () => { c.disabled = true; if (await beta(m, c.checked)) m.beta = c.checked; else c.checked = !c.checked; c.disabled = false; c.focus({ preventScroll: true }); };
        }
        row.append(who); if (acts.children.length) row.append(acts); box.append(row);
        // the list is drawn again after a change, so keep the keyboard where it was
        if (back === m.user_id) { const s = acts.querySelector('select'); if (s) s.focus({ preventScroll: true }); }
      }
    }
  };
})();
