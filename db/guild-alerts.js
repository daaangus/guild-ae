// The sender: a Supabase Edge Function named guild-alerts, with "Verify JWT" switched off. db/release-1.3.sql calls it when a timer is due.
// Paste all of it into the function's index.ts. It needs no settings: the keys it signs with are made on the first call and kept in the database.
// Web push as in RFC 8291 (encryption, aes128gcm) and RFC 8292 (signing, VAPID).
const enc = new TextEncoder(), S = crypto.subtle;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let n = 0; for (const x of l) { o.set(x, n); n += x.length; } return o; };

// the database, as the sender
const secret = () => { try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return k.default || Object.values(k)[0] || ''; } catch (e) { return ''; } };
async function db(name, args) {
  const key = secret() || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), headers = { 'content-type': 'application/json', apikey: key };
  if (key.startsWith('eyJ')) headers.authorization = 'Bearer ' + key;
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/' + name, { method: 'POST', headers, body: JSON.stringify(args) }), t = await r.text();
  if (!r.ok) throw new Error(name + ': ' + r.status + ' ' + t.slice(0, 300));
  return t ? JSON.parse(t) : null;
}

const hkdf = async (salt, key, info, n) => new Uint8Array(await S.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await S.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));
async function encrypt(text, device) {
  const theirs = raw(device.p256dh), pair = await S.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), ours = new Uint8Array(await S.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(raw(device.auth), shared, join(enc.encode('WebPush: info\0'), theirs, ours), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await S.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  // header: salt, record size 4096, key length 65, our key. A 2 marks the last (only) record.
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), ours, new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2])))));
}
async function sign(endpoint, job, key) {
  const part = o => b64(enc.encode(JSON.stringify(o))), t = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: job.page });
  return 'vapid t=' + t + '.' + b64(await S.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(t))) + ', k=' + job.public_key;
}
// gives '' when sent, 'gone' when the push service no longer knows the device, or what went wrong
async function send(alert, device, job, key) {
  try {
    const body = await encrypt(JSON.stringify({ id: alert.id, title: alert.title, body: alert.body, at: alert.at, zone: alert.zone || undefined }), device);
    const ttl = Math.max(60, Math.round((alert.at - Date.now()) / 1000) + 600);
    const r = await fetch(device.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body,
      headers: { 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', ttl: String(ttl), urgency: 'high', authorization: await sign(device.endpoint, job, key) } });
    const said = r.ok ? '' : (await r.text()).slice(0, 150);
    return r.ok ? '' : r.status === 404 || r.status === 410 ? 'gone' : r.status + ' ' + said;
  } catch (e) { return String(e.message || e).slice(0, 150); }
}

async function work(pass) {
  let job = await db('take_alerts', { pass });
  if (job.need_keys) {
    const pair = await S.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    await db('alert_keys', { pass, pub: b64(await S.exportKey('raw', pair.publicKey)), priv: await S.exportKey('jwk', pair.privateKey) });
    job = await db('take_alerts', { pass });
  }
  if (!job.alerts.length) return 0;
  const { kty, crv, x, y, d } = job.private_key, key = await S.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), gone = new Set();
  // sent when at least one device took it; with none left to try, there is nobody to send it to
  const results = await Promise.all(job.alerts.map(async a => {
    const got = await Promise.all(a.devices.map(async v => { const s = await send(a, v, job, key); if (s === 'gone') gone.add(v.id); return s; })), bad = got.filter(s => s && s !== 'gone');
    return { user_id: a.user_id, id: a.id, sent: got.includes(''), problem: got.includes('') ? null : bad[0] || 'This device\u2019s alerts were switched off' };
  }));
  await db('alerts_done', { pass, results, gone: [...gone] });
  return results.filter(r => r.sent).length;
}
Deno.serve(async req => {
  const pass = req.headers.get('x-guild-token'); if (!pass) return new Response('no', { status: 401 });
  try { return Response.json({ sent: await work(pass) }); } catch (e) { console.error(e); return new Response('failed', { status: 500 }); }
});
