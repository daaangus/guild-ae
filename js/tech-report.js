// "Copy tech" in the right-click menu on a player's name: that player's newest known tech as a battle report, which battle calculators read.
// The layout is the game's own, line by line: tabs between cells, three spaces before "lvl". Units and quantities are made up; only the Attack, Armour and Shield numbers count.
// The player defends. Every known tech shows in the numbers, and nothing shows that isn't known. build/copy-tech.js puts it in the menu, test/copy-tech.js checks it.
(() => {
  const G = window.GUILD;
  // one unit per weapon tech, in the game's order: [unit, weapon tech, attack, armour, shield], as in js/tools/05.js. The last two only help to show Shielding.
  const UNITS = [['Bombers', 'Missiles', 5, 2, 0], ['Corvette', 'Laser', 4, 5, 0], ['Destroyer', 'Plasma', 10, 8, 0], ['Ion Frigate', 'Ion', 14, 12, 1], ['Carrier', 'Missiles', 12, 24, 2, 1], ['Heavy Cruiser', 'Plasma', 48, 48, 4, 1], ['Dreadnought', 'Photon', 756, 512, 20], ['Titan', 'Disruptor', 3500, 2048, 30]];
  const PLACE = 'Tech copy', n = x => String(+x.toFixed(2));
  // no such place exists, so the page can tell its own reports from real ones: they must never be saved as battles
  G.madeUp = t => /Tech copy \([A-Z]00:00:00:00\)/.test(t) ? 'That is a report made by Copy tech, not a real battle, so nothing was saved.' : '';
  // T: [{n: tech, lv, w: 'YYYY-MM-DD HH:MM' server time}]. Gives '' when a report would have to show something that isn't known.
  G.techReport = (srv, name, lvl, T) => {
    const t = {}; for (const q of T) t[q.n] = q.lv; const has = k => t[k] != null, up = (b, k) => n(b * (1 + .05 * (t[k] || 0)));
    let L = UNITS.filter(u => has(u[1]) && (!u[4] || has('Shielding'))); const seen = L.some(u => u[4] && !u[5]);
    if (seen) L = L.filter(u => !u[5]); else L = L.filter((u, i) => !u[5] || i === L.findIndex(x => x[5])); // one unit with a shield is enough
    const shown = new Set(['Armour', ...L.map(u => u[1]), ...(L.some(u => u[4]) ? ['Shielding'] : [])]);
    if (!has('Armour') || !L.length || T.some(q => !shown.has(q.n))) return '';
    const w = T.map(q => q.w || '').sort().pop(), head = 'Unit\tStart Quant.\tEnd Quant.\tAttack\tArmour\tShield', who = (x, l) => 'Player\t' + x + '   lvl ' + (+l || 0).toFixed(2);
    return ['Battle Report', `Location\t${PLACE} (${srv[0]}00:00:00:00)`, 'Time\t' + (w.length > 10 ? w : w + ' 00:00') + ':00', 'Server\t' + srv,
      'Attack Force', who('Attacker', 1), 'Fleet Name\tFleet 1 (Destroyed)', 'Command Centers\t0', 'Defensive Force', who(name, lvl), 'Fleet Name\tFleet 1', '',
      'Attack Force', head, 'Fighters\t100\t0\t2\t2\t0', '',
      'Defensive Force', head, ...L.map(u => [u[0], 100, 100, up(u[2], u[1]), up(u[3], 'Armour'), u[4] ? up(u[4], 'Shielding') : 0].join('\t')), '',
      'Total cost of units destroyed: 500 ( Attacker: 500 ; Defender: 0 )', 'Loot: ( Attacker: 100 ; Defender: 100 )', 'Experience: ( Attacker: +1 ; Defender: +1 )', 'New debris in space: 200'].join('\n');
  };
  // how old the levels are: one age, or from the newest to the oldest
  G.techAge = T => {
    const now = Date.now(), h = T.map(q => G.serverMs(q.w)).filter(Boolean).map(t => Math.max(0, Math.floor((now - t) / 36e5))).sort((a, b) => a - b); if (!h.length) return 'Age unknown';
    const a = h[0], b = h[h.length - 1], d = x => Math.floor(x / 24), s = (x, w) => x + ' ' + w + (x === 1 ? '' : 's') + ' old';
    if (b < 24) return b < 1 ? 'Less than an hour old' : a === b ? s(b, 'hour') : (a || 'Under 1') + ' to ' + s(b, 'hour');
    return d(b) === d(a) ? s(d(b), 'day') : (d(a) || 'Under 1') + ' to ' + s(d(b), 'day');
  };
})();
