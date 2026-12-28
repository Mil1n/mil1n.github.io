const CACHE_NAME = 'ultimate-timer-v6';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './assets/fonts/manrope-cyrillic-wght-normal.woff2',
  './assets/fonts/manrope-latin-wght-normal.woff2',
  ...[
    'audio',
    'dashboard',
    'floating',
    'forms',
    'icons',
    'intervals',
    'landscape',
    'library',
    'main',
    'notifications',
    'pomodoro',
    'pwa',
    'reports',
    'scenarios',
    'statistics',
    'stopwatch',
    'storage',
    'studio',
    'studio-worklog',
    'studio-day',
    'studio-budget',
    'studio-deadlines',
    'studio-reports',
    'themes',
    'time',
    'timer',
    'ui'
  ].map((name) => './js/' + name + '.js')
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('ultimate-timer-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        return await fetch(request);
      } catch (error) {
        if (request.mode === 'navigate') return cache.match('./index.html');
        throw error;
      }
    })
  );
});
