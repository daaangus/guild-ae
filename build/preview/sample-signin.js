// A made-up guild and sign-in service kept in memory, for the sign-in preview. Nothing typed here is sent anywhere.
(() => {
  const since = new Date().toISOString(), $ = i => document.getElementById(i), pause = () => new Promise(r => setTimeout(r, 150));
  const members = [['own', 'Sample captain', 'owner', 'discord'], ['p2', 'Sample helper', 'officer', 'discord'], ['p3', 'Sample pilot', 'member', 'discord'], ['p4', 'sample-trader', 'member', 'username']].map(([user_id, name, role, signin]) => ({ user_id, name, role, signin, created_at: since }));
  const users = []; let now = null, n = 0;
  const no = (code, message) => ({ data: { session: null }, error: { code, status: 400, message: message || code } });
  const into = u => { now = u; return { data: { session: { user: u } }, error: null }; };
  window.GUILD = { url: 'https://preview.invalid', key: 'preview' };
  window.supabase = { createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: now ? { user: now } : null } }),
      signUp: async ({ email, password, options }) => {
        await pause(); email = email.toLowerCase(); if (users.some(u => u.email === email)) return no('user_already_exists');
        const u = { id: 'new' + ++n, email, password, user_metadata: {} }; users.push(u);
        members.push({ user_id: u.id, name: options.data.full_name, role: 'pending', signin: 'username', created_at: since }); return into(u);
      },
      signInWithPassword: async ({ email, password }) => { await pause(); const u = users.find(x => x.email === email.toLowerCase() && x.password === password); return u ? into(u) : no('invalid_credentials'); },
      updateUser: async ({ password, data }) => { await pause(); if (password === now.password) return no('same_password'); now.password = password; Object.assign(now.user_metadata, data); return { error: null }; },
      signInWithOAuth: async () => { say('Discord sign-in works on the real page. It isn\u2019t connected here.'); return { error: null }; },
      signOut: async () => { now = null; },
    },
    from: () => ({ select: async () => ({ data: members, error: null }) }),
  }) };
  const words = $('pvw').firstElementChild, flip = $('pvw-r'), main = document.querySelector('main'), own = $('pv-own'); let t = 0, owner = false;
  const rest = () => { words.textContent = 'PREVIEW, sample data. You are: ' + (owner ? 'the owner' : 'a guildmate'); };
  const say = s => { words.textContent = s; clearTimeout(t); t = setTimeout(rest, 6000); };
  // the owner's view of the list, with the categories the page starts with
  const cats = [['officer', 'Officer'], ['admin', 'Admin'], ['member', 'Member']].map(([id, name]) => ({ id, name, perms: [] }));
  Object.assign(window.GUILD, { cats: () => cats, can: () => true, outranks: () => true, permsOf: () => [], canReset: m => m.signin === 'username' && m.role !== 'removed', title: m => ({ owner: 'Owner', pending: 'Waiting', removed: 'Removed' })[m.role] || cats.find(c => c.id === m.role).name });
  const list = () => window.GUILD.memberList($('pv-list'), { all: members, me: members[0],
    change: async (m, role) => { await pause(); m.role = role; list(); },
    reset: async m => { await pause(); const u = users.find(x => x.id === m.user_id), temp = 'sample-' + Math.random().toString(16).slice(2, 8); if (u) { u.password = temp; u.user_metadata.new_password = true; if (now === u) now = null; } return temp; } });
  flip.onclick = () => { owner = !owner; main.hidden = document.querySelector('.bar').hidden = owner; own.hidden = !owner; flip.textContent = owner ? 'View as a guildmate' : 'View as the owner'; rest(); if (owner) list(); else window.previewLoad(); scrollTo(0, 0); };
  flip.textContent = 'View as the owner'; rest();
})();
