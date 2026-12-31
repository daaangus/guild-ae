// Sign-in, approval and the Members page. The tools themselves are in tools.html.
(() => {
  const $ = i => document.getElementById(i), views = ['load', 'login', 'pending', 'removed', 'error', 'members'];
  const show = v => { for (const x of views) $('v-' + x).hidden = x !== v; };
  const say = t => { $('msg').textContent = t || ''; };
  const fail = t => { $('tabs').hidden = true; $('err').textContent = t; show('error'); };
  if (!/^https?:/.test(window.GUILD.url)) return fail('The database address has not been filled in yet.');
  const sb = window.supabase.createClient(window.GUILD.url, window.GUILD.key, { auth: { flowType: 'pkce' } });
  const RANK = { pending: 0, owner: 1, officer: 2, member: 3, removed: 4 };
  const LABEL = { owner: 'Owner', officer: 'Officer', member: 'Member', pending: 'Waiting', removed: 'Removed' };
  let me = null, all = [], run = 0;
  const lead = () => me && (me.role === 'owner' || me.role === 'officer');
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

  async function load() {
    const mine = ++run; say('');
    const { data: { session } } = await sb.auth.getSession();
    if (mine !== run) return;
    $('acct').hidden = true; $('tabs').hidden = true; me = null; all = [];
    if (!session) return show('login');
    const { data, error } = await sb.from('members').select('user_id,name,role,created_at');
    if (mine !== run) return;
    if (error) return fail('The guild database did not answer. Check your connection and try again.');
    all = data; me = all.find(m => m.user_id === session.user.id);
    if (!me) return fail('Your sign-in has no member entry. Ask the page owner for help.');
    $('p-name').textContent = me.name; account();
    if (me.role === 'pending' || me.role === 'removed') return show(me.role);
    $('tabs').hidden = false; route();
    if (location.hash !== '#members') return;
    const mineNames = await sb.from('private_records').select('data').eq('coll', 'doc').eq('id', 'targets');
    if (mine === run && !mineNames.error && mineNames.data[0]) account(mineNames.data[0].data);
  }
  // your player names are saved with the Target finder's settings: servers.Cosmos.me and servers.Altair.me
  function account(targets) {
    const s = (targets && targets.servers) || {}, names = {}; for (const n in s) names[n] = s[n] && s[n].me;
    window.GUILD.account($('acct'), { who: me.name, role: me.role, waiting: all.filter(m => m.role === 'pending').length, names: () => names, server: () => targets && targets.cur, settings: () => { location.href = 'tools.html?settings'; }, out: leave });
    $('acct').hidden = false;
  }
  function route() {
    if (!me || !['member', 'officer', 'owner'].includes(me.role)) return;
    if (location.hash === '#out') return;
    if (location.hash !== '#members') return location.replace('tools.html');
    draw(); show('members');
  }
  function draw() {
    const box = $('list'); box.replaceChildren();
    const groups = [['Waiting for approval', m => m.role === 'pending'], ['In the guild', m => RANK[m.role] > 0 && RANK[m.role] < 4], ['Removed', m => m.role === 'removed']];
    for (const [title, test] of groups) {
      const ms = all.filter(test).sort((a, b) => RANK[a.role] - RANK[b.role] || a.name.localeCompare(b.name));
      if (!ms.length || (!lead() && title !== 'In the guild')) continue;
      box.append(el('h2', title + ' (' + ms.length + ')'));
      for (const m of ms) {
        const row = el('div', '', 'row'), who = el('div', m.name + (m === me ? ' (you)' : ''), 'who'), acts = el('div', '', 'acts');
        who.append(el('small', LABEL[m.role] + ', first signed in ' + new Date(m.created_at).toLocaleDateString()));
        const add = (label, role, cls, confirm) => {
          const b = el('button', label, cls); b.type = 'button';
          b.onclick = () => { if (confirm && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Press again to remove'; return; } change(m, role, acts); };
          acts.append(b); };
        if (lead() && m !== me && m.role !== 'owner' && (me.role === 'owner' || m.role !== 'officer')) {
          if (m.role === 'pending') { add('Approve', 'member', 'go'); add('Turn away', 'removed'); }
          if (m.role === 'removed') add('Add back', 'member');
          if (m.role === 'member' && me.role === 'owner') add('Make officer', 'officer');
          if (m.role === 'officer') add('Make member', 'member');
          if (m.role === 'member' || m.role === 'officer') add('Remove', 'removed', '', true);
        }
        row.append(who); if (acts.children.length) row.append(acts); box.append(row);
      }
    }
  }
  async function change(m, role, acts) {
    for (const b of acts.children) b.disabled = true;
    const { error } = await sb.rpc('set_role', { target: m.user_id, new_role: role });
    await load();
    if (error) say('That change was not saved: ' + error.message);
  }
  $('in').onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin + location.pathname } });
    if (error) say('Discord sign-in did not start: ' + error.message);
  };
  // signing out also clears the guild data kept in this browser
  const leave = async () => {
    await sb.auth.signOut({ scope: 'local' });
    for (const k of Object.keys(localStorage)) if (/^(ae-|cosmos-tz-|guild-)/.test(k)) localStorage.removeItem(k);
    await new Promise(r => { try { const q = indexedDB.deleteDatabase('guild-ae'); q.onsuccess = q.onerror = q.onblocked = r; } catch (e) { r(); } });
    history.replaceState(null, '', location.pathname); await load();
  };
  $('again').onclick = $('retry').onclick = load;
  addEventListener('hashchange', route);
  const problem = new URLSearchParams(location.search).get('error_description');
  (location.hash === '#out' ? leave() : load()).then(() => { if (problem) say('Discord sign-in failed: ' + problem); }).catch(() => fail('Something went wrong while loading. Try again.'));
})();
