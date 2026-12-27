'use strict';
// Cache the portal shell, never sub-app assets, API requests, credentials or other origins.
const CACHE='mil1n-os-shell-v2.2.0';
const SHELL=['/','/index.html','/styles.css','/app.js','/os.js','/projects.json','/versions.json','/favicon.svg','/manifest.webmanifest','/icon-192.png','/icon-512.png','/icon-maskable.png','/desktop/','/desktop/index.html','/desktop/desktop.css','/desktop/desktop.js','/desktop/games.js','/desktop/spaces.js'];
const PATHS=new Set(SHELL);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('mil1n-os-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{const {request}=event;const url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin||!PATHS.has(url.pathname))return;event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(request);if(response.ok)await cache.put(url.pathname,response.clone());return response}catch{const saved=await cache.match(url.pathname);if(saved)return saved;if(request.mode==='navigate')return(await cache.match('/'))||Response.error();return Response.error()}})())});
