// Only the public browser build. Never controls the MIL1N OS root.
const BASE='/apps/echo-arena/';
const PREFIX='mil1n-echo-arena-build-';
const CACHE=PREFIX+"d891d13b3b5d0e949659ea3259b61c1dc663975e";
const ASSETS=["/apps/echo-arena/", "/apps/echo-arena/assets/BufferResource-BB4NRSOg.js", "/apps/echo-arena/assets/CanvasPool-DJNY0eTz.js", "/apps/echo-arena/assets/CanvasRenderer-B_ftvCuS.js", "/apps/echo-arena/assets/EchoArenaGame-BHcMR7oN.js", "/apps/echo-arena/assets/FederatedEventTarget-Cdk8pRei.js", "/apps/echo-arena/assets/FilterSystem-BeciFyeo.js", "/apps/echo-arena/assets/Geometry-CLFQDuYn.js", "/apps/echo-arena/assets/RenderTargetSystem-C6lhieKx.js", "/apps/echo-arena/assets/WebGLRenderer-C1fJZhC-.js", "/apps/echo-arena/assets/WebGPURenderer-CHFVqDWi.js", "/apps/echo-arena/assets/browserAll-CH_B-ERz.js", "/apps/echo-arena/assets/canvasUtils-B9XqGZdC.js", "/apps/echo-arena/assets/getTextureBatchBindGroup-BCrVxdyL.js", "/apps/echo-arena/assets/index-BVi35Ukx.css", "/apps/echo-arena/assets/index-CcDpgDjU.js", "/apps/echo-arena/assets/init-Dqnf6KXJ.js", "/apps/echo-arena/assets/lib-CQHyNMMT.js", "/apps/echo-arena/assets/webworkerAll-D0p9whzU.js", "/apps/echo-arena/icon-192.png", "/apps/echo-arena/icon-512.png", "/apps/echo-arena/index.html", "/apps/echo-arena/manifest.webmanifest"];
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
