const CACHE_PREFIX = 'weather-pulse:' + (self.registration.scope || '') + ':';
const CACHE_NAME = CACHE_PREFIX + 'v10';
const ASSETS = [
  './', './index.html', './styles.css', './script.js', './manifest.json',
  './icon.svg', './icon-192.png', './icon-512.png', './landscape.svg',
  './modules/intel-shell.js', './modules/intel-shell.css',
  './modules/intel-history.js', './modules/intel-history.css',
  './modules/intel-trip.js', './modules/intel-trip.css',
  './modules/intel-confidence.js', './modules/intel-confidence.css',
  './modules/intel-alerts.js', './modules/intel-alerts.css',
  './modules/intel-effects.js', './modules/intel-effects.css',
  './modules/map.js', './modules/features.js', './modules/api.js', './modules/constants.js',
  './modules/formatters.js', './modules/rules.js', './modules/storage.js', './modules/pro.js', './modules/pro-ui.js',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    // Migrate old installations: disable periodic weather checks and remove
    // the legacy subscription (which stored coordinates).
    // No location data is read or sent during migration.
    try { await self.registration.periodicSync?.unregister('weather-alerts'); } catch {}
    try { await caches.delete('pulse-settings'); } catch {}
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  // Only serve the app shell; no weather network calls run in this worker.
  event.respondWith(caches.match(event.request, { cacheName: CACHE_NAME }).then(cached => cached || fetch(event.request)));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window' });
    const tab = tabs.find(client => client.url.startsWith(self.registration.scope));
    if (tab) return tab.focus();
    return self.clients.openWindow('./index.html');
  })());
});
