// The member list with its approve, change and remove buttons. It is the Members tab of the Admin page.
(() => {
  const RANK = { pending: 0, owner: 1, officer: 2, admin: 3, member: 4, removed: 5 };
  const LABEL = { owner: 'Owner', admin: 'Admin', officer: 'Officer', member: 'Member', pending: 'Waiting', removed: 'Removed' };
  const HOW = { username: 'username', email: 'email account', discord: 'Discord' };
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  // the levels each role may give and take away; officers and the owner also approve and remove. The database checks the same rules in set_role.
  const GIVES = { owner: ['officer', 'admin', 'member'], officer: ['member'] };
  window.GUILD.gives = role => GIVES[role] || [];

  // the role list on a person's row: it shows their role now, and choosing another saves it
  const pick = (m, roles, send, acts, box) => {
    const s = el('select'); s.setAttribute('aria-label', 'Role for ' + m.name); s.dataset.now = m.role;
    for (const r of roles) { const o = el('option', LABEL[r]); o.value = r; s.append(o); }
    s.value = m.role; s.onchange = () => { box.dataset.back = m.user_id; send(s.value); }; acts.append(s);
  };

  // all: every member, me: the one looking, change(member, role): saves it, reset(member): gives a temporary password
  window.GUILD.memberList = (box, { all, me, groups = [], change, reset }) => {
    const gives = window.GUILD.gives(me.role), lead = gives.length > 0, back = box.dataset.back; delete box.dataset.back; box.classList.add('members'); box.replaceChildren();
    const parts = [['Waiting for approval', m => m.role === 'pending'], ['In the guild', m => RANK[m.role] > 0 && RANK[m.role] < 5], ['Removed', m => m.role === 'removed']];
    for (const [title, test] of parts) {
      const ms = all.filter(test).sort((a, b) => RANK[a.role] - RANK[b.role] || a.name.localeCompare(b.name));
      if (!ms.length || (!lead && title !== 'In the guild')) continue;
      box.append(el('h2', title + ' (' + ms.length + ')'));
      for (const m of ms) {
        const row = el('div', '', 'row'), who = el('div', m.name + (m.user_id === me.user_id ? ' (you)' : ''), 'who'), acts = el('div', '', 'acts');
        who.append(el('small', LABEL[m.role] + (HOW[m.signin] ? ', ' + HOW[m.signin] : '') + ', first signed in ' + new Date(m.created_at).toLocaleDateString()));
        if (RANK[m.role] > 0 && RANK[m.role] < 5) { const l = groups.filter(g => g.people.includes(m.user_id)).map(g => g.name); who.append(el('small', m.role === 'owner' ? 'Sees every server' : l.length ? 'Groups: ' + l.join(', ') : 'No group yet, so they see nothing', m.role === 'owner' || l.length ? '' : 'care')); }
        if (m.signin !== 'discord' && m.signin && m.role === 'pending') who.append(el('small', 'This is a name they made up. Approve it only if a guildmate told you it\u2019s theirs.', 'care'));
        const send = role => { for (const x of box.querySelectorAll('button,select')) x.disabled = true; change(m, role); };
        const add = (label, role, cls, confirm) => {
          const b = el('button', label, cls); b.type = 'button';
          b.onclick = () => {
            if (confirm && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again to remove'; return; }
            send(role);
          };
          acts.append(b); };
        if (m.user_id !== me.user_id) {
          if (m.role === 'pending' && lead) { add('Approve', 'member', 'go'); add('Turn away', 'removed'); }
          if (m.role === 'removed' && lead) add('Add back', 'member');
          if (gives.includes(m.role)) { if (gives.length > 1) pick(m, gives, send, acts, box); add('Remove', 'removed', '', true); }
        }
        if (me.role === 'owner' && reset && ['username', 'email'].includes(m.signin) && m.role !== 'removed' && m.user_id !== me.user_id) {
          const b = el('button', 'Reset password'); b.type = 'button'; acts.append(b);
          b.onclick = async () => {
            if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again to reset'; return; }
            b.disabled = true; const said = row.querySelector('.temp') || el('p', '', 'temp'); said.setAttribute('role', 'status'); row.append(said);
            try { const t = await reset(m); said.replaceChildren('Temporary password: ', el('code', t), el('small', 'Send it to ' + m.name + ' privately. Their old password has stopped working, and they pick a new one when they sign in. It\u2019s shown only once.')); }
            catch (e) { said.textContent = 'The password was not reset: ' + e.message; }
            b.disabled = false; b.classList.remove('sure'); b.textContent = 'Reset password';
          };
        }
        row.append(who); if (acts.children.length) row.append(acts); box.append(row);
        // the list is drawn again after a change, so keep the keyboard where it was
        if (back === m.user_id) { const s = acts.querySelector('select'); if (s) s.focus({ preventScroll: true }); }
      }
    }
  };
})();
