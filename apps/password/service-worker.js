// Bump the version whenever a bundled asset changes.
const prefix = 'milinpass:' + self.registration.scope + ':';
const cacheName = prefix + 'v6';
const assets = [
  './privacy.html', './privacy-shell.js', './privacy-shell.css',
  './privacy-files.js', './privacy-files.css',
  './privacy-aliases.js', './privacy-aliases.css',
  './privacy-audit.js', './privacy-audit.css',
  './privacy-hash.js', './privacy-hash.css',
  './privacy-academy.js', './privacy-academy.css',
  './', './index.html', './styles.css', './app.js', './core.js', './words.js',
  './settings.js', './ui.js', './icons.js', './i18n.js', './rules.js', './history.js',
  './vault.js', './security.js', './vendor/uqr.js', './manifest.json', './icon.svg', './waves.svg',
  './icon-192.png', './icon-512.png', './fonts/manrope-latin.woff2',
  './fonts/manrope-cyrillic.woff2', './fonts/jetbrains-mono-latin.woff2',
  './fonts/jetbrains-mono-cyrillic.woff2'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith(prefix) && key !== cacheName) || key === 'milinpass-v2') {
        await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request, { cacheName, ignoreSearch: true });
    return cached || fetch(event.request);
  })());
});
