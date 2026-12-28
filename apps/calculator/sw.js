const PREFIX = 'calculator-' + self.registration.scope + '-';
const CACHE = PREFIX + 'v8';
const ASSETS = [
  'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon.svg',
  'fonts/manrope-cyrillic.woff2', 'fonts/manrope-latin.woff2',
  'src/decimal.js', 'src/ui.js', 'src/dom.js', 'src/notation.js', 'src/math.js', 'src/units.js',
  'src/equations.js', 'src/parser.js', 'src/templates.js', 'src/history.js',
  'src/library.js', 'src/pages.js', 'src/finance.js', 'src/graph.js',
  'src/studio.js', 'src/studio-math.js', 'src/studio-graph.js', 'src/studio-engineering.js',
  'src/studio-stats.js', 'src/studio-workbooks.js'
];
const files = new Set(ASSETS.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...files].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith(PREFIX) && key !== CACHE) || key === 'calculator-v4') await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  if (url.href === self.registration.scope) url.pathname += 'index.html';
  if (!files.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok && !response.redirected) await cache.put(url.href, response.clone());
      return response;
    } catch {
      return (await cache.match(url.href)) || Response.error();
    }
  })());
});
