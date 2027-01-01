// The database and sender side of alerts: who can do what, when an alert goes out, and that a device can really read it.
//   node test/alerts-db.js    Makes its own database, guildalerts. Needs local Postgres and the http_ece package.
const { execFileSync } = require('child_process'), crypto = require('crypto'), assert = require('assert'), ece = require('http_ece'), path = require('path'), fs = require('fs');
const DB = 'guildalerts', root = path.join(__dirname, '..'), run = (input, db = DB) => execFileSync('psql', ['-qAtX', '-d', db, '-v', 'ON_ERROR_STOP=1'], { input, stdio: 'pipe', env: { ...process.env, PGOPTIONS: '-c client_min_messages=warning' } }).toString().trim();
const u = i => '00000000-0000-0000-0000-00000000000' + i, as = (i, q) => run(i ? `set role authenticated; set request.uid='${u(i)}'; ${q}` : `set role anon; ${q}`), no = (i, q, re) => assert.throws(() => as(i, q), e => (re || /./).test(String(e.stderr)), 'should be refused: ' + q);
const file = f => fs.readFileSync(path.join(root, f), 'utf8'), release = file('db/release-1.3.sql').replace(/^create extension.*$/gm, '');
run(`drop database if exists ${DB}`, 'postgres'); run(`create database ${DB}`, 'postgres');
run(file('test/fake-supabase.sql').replace(/^create role.*$/m, '')); run(file('db/setup.sql')); run(file('test/fake-push.sql'));
run(`insert into auth.users(id,raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000'||n)::uuid, json_build_object('full_name','P'||n)::jsonb from generate_series(1,5) n; update members set role='owner' where user_id='${u(1)}'; update members set role='member' where user_id in ('${u(3)}','${u(4)}'); insert into private_records(user_id,coll,id,data) values('${u(3)}','doc','x','{"a":1}');`);
run(release); run(release); // twice: safe to run again
assert.equal(run("select count(*) from backup.private_records_before_release_1_3"), '1'); assert.equal(run('select count(*) from cron.job'), '2');
const token = run('select token from push.config'), calls = () => { const n = +run('select count(*) from net.calls'); run('delete from net.calls'); return n; };
assert.equal(calls(), 2, 'called to make its keys');
// a device: its own keys, and what it gets
const device = (host, id) => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16); return { e, auth, url: 'https://' + host + '/' + id, sql: `select save_device('https://${host}/${id}','${e.getPublicKey('base64url')}','${auth.toString('base64url')}','Test phone')` }; };
const got = []; let answer = () => 201;
const push = async (url, o) => { got.push({ url, o }); const s = answer(url); return new Response(null, { status: s }); };
const call = require('./sender.js')(DB, push), read = (d, m) => {
  const [, t, k] = m.o.headers.authorization.match(/^vapid t=(.+), k=(.+)$/), [h, p, s] = t.split('.'), pub = Buffer.from(k, 'base64url'), key = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') } });
  assert(crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'signature'); const c = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(c.aud, new URL(d.url).origin); assert(c.exp > Date.now() / 1e3 && c.exp < Date.now() / 1e3 + 86400); assert.equal(k, as(3, 'select alert_key()'));
  return JSON.parse(ece.decrypt(Buffer.from(m.o.body), { version: 'aes128gcm', privateKey: d.e, authSecret: d.auth.toString('base64url') }));
};
const list = (i, l) => as(i, `select save_alerts('${JSON.stringify(l)}')`), now = Date.now(), M = 6e4, due = () => run("update alerts set fire_at=now()-interval '1 second', held_until=null"), q = s => run(s);
(async () => {
  assert.equal(as(3, 'select alert_key()'), ''); assert.equal((await call()).status, 401); assert.equal((await call('wrong')).status, 500);
  assert.deepEqual(await (await call(token)).json(), { sent: 0 }); assert.equal(as(3, 'select alert_key()').length, 87); const k = as(3, 'select alert_key()'); await call(token); assert.equal(as(3, 'select alert_key()'), k, 'keys are made once');
  q('select push.tick()'); assert.equal(calls(), 0, 'nothing due, no call');
  // access
  const A = device('web.push.apple.com', 'a'), B = device('fcm.googleapis.com', 'b');
  no(5, A.sql, /guild members/); no(0, A.sql); no(5, "select save_alerts('[]')", /guild members/); assert.equal(as(5, 'select alert_key()'), ''); no(0, 'select alert_key()');
  for (const bad of ['https://evil.example/x', 'http://web.push.apple.com/x', 'https://web.push.apple.com@evil.example/', 'https://evilpush.apple.com.evil.example/', 'https://notgoogle.com/']) no(3, A.sql.replace(A.url, bad), /check constraint/);
  for (const f of [`take_alerts('${token}')`, `alerts_done('${token}','[]','{}')`, `alert_keys('${token}','a','{}')`, 'push.tick()']) no(3, 'select ' + f, /permission denied/);
  no(3, 'select * from push.config', /permission denied/); no(3, 'select * from backup.private_records_before_release_1_3', /permission denied/); no(3, "insert into alerts(user_id,id,title,ends_at,fire_at) values('" + u(3) + "','z','z',now(),now())", /permission denied/); no(3, "update alert_devices set label='x'", /permission denied/);
  as(3, A.sql); as(3, A.sql); as(3, B.sql); assert.equal(as(3, 'select count(*) from alert_devices'), '2'); assert.equal(as(4, 'select count(*) from alert_devices'), '0'); as(4, 'delete from alert_devices'); assert.equal(q('select count(*) from alert_devices'), '2');
  // when it goes out
  const t = { id: 'Cosmos|w|1', title: 'Fleet \u201cÆ\u201d lands', body: 'It\'s yours'.replace("'", "\u2019"), at: now + 30 * M, lead: 5, zone: 'Asia/Tokyo' };
  list(3, [t, { ...t, id: 'soon', at: now + 2 * M, lead: 5 }, { ...t, id: 'past', at: now - M }]);
  assert.equal(q("select string_agg(id||' '||round(extract(epoch from ends_at-fire_at)),',' order by id) from alerts"), 'Cosmos|w|1 300,soon 0'); assert.equal(as(4, 'select count(*) from alerts'), '0'); assert.deepEqual(await (await call(token)).json(), { sent: 0 });
  due(); q('select push.tick()'); assert.equal(calls(), 1); list(3, [t]); assert.equal(q('select count(*) from alerts where fire_at<now()'), '1', 'saving the same list again does not put it off');
  assert.deepEqual(await (await call(token)).json(), { sent: 1 }); assert.equal(got.length, 2);
  for (const d of [A, B]) assert.deepEqual(read(d, got.find(g => g.url === d.url)), { id: t.id, title: t.title, body: t.body, at: t.at, zone: 'Asia/Tokyo' });
  assert.equal(got[0].o.headers.urgency, 'high'); assert(+got[0].o.headers.ttl > 2000 && !('user-agent' in got[0].o.headers));
  await call(token); assert.equal(got.length, 2, 'sent once'); q('select push.tick()'); assert.equal(calls(), 0);
  // pasted again, a few seconds off: not again. Really moved: again.
  list(3, [{ ...t, at: t.at + 20000 }]); due(); await call(token); assert.equal(got.length, 2);
  list(3, [{ ...t, at: t.at + 60 * M }]); assert.equal(q("select sent_at is null and fire_at>now() from alerts"), 't'); list(3, []); assert.equal(q('select count(*) from alerts'), '0', 'called off');
  // a push service that is down is tried again, three times; a device it no longer knows is forgotten
  got.length = 0; answer = () => 503; list(3, [t]); for (let i = 0; i < 5; i++) { due(); await call(token); } assert.equal(got.length, 6); assert.match(as(3, 'select problem from alerts'), /^503/);
  answer = url => url === A.url ? 410 : 201; list(3, []); list(3, [t]); due(); assert.deepEqual(await (await call(token)).json(), { sent: 1 }); assert.equal(as(3, 'select endpoint from alert_devices'), B.url);
  // late: ten minutes at most. Removed from the guild: nothing. Someone else signs in on the same device: theirs.
  got.length = 0; answer = () => 201; list(3, []); list(3, [t]); q("update alerts set ends_at=now()-interval '11 minutes'"); due(); await call(token); assert.equal(got.length, 0);
  list(3, [t]); due(); q(`update members set role='removed' where user_id='${u(3)}'`); await call(token); assert.equal(got.length, 0); no(3, "select save_alerts('[]')"); q(`update members set role='member' where user_id='${u(3)}'`);
  as(4, B.sql); await call(token); assert.equal(got.length, 0); assert.equal(as(3, 'select count(*) from alert_devices'), '0');
  // the test button
  as(4, 'select test_alert()'); assert.equal(calls(), 1); await call(token); assert.equal(read(B, got[0]).title, 'Test alert'); no(4, 'select test_alert()', /Wait/); list(4, []); assert.equal(as(4, "select sent_at is not null from alerts where id='test'"), 't');
  for (let i = 0; i < 12; i++) as(4, device('fcm.googleapis.com', 'n' + i).sql); assert.equal(as(4, 'select count(*) from alert_devices'), '10');
  no(4, `select save_alerts('${JSON.stringify(Array(301).fill(t))}')`, /list of timers/); no(4, "select save_alerts('{}')"); as(4, "delete from alert_devices"); assert.equal(as(4, 'select count(*) from alert_devices'), '0');
  console.log('alerts: database and sender ok');
})().catch(e => { console.error(e); process.exit(1); });
