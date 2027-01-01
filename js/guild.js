// Sign-in and approval. The tools and the Admin page are in tools.html.
(() => {
  const $ = i => document.getElementById(i), views = ['load', 'login', 'newpass', 'pending', 'removed', 'error'];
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
    if ((session.user.user_metadata || {}).new_password === true) return show('newpass');
    const { data, error } = await sb.from('members').select('*');
    if (mine !== run) return;
    if (error) return fail('The guild database did not answer. Check your connection and try again.');
    me = data.find(m => m.user_id === session.user.id);
    if (!me) return fail('Your sign-in has no member entry. Ask the page owner for help.');
    $('p-name').textContent = me.name; account();
    if (me.role === 'pending' || me.role === 'removed') return show(me.role);
    route();
  }
  function account() {
    window.GUILD.account($('acct'), { who: me.name, role: me.role, signin: me.signin, out: leave });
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
  // Username and password. Supabase's password accounts are built around an email address, so the username becomes a made-up one.
  // Addresses ending in .invalid can never exist, so nothing can be sent there. db/setup.sql has the same ending. "Confirm email" has to be off in Supabase.
  const address = name => name.toLowerCase() + '@guild-ae.invalid', NAME = /^[a-z0-9][a-z0-9_-]{2,19}$/i;
  const WHY = {
    invalid_credentials: 'That username and password don\u2019t match an account.', user_already_exists: 'That username is taken. Pick another, or sign in if it\u2019s yours.',
    weak_password: 'That password is too easy to guess. Try a longer one.', same_password: 'That\u2019s the temporary password. Pick a different one.',
    over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  };
  WHY.email_exists = WHY.user_already_exists;
  for (const c of ['email_not_confirmed', 'email_address_invalid', 'email_provider_disabled', 'signup_disabled', 'email_address_not_authorized', 'over_email_send_rate_limit']) WHY[c] = 'Username accounts aren\u2019t switched on yet. Tell the page owner.';
  const why = e => WHY[e.code] || (e.status ? 'That didn\u2019t work: ' + e.message : 'The sign-in service did not answer. Check your connection and try again.');
  let making = false;
  const mode = on => {
    making = on; $('h-user').hidden = $('h-pass').hidden = !on; $('forgot').hidden = on; $('m-msg').textContent = '';
    $('m-pass').autocomplete = on ? 'new-password' : 'current-password'; $('m-go').textContent = on ? 'Create account' : 'Sign in'; $('m-swap').textContent = on ? 'I already have an account' : 'New here? Create an account';
  };
  $('m-swap').onclick = () => { mode(!making); $('m-user').focus(); };
  for (const k of ['m', 'n']) $(k + '-show').onchange = e => { $(k + '-pass').type = e.target.checked ? 'text' : 'password'; };
  // one send at a time: work() gives an error to show, or nothing when it went through
  const send = (form, k, work) => { form.onsubmit = async e => {
    e.preventDefault(); const go = $(k + '-go'), msg = $(k + '-msg'); if (go.disabled) return; go.disabled = true; msg.textContent = '';
    let bad; try { bad = await work(); } catch (x) { console.error(x); bad = why(x); }
    go.disabled = false; if (bad) { msg.textContent = bad; return; }
    $(k + '-pass').value = ''; $(k + '-pass').type = 'password'; $(k + '-show').checked = false; await load();
  }; };
  send($('mail'), 'm', async () => {
    const name = $('m-user').value.trim(), password = $('m-pass').value;
    if (!name) return making ? 'Make up a username.' : 'Enter your username.';
    if (making && name.includes('@')) return 'Don\u2019t use an email address. Make up a username.';
    // accounts made before usernames still sign in with the address they were made with
    const old = !making && name.includes('@');
    if (!old && !NAME.test(name)) return 'A username is 3 to 20 letters, numbers, - or _, and starts with a letter or number.';
    const email = old ? name : address(name);
    if (!password) return 'Enter your password.';
    if (making && password.length < 8) return 'The password needs at least 8 characters.';
    const { data, error } = making ? await sb.auth.signUp({ email, password, options: { data: { full_name: name, username: name } } }) : await sb.auth.signInWithPassword({ email, password });
    if (error) return why(error);
    if (!data.session) return WHY.email_not_confirmed;
    mode(false);
  });
  send($('fresh'), 'n', async () => {
    const password = $('n-pass').value; if (password.length < 8) return 'The password needs at least 8 characters.';
    const { error } = await sb.auth.updateUser({ password, data: { new_password: false } }); if (error) return why(error);
  });
  // signing out also clears the guild data kept in this browser
  const leave = async () => {
    // and stops this member's alerts on this device
    try { const r = await navigator.serviceWorker.getRegistration(), s = r && await r.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (e) { /* no alerts here */ }
    await sb.auth.signOut({ scope: 'local' });
    for (const k of Object.keys(localStorage)) if (/^(ae-|cosmos-tz-|guild-)/.test(k)) localStorage.removeItem(k);
    await new Promise(r => { try { const q = indexedDB.deleteDatabase('guild-ae'); q.onsuccess = q.onerror = q.onblocked = r; } catch (e) { r(); } });
    history.replaceState(null, '', location.pathname); await load();
  };
  $('again').onclick = $('retry').onclick = load;
  addEventListener('hashchange', route);
  const problem = new URLSearchParams(location.search).get('error_description');
  (location.hash === '#out' ? leave() : load()).then(() => { if (problem) say(/database error/i.test(problem) ? 'Discord sign-in didn\u2019t work. If you joined another way before, sign in that way.' : 'Discord sign-in failed: ' + problem); }).catch(() => fail('Something went wrong while loading. Try again.'));
})();
