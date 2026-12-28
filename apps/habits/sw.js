const CACHE="better-shell-mil1n-214bd6e";
const ASSETS=["/apps/habits/LICENSE", "/apps/habits/icon-192.png", "/apps/habits/icon-512.png", "/apps/habits/icon.svg", "/apps/habits/manifest.webmanifest", "/apps/habits/index.html", "/apps/habits/third-party-licenses/zod-LICENSE", "/apps/habits/third-party-licenses/react-dom-LICENSE", "/apps/habits/third-party-licenses/react-LICENSE", "/apps/habits/third-party-licenses/lucide-react-LICENSE", "/apps/habits/third-party-licenses/fontsource-variable-manrope-LICENSE", "/apps/habits/assets/index-DI9XoK15.js", "/apps/habits/assets/index-XfFpSeG_.css", "/apps/habits/assets/manrope-cyrillic-wght-normal-DfGDO6bq.woff2", "/apps/habits/assets/manrope-greek-wght-normal-DYTlBpHj.woff2", "/apps/habits/assets/manrope-latin-ext-wght-normal-C-cYlMBm.woff2", "/apps/habits/assets/manrope-latin-wght-normal-B6Sd7_ZV.woff2", "/apps/habits/assets/manrope-vietnamese-wght-normal-CYN2vEce.woff2"];
// CACHE and ASSETS are injected after Vite emits the hashed scripts, styles and fonts.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith('better-shell-') && name !== CACHE) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/'))
    return
  const path = url.pathname === '/apps/habits/' ? '/apps/habits/index.html' : url.pathname
  if (!ASSETS.includes(path)) return
  event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(path)) || fetch(request)))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const [tab] = await self.clients.matchAll({ type: 'window' })
      if (!tab) return self.clients.openWindow('/apps/habits/#today')
      await tab.focus()
      tab.postMessage('today')
    })(),
  )
})
