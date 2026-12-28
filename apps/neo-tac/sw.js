const CACHE = 'neotac-2.2.0';
const assets = [
  './', './index.html', './icon.svg', './styles.css', './manifest.json', './game-core.js', './script.js',
  './src/rules.js', './src/coach.js', './src/profile.js', './src/locale.js', './src/art.js',
  './src/online.js', './src/arena.js', './src/menus.js',
  './assets/sky.svg', './assets/byte.svg', './assets/nova.svg', './assets/trophy.svg',
  './assets/icon-192.png', './assets/icon-512.png',
  './assets/fonts/manrope-cyrillic.woff2', './assets/fonts/manrope-latin.woff2',
  './assets/fonts/unbounded-cyrillic.woff2', './assets/fonts/unbounded-latin.woff2',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('neotac-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const relative = './' + request.url.slice(self.registration.scope.length).split('?')[0];
  if (!assets.includes(relative)) return;
  // Never cache room URLs or the live leaderboard. Prefer fresh files during development.
  event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match(relative)));
});
