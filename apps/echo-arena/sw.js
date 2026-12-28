// Only the public browser build. Never controls the MIL1N OS root.
const BASE='/apps/echo-arena/';
const PREFIX='mil1n-echo-arena-build-';
const CACHE=PREFIX+"3c862c42fafc77e1ca0299322bec63e9d106683b";
const ASSETS=["/apps/echo-arena/", "/apps/echo-arena/assets/BufferResource-BGhhecpB.js", "/apps/echo-arena/assets/CanvasPool-Dby_mH-j.js", "/apps/echo-arena/assets/CanvasRenderer-BAc9fmgC.js", "/apps/echo-arena/assets/EchoArenaGame-i923K-7Y.js", "/apps/echo-arena/assets/FederatedEventTarget-CEPRuWWp.js", "/apps/echo-arena/assets/FilterSystem-BF2lKBnn.js", "/apps/echo-arena/assets/Geometry-DnkIxYhK.js", "/apps/echo-arena/assets/RenderTargetSystem-DRA4wUf1.js", "/apps/echo-arena/assets/WebGLRenderer-BY3Pc64u.js", "/apps/echo-arena/assets/WebGPURenderer-zMPRDosq.js", "/apps/echo-arena/assets/browserAll-ZRuvxxp0.js", "/apps/echo-arena/assets/canvasUtils-7vcvhWh9.js", "/apps/echo-arena/assets/getTextureBatchBindGroup-BxWCtS01.js", "/apps/echo-arena/assets/index-Bzle_B26.js", "/apps/echo-arena/assets/index-DowgBheb.css", "/apps/echo-arena/assets/init-DKrtdZeL.js", "/apps/echo-arena/assets/lib-Bv5DQkVo.js", "/apps/echo-arena/assets/webworkerAll-CNV65Sp6.js", "/apps/echo-arena/icon-192.png", "/apps/echo-arena/icon-512.png", "/apps/echo-arena/index.html", "/apps/echo-arena/manifest.webmanifest"];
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
