const PREFIX = "global-converter-shell-";
const CACHE_NAME = PREFIX + "v5";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./icons/icon.svg",
  "./icons/flags.svg",
  "./icons/world.svg",
  "./manifest.webmanifest",
  ...[
    "main",
    "alerts",
    "chart",
    "currency",
    "exchange",
    "history",
    "i18n",
    "icons",
    "market",
    "query",
    "storage",
    "ui",
    "unit-view",
    "units",
    "studio",
    "studio-batch",
    "studio-finance",
    "studio-clocks",
    "studio-developer",
    "studio-custom",
  ].map((name) => "./src/" + name + ".js"),
  ...["latin", "latin-ext", "cyrillic"].map((name) => "./fonts/manrope-" + name + "-wght-normal.woff2"),
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
const shell = new Set(APP_SHELL.map((path) => new URL(path, self.registration.scope).href));
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  if (!shell.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(url.href, response.clone());
          return response;
        }
        return (await cache.match(url.href)) || response;
      } catch {
        return (await cache.match(url.href)) || Response.error();
      }
    })(),
  );
});
