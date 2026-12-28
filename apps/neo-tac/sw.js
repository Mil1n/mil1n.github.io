const CACHE = 'neotac-3.0.0';
const assets = [
  './', './index.html', './icon.svg', './styles.css', './manifest.json', './game-core.js', './script.js',
  './src/rules.js', './src/coach.js', './src/profile.js', './src/locale.js', './src/art.js',
  './src/online.js', './src/arena.js', './src/menus.js',
  './src/grand-campaign.js', './src/grand-tournament.js', './src/grand-workshop.js', './src/grand-replays.js', './src/grand-bots.js', './src/grand-arena.js',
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
  const scope = new URL(self.registration.scope), url = new URL(request.url);
  // A share-link fragment is not an asset filename. Resolve the same canonical
  // cache URL even when the navigation has a hash (or a room query).
  const relative = './' + url.pathname.slice(scope.pathname.length);
  if (!assets.includes(relative)) return;
  const cachedUrl = new URL(relative, scope).href;
  // Never cache room URLs or the live leaderboard. Prefer fresh files when online.
  event.respondWith((async () => {
    try { return await fetch(request); }
    catch (error) {
      const cached = await (await caches.open(CACHE)).match(cachedUrl);
      if (cached) return cached;
      throw error;
    }
  })());
});
