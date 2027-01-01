// Shows the alerts that arrive while the page is closed. It keeps no copies of the page, so an update to the page is never held up by it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { /* still has to show something */ }
  const left = Math.round((d.at - Date.now()) / 60000), at = o => new Date(d.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...o });
  let clock = ''; if (d.at) try { clock = at(d.zone ? { timeZone: d.zone } : {}); } catch (x) { clock = at(); }
  const span = left >= 120 ? Math.round(left / 60) + ' hours' : left + (left === 1 ? ' minute' : ' minutes'), when = !d.at || d.id === 'test' ? '' : left > 0 ? 'In ' + span + ', at ' + clock : left > -2 ? 'Now, ' + clock : 'At ' + clock;
  // a timer can have several alerts, told apart by the minutes at the end of the id: the newest takes the place of the one before
  const tag = String(d.id || 'timer').replace(/\|\d+$/, '');
  e.waitUntil(self.registration.showNotification(d.title || 'A timer is up', { body: [when, d.body].filter(Boolean).join('\n'), tag, renotify: true, icon: 'img/icon-192.png' }));
});
// a tap opens Events, in the page that is already open when there is one
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => { const c = l.find(x => new URL(x.url).pathname.endsWith('/tools.html')); if (!c) return self.clients.openWindow('tools.html#events'); c.postMessage('events'); return c.focus(); }));
});
