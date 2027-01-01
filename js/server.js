// The server buttons in the top bar are one switch for the whole page. Every tool still has its own set there, so this keeps the sets on one server.
// A tool asks GUILD.server() which server to show, or has a set of its own in #srvbar and gets it pressed for it. 'ae-server' says that it changed.
(() => {
  const G = window.GUILD, bar = document.getElementById('srvbar'), val = b => b.dataset.v || b.dataset.s || '';
  const sets = () => [...bar.children].filter(d => d.querySelector('button')), pressed = d => { const b = d.querySelector('[aria-pressed="true"]'); return b ? val(b) : ''; };
  const last = new Map(); let cur = '', busy = false;
  G.server = () => G.servers.includes(cur) ? cur : G.servers[0];
  function align() {
    busy = true;
    try {
      for (const d of sets()) {
        const b = pressed(d) !== cur && [...d.querySelectorAll('button')].find(x => val(x) === cur);
        if (b) try { b.click(); } catch (e) { console.error(e); }
      }
      for (const d of sets()) last.set(d.id, pressed(d));
    } finally { busy = false; }
  }
  G.setServer = s => { if (!G.servers.includes(s) || s === cur) return; cur = s; align(); document.dispatchEvent(new Event('ae-server')); };
  // a press, or a tool that moved to the server of what was just pasted or opened
  function look() {
    if (busy) return;
    const moved = sets().find(d => last.get(d.id) && pressed(d) && pressed(d) !== last.get(d.id) && pressed(d) !== cur);
    if (moved) G.setServer(pressed(moved)); else align();
  }
  document.addEventListener('DOMContentLoaded', () => {
    // this comes twice: from the browser, and from js/open.js once every tool has read its saved data. Pressing a button before that would make a tool save while it is still blank.
    if (!window.AEN) return;
    // start on the server of the tool in view, which kept the last pick
    const seen = sets().find(d => !d.hidden) || sets()[0]; cur = seen && pressed(seen) || G.servers[0]; align(); document.dispatchEvent(new Event('ae-server'));
    new MutationObserver(look).observe(bar, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  });
})();
