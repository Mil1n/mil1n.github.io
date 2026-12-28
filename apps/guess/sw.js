// Bump the shell version when releasing changed assets. Keep other apps' caches intact.
const prefix = 'guess-number:' + self.registration.scope + ':';
const cacheName = prefix + '3.0.0';
const shell = [
  'index.html', 'styles.css', 'icons.js', 'game-core.js', 'profile.js', 'script.js', 'panels.js', 'quest-core.js', 'quest-ui.js', 'quest.css',
  'manifest.webmanifest', 'assets/logo.svg', 'assets/robot.svg', 'assets/chest.svg',
  'assets/icon-192.png', 'assets/icon-512.png', 'assets/valley.png',
  'assets/fonts/manrope-cyrillic-wght-normal.woff2', 'assets/fonts/manrope-latin-wght-normal.woff2',
  'assets/fonts/unbounded-cyrillic-wght-normal.woff2', 'assets/fonts/unbounded-latin-wght-normal.woff2',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const target = url.pathname === new URL(self.registration.scope).pathname ? 'index.html' : request;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(target, { ignoreSearch: true }) || fetch(request);
  })());
});
