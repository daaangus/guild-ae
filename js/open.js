// Opens the tools once the member is approved and the guild data is here.
(() => {
  const { files: list, sleep, build } = document.currentScript.dataset, box = document.getElementById('gload');
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const load = f => new Promise(res => { const s = document.createElement('script'); s.src = 'js/tools/' + f; s.onload = s.onerror = res; document.body.append(s); });
  // Browsers keep files for ten minutes, so right after a release this page can be an older one, with some scripts already new. If the site has
  // another page than this one, load that instead: once for each new page, and never waiting long or stopping when the check fails.
  const newest = (async () => {
    const t = await (await fetch(location.pathname, { cache: 'no-cache', signal: AbortSignal.timeout(4000) })).text(), now = (/ data-build="(\w+)"/.exec(t) || [])[1];
    if (!now || now === build || // no stamp there: the preview. None here: a page from before 1.41
       sessionStorage.getItem('ae-build') === now) return;
    sessionStorage.setItem('ae-build', now); location.reload(); return new Promise(() => {});
  })().catch(e => console.error(e));
  async function open() {
    box.replaceChildren(el('p', 'Loading guild data…'));
    // never leave someone looking at a page that only says Loading
    const slow = setTimeout(() => box.append(el('p', 'This is taking longer than usual. Close any other tabs with this page, then try again.'), el('button', 'Try again', { type: 'button', onclick: () => location.reload() })), 15000);
    let r; try { r = await window.GUILD.start(); } catch (e) {
      clearTimeout(slow);
      console.error(e); box.replaceChildren(el('p', 'The guild database did not answer. Check your connection and try again.'), el('button', 'Try again', { type: 'button', onclick: () => location.reload() })); return;
    }
    await newest; clearTimeout(slow);
    if (r.go === 'group') return noGroup(r.me);
    if (r.go) return location.replace('./');
    document.documentElement.classList.toggle('lead', window.GUILD.can('delete')); document.documentElement.classList.toggle('owner', r.me.role === 'owner');
    if (location.search === '?add' && r.add) return add();
    // the player name and tech are for the guild tools: without those there is nothing to ask
    const tools = window.GUILD.can('tools');
    if (tools && !window.GUILD.named()) await askName(r.me.name);
    if (tools) await window.GUILD.techPage.ask(box); window.GUILD.techPage.fill();
    // the tools expect to start while the page is still being read
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    // without the 'sleep' permission nothing about it is on the page or even loaded (build/sleep-access.js)
    const no = window.GUILD.can('sleep') ? [] : sleep.split(' ');
    if (no.length) for (const e of document.querySelectorAll('#tab-tz, [data-for="tz"], [data-t="tz"]')) e.remove();
    for (const f of list.split(' ')) if (!no.includes(f.split('?')[0])) await load(f);
    delete document.readyState; document.dispatchEvent(new Event('DOMContentLoaded'));
    if (window.AEN && AEN.tab === 'home') AEN.show('home', true);
    window.GUILD.aboutPage(); account(r);
    document.body.classList.remove('starting'); box.remove();
    window.GUILD.tourReady();
  }
  // the account button at the top right. Its letter follows the server in view.
  function account(r) {
    const G = window.GUILD, host = el('div', '', { id: 'acct' }), bar = document.getElementById('srvbar'), on = '[aria-pressed="true"]';
    document.querySelector('.appbar .in').append(host);
    // the Target finder's own field changes the same names, so ask it first
    const names = () => window.AETF && AETF.me ? Object.fromEntries(G.servers.map(s => [s, AETF.me(s)])) : G.names();
    const server = () => { const b = bar.querySelector('div:not([hidden])>button' + on) || bar.querySelector('#tf-srv>button' + on); return b ? b.dataset.v || b.dataset.s || '' : ''; };
    const o = {
      who: r.me.name, signin: r.me.signin, role: r.me.role, title: G.title(r.me), waiting: r.waiting, names, server,
      out: async sure => { if (!await G.leave() && !sure) return false; location.href = './#out'; },
      settings: () => AEMODE.go(AEMODE.byId('me')), admin: G.adminTab() ? () => AEMODE.go(AEMODE.byId(G.adminTab())) : null,
      about: () => AEMODE.go(AEMODE.byId('about')),
    }, draw = G.account(host, o);
    // new names need a reload, because the open Target finder holds its own copy of them, and so does a new time zone
    const again = async () => { await G.leave(); location.reload(); };
    G.accountPage({ names, who: r.me.name, signin: r.me.signin, role: G.title(r.me), save: async v => { await G.setNames(v); await again(); }, zone: async zone => { await G.setDisplay({ zone }); await again(); } });
    G.alertsReady();
    if (G.can('members')) adminPage(n => { o.waiting = n; draw(); });
    if (G.can('groups')) groupsPage();
    if (r.me.role === 'owner') catsPage();
    new MutationObserver(draw).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] });
    document.addEventListener('input', e => { if (e.target.id === 'tf-me') draw(); });
  }
  // approved, but in no group yet: nothing to show, and nothing was sent
  function noGroup(me) {
    const out = el('button', 'Sign out', { type: 'button', onclick: () => { location.href = './#out'; } });
    box.replaceChildren(el('h1', 'You\u2019re in. One step left.'), el('p', 'Welcome, ' + me.name + '. The guild\u2019s owner still has to put you in a group for the server you play on. Until then there is nothing to see here.'), el('button', 'Check again', { type: 'button', onclick: () => location.reload() }), out);
  }
  // the Categories tab of the Admin page, for the owner only
  function catsPage() {
    const G = window.GUILD, tab = document.getElementById('tab-cats'), box = document.getElementById('ct-list'), msg = document.getElementById('ct-msg'); let run = 0;
    const load = async (said = '') => {
      const mine = ++run; let m; try { m = await G.members(); } catch (e) { console.error(e); if (mine === run) msg.textContent = said || 'The guild database did not answer. Check your connection, then open this tab again.'; return; }
      if (mine !== run) return; msg.textContent = said;
      G.catList(box, { all: m.all, act: async f => { let no = ''; try { await f(); } catch (e) { no = 'That change was not saved: ' + e.message; } await load(no); return !no; } });
    };
    new MutationObserver(() => { if (!tab.hidden) load(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    if (!tab.hidden) load();
  }
  // the Groups tab of the Admin page, for the owner and whoever may manage groups
  function groupsPage() {
    const G = window.GUILD, tab = document.getElementById('tab-groups'), box = document.getElementById('gr-list'), msg = document.getElementById('gr-msg'); let run = 0;
    const load = async (said = '') => {
      const mine = ++run; let g, m; try { [g, m] = await Promise.all([G.groups(), G.members()]); } catch (e) { console.error(e); if (mine === run) msg.textContent = said || 'The guild database did not answer. Check your connection, then open this tab again.'; return; }
      if (mine !== run) return; msg.textContent = said;
      G.groupList(box, { groups: g, all: m.all, act: async f => { let no = ''; try { await f(); } catch (e) { no = 'That change was not saved: ' + e.message; } await load(no); return !no; } });
    };
    new MutationObserver(() => { if (!tab.hidden) load(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    if (!tab.hidden) load();
  }
  // the Members tab of the Admin page. The list is read again each time the tab opens.
  function adminPage(waiting) {
    const G = window.GUILD, tab = document.getElementById('tab-members'), box = document.getElementById('mb-list'), msg = document.getElementById('mb-msg'); let run = 0;
    const load = async (said = '') => {
      const mine = ++run; let r; try { r = await G.members(); r.groups = await G.groups(); } catch (e) { console.error(e); if (mine === run) { msg.textContent = said || 'The guild database did not answer. Check your connection, then open this tab again.'; for (const b of box.querySelectorAll('button,select')) { b.disabled = false; if (b.dataset.now) b.value = b.dataset.now; } } return; }
      if (mine !== run) return;
      if (!G.can('members')) return location.reload();
      msg.textContent = said; waiting(G.can('approve') ? r.all.filter(m => m.role === 'pending').length : 0);
      G.memberList(box, { ...r, change: async (m, role) => { let no = ''; try { await G.setRole(m.user_id, role); } catch (e) { no = 'That change was not saved: ' + e.message; } await load(no); }, reset: m => G.resetPassword(m.user_id),
        beta: r.me.role === 'owner' ? async (m, on) => { try { await G.setBeta(m.user_id, on); msg.textContent = ''; return true; } catch (e) { msg.textContent = 'That change was not saved: ' + e.message; return false; } } : null });
    };
    new MutationObserver(() => { if (!tab.hidden) load(); }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
    if (!tab.hidden) load();
  }
  // the first visit: your player name, before anything can be pasted
  const askName = who => new Promise(done => {
    const f = el('form', '', { id: 'gname', noValidate: true }), msg = el('p', '', { id: 'gname-msg' }), go = el('button', 'Save and continue', { type: 'submit' });
    msg.setAttribute('role', 'alert');
    f.append(el('h1', 'What\u2019s your player name?'), el('p', 'Welcome, ' + who + '. Enter the name you play under in Astro Empires.'), el('h2', 'Why we ask'), el('p', 'Most of what you paste here is shared with the guild. Some game pages, like a galaxy page, also list your own fleets. Your player name lets the page spot your fleets, and pages of your own bases, so they stay private to you. It also keeps you off your own target list.'));
    const list = window.GUILD.nameList();
    f.append(list.node, el('p', 'Type your name exactly as the game shows it. You can leave out your guild tag. Add a line for each server you play on. You can change this later: open your account in the menu at the top right.', { id: 'gname-hint' }), msg, go);
    f.onsubmit = async e => {
      e.preventDefault(); let names; try { names = list.read(); } catch (x) { msg.textContent = x.message; return; }
      go.disabled = true; go.textContent = 'Saving…'; msg.textContent = '';
      try { window.GUILD.tourDue(); await window.GUILD.setNames(names); box.classList.remove('form'); box.replaceChildren(el('p', 'Opening the tools…')); done(); } catch (x) {
        console.error(x); go.disabled = false; go.textContent = 'Save and continue'; msg.textContent = 'Your name wasn\u2019t saved. Check your connection and try again.';
      }
    };
    box.classList.add('form'); box.replaceChildren(f); f.querySelector('input').focus();
  });
  // tools.html?add: add the data saved on the earlier page
  function add() {
    const f = el('input', '', { type: 'file', accept: '.json,application/json', id: 'addf' }), msg = el('p', 'Choose the saved data file. It is added to what is already here.', { id: 'addm' });
    f.setAttribute('aria-label', 'Saved data file'); box.replaceChildren(msg, f);
    f.onchange = async () => {
      if (!f.files[0]) return; f.disabled = true; msg.textContent = 'Adding your saved data. Keep this page open…';
      try {
        const n = await window.GUILD.add(JSON.parse(await f.files[0].text())), t = x => x.toLocaleString();
        msg.textContent = 'Done. The guild page now has ' + t(n.players) + ' players\u2019 tech, ' + t(n.reports) + ' battle reports, ' + (window.GUILD.can('sleep') ? t(n.battles) + ' ticker battles, ' : '') + t(n.levels) + ' player levels and ' + t(n.galaxies) + ' galaxies.';
        f.replaceWith(el('button', 'Open the tools', { type: 'button', onclick: () => location.replace('tools.html') }));
      } catch (e) {
        console.error(e); f.disabled = false; f.value = '';
        msg.textContent = (e instanceof SyntaxError ? 'That isn\u2019t the saved data file.' : 'It didn\u2019t finish: ' + e.message) + ' Choose the file again. Nothing is added twice.';
      }
    };
  }
  open();
})();
