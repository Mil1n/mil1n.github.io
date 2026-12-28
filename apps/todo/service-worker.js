const prefix = 'todo-app:' + self.registration.scope + ':';
const cacheName = prefix + 'v4.0';
const assets = [
  './', './index.html', './icon.svg', './landscape.svg', './styles.css', './manifest.webmanifest',
  './main.js', './planner.js', './focus.js', './tasks.js', './storage.js', './render.js', './icons.js',
  './studio-state.js', './studio-shell.js', './studio-shell.css',
  './studio-board.js', './studio-board.css', './studio-week.js', './studio-week.css',
  './studio-projects.js', './studio-projects.css', './studio-templates.js', './studio-templates.css',
  './studio-review.js', './studio-review.css',
];
const urls = new Set(assets.map(asset => new URL(asset, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener('message', event => {
  if (event.data === 'activate') self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Never cache account data or API requests, including GETs.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(event.request);
      if (!cached) throw error;
      return cached;
    }
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window' });
    if (windows.length) return windows[0].focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
