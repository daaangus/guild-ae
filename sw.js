// Shows the alerts that arrive while the page is closed. It keeps no copies of the page, so an update to the page is never held up by it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* still has to show something */ }
  // At most three lines, two on a phone, counting the one the device adds with the page's name. So a phone gets a title only, and the details stay on Events.
  const phone = /Android|iPhone|iPod/.test(navigator.userAgent), cut = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '\u2026' : t;
  const test = d.id === 'test', left = Math.round((d.at - Date.now()) / 60000);
  // the time it ends, without AM or PM unless that is half a day away
  const at = o => new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', ...o }).formatToParts(d.at).filter(p => left > 660 || p.type !== 'dayPeriod').map(p => p.value).join('').trim();
  let clock = ''; if (d.at && !test) try { clock = at(d.zone ? { timeZone: d.zone } : {}); } catch (x) { clock = at(); }
  const when = !clock || left < -1 ? '' : left > 0 ? 'In ' + (left >= 120 ? Math.round(left / 60) + ' hours' : left + ' min') : 'Now';
  const title = test && phone ? 'Test alert: it works' : cut([clock, d.title || 'A timer is up'].filter(Boolean).join(' '), 34), body = phone ? '' : cut([when, d.body].filter(Boolean).join(' · '), 42);
  // a timer can have several alerts, told apart by the minutes at the end of the id: the newest takes the place of the one before
  const tag = String(d.id || 'timer').replace(/\|\d+$/, '');
  e.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: 'img/icon-192.png' }));
});
// a tap opens Events, in the page that is already open when there is one
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => new URL(x.url).pathname.endsWith('/tools.html')); if (!c) return self.clients.openWindow('tools.html#events'); c.postMessage('events'); return c.focus(); }));
});
