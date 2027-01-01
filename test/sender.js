// Runs db/guild-alerts.js, the sender, in Node: its database calls go to the local test database, its push messages to push(url, options).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
module.exports = (db, push) => {
  const E = v => v === null ? 'null' : "'" + String(typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''") + "'", arr = v => Array.isArray(v) && v.every(x => typeof x === 'string') ? "array[" + v.map(E) + "]::uuid[]" : E(v);
  let handler; const Deno = { env: { get: k => ({ SUPABASE_URL: 'http://db', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_test"}' })[k] }, serve: h => { handler = h; } };
  const fetch = async (url, o) => {
    const m = String(url).match(/^http:\/\/db\/rest\/v1\/rpc\/(\w+)$/); if (!m) return push(String(url), o);
    if (o.headers.apikey !== 'sb_secret_test') return new Response('no', { status: 401 });
    const args = Object.entries(JSON.parse(o.body)).map(([k, v]) => k + '=>' + (k === 'gone' ? arr(v) : E(v))).join();
    try { const t = execFileSync('psql', ['-qAtX', '-d', db, '-v', 'ON_ERROR_STOP=1'], { input: 'set role service_role; select public.' + m[1] + '(' + args + ');', stdio: 'pipe' }).toString().trim(); return new Response(t || 'null'); } catch (e) { return new Response(String(e.stderr), { status: 400 }); }
  };
  new Function('Deno', 'fetch', fs.readFileSync(path.join(__dirname, '../db/guild-alerts.js'), 'utf8'))(Deno, fetch);
  return token => handler(new Request('http://fn/', { method: 'POST', headers: token ? { 'x-guild-token': token } : {} }));
};
