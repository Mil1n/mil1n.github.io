const CACHE_PREFIX = 'weather-pulse:' + (self.registration.scope || '') + ':';
const CACHE_NAME = CACHE_PREFIX + 'v7';
const ASSETS = [
  './', './index.html', './styles.css', './script.js', './manifest.json',
  './icon.svg', './icon-192.png', './icon-512.png', './landscape.svg',
  './modules/map.js', './modules/features.js', './modules/api.js', './modules/constants.js',
  './modules/formatters.js', './modules/rules.js', './modules/storage.js', './modules/pro.js', './modules/pro-ui.js',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  // Only serve the app shell. The notification settings cache contains private coordinates.
  event.respondWith(caches.match(event.request, { cacheName: CACHE_NAME }).then(cached => cached || fetch(event.request)));
});

const tag = 'weather-alerts';
const key = './alert-place';
let checking;
function checkOnce(event, fromTab) {
  checking ??= checkWeather(fromTab).finally(() => { checking = null; });
  event.waitUntil(checking);
}

self.addEventListener('periodicsync', event => {
  if (event.tag === tag) checkOnce(event, false);
});
self.addEventListener('message', event => {
  if (event.data === tag) checkOnce(event, true);
});

async function checkWeather(fromTab) {
  const store = await caches.open('pulse-settings');
  const entry = await store.match(key);
  if (!entry || Notification.permission !== 'granted') return;
  const place = await entry.json();
  if (fromTab && (place.periodic || Date.now() - place.checked < 3600000)) return;
  const query = new URLSearchParams({
    latitude: place.latitude, longitude: place.longitude,
    hourly: 'precipitation_probability,wind_speed_10m', forecast_hours: 3, timezone: 'auto'
  });
  const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query);
  if (!response.ok) return;
  const { hourly } = await response.json();
  const rain = Math.max(...hourly.precipitation_probability.filter(Number.isFinite));
  const wind = Math.max(...hourly.wind_speed_10m.filter(Number.isFinite));
  const day = hourly.time[0].slice(0, 10);
  const latest = await store.match(key);
  if (!latest || JSON.stringify(await latest.json()) !== JSON.stringify(place)) return;
  const alerts = [];
  if (rain >= 60) alerts.push('вероятность осадков до ' + rain + '%');
  if (wind >= 40) alerts.push('ветер до ' + Math.round(wind) + ' км/ч');
  if (place.sent !== day && alerts.length) {
    await self.registration.showNotification(place.name, {
      body: 'В ближайшие часы ' + alerts.join(', ') + '.',
      icon: 'icon-192.png', tag,
    });
    place.sent = day;
  }
  place.checked = Date.now();
  await store.put(key, new Response(JSON.stringify(place)));
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window' });
    const tab = tabs.find(client => client.url.startsWith(self.registration.scope));
    if (tab) return tab.focus();
    return self.clients.openWindow('./index.html');
  })());
});
