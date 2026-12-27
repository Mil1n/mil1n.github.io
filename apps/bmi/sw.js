// Scope cache names so separate project sites on the same origin do not interfere.
const PREFIX = 'bmi:' + self.registration.scope + ':';
const CACHE = PREFIX + 'v1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './assets/logo.svg', './assets/icons.svg', './assets/trail.svg',
  './assets/icon-192.png', './assets/icon-512.png', './assets/manrope.ttf',
  './src/styles.css', './src/advice.js', './src/bmi.js', './src/history.js',
  './src/locale.js', './src/views.js', './src/report.js', './src/app.js'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  if (event.request.method !== 'GET' || !ASSETS.includes(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok && response.type === 'basic') await cache.put(url.href, response.clone());
      return response;
    } catch (error) {
      const saved = await cache.match(url.href);
      if (saved) return saved;
      throw error;
    }
  })());
});
