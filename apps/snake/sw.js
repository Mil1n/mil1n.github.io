const PREFIX='neon-snake-'+self.registration.scope+'-';
const cacheName=PREFIX+'v3.0.0';
const assets=['./','index.html','styles.css','game-core.js','engine.js','profile.js','audio.js','script.js','manifest.webmanifest','192.png','512.png','adventure.html','adventure.css','adventure.mjs','adventure-engine.mjs','neon-puzzle.mjs','neon-replay.mjs'];
const urls=assets.map(path=>new URL(path,self.registration.scope).href),allowed=new Set(urls);
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(cacheName);await cache.addAll(urls.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key!==cacheName&&(key.startsWith(PREFIX)||key==='neon-snake-2.2.0'))await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET')return;const u=new URL(event.request.url);u.search='';u.hash='';if(!allowed.has(u.href))return;event.respondWith((async()=>{const cache=await caches.open(cacheName);try{const response=await fetch(event.request);if(response.ok&&!response.redirected)await cache.put(u.href,response.clone());return response}catch{return (await cache.match(u.href))||Response.error()}})())});
