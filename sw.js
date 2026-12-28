'use strict';
// Only public static files. No API responses, accounts, cookies or private data.
const CACHE='mil1n-os-shell-v3.4.0-personal', OFFLINE='mil1n-os-offline-v1';
const SHELL=['/','/index.html','/styles.css','/app.js','/os.js','/projects.json','/versions.json','/favicon.svg','/manifest.webmanifest','/icon-192.png','/icon-512.png','/icon-maskable.png','/desktop/','/desktop/index.html','/desktop/desktop.css','/desktop/desktop.js','/desktop/games.js','/desktop/spaces.js','/desktop/plus.js','/offline-assets.json','/i18n.js','/builds.js','/showcase.js','/public-activity.json','/desktop/icons.js','/desktop/drive.js','/desktop/ecosystem.js','/previews/calculator.webp','/previews/todo.webp','/previews/snake.webp','/previews/checkers.webp','/previews/timer.webp','/previews/milo.webp'];
SHELL.push(...["/apps/calculator/icon.svg","/apps/converter/icons/icon.svg","/apps/password/icon.svg","/apps/timer/icons/icon.svg","/apps/weather/icon.svg","/apps/bmi/assets/logo.svg","/apps/todo/icon.svg","/apps/habits/icon.svg","/project-icons/mini-blog-notes.svg","/apps/radio/icon.svg","/apps/snake/192.png","/apps/neo-tac/icon.svg","/apps/guess/assets/logo.svg","/apps/checkers/icon.svg","/apps/chess/knight.svg","/apps/vector/icon.svg","/apps/maison/icon.svg","/apps/milo/milo.svg","/apps/cybersec/favicon.svg","/project-icons/url-shortener.svg","/project-icons/social-network.svg","/project-icons/dummy-site.svg","/project-icons/steam-achievement-manager.svg","/project-icons/win11tweaker.svg","/project-icons/zapret-discord-youtube.svg","/project-icons/telegram-media-downloader.svg","/project-icons/win10tweaker.svg","/project-icons/backend-project-lvl1.svg","/apps/project-board/favicon.svg","/apps/captcha/favicon.svg"]);
SHELL.push('/apps/echo-arena/icon-192.png','/apps/browser/','/apps/browser/index.html','/apps/browser/style.css','/apps/browser/app.js','/apps/browser/core.mjs','/apps/browser/icon.svg');
// Native app runtime assets only; no user documents, credentials, or API responses.
SHELL.push(...["/apps/pdf-studio/","/apps/pdf-studio/app.js","/apps/pdf-studio/core.mjs","/apps/pdf-studio/icon.svg","/apps/pdf-studio/index.html","/apps/pdf-studio/style.css","/apps/pdf-studio/vendor/pdf-lib.min.js","/apps/pdf-studio/vendor/pdf.min.mjs","/apps/pdf-studio/vendor/pdf.worker.min.mjs","/apps/pdf-studio/vendor/standard_fonts/FoxitDingbats.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitFixed.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitFixedBold.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitFixedBoldItalic.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitFixedItalic.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitSerif.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitSerifBold.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitSerifBoldItalic.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitSerifItalic.pfb","/apps/pdf-studio/vendor/standard_fonts/FoxitSymbol.pfb","/apps/pdf-studio/vendor/standard_fonts/LiberationSans-Bold.ttf","/apps/pdf-studio/vendor/standard_fonts/LiberationSans-BoldItalic.ttf","/apps/pdf-studio/vendor/standard_fonts/LiberationSans-Italic.ttf","/apps/pdf-studio/vendor/standard_fonts/LiberationSans-Regular.ttf","/apps/pdf-studio/worker.js","/apps/finance/","/apps/finance/app.js","/apps/finance/core.mjs","/apps/finance/icon.svg","/apps/finance/index.html","/apps/finance/style.css","/apps/dev-toolbox/","/apps/dev-toolbox/app.js","/apps/dev-toolbox/core.mjs","/apps/dev-toolbox/icon.svg","/apps/dev-toolbox/index.html","/apps/dev-toolbox/regex-worker.mjs","/apps/dev-toolbox/style.css","/apps/server-monitor/","/apps/server-monitor/app.mjs","/apps/server-monitor/icon.svg","/apps/server-monitor/index.html","/apps/server-monitor/model.mjs","/apps/server-monitor/style.css","/apps/sync/","/apps/sync/app.mjs","/apps/sync/icon.svg","/apps/sync/index.html","/apps/sync/style.css","/apps/sync/sync-core.mjs","/apps/image-studio/","/apps/image-studio/app.js","/apps/image-studio/core.mjs","/apps/image-studio/icon.svg","/apps/image-studio/index.html","/apps/image-studio/style.css"]);
// Native ecosystem tools and their shared launch SDK. No private data.
SHELL.push(...["/apps/flow/","/apps/flow/icon.svg","/apps/flow/index.html","/apps/command-center/","/apps/command-center/icon.svg","/apps/command-center/index.html","/apps/connect/","/apps/connect/app.mjs","/apps/connect/health.mjs","/apps/connect/icon.svg","/apps/connect/index.html","/apps/connect/model.mjs","/apps/connect/style.css","/apps/vault/","/apps/vault/app.js","/apps/vault/core.mjs","/apps/vault/icon.svg","/apps/vault/index.html","/apps/vault/style.css","/apps/media-center/","/apps/media-center/app.js","/apps/media-center/core.mjs","/apps/media-center/icon.svg","/apps/media-center/index.html","/apps/media-center/style.css","/app-sdk/bridge.mjs","/app-sdk/client.mjs","/app-sdk/protocol.mjs","/app-sdk/studio-ui.mjs","/app-sdk/studio.css","/app-sdk/workflow.mjs"]);
// Native tools and original locally bundled wallpaper gallery.
SHELL.push(...["/apps/sheets/","/apps/sheets/app.js","/apps/sheets/core.mjs","/apps/sheets/icon.svg","/apps/sheets/index.html","/apps/sheets/style.css","/apps/sheets/vendor/xlsx.mini.min.js","/apps/sheets/worker.js","/apps/sheets/xlsx-core.mjs","/apps/health-center/","/apps/health-center/app.mjs","/apps/health-center/icon.svg","/apps/health-center/index.html","/apps/health-center/model.mjs","/apps/health-center/style.css","/apps/lab/","/apps/lab/app.js","/apps/lab/core.js","/apps/lab/icon.svg","/apps/lab/index.html","/apps/lab/style.css","/desktop/wallpapers/alpine.svg","/desktop/wallpapers/cosmic.svg","/desktop/wallpapers/dunes.svg","/desktop/wallpapers/grid.svg","/desktop/wallpapers/ink.svg","/desktop/wallpapers/moon.svg","/desktop/wallpapers/neon.svg","/desktop/wallpapers/ocean.svg"]);
const PATHS=new Set(SHELL);
// Echo bundles are generated separately and their filenames change with each build.
// Read the generated public build's static list as JSON, never execute its script.
const ECHO='/apps/echo-arena/';
const safeEcho=p=>typeof p==='string'&&(p===ECHO||p===ECHO+'index.html'||p===ECHO+'manifest.webmanifest'||/^\/apps\/echo-arena\/icon-(?:192|512)\.png$/.test(p)||/^\/apps\/echo-arena\/assets\/[A-Za-z0-9_-]+\.(?:js|css|png|svg|webp|woff2?)$/.test(p));
async function prepareEcho(cache){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch(ECHO+'sw.js',{cache:'reload',credentials:'omit',signal:controller.signal});
  if(!response.ok||response.redirected)return;
  const text=await response.text();
  if(text.length>100000)return;
  const match=text.match(/^const ASSETS=(\[[^\n;]+\]);$/m);
  if(!match)return;
  const assets=JSON.parse(match[1]);
  if(!Array.isArray(assets)||assets.length>200||!assets.includes(ECHO)||!assets.includes(ECHO+'index.html')||!assets.every(safeEcho))return;
  // addAll is atomic: a failed file must not replace a coherent offline snapshot.
  await cache.addAll([...new Set(assets)].map(path=>new Request(path,{cache:'reload',credentials:'omit',signal:controller.signal})));
 }catch{/* Echo is optional: never block the OS shell install. */}
 finally{clearTimeout(timeout)}
}
const safeStatic=p=>/^\/apps\/(calculator|snake|guess|checkers|todo|timer)\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]*$/.test(p)&&!p.includes('..')&&!p.includes('/api/')&&!p.includes('/server')&&!p.includes('/test')&&(/^\/apps\/[^/]+\/$/.test(p)||/\.(?:html|js|mjs|css|svg|png|webp|jpe?g|woff2?|ttf|webmanifest|ico|mp3|wav|json)$/i.test(p));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(SHELL.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));await prepareEcho(cache)})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('mil1n-os-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})()));
async function prepare(){const shell=await caches.open(CACHE),offline=await caches.open(OFFLINE);const response=await fetch('/offline-assets.json',{cache:'reload',credentials:'omit'});if(!response.ok)throw Error('manifest');const data=await response.clone().json();await shell.put('/offline-assets.json',response);
 for(const paths of Object.values(data))if(Array.isArray(paths)&&paths.every(safeStatic)){try{await offline.addAll(paths.map(p=>new Request(p,{cache:'reload',credentials:'omit'})))}catch{}}
}
self.addEventListener('message',event=>{if(event.data==='SKIP_WAITING')self.skipWaiting();if(event.data==='PREPARE_OFFLINE')event.waitUntil(prepare().catch(()=>{}).finally(()=>event.ports[0]?.postMessage('DONE')))});
self.addEventListener('fetch',event=>{const {request}=event;const url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin||url.search||request.headers.has('authorization'))return;
 // Root fallback applies only until the app's own, more-specific worker takes control.
 // Never mix a new navigation into the pre-cached Echo snapshot; online requests
 // still use the network and its own worker can install the new complete build.
 if(safeEcho(url.pathname)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE),saved=await cache.match(url.pathname);
   if(saved&&url.pathname.startsWith(ECHO+'assets/'))return saved;
   try{const response=await fetch(new Request(request,{credentials:'omit'}));if(!response.ok&&saved)return saved;return response}catch{return saved||Response.error()}
  })());return;
 }
 if(!PATHS.has(url.pathname)&&!safeStatic(url.pathname))return;
 event.respondWith((async()=>{const shell=PATHS.has(url.pathname),cache=await caches.open(shell?CACHE:OFFLINE);const saved=await cache.match(url.pathname);if(!shell&&!saved)return fetch(request);try{const response=await fetch(new Request(request,{credentials:'omit'}));if(response.ok&&!response.redirected)await cache.put(url.pathname,response.clone());return response}catch{if(saved)return saved;if(shell&&request.mode==='navigate'&&['/','/index.html','/desktop/','/desktop/index.html'].includes(url.pathname))return(await cache.match(url.pathname.startsWith('/desktop')?'/desktop/':'/'))||Response.error();return Response.error()}})())
});
