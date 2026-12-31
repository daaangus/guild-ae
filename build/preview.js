// Makes a private preview: the same page and code, with a made-up guild in place of the database and a banner on top.
//   node build/preview.js <empty output folder>      Never publish that folder to the main branch.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.resolve(process.argv[2]);
if (out.startsWith(root)) throw new Error('Choose a folder outside the repository, so the preview can never be published as the real page.');
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), t); };
const own = t => t.replace(/window\.claude\b/g, 'window.guildPreview').replace(/(?<![\w.])claude\.use\b/g, 'guildPreview.use');
let h = read('tools.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace('<title>Guild AE</title>', '<title>PREVIEW Guild AE</title>\n<meta name="claude:search" content="A preview of the Guild AE tools page for the browser game Astro Empires, with a made-up guild and sample data. It opens on the tools as the guild owner, whose Admin page has a Groups tab. A list in the banner shows the page as other members see it. Dark navy page with a bright yellow preview banner across the top.">')
  .replace('</head>', `<style>#pvw{position:fixed;inset:0 0 auto;height:34px;z-index:1000;display:flex;align-items:center;justify-content:center;padding:0 10px;background:#ffd84a;color:#101418;font:700 14px/1.2 system-ui,sans-serif;gap:12px;text-align:center}#pvw  :is(button,select){flex:0 1 auto;min-width:0;min-height:26px;padding:0 10px;border:1px solid #101418;border-radius:8px;background:none;color:inherit;font:inherit;white-space:nowrap;cursor:pointer}#pvw-f{position:fixed;inset:34px 0 0;width:100%;height:calc(100% - 34px);z-index:999;border:0;background:#0a2540}#pvw.in #pvw-r{display:none}@media(max-width:600px){#pvw{gap:6px;padding:0 6px;font-size:11px;line-height:1}#pvw span{flex:0 1 auto}#pvw #pvw-s{flex:none}#pvw :is(button,select){padding:0 6px;font-size:12px}}body{padding-top:34px}.appbar{top:34px!important}#gload{top:34px}@media(min-width:1180px){#rail{transform:translateY(34px)}}</style>\n</head>`)
  .replace('<div id="gload"', '<div id="pvw"><span>PREVIEW, sample data. Refresh to start over.</span><select id="pvw-r" aria-label="View as"></select><button type="button" id="pvw-s">Sign-in page</button></div>\n<iframe id="pvw-f" title="Sign-in page preview" hidden></iframe>\n<div id="gload"')
  .replace('<script src="js/supabase.js"></script>\n<script src="js/config.js"></script>', '<script src="js/sample.js"></script>');
if (!h.includes('js/sample.js') || !h.includes('id="pvw"')) throw new Error('the page changed: check build/preview.js');
put('index.html', h); put('js/sample.js', fs.readFileSync(path.join(__dirname, 'preview/sample.js'), 'utf8'));
put('js/store.js', own(read('js/store.js'))); put('js/names.js', read('js/names.js')); put('js/links.js', read('js/links.js')); put('js/tech.js', read('js/tech.js'));
put('js/account.js', read('js/account.js')); put('js/members.js', read('js/members.js')); put('js/groups.js', read('js/groups.js'));
// Settings reloads the page, so the made-up guild has to live through that; signing out shows the sign-in page's own preview in a frame
const swap = (t, a, b) => { if (!t.includes(a)) throw new Error('the page changed: check build/preview.js for ' + a); return t.replace(a, b); };
put('js/open.js', swap(swap(read('js/open.js'), 'await G.leave(); location.reload();', 'await G.leave(); window.previewKeep(); location.reload();'), "location.href = './#out';", "window.previewSignIn();"));
for (const f of fs.readdirSync(path.join(root, 'js/tools'))) put('js/tools/' + f, own(read('js/tools/' + f)));
for (const d of ['css', 'img', 'vendor']) for (const f of fs.readdirSync(path.join(root, d))) { fs.mkdirSync(path.join(out, d), { recursive: true }); fs.copyFileSync(path.join(root, d, f), path.join(out, d, f)); }
fs.rmSync(path.join(out, 'css/guild.css'));
require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'preview-signin.js'), path.join(out, 'signin')]);
