// Sign-in and approval. The tools and the Admin page are in tools.html.
(() => {
  const $ = i => document.getElementById(i), views = ['load', 'login', 'pending', 'removed', 'error'];
  const show = v => { for (const x of views) $('v-' + x).hidden = x !== v; };
  const say = t => { $('msg').textContent = t || ''; };
  const fail = t => { $('err').textContent = t; show('error'); };
  if (!/^https?:/.test(window.GUILD.url)) return fail('The database address has not been filled in yet.');
  const sb = window.supabase.createClient(window.GUILD.url, window.GUILD.key, { auth: { flowType: 'pkce' } });
  let me = null, run = 0;

  async function load() {
    const mine = ++run; say('');
    const { data: { session } } = await sb.auth.getSession();
    if (mine !== run) return;
    $('acct').hidden = true; me = null;
    if (!session) return show('login');
    const { data, error } = await sb.from('members').select('user_id,name,role,created_at');
    if (mine !== run) return;
    if (error) return fail('The guild database did not answer. Check your connection and try again.');
    me = data.find(m => m.user_id === session.user.id);
    if (!me) return fail('Your sign-in has no member entry. Ask the page owner for help.');
    $('p-name').textContent = me.name; account();
    if (me.role === 'pending' || me.role === 'removed') return show(me.role);
    route();
  }
  function account() {
    window.GUILD.account($('acct'), { who: me.name, role: me.role, out: leave });
    $('acct').hidden = false;
  }
  function route() {
    if (!me || !['member', 'officer', 'admin', 'owner'].includes(me.role)) return;
    if (location.hash === '#out') return;
    location.replace(location.hash === '#members' ? 'tools.html#members' : 'tools.html');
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
