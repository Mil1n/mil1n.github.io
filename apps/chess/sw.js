const cacheName="prime-7dd2423c962abdc4", assets=["/apps/chess/", "/apps/chess/index.html", "/apps/chess/knight.svg", "/apps/chess/vector.svg", "/apps/chess/daily.svg", "/apps/chess/stockfish-license.txt", "/apps/chess/manrope-license.txt", "/apps/chess/chess-license.txt", "/apps/chess/lucide-license.txt", "/apps/chess/stockfish-19-lite-single.js", "/apps/chess/stockfish-19-lite-single.wasm", "/apps/chess/main.js", "/apps/chess/manrope-cyrillic-ext-wght-normal-2SKV5SQQ.woff2", "/apps/chess/manrope-cyrillic-wght-normal-7CX5NKKP.woff2", "/apps/chess/manrope-greek-wght-normal-5O42IPVS.woff2", "/apps/chess/manrope-vietnamese-wght-normal-C5UAMJIG.woff2", "/apps/chess/manrope-latin-ext-wght-normal-B4M6XC7A.woff2", "/apps/chess/manrope-latin-wght-normal-M5MBFTA3.woff2", "/apps/chess/main.css"];
// Cache only public build files. Sessions and game traffic must always go to the server.
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets))),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('prime-') && key !== cacheName) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !assets.includes(url.pathname)
  )
    return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.open(cacheName)).match(url.pathname)),
  );
});
