"""Static client-only export of the public Echo Arena source for MIL1N OS.

The upstream Next/Vinext app is not a static site: compile its React client
entry with Vite and retain only browser artifacts, icons and license notices.
No Worker, database, config, source maps or repository history is published.
"""
from pathlib import Path
import json, os, re, shutil, subprocess

BASE = '/apps/echo-arena/'
ROOT = Path(__file__).resolve().parents[1]
def build_echo(src: Path, dst: Path, env: dict, sha: str):
    stage = src / '.mil1n-browser-build'
    if stage.exists():
        raise RuntimeError('Unexpected browser staging directory')
    stage.mkdir()
    if any(p.is_symlink() for p in (src/'app').rglob('*')):
        raise RuntimeError('Unexpected source symlink')
    shutil.copytree(src/'app', stage/'app')
    page = stage/'app/page.tsx'
    text = page.read_text()
    old = 'navigator.serviceWorker.register("/sw.js")'
    if text.count(old)!=1:
        raise RuntimeError('Echo service worker entry changed; review before publishing')
    page.write_text(text.replace(old,'navigator.serviceWorker.register("/apps/echo-arena/sw.js", {scope:"/apps/echo-arena/"})'))
    css=stage/'app/globals.css'
    text=css.read_text()
    css.write_text(re.sub(r'^@import "tailwindcss";\s*','',text,count=1))
    (stage/'index.html').write_text('''<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#07050d"><meta name="description" content="Echo Arena: Paradox — браузерная арена с эхо твоих прошлых действий.">
<link rel="icon" href="/apps/echo-arena/icon-192.png"><link rel="manifest" href="/apps/echo-arena/manifest.webmanifest">
<title>Echo Arena: Paradox · MIL1N OS</title>
</head><body><div id="root"></div><noscript>Для запуска игры включите JavaScript.</noscript><script type="module" src="/main.jsx"></script></body></html>
''')
    (stage/'main.jsx').write_text('''import React from "react";
import {createRoot} from "react-dom/client";
import Home from "./app/page.tsx";
import "./app/globals.css";
import "./app/paradox-ui.css";
createRoot(document.querySelector("#root")).render(<Home/>);
''')
    (stage/'dynamic.jsx').write_text('''import React,{Suspense,lazy} from "react";
export default (loader,opts)=>{const Comp=lazy(loader);function Wrapper(props){return <Suspense fallback={opts?.loading?.()||null}><Comp {...props}/></Suspense>;}return Wrapper;};
''')
    (stage/'build.mjs').write_text('''import {build} from "vite";
import react from "@vitejs/plugin-react";
import {writeFileSync} from "node:fs";
import {resolve} from "node:path";
const modules=new Map();
await build({configFile:false,root:process.cwd(),base:"/apps/echo-arena/",publicDir:false,plugins:[react(),{name:"record-dependency-licenses",generateBundle(_opts,bundle){for(const c of Object.values(bundle))if(c.type==="chunk")for(const id of Object.keys(c.modules)){const i=id.lastIndexOf("/node_modules/");if(i>=0){const s=id.slice(i+14).split("/");const name=s[0].startsWith("@")?s.slice(0,2).join("/"):s[0];modules.set(id.slice(0,i+14)+name,name)}}}}],resolve:{alias:{"next/dynamic":resolve("dynamic.jsx")}},build:{outDir:"dist",emptyOutDir:true,sourcemap:false,minify:true,chunkSizeWarningLimit:700}});
writeFileSync("bundled-dependencies.json",JSON.stringify([...modules].sort(),null,2));
''')
    subprocess.run(['node','build.mjs'],cwd=stage,env=env,check=True)
    artifact=stage/'dist'
    for f in artifact.rglob('*'):
        if f.is_symlink() or (f.is_file() and f.suffix not in ('.js','.css','.html','.png','.svg','.webp','.woff','.woff2')):
            raise RuntimeError('Unexpected compiled output: '+f.name)
    shutil.copytree(artifact,dst,dirs_exist_ok=True)
    for name in ['icon-192.png','icon-512.png']:
        p=src/'public'/name
        if not p.is_file() or p.is_symlink(): raise RuntimeError('Missing game icon')
        shutil.copy2(p,dst/name)
    manifest=json.loads((src/'public/manifest.webmanifest').read_text())
    manifest.update(id=BASE,start_url=BASE,scope=BASE)
    for icon in manifest['icons']:
        name=icon['src'].lstrip('/')
        if name not in ('icon-192.png','icon-512.png'):raise RuntimeError('Unreviewed icon path')
        icon['src']=BASE+name
    (dst/'manifest.webmanifest').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    shutil.copy2(src/'LICENSE',dst/'LICENSE')
    notices=dst/'third-party-licenses';notices.mkdir()
    for path,name in json.loads((stage/'bundled-dependencies.json').read_text()):
        package=Path(path).resolve()
        if not package.is_relative_to((src/'node_modules').resolve()):raise RuntimeError('Dependency outside checkout')
        files=[p for p in package.iterdir() if p.is_file() and p.name.lower().startswith(('license','copying','notice'))]
        meta=json.loads((package/'package.json').read_text())
        if not files and name=='@pixi/colord' and meta.get('version')=='2.9.6' and meta.get('license')=='MIT':
            # This exact npm package omits its license file. The previously
            # published upstream MIT license remains in the browser snapshot.
            files=[ROOT/'apps/echo-arena/third-party-licenses/pixi-colord-LICENSE.md']
            if not files[0].is_file():raise RuntimeError('Missing upstream colord notice')
            shutil.copy2(files[0],notices/files[0].name)
            continue
        if not files:raise RuntimeError('Missing dependency license: '+name)
        for f in files:
            shutil.copy2(f,notices/(name.replace('/','-').replace('@','')+'-'+f.name))
    for f in (dst/'assets').glob('*.js'):
        data=f.read_text()
        if re.search(r'sourceMappingURL=|BEGIN .*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}',data):
            raise RuntimeError('Unexpected sensitive or source-map marker')
    files=[BASE]+[BASE+p.relative_to(dst).as_posix() for p in sorted(dst.rglob('*')) if p.is_file() and p.suffix in ('.js','.css','.png','.html','.webmanifest','.svg','.webp','.woff','.woff2')]
    sw='''// Only the public browser build. Never controls the MIL1N OS root.
const BASE='/apps/echo-arena/';
const PREFIX='mil1n-echo-arena-build-';
const CACHE=PREFIX+%s;
const ASSETS=%s;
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
''' % (json.dumps(sha),json.dumps(files,ensure_ascii=False))
    (dst/'sw.js').write_text(sw)
    return json.loads((src/'package.json').read_text()).get('version')
