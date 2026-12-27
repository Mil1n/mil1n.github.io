const cacheName = "neon-snake-2.0.0";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll([
          "./",
          "index.html",
          "styles.css",
          "game-core.js",
          "engine.js",
          "profile.js",
          "audio.js",
          "script.js",
          "manifest.webmanifest",
          "192.png",
          "512.png",
        ]),
      ),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("neon-snake-") && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
self.onfetch = (e) => {
  if (e.request.method === "GET")
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
};
