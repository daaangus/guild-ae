// The version under the name at the top left, and the About page it opens, which is also in the account menu. The version and the notes come from js/notes.js.
// Everyone can open the page, and sees who built it and the version. The description and the patch notes are for categories with the 'notes' permission.
(() => {
  const G = window.GUILD, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props), v = G.notes[0][0];
  G.version = v;
  const day = d => new Date(d + 'T12:00').toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
  G.aboutPage = () => {
    const a = document.getElementById('ver'), box = document.getElementById('ab-notes'); a.textContent = 'v' + v; a.setAttribute('aria-label', 'Version ' + v + ', about this page');
    document.getElementById('ab-v').textContent = 'Version ' + v;
    if (!G.can('notes')) { box.remove(); return document.getElementById('ab-d').remove(); }
    document.getElementById('ab-d').hidden = false;
    box.append(el('h2', 'Patch notes'));
    for (const [n, at, all] of G.notes) {
      const list = all.map(x => typeof x === 'string' ? x : G.can(Object.keys(x)[0]) && Object.values(x)[0]).filter(Boolean); if (!list.length) continue;
      const s = el('section', '', { className: 'ab-r' }), h = el('h3', 'Version ' + n), ul = el('ul'); if (at) h.append(' ', el('small', day(at)));
      ul.append(...list.map(x => el('li', x))); s.append(h, ul); box.append(s);
    }
    box.hidden = false;
  };
})();
