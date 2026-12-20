const CACHE = 'medtracker-v10';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg', './favicon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const action = e.action;
  const data = e.notification.data || {};
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      const client = list.find(c => 'focus' in c);
      if (action === 'snooze' && data.dateStr && data.doseKey) {
        if (client) {
          return client.focus().then(() => {
            client.postMessage({
              type: 'snooze-dose',
              dateStr: data.dateStr,
              doseKey: data.doseKey,
              minutes: 15
            });
          });
        }
        if (self.clients.openWindow) {
          const url = './?snooze_date=' + encodeURIComponent(data.dateStr) +
            '&snooze_key=' + encodeURIComponent(data.doseKey) +
            '&snooze_min=15';
          return self.clients.openWindow(url);
        }
        return;
      }
      if (client) return client.focus();
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
