const CACHE_NAME = "radio-online-v5";
const APP_SHELL = [
  "./", "./index.html", "./styles.css", "./app.js", "./manifest.json", "./icon.svg",
  "./js/stations.js", "./js/catalog.js", "./js/metadata.js", "./js/player.js",
  "./js/ui.js", "./js/library.js", "./js/dial.js", "./js/experience.js", "./js/backup.js", "./assets/icons.js", "./assets/world.js",
  "./assets/sunset.webp", "./assets/latin.woff2", "./assets/cyrillic.woff2",
  "./assets/icon-192.png", "./assets/icon-512.png",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => /^radio-online-v\d+$/.test(key) && key !== CACHE_NAME)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

// Only serve the versioned app shell. Audio streams, artwork and third-party
// directory requests must not be cached, cloned or converted into HTML.
const shellUrls = new Set(APP_SHELL.map(file => new URL(file, self.registration.scope).href));
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  if (!shellUrls.has(url.href)) return;
  event.respondWith(caches.open(CACHE_NAME).then(async cache =>
    (await cache.match(url.href)) || fetch(event.request)));
});
