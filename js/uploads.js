// Home's "Last uploads" panel: how long ago anyone pasted each server's player levels, and how long ago this member updated their own tech.
// Nothing new is saved for it: both dates were already kept with the levels and the tech.
(() => {
  const G = window.GUILD, H = 36e5, DAY = 24 * H, esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // the color limits, in days, from the member's settings (js/display.js): green under ok, yellow under mid, red from there on
  G.ages = () => G.colorAges('uploads');
  G.ageTone = ms => { const a = G.ages(); return ms == null ? 'no' : ms < a.ok * DAY ? 'ok' : ms < a.mid * DAY ? 'mid' : 'old'; };
  const n = (x, word) => x + ' ' + word + (x === 1 ? '' : 's') + ' ago';
  const ago = ms => ms < 6e4 ? 'Just now' : ms < H ? n(Math.floor(ms / 6e4), 'minute') : ms < DAY ? n(Math.floor(ms / H), 'hour') : n(Math.floor(ms / DAY), 'day');
  // the open Target finder knows a paste a moment before the store does
  const levelsAt = srv => { let at = G.levelsAt(srv); try { for (const x of AETF.levels(srv).values()) at = Math.max(at, x.at); } catch (e) { /* not open yet */ } return at; };
  let help = '';

  function cell(kind, srv, at, none) {
    const ms = at ? Math.max(0, Date.now() - at) : null, what = kind === 'levels' ? 'player levels' : 'your tech';
    const when = at ? new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';
    return `<button type="button" class="up up-${G.ageTone(ms)}" data-up="${kind}-${esc(srv)}" title="${at ? 'Uploaded ' + esc(when) + '. ' : ''}Press to upload ${what}" aria-label="${esc(srv)}, ${what}: ${at ? ago(ms) : none}. Press to upload"><i></i>${at ? ago(ms) : none}</button>`;
  }
  G.uploads = () => {
    const names = G.names(), rows = G.servers.map(s => { const t = G.tech(s); return `<tr><th scope="row">${esc(s)}</th><td>${cell('levels', s, levelsAt(s), 'Never uploaded')}</td><td>${cell('tech', s, t ? +t.at || 0 : 0, names[s] || t ? 'Never uploaded' : 'No account')}</td></tr>`; }).join('');
    const a = G.ages(), d = x => x + (x === 1 ? ' day' : ' days');
    return `<section class="panel up-p"><h2>Last uploads</h2><table class="up-t"><thead><tr><td></td><th scope="col">Player levels</th><th scope="col">Your tech</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="note">Green is under ${d(a.ok)}, yellow is under ${d(a.mid)}, red is older. Player levels count an upload by anyone in the guild. Press one to update it.</p>${help ? `<p class="up-help" role="status">In the game, open Ranks, then Players and Level, on ${esc(help)}. Copy the whole page and paste it into the box at the top of this page.</p>` : ''}</section>`;
  };
  const redraw = () => { if (window.AEHOME && window.AEN && AEN.tab === 'home') AEHOME.draw(); };
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-up]'); if (!b) return;
    const i = b.dataset.up.indexOf('-'), srv = b.dataset.up.slice(i + 1);
    if (b.dataset.up.slice(0, i) === 'tech') { AEMODE.go(AEMODE.byId('me')); setTimeout(() => { const x = document.querySelector(`.mt-srv[data-s="${srv}"]`); if (x) x.scrollIntoView({ block: 'start' }); }, 0); return; }
    help = srv; redraw(); document.getElementById('gpaste').focus();
  });
  // a paste made while Home is open shows at once
  document.addEventListener('ae-levels', () => { help = ''; redraw(); });
  document.addEventListener('guild-tech', redraw);
})();
