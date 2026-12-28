const CACHE_PREFIX = "radio-online-" + encodeURIComponent(new URL(self.registration.scope).pathname) + "-";
const CACHE_NAME = CACHE_PREFIX + "v8";
const APP_SHELL = [
  "./", "./index.html", "./styles.css", "./app.js", "./manifest.json", "./icon.svg",
  "./js/stations.js", "./js/catalog.js", "./js/metadata.js", "./js/player.js",
  "./js/ui.js", "./js/library.js", "./js/dial.js", "./js/experience.js", "./js/backup.js", "./assets/icons.js", "./assets/world.js",
  "./js/studio.js", "./js/studio-receiver.js", "./js/studio-expeditions.js", "./js/studio-schedule.js", "./js/studio-diary.js", "./js/studio-diagnostics.js", "./js/studio-car.js",
  "./css/studio.css", "./css/studio-receiver.css", "./css/studio-expeditions.css", "./css/studio-schedule.css", "./css/studio-diary.css", "./css/studio-diagnostics.css", "./css/studio-car.css",
  "./assets/sunset.webp", "./assets/latin.woff2", "./assets/cyrillic.woff2",
  "./assets/icon-192.png", "./assets/icon-512.png",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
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
