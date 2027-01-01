// Getting game pages in on a phone: a Paste button and an Add saved pages button in place of the paste box. Both hand the page's text to that box (#gpaste), so every tool reads it as usual.
// iPhone's Safari can't select a whole page, but it can save one: Share, Options, Web Archive, Save to Files. The member saves and picks the files; nothing here opens or loads the game.
(() => {
  const G = window.GUILD, el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props), wait = ms => new Promise(r => setTimeout(r, ms));
  const HOW = 'In Safari, open the page in the game and tap Share, then Options. Choose Web Archive, tap Done, then Save to Files. Then tap Saved pages here and pick one or more.';

  // ---- a web archive is a binary property list. Gives {url, html, css: {address: text}}
  const readArchive = buf => {
    const v = new DataView(buf), n = buf.byteLength, num = (p, s) => { let r = 0; for (let i = 0; i < s; i++) r = r * 256 + v.getUint8(p + i); return r; };
    const os = v.getUint8(n - 26), rs = v.getUint8(n - 25), top = num(n - 16, 8), table = num(n - 8, 8);
    // lists and groups hand out their parts only when asked, so pictures are never unpacked
    const get = i => {
      let p = num(table + i * os, os); const b = v.getUint8(p++), t = b >> 4; let l = b & 15;
      if (t >= 4 && t !== 8 && l === 15) { const s = 1 << (v.getUint8(p++) & 15); l = num(p, s); p += s; }
      if (t === 4) return new Uint8Array(buf, p, l);
      if (t === 5) return new TextDecoder().decode(new Uint8Array(buf, p, l));
      if (t === 6) return new TextDecoder('utf-16be').decode(new Uint8Array(buf, p, l * 2));
      if (t === 10) return Array.from({ length: l }, (_, k) => () => get(num(p + k * rs, rs)));
      if (t === 13) { const o = {}; for (let k = 0; k < l; k++) o[get(num(p + k * rs, rs))] = () => get(num(p + (l + k) * rs, rs)); return o; }
      return null;
    };
    const text = r => { const d = r.WebResourceData(); let c = 'utf-8'; try { c = new TextDecoder(r.WebResourceTextEncodingName()).encoding; } catch (e) { /* not named */ } return new TextDecoder(c).decode(d); };
    const root = get(top), main = root.WebMainResource(), css = {};
    for (const f of root.WebSubresources ? root.WebSubresources() : []) { const r = f(); if (/css/.test(r.WebResourceMIMEType ? r.WebResourceMIMEType() : '')) css[r.WebResourceURL()] = text(r); }
    return { url: main.WebResourceURL ? main.WebResourceURL() : '', html: text(main), css };
  };
  // the page's text exactly as selecting and copying all of it gives, tabs between columns included. The frame can't run scripts or load anything.
  const asCopied = ({ url, html, css }) => new Promise((done, fail) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const x of doc.querySelectorAll('script,iframe,frame,object,embed,base,meta,noscript')) x.remove();
    // the page's own styles came along in the file; they keep hidden menus out of the text
    for (const l of doc.querySelectorAll('link')) {
      let u = ''; try { u = new URL(l.getAttribute('href'), url).href; } catch (e) { /* no address */ }
      if (css && css[u] && /stylesheet/i.test(l.rel)) { const s = doc.createElement('style'); s.textContent = css[u]; l.replaceWith(s); } else l.remove();
    }
    const m = doc.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = "default-src 'none'; style-src 'unsafe-inline'"; doc.head.prepend(m);
    const f = el('iframe', '', { title: 'Saved page', tabIndex: -1 }); f.setAttribute('sandbox', 'allow-same-origin'); f.setAttribute('aria-hidden', 'true');
    f.style.cssText = 'position:fixed;left:-9999px;top:0;border:0;width:' + innerWidth + 'px;height:800px';
    const late = setTimeout(() => { f.remove(); fail(new Error('timed out')); }, 10000);
    f.onload = () => {
      clearTimeout(late); let t = '';
      try { const s = f.contentWindow.getSelection(); s.selectAllChildren(f.contentDocument.body); t = s.toString(); } catch (e) { f.remove(); return fail(e); }
      f.remove(); done(t);
    };
    f.srcdoc = '<!DOCTYPE html>' + doc.documentElement.outerHTML; document.body.append(f);
  });
  const readFile = async file => {
    const buf = await file.arrayBuffer(), head = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(400, buf.byteLength)));
    if (head.startsWith('bplist00')) return asCopied(readArchive(buf));
    if (/^\s*(<!doctype html|<html)/i.test(head)) return asCopied({ url: '', html: new TextDecoder().decode(buf), css: {} });
    return '';
  };

  // ---- when a page was read. A saved page counts from the game clock on it, or else from when its file was made; js/tools/10.js asks this.
  let at = 0;
  G.readAt = () => at || Date.now();
  G.older = t => !!at && t > at; // what is saved is newer than the saved page being read, so it stays
  const AHEAD = 3599e3; // the game's clock on both servers, as in js/tools/09.js
  const madeAt = (text, file) => {
    const now = Date.now(), f = file.lastModified > 0 && file.lastModified < now ? file.lastModified : now, c = window.AEV && AEV.copiedAt(text, now, AHEAD);
    return c && c.clock ? c.at : f;
  };

  // ---- the buttons
  const start = () => {
    const tools = document.getElementById('gtools'), box = document.getElementById('gpaste'), pop = document.getElementById('gpp');
    if (!tools || !box || !pop || !matchMedia('(hover:none) and (pointer:coarse)').matches) return;
    const bar = el('div', '', { id: 'gim' }), paste = el('button', 'Paste', { type: 'button' }), add = el('button', 'Saved pages', { type: 'button' }), pick = el('input', '', { type: 'file', multiple: true, hidden: true }), out = el('div', '', { id: 'gim-out', hidden: true });
    // no file type is named, because iPhone greys out web archives when one is
    pick.setAttribute('aria-label', 'Saved game pages'); out.setAttribute('role', 'status'); bar.append(paste, add, pick);
    tools.classList.add('touch'); tools.prepend(bar); document.getElementById('gbox').append(out);
    // the Paste help button sits beside these two, and in the paste box while that is shown
    const help = document.getElementById('ph-b'), typing = on => { tools.classList.toggle('typing', on); if (help) (on ? document.getElementById('gbox') : bar).append(help); };
    typing(false); if (help) help.addEventListener('click', () => { out.hidden = true; });
    const feed = t => { box.value = t; box.dispatchEvent(new Event('paste')); };
    const closePop = () => { const x = pop.querySelector('[data-x]'); if (x) x.click(); };
    const show = (...nodes) => { closePop(); const x = el('button', '\u2715', { type: 'button', className: 'px', ariaLabel: 'Close', onclick: () => { out.hidden = true; } }); out.replaceChildren(...nodes, x); out.hidden = false; };
    const byHand = why => { typing(true); show(el('p', why + ' Press and hold the box above, then tap Paste.')); box.focus(); };
    box.addEventListener('paste', () => { typing(false); out.hidden = true; });

    paste.onclick = async () => {
      out.hidden = true;
      let t; try { t = await navigator.clipboard.readText(); } catch (e) { return byHand('I couldn\u2019t read what you copied.'); }
      if (!t.trim()) return show(el('p', 'There is no copied text. Copy a game page first, then tap Paste.'), el('p', 'To skip selecting a long page: ' + HOW, { className: 'pm' }));
      feed(t);
    };
    // the first time on a device, how to save a page comes before the file list
    const SEEN = 'ae-saved-pages', known = () => { try { return localStorage.getItem(SEEN); } catch (e) { return '1'; } };
    add.onclick = () => {
      if (known()) return pick.click();
      show(el('p', HOW.replace('tap Saved pages here and pick', 'come back here and pick')), el('button', 'Choose saved pages', { type: 'button', className: 'go', onclick: () => pick.click() }));
    };
    pick.onchange = async () => {
      const files = [...pick.files]; pick.value = ''; if (!files.length) return; try { localStorage.setItem(SEEN, '1'); } catch (e) { /* asked again next time */ }
      paste.disabled = add.disabled = true; const done = [];
      try {
        // oldest first, so the newest copy of a page is the one that stays
        const pages = [];
        for (const [i, f] of files.entries()) { show(el('p', 'Opening ' + (i + 1) + ' of ' + files.length + '\u2026')); let t = ''; try { t = await readFile(f); } catch (e) { console.error(e); } if (t.trim()) pages.push({ t, f, at: madeAt(t, f) }); else done.push([false, f.name + ': not a saved web page.']); }
        pages.sort((a, b) => a.at - b.at);
        for (const [i, p] of pages.entries()) {
          show(el('p', 'Reading ' + (i + 1) + ' of ' + pages.length + '\u2026'));
          for (const id of ['ev-msg', 'tf-msg', 'mt-msg', 'tz-msg', 'tech-saved', 'inv-pasteMsg']) { const e = document.getElementById(id); if (e) e.textContent = ''; } // so the same answer twice still counts as one
          at = p.at; feed(p.t); await wait(900); // the tools take up to 700 ms to say what they did
          const first = pop.querySelector('p'), more = pop.querySelector('.pm'), said = first ? first.textContent.trim() : '', ok = !!pop.querySelector('[data-open]');
          done.push([ok, ok ? (more && !more.hidden && more.textContent.trim()) || said : p.f.name + ': ' + (pop.querySelector('[data-k]') ? 'I couldn\u2019t tell what that page is.' : said || 'nothing was read.')]);
          closePop();
        }
      } finally { at = 0; paste.disabled = add.disabled = false; }
      const n = done.filter(d => d[0]).length, list = el('ul');
      for (const [ok, s] of done) list.append(el('li', s, { className: ok ? 'ok' : 'bad' }));
      show(el('p', 'Read ' + n + ' of ' + done.length + (done.length === 1 ? ' page.' : ' pages.')), list, ...(n < done.length ? [el('p', HOW, { className: 'pm' })] : []));
    };
  };
  G.phoneImport = start; G.savedPage = { readArchive, asCopied };
})();
