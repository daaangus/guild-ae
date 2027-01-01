// Makes a private preview of the sign-in page: the same page and code, with a made-up guild and a banner on top.
//   node build/preview-signin.js <empty output folder>      Never publish that folder to the main branch.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = path.resolve(process.argv[2]);
if (out.startsWith(root)) throw new Error('Choose a folder outside the repository, so the preview can never be published as the real page.');
const read = f => require('./stamp.js').bare(fs.readFileSync(path.join(root, f), 'utf8')), put = (f, t) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), t); };
const swap = (t, a, b) => { if (t.split(a).length !== 2) throw new Error('the page changed: check build/preview-signin.js for ' + a); return t.replace(a, () => b); };
let h = read('index.html').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, '');
h = swap(h, '<title>Guild AE</title>', '<title>PREVIEW Guild AE sign-in</title>\n<meta name="claude:search" content="A preview of the Guild AE sign-in page for the browser game Astro Empires, with a made-up guild and sample data. Sign in or create an account with a made-up username and password, then switch to the owner view to approve it. Dark navy page with a bright yellow preview banner.">');
h = swap(h, '</head>', `<link rel="stylesheet" href="css/members.css">
<style>#pvw{position:sticky;top:0;min-height:44px;z-index:1000;display:flex;align-items:center;justify-content:center;gap:12px;padding:4px 10px;background:#ffd84a;color:#101418;font:700 14px/1.2 system-ui,sans-serif;text-align:center}#pvw button{flex:none;min-height:36px;padding:0 10px;border:1px solid #101418;border-radius:8px;background:none;color:inherit;font:inherit}.bar{top:44px}.try{max-width:560px;margin:0 auto 24px;color:var(--mute)}#pv-own{max-width:1240px;margin:0 auto;padding:24px 18px}</style>
</head>`);
h = swap(h, '<header class="bar">', '<div id="pvw"><span></span><button type="button" id="pvw-r"></button></div>\n<section id="pv-own" hidden><h1>Members</h1><div id="pv-list"></div></section>\n<header class="bar">');
h = swap(h, '<main>', '<main>\n<p class="try">To try it: create an account with a made-up username and password, then press View as the owner to approve it or reset its password. Nothing you type is sent or kept, and a refresh starts over.</p>\n<section id="v-in" class="gate" hidden><h1>You\'re in</h1><p>On the real page, the tools open here.</p></section>');
h = swap(h, '<script src="js/supabase.js"></script>\n<script src="js/config.js"></script>', '<script src="js/sample-signin.js"></script>\n<script src="js/members.js"></script>');
let g = read('js/guild.js');
g = swap(g, "'removed', 'error']", "'removed', 'error', 'in']");
g = swap(g, "location.replace(location.hash === '#members' ? 'tools.html#members' : 'tools.html');", "show('in');");
g = swap(g, "history.replaceState(null, '', location.pathname); await load();", 'await load();');
g = swap(g, "  $('again').onclick", "  window.previewLoad = load;\n  $('again').onclick");
put('index.html', h); put('js/guild.js', g); put('js/sample-signin.js', read('build/preview/sample-signin.js'));
for (const f of ['js/account.js', 'js/members.js', 'css/guild.css', 'css/account.css', 'css/members.css']) put(f, read(f));
