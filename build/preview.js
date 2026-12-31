// Makes a private preview: the same page and code, with a made-up guild in place of the database and a banner on top.
//   node build/preview.js <empty output folder>      Never publish that folder to the main branch.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.resolve(process.argv[2]);
if (out.startsWith(root)) throw new Error('Choose a folder outside the repository, so the preview can never be published as the real page.');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), t); };
const own = t => t.replace(/window\.claude\b/g, 'window.guildPreview').replace(/(?<![\w.])claude\.use\b/g, 'guildPreview.use');
let h = read('tools.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace('<title>Guild AE</title>', '<title>PREVIEW Guild AE</title>\n<meta name="claude:search" content="A preview of the Guild AE tools page for the browser game Astro Empires, with a made-up guild and sample data. It opens on the first-visit page and then the tools. Dark navy page with a bright yellow preview banner across the top.">')
  .replace('</head>', `<style>#pvw{position:fixed;inset:0 0 auto;height:34px;z-index:1000;display:flex;align-items:center;justify-content:center;padding:0 10px;background:#ffd84a;color:#101418;font:700 14px/1.2 system-ui,sans-serif;text-align:center}body{padding-top:34px}.appbar{top:34px!important}#gload{top:34px}@media(min-width:1180px){#rail{transform:translateY(34px)}}</style>\n</head>`)
  .replace('<div id="gload"', '<div id="pvw">PREVIEW, sample data. Refresh to start over.</div>\n<div id="gload"')
  .replace('<script src="js/supabase.js"></script>\n<script src="js/config.js"></script>', '<script src="js/sample.js"></script>');
if (!h.includes('js/sample.js') || !h.includes('id="pvw"')) throw new Error('the page changed: check build/preview.js');
put('index.html', h); put('js/sample.js', fs.readFileSync(path.join(__dirname, 'preview/sample.js'), 'utf8'));
put('js/store.js', own(read('js/store.js'))); put('js/names.js', read('js/names.js'));
put('js/open.js', read('js/open.js').replace("nav.append(el('span', r.me.name), m, out);", "nav.append(el('span', r.me.name));"));
for (const f of fs.readdirSync(path.join(root, 'js/tools'))) put('js/tools/' + f, own(read('js/tools/' + f)));
for (const d of ['css', 'img', 'vendor']) for (const f of fs.readdirSync(path.join(root, d))) { fs.mkdirSync(path.join(out, d), { recursive: true }); fs.copyFileSync(path.join(root, d, f), path.join(out, d, f)); }
fs.rmSync(path.join(out, 'css/guild.css'));
