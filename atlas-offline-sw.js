'use strict';
// Static public editions only. No account data, no authenticated/API fetches,
// no arbitrary URLs or cache names accepted via the message protocol.
const AtlasOffline=(()=>{
 const SLUGS=Object.freeze(['calculator','snake','guess','checkers','todo','timer']);
 const PREFIX='/__atlas/',META='mil1n-atlas-editions-meta-v1',CACHE='mil1n-atlas-immutable-v1:';
 const MAX_FILE=2*1024*1024,MAX_TOTAL=8*1024*1024,MAX_MANIFEST=256*1024;
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const slugOK=x=>SLUGS.includes(x);
 const safePath=x=>typeof x==='string'&&x.length<=180&&/^(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:html|js|mjs|css|svg|png|webp|jpe?g|woff2?|ttf|webmanifest|ico|mp3|wav)$/.test(x)&&!x.includes('..')&&!/(?:^|\/)(?:api|server[^/]*|test[^/]*|node_modules|\.git|\.env[^/]*|secrets?)(?:\/|\.|$)/i.test(x)&&!/(?:^|\/)(?:sw|service-worker|package(?:-lock)?)\.(?:js|json)$/.test(x);
 const digest=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const canon=files=>files.map(f=>f.path+'\t'+f.size+'\t'+f.sha256+'\n').join('');
 const mime={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',mjs:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',webmanifest:'application/manifest+json',ico:'image/x-icon',mp3:'audio/mpeg',wav:'audio/wav',json:'application/json'};
 const base=(slug,id)=>PREFIX+slug+'/'+id+'/';
 const cacheName=(slug,id)=>CACHE+slug+':'+id;
 const empty=()=>({current:null,previous:null,active:null});
 let queue=Promise.resolve();
 async function bounded(response,max){
  if(!response.ok||response.redirected||response.type==='opaque'||response.headers.has('content-range'))throw Error('fetch');
  const announced=response.headers.get('content-length');if(announced!==null&&Number(announced)>max)throw Error('size');
  if(!response.body)throw Error('body');const reader=response.body.getReader(),pieces=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('size');pieces.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}
  const out=new Uint8Array(size);let offset=0;for(const value of pieces){out.set(value,offset);offset+=value.length}return out;
 }
 async function request(path,max){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
  try{return await bounded(await fetch(new Request(path,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:c.signal})),max)}finally{clearTimeout(timer)}
 }
 async function descriptor(d){
  if(!d||!hex(d.id)||!Array.isArray(d.files)||!d.files.length||d.files.length>100)throw Error('manifest');
  let total=0,last='';
  const files=d.files.map(f=>{
   if(!f||!safePath(f.path)||f.path<=last||!Number.isSafeInteger(f.size)||f.size<1||f.size>MAX_FILE||!hex(f.sha256))throw Error('manifest');
   last=f.path;total+=f.size;if(total>MAX_TOTAL)throw Error('size');
   return {path:f.path,size:f.size,sha256:f.sha256}
  });
  if(!files.some(f=>f.path==='index.html')||await digest(new TextEncoder().encode(canon(files)))!==d.id)throw Error('manifest');
  return {id:d.id,files,total};
 }
 async function get(slug){
  const c=await caches.open(META),r=await c.match('/__atlas-meta/'+slug);
  if(!r)return empty();
  try{const x=await r.json();if(!x||typeof x!=='object')throw Error('meta');
    for(const k of ['current','previous'])if(x[k]){const d=await descriptor(x[k]);if(!Number.isFinite(x[k].at))throw Error('meta');x[k]={...d,at:x[k].at}}else x[k]=null;
    if(x.current&&x.previous?.id===x.current.id)throw Error('meta');
    if(x.active!==x.current?.id&&x.active!==x.previous?.id)x.active=null;
    return {current:x.current,previous:x.previous,active:x.active}
  }catch{return empty()}
 }
 async function put(slug,state){const c=await caches.open(META);await c.put('/__atlas-meta/'+slug,new Response(JSON.stringify(state),{headers:{'Content-Type':'application/json'}}))}
 async function verify(slug,d){
  if(!d)return false;if(!(await caches.has(cacheName(slug,d.id))))return false;
  const c=await caches.open(cacheName(slug,d.id));
  const keys=await c.keys();if(keys.length!==d.files.length)return false;
  for(const f of d.files){const r=await c.match(base(slug,d.id)+f.path);if(!r)return false;try{const bytes=await bounded(r,MAX_FILE);if(bytes.length!==f.size||await digest(bytes)!==f.sha256)return false}catch{return false}}
  return true;
 }
 function response(bytes,path,slug){
  const type=mime[path.split('.').pop()],headers={'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
  if(path.endsWith('.html'))headers['Content-Security-Policy']="default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src " + (slug==='checkers'?"'self'":"'none'") + "; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
  return new Response(bytes,{headers})
 }
 async function prepare(slug,state){
  const manifest=JSON.parse(new TextDecoder().decode(await request('/atlas-editions.json',MAX_MANIFEST)));
  if(manifest?.format!=='mil1n-atlas-editions-1'||!manifest.editions||Object.keys(manifest.editions).length!==SLUGS.length||!Object.keys(manifest.editions).every(slugOK))throw Error('manifest');
  const d=await descriptor(manifest.editions[slug]);
  if(state.current?.id===d.id&&await verify(slug,state.current))return state;
  if(state.previous?.id===d.id&&await verify(slug,state.previous)){
   // Published package matches an earlier retained edition; promote without network assets.
   const next={...state,current:state.previous,previous:state.current};await put(slug,next);return next;
  }
  if(state.previous&&state.active===state.previous.id&&state.current?.id!==d.id)throw Error('active-previous');
  const name=cacheName(slug,d.id),oldest=state.current?.id===d.id?null:state.previous;
  // No partial edition is visible until fully written and verified, and old editions remain untouched.
  if(state.current?.id===d.id||state.previous?.id===d.id)throw Error('damaged');
  // Remove only an orphan cache with this exact known fingerprint.
  await caches.delete(name);const c=await caches.open(name);
  try{
   for(const f of d.files){
    const bytes=await request('/apps/'+slug+'/'+f.path,f.size);
    if(bytes.length!==f.size||await digest(bytes)!==f.sha256)throw Error('fingerprint');
    await c.put(base(slug,d.id)+f.path,response(bytes,f.path,slug))
   }
   if(!await verify(slug,d))throw Error('fingerprint');
   const next={current:{...d,at:Date.now()},previous:state.current,active:state.active};await put(slug,next);
   if(oldest&&oldest.id!==next.current.id&&oldest.id!==next.previous?.id)await caches.delete(cacheName(slug,oldest.id)).catch(()=>{});
   return next
  }catch(e){await caches.delete(name).catch(()=>{});throw e}
 }
 const publicMeta=d=>d?{id:d.id,at:d.at,total:d.total,files:d.files.length}:null;
 async function status(slug,state,checked){
  const c=state.current,p=state.previous;
  return {slug,current:publicMeta(c),previous:publicMeta(p),active:state.active,verification:checked?{current:await verify(slug,c),previous:await verify(slug,p)}:null};
 }
 async function execute(m){
  if(!m||m.type!=='ATLAS_STORE_V1'||!['status','prepare','verify','activate','live','remove'].includes(m.action)||!slugOK(m.slug)||Object.keys(m).some(k=>!['type','action','slug','id'].includes(k)))throw Error('invalid');
  const {slug,action,id}=m,needs=['activate','remove'].includes(action);
  if(needs?!hex(id):id!==undefined)throw Error('invalid');
  let state=await get(slug);
  if(action==='prepare')state=await prepare(slug,state);
  if(needs){
   const slot=state.current?.id===id?'current':state.previous?.id===id?'previous':null;if(!slot)throw Error('not-found');
   if(action==='activate'){if(!await verify(slug,state[slot]))throw Error('damaged');state.active=id;await put(slug,state)}
   else {if(state.active===id)throw Error('active');state[slot]=null;if(!state.current&&state.previous){state.current=state.previous;state.previous=null}await put(slug,state);await caches.delete(cacheName(slug,id))}
  }
  if(action==='live'){state.active=null;await put(slug,state)}
  return status(slug,state,action==='verify'||action==='prepare'||action==='activate')
 }
 self.addEventListener('message',event=>{
  if(event.data?.type!=='ATLAS_STORE_V1')return;
  const port=event.ports[0],source=event.source;
  if(!port||!source?.url)return;
  const u=new URL(source.url);
  if(u.origin!==self.location.origin||!['/desktop/','/desktop/index.html'].includes(u.pathname))return;
  const run=queue.then(()=>execute(event.data)).then(data=>port.postMessage({ok:true,data}),e=>port.postMessage({ok:false,error:String(e?.message||'failed').slice(0,80)}));
  queue=run.catch(()=>{});event.waitUntil(run)
 });
 const parsePath=path=>{const m=/^\/__atlas\/([a-z-]+)\/([a-f0-9]{64})\/(.*)$/.exec(path);return m&&slugOK(m[1])&&(!m[3]||safePath(m[3]))?{slug:m[1],id:m[2],path:m[3]||'index.html'}:null};
 async function serve(req,p){
  if(!p||req.method!=='GET'||req.headers.has('authorization'))return new Response('Edition unavailable',{status:404});
  const state=await get(p.slug),d=[state.current,state.previous].find(x=>x?.id===p.id);
  if(!d)return new Response('Local edition unavailable / Локальная версия недоступна',{status:404});
  const f=d.files.find(x=>x.path===p.path);
  if(!f||!(await caches.has(cacheName(p.slug,p.id))))return new Response('Edition asset unavailable',{status:404});
  const c=await caches.open(cacheName(p.slug,p.id)),r=await c.match(base(p.slug,p.id)+p.path);
  // Check every served asset, including HTML, so eviction/corruption fails closed.
  try{const bytes=await bounded(r,MAX_FILE);if(bytes.length===f.size&&await digest(bytes)===f.sha256)return response(bytes,p.path,p.slug)}catch{}
  return new Response('Edition asset verification failed',{status:503})
 }
 function handleFetch(event){
  const req=event.request,u=new URL(req.url);
  if(u.origin===self.location.origin&&u.pathname.startsWith(PREFIX)){
   let p=!u.search?parsePath(u.pathname):null;
   let ref;try{ref=new URL(req.referrer)}catch{}
   if(ref?.origin===self.location.origin&&ref.pathname.startsWith(PREFIX)){
    const from=parsePath(ref.pathname);if(!from||!p||from.slug!==p.slug||from.id!==p.id)p=null;
   }
   event.respondWith(serve(req,p));return true
  }
  // No mixing published assets with an immutable edition. Same-origin subresource
  // requests with a virtual-edition referrer may only address its exact namespace.
  let ref;try{ref=new URL(req.referrer)}catch{}
  if(req.mode!=='navigate'&&ref?.origin===self.location.origin&&ref.pathname.startsWith(PREFIX)){
   event.respondWith(new Response('Outside immutable edition',{status:403}));return true
  }
  return false
 }
 return {handleFetch};
})();
