// Pasting part of a galaxy, or a base page without its top lines, never takes other saved bases away. Made-up pages only.
//   node build/preview.js <folder>, serve it on 8200, then node test/galaxy.js <chrome>
const { chromium } = require('playwright-core'), assert = require('assert');
const TOP = ['Base Name\tLocation', 'Sample Rock\tC01:23:45:60'], ROUTES = ['Trade Routes', 'Linked to\tPlayer\tDistance\tStatus', 'Other (C01:34:56:10)\tSample Vega\t40\tActive', 'Far (C02:11:22:30)\tSample Vega\t200\tActive'],
  OWNER = ['Base Owner\t[TEST] Sample Nova'], REST = ['Economy\t120', 'Pillage value 5,000 credits', 'Fleet', 'Player', 'Arrival', 'Size', 'Fleet 1\t[TEST] Sample Nova\t\t1,500', 'Defenses (100%)', 'Barracks', 'Laser Turrets', '5 / 5', '10 / 10'];
const j = (...a) => a.flat().join('\n'), HB = 'Base\tLocation\tOwner\tOccupier', HF = 'Fleet\tPlayer\tLocation\tArrival\tSize', full = j(TOP, ROUTES, OWNER, REST);
const all = n => [HB, ...Array.from({ length: n }, (_, i) => `New ${i}\tC01:${23 + Math.floor(i / 3) * 9}:${40 + (i % 3) * 7}:21\tSample Vega\t`)];
// name, page, bases and fleets saved for C01 afterwards (18 and 12 before, 10 of them other people's), whether the page of C01:23:45:60 is saved, whether it is refused
const CASES = [
  ['whole base page', full, 18, 11, true], ['Windows line ends', full.replace(/\n/g, '\r\n'), 18, 11, true], ['spaces for tabs', full.replace(/\t/g, '  '), 18, 10, true], ['one cell per line', full.replace(/\t/g, '\n'), 18, 10, true],
  ['no heading', j(TOP[1], ROUTES, OWNER, REST), 18, 11, true], ['no heading or owner', j(TOP[1], ROUTES, REST), 18, 11, true], ['no location', j(ROUTES, REST), 18, 10, false, true], ['trade routes only', j(ROUTES), 18, 10, false, true],
  ['two bases', j(HB, 'New Rock\tC01:23:45:60\tSample Vega\t', 'Renamed\tC01:23:40:21\tSample Orion\t'), 19, 10, false], ['whole galaxy again', j(all(17)), 17, 10, false],
  ['one fleet', j(HF, 'Raid\tSample Kite\tC01:23:40:21\t\t700'), 18, 10, false], ['whole fleets again', j(HF, ...[0, 1, 2, 3, 4, 5, 6].map(i => `Raid\tSample Kite\tC01:${23 + i * 9}:40:21\t\t700`)), 18, 7, false],
  ['a galaxy not saved yet', j(HB, 'New Rock\tC05:23:45:60\tSample Vega\t', 'New Reef\tC05:23:45:61\tSample Vega\t'), 18, 10, false]];
// one astro's page, opened from the game's map
const astro = (loc, base, fleets) => j('1 Jan 2027, 00:00:00', 'Server: Cosmos', `Galaxy C01 > Region 23 > System 40 > Astro 21       (${loc})    Bookmark`, ' \t', 'Astro Type: Planet', 'Terrain: Rocky', 'Metal\t4', base ? ['Base\tOwner\tOccupier\tEconomy', base] : [], ' ', 'Recorded data from 3 hour(s) ago.', ' Move fleet here', fleets.length ? ['Fleet', 'Player', 'Arrival', 'Size', ...fleets, ' '] : [], '\tShow fleets summary');
const NEAR = astro('C01:23:40:21', 'Rock 13\t[TEST] Sample Nova\t\t163 / 170', ['Recorded data\t[TEST] Sample Nova\t\t20,000', 'Raid\t[TEST] Sample Kite\t5:01:08 - Today @ 23:11:55\t66,900 (15)']);
CASES.push(['astro page', NEAR, 18, 11, false], ['astro page, coded arrows', NEAR.replace(/ > /g, ' &gt; '), 18, 11, false], ['astro page, new base', NEAR.replace('C01:23:40:21', 'C01:23:45:60'), 19, 12, false], ['astro page, nothing there', astro('C01:23:40:21', '', []), 18, 10, false]);
(async () => {
  const br = await chromium.launch({ executablePath: process.argv[2], args: ['--no-sandbox'] });
  await Promise.all(CASES.map(async ([name, text, b, f, page, no]) => {
    const p = await br.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    // look straight at the made-up database, where the whole guild's data would be
    await p.route('**/js/sample.js', async r => { const x = await r.fetch(), t = (await x.text()).replace('const stamp', 'window.__T=T;const stamp'); assert(t.includes('__T')); r.fulfill({ response: x, body: t }); });
    await p.goto('http://localhost:8200/'); await p.waitForFunction(() => !document.getElementById('gload') && window.AEMODE);
    const rows = () => p.evaluate(() => Object.fromEntries(__T.records.filter(r => !r.deleted && /^tf(gal|base)$/.test(r.coll)).map(r => [r.coll + ' ' + r.id, r.data.d]))), was = await rows();
    await p.evaluate(t => { const x = document.getElementById('gpaste'); x.value = t; x.dispatchEvent(new Event('paste')); }, text); await p.waitForTimeout(3000);
    const now = await rows(), msg = await p.locator('#tf-msg').textContent(), B = now['tfgal Cosmos-C01-b'], F = now['tfgal Cosmos-C01-f'], mine = await p.evaluate(() => GUILD.names().Cosmos.replace(/\[.*?\]/g, '').trim().toLowerCase()), others = F.l.filter(r => !r[2].toLowerCase().endsWith(mine));
    assert.deepEqual([B.l.length, others.length], [b, f], name + ': ' + msg + [B.l.length, others.length]); assert.equal(!!now['tfbase Cosmos|C01:23:45:60'], page, name); assert.equal(/nothing was saved/.test(msg), !!no, name + ': ' + msg); assert(!now['tfgal Cosmos-C02-f'], name);
    if (name === 'two bases') { assert.equal(B.at, was['tfgal Cosmos-C01-b'].at); assert(B.l.some(r => r[1] === 'Renamed')); assert(/kept the other 17/.test(msg), msg); }
    if (name === 'whole galaxy again') assert(B.at > was['tfgal Cosmos-C01-b'].at);
    if (/not saved yet/.test(name)) assert.equal(now['tfgal Cosmos-C05-b'].l.length, 2);
    if (/^astro page(, coded arrows)?$/.test(name)) {
      assert.deepEqual(B.l.find(r => r[0] === 'C01:23:40:21'), ['C01:23:40:21', 'Rock 13', '[TEST] Sample Nova', '', 163]);
      assert.deepEqual(F.l.filter(r => r[0] === 'C01:23:40:21').map(r => r.slice(1)), [['3 hour(s) ago', '[TEST] Sample Nova', 20000, 0, 1], ['Raid', '[TEST] Sample Kite', 66900, 1, 0, Date.UTC(2026, 11, 31, 23) + 18068e3]]); assert(/Everything else saved in C01 was kept/.test(msg));
    }
    // still there after opening the page again is the same thing: these rows are what gets loaded
    assert.deepEqual(errs, [], name); await p.close(); console.log('ok ', name);
  }));
  console.log('galaxy passed'); await br.close();
})().catch(e => { console.error('FAILED', e.stack.slice(0, 700)); process.exit(1); });
