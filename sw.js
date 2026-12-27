'use strict';
// Only public static files. No API responses, accounts, cookies or private data.
const CACHE='mil1n-os-shell-v2.6.0', OFFLINE='mil1n-os-offline-v1';
const SHELL=['/','/index.html','/styles.css','/app.js','/os.js','/projects.json','/versions.json','/favicon.svg','/manifest.webmanifest','/icon-192.png','/icon-512.png','/icon-maskable.png','/desktop/','/desktop/index.html','/desktop/desktop.css','/desktop/desktop.js','/desktop/games.js','/desktop/spaces.js','/desktop/plus.js','/offline-assets.json','/i18n.js','/builds.js','/showcase.js','/public-activity.json','/desktop/icons.js','/desktop/drive.js','/previews/calculator.webp','/previews/todo.webp','/previews/snake.webp','/previews/checkers.webp','/previews/timer.webp','/previews/milo.webp'];
const PATHS=new Set(SHELL);
const safeStatic=p=>/^\/apps\/(calculator|snake|guess|checkers|todo|timer)\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]*$/.test(p)&&!p.includes('..')&&!p.includes('/api/')&&!p.includes('/server')&&!p.includes('/test')&&(/^\/apps\/[^/]+\/$/.test(p)||/\.(?:html|js|css|svg|png|webp|jpe?g|woff2?|ttf|webmanifest|ico|mp3|wav|json)$/i.test(p));
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload',credentials:'omit'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('mil1n-os-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})()));
async function prepare(){const shell=await caches.open(CACHE),offline=await caches.open(OFFLINE);const response=await fetch('/offline-assets.json',{cache:'reload',credentials:'omit'});if(!response.ok)throw Error('manifest');const data=await response.clone().json();await shell.put('/offline-assets.json',response);
 for(const paths of Object.values(data))if(Array.isArray(paths)&&paths.every(safeStatic)){try{await offline.addAll(paths.map(p=>new Request(p,{cache:'reload',credentials:'omit'})))}catch{}}
}
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting();if(event.data==='PREPARE_OFFLINE')event.waitUntil(prepare().catch(()=>{}).finally(()=>event.ports[0]?.postMessage('DONE')))});
self.addEventListener('fetch',event=>{const {request}=event;const url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin||url.search||(!PATHS.has(url.pathname)&&!safeStatic(url.pathname)))return;
 event.respondWith((async()=>{const shell=PATHS.has(url.pathname),cache=await caches.open(shell?CACHE:OFFLINE);const saved=await cache.match(url.pathname);if(!shell&&!saved)return fetch(request);try{const response=await fetch(new Request(request,{credentials:'omit'}));if(response.ok&&!response.redirected)await cache.put(url.pathname,response.clone());return response}catch{if(saved)return saved;if(shell&&request.mode==='navigate')return(await cache.match('/'))||Response.error();return Response.error()}})())
});
