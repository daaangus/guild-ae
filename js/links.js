// On a computer, links to the game share one normal browser tab: the next link replaces what was there and brings the tab to the front.
// The tab can be dragged out into its own window and is still reused.
// Ctrl, Cmd, Shift and middle click work as usual, and phones open links as before.
(() => {
  const NAME = 'guildae-game-tab', GAME = /^https:\/\/(\w+\.)?astroempires\.com\//, mouse = matchMedia('(hover:hover) and (pointer:fine)');
  const browserOpen = window.open.bind(window); // kept from the start, as a tool loaded later puts its own function under this name
  // true if the link opened. The tab has to keep its tie to this page, or the browser won't let the next link reuse it; so only the game's own site gets it.
  // Giving a size or any other window feature here would open a bare window without tabs, an address bar or a back button.
  const open = url => mouse.matches && GAME.test(url) && !!browserOpen(url, NAME);
  // for buttons that open the game; without a mouse, or if the tab is blocked, a plain new tab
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
