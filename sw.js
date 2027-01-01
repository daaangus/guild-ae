// Shows the alerts that arrive while the page is closed. It keeps no copies of the page, so an update to the page is never held up by it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* still has to show something */ }
  // One sentence: what happens, where, and how long is left. With the line the device adds with the page's name that is two lines, or three when
  // the sentence is too long for a phone's title: then where and when go on a line of their own, so that nothing is cut off.
  const cut = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '\u2026' : t, test = d.id === 'test';
  // counted when it is shown, so an alert that took a while still says what is true; one that comes after the end says nothing about time
  const left = Math.round((d.at - Date.now()) / 60000), near = Math.round(left / 5) * 5, h = Math.floor(near / 60), m = near % 60;
  const time = test || !d.at || left < -1 ? '' : left < 1 ? 'now' : 'in ' + (left < 120 ? left + ' min' : m ? h + ' h ' + m + ' min' : h + ' hours');
  // a page older than this file sends other details: left out
  const what = d.title || 'A timer is up', where = /^(at|to) /.test(d.body || '') ? d.body : '', all = [what, where, time].filter(Boolean).join(' '), one = all.length <= 35;
  const title = test ? 'Test alert: it works' : one ? all : cut(what, 35), body = test || one ? '' : [cut(where, 39 - time.length), time].filter(Boolean).join(' ');
  // a timer can have several alerts, told apart by the minutes at the end of the id: the newest takes the place of the one before
  const tag = String(d.id || 'timer').replace(/\|\d+$/, '');
  e.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: 'img/icon-192.png' }));
});
// a tap opens Events, in the page that is already open when there is one
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => new URL(x.url).pathname.endsWith('/tools.html')); if (!c) return self.clients.openWindow('tools.html#events'); c.postMessage('events'); return c.focus(); }));
});
