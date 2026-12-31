// On a computer, links to the game share one separate window, so this page stays put and the next link replaces what was there.
// Ctrl, Cmd, Shift and middle click work as usual, and phones open links as before.
(() => {
  const NAME = 'guildae-game', GAME = /^https:\/\/(\w+\.)?astroempires\.com\//, mouse = matchMedia('(hover:hover) and (pointer:fine)');
  const browserOpen = window.open.bind(window); // kept from the start, as a tool loaded later puts its own function under this name
  let win = null;
  // true if the link opened. The window has to keep its tie to this page, or the browser won't let the next link reuse it; so only the game's own site gets it.
  const open = url => {
    if (!mouse.matches || !GAME.test(url)) return false;
    // changing the address leaves the window where it is; window.open would bring it in front of this page
    if (win && !win.closed) try { win.location.href = url; return true; } catch (e) { win = null; }
    // to start with, the right half of the screen. After a reload this finds the window that is already open.
    const s = screen, w = Math.max(600, Math.round(s.availWidth / 2));
    win = browserOpen(url, NAME, `popup,width=${w},height=${s.availHeight},left=${(s.availLeft || 0) + s.availWidth - w},top=${s.availTop || 0}`);
    return !!win;
  };
  // for buttons that open the game; without a mouse, or if the window is blocked, a plain new tab
  window.openGame = url => { if (!open(url)) browserOpen(url, '_blank', 'noopener'); };
  const click = own => e => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (a && a.matches('.aeloc') === own && open(a.getAttribute('href') || '')) e.preventDefault();
  };
  // links on locations in text (.aeloc) keep their clicks from the rows around them, so those are caught on the way in
  addEventListener('click', click(true), true);
  // the rest are caught last, so a tool that uses the click itself (map dots on a narrow page) still can
  addEventListener('click', click(false));
})();
