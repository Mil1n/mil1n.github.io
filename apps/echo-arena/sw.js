// Only the approved public browser build. Never controls the MIL1N OS root.
const BASE='/apps/echo-arena/';
const PREFIX='mil1n-echo-arena-build-';
const CACHE=PREFIX+"7f77a88e5eccbebdafb89f36dcd5a3ce197d3ecf";
const ASSETS=["/apps/echo-arena/", "/apps/echo-arena/assets/BufferResource-D1QUrnYg.js", "/apps/echo-arena/assets/CanvasPool-B7YcsC1c.js", "/apps/echo-arena/assets/CanvasRenderer-V9HqgMG_.js", "/apps/echo-arena/assets/EchoArenaGame--HWPKdfc.js", "/apps/echo-arena/assets/FederatedEventTarget-D1plCxAn.js", "/apps/echo-arena/assets/FilterSystem-CcE3mFPU.js", "/apps/echo-arena/assets/Geometry-jahL3vn5.js", "/apps/echo-arena/assets/RenderTargetSystem-CKBXuOa-.js", "/apps/echo-arena/assets/WebGLRenderer-Ck5UtYqk.js", "/apps/echo-arena/assets/WebGPURenderer-CNNbm5wM.js", "/apps/echo-arena/assets/browserAll-BjshVd2O.js", "/apps/echo-arena/assets/canvasUtils-tqXY2f_c.js", "/apps/echo-arena/assets/getTextureBatchBindGroup-BXsrI1EM.js", "/apps/echo-arena/assets/index-BtrhxpQN.js", "/apps/echo-arena/assets/index-DowgBheb.css", "/apps/echo-arena/assets/init-CbUIGcyo.js", "/apps/echo-arena/assets/lib-BoymIkke.js", "/apps/echo-arena/assets/webworkerAll-BlXngf0n.js", "/apps/echo-arena/icon-192.png", "/apps/echo-arena/icon-512.png", "/apps/echo-arena/index.html", "/apps/echo-arena/manifest.webmanifest"];
const SAFE=new Set(ASSETS);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(path=>new Request(path,{cache:'reload',credentials:'omit'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 await Promise.all((await caches.keys()).filter(x=>x.startsWith(PREFIX)&&x!==CACHE).map(x=>caches.delete(x)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(BASE)||req.headers.has('authorization'))return;
 if(req.mode==='navigate'&&(u.pathname===BASE||u.pathname===BASE+'index.html')){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const res=await fetch(req);if(res.ok&&!res.redirected&&!u.search)await cache.put(BASE,res.clone());return res}catch{return await cache.match(BASE)||new Response('Откройте игру один раз с сетью.',{status:503})}})());return;
 }
 if(u.search||!SAFE.has(u.pathname))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(u.pathname)||fetch(req)})());
});
