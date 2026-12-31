// Every time on the page is in the viewer's own time zone, or the one they picked in account settings (js/zone.js). The game writes its reports in server time, GMT+1 all year, and those are
// saved the way the game wrote them ("2026-12-30 23:34"), so they are changed here when they are shown. Nothing saved is changed.
{
  const AHEAD = 36e5, p2 = n => String(n).padStart(2, '0'), RE = /(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], G = window.GUILD = window.GUILD || {};
  // a moment as the game would write it, and back
  G.serverStamp = t => { const d = new Date(t + AHEAD); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
  G.serverMs = w => { const m = RE.exec(w || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - (m[4] ? AHEAD : 0) : 0; };
  // a time from the game in the viewer's zone. A date without a time stays that date.
  G.localTime = (w, { year = true, time = true } = {}) => {
    const m = RE.exec(w || ''); if (!m) return '';
    const d = m[4] ? new Date(G.serverMs(w)) : new Date(+m[1], m[2] - 1, +m[3]);
    return MON[d.getMonth()] + ' ' + d.getDate() + (year ? ', ' + d.getFullYear() : '') + (time && m[4] ? (year ? ' ' : ', ') + p2(d.getHours()) + ':' + p2(d.getMinutes()) : '');
  };
  // the line under the top bar. The zone's name changes with daylight saving, so it is read again when the page comes back into view.
  const zone = () => { const s = new Date().toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(/[AP]M\s*/)[1], e = document.getElementById('gtz'), t = G.zone ? 'All times are in the zone you chose: ' + G.zoneLabel(G.zone) : 'All times are your local time' + (s ? ' (' + s + ')' : ''); if (e && e.textContent !== t) e.textContent = t; };
  G.showZone = zone; zone(); addEventListener('focus', zone); document.addEventListener('visibilitychange', zone);
}
