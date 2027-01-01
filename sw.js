// Shows the alerts that arrive while the page is closed. It keeps no copies of the page, so an update to the page is never held up by it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* still has to show something */ }
  // At most three lines, two on a phone, counting the one the device adds with the page's name. So a phone gets a title only: what happens, and how long is left
  // when that is more than a minute. A computer also gets the time and the server.
  const phone = /Android|iPhone|iPod/.test(navigator.userAgent), cut = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '\u2026' : t;
  const test = d.id === 'test', left = Math.round((d.at - Date.now()) / 60000), soon = test || !(left > 1) ? '' : ' in ' + (left >= 120 ? Math.round(left / 60) + ' hours' : left + ' min');
  const at = o => new Date(d.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...o });
  let clock = ''; if (d.at && !test) try { clock = at(d.zone ? { timeZone: d.zone } : {}); } catch (x) { clock = at(); }
  const title = test && phone ? 'Test alert: it works' : cut(d.title || 'A timer is up', 34 - soon.length) + soon;
  // the body is the server's name; anything else is from a page older than this file, and too long
  const body = phone ? '' : test ? d.body : clock && 'At ' + clock + (/^[A-Za-z]+$/.test(d.body || '') ? ' on ' + d.body : '');
  // a timer can have several alerts, told apart by the minutes at the end of the id: the newest takes the place of the one before
  const tag = String(d.id || 'timer').replace(/\|\d+$/, '');
  e.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: 'img/icon-192.png' }));
});
// a tap opens Events, in the page that is already open when there is one
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => new URL(x.url).pathname.endsWith('/tools.html')); if (!c) return self.clients.openWindow('tools.html#events'); c.postMessage('events'); return c.focus(); }));
});
