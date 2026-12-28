export const FORMAT='mil1n-sync-1', ITERATIONS=600000, MAX_PLAIN=11_000_000, MAX_ENVELOPE=15_000_000;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const fail=()=>{throw Error('Invalid or unsupported sync package')};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>obj(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
const bytes=s=>enc.encode(s).length;
const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
const un64=s=>{if(typeof s!=='string'||s.length>MAX_ENVELOPE||s.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))fail();return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const safeId=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,60}$/.test(s);
const validName=(s,file)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=100&&s!=='.'&&s!=='..'&&!/[\\/\x00-\x1f]/.test(s)&&(!file||/\.(txt|md|json)$/i.test(s));
export const keys={language:'mil1n-os:language',theme:'mil1n-hub:theme',appearance:'mil1n-desktop:appearance-v1',scale:'mil1n-desktop:app-scale-v1'};
const scaleVals=['auto',80,85,90,100];
function cleanSetting(k,v){
 if(k==='language'){if(!['ru','en'].includes(v))fail();return v}
 if(k==='theme'){if(!['dark','light'].includes(v))fail();return v}
 if(k==='appearance'){if(!obj(v)||!['mint','blue','violet','gold','rose'].includes(v.accent)||typeof v.motion!=='boolean')fail();return {accent:v.accent,motion:v.motion}}
 if(k==='scale'){if(!obj(v)||!scaleVals.includes(v.global)||!obj(v.perApp)||Object.keys(v.perApp).length>100)fail();
 const pairs=Object.entries(v.perApp);if(!pairs.every(([k,v])=>/^[A-Za-z0-9_.-]{1,100}$/.test(k)&&scaleVals.slice(1).includes(v)))fail();return {global:v.global,perApp:Object.fromEntries(pairs)}}
 fail()
}
export function localSetting(storage,k){
 const raw=storage.getItem(keys[k]);if(raw===null)return null;
 try{return cleanSetting(k,['language','theme'].includes(k)?raw:JSON.parse(raw))}catch{return null}
}
export function selectSettings(storage,names){return Object.fromEntries(names.filter(k=>Object.hasOwn(keys,k)).map(k=>[k,localSetting(storage,k)]).filter(([,v])=>v!==null))}
export function selectDrive(rows,ids){
 const map=new Map(rows.map(x=>[x.id,x])),chosen=new Map();
 for(const id of ids){let x=map.get(id);if(x?.kind!=='file')continue;const chain=new Set();while(x){if(chain.has(x.id))fail();chain.add(x.id);chosen.set(x.id,{id:x.id,parent:x.parent,kind:x.kind,name:x.name,text:x.kind==='file'?x.text:''});if(x.parent==='root')break;x=map.get(x.parent);if(!x)fail()}}
 return [...chosen.values()]
}
export function validatePayload(p){
 if(!exact(p,['format','created','settings','note','drive'])||p.format!==FORMAT||typeof p.created!=='string'||!Number.isFinite(Date.parse(p.created))||!obj(p.settings)||!(p.note===null||typeof p.note==='string'&&bytes(p.note)<=300000)||!Array.isArray(p.drive)||p.drive.length>499)fail();
 const settings={};for(const [k,v] of Object.entries(p.settings)){if(!Object.hasOwn(keys,k))fail();const clean=cleanSetting(k,v);if(JSON.stringify(clean)!==JSON.stringify(v))fail();settings[k]=clean}
 const map=new Map(),names=new Set();let total=0;for(const x of p.drive){if(!exact(x,['id','parent','kind','name','text'])||!safeId(x.id)||x.id==='root'||map.has(x.id)||!safeId(x.parent)||!['file','folder'].includes(x.kind)||!validName(x.name,x.kind==='file')||typeof x.text!=='string'||bytes(x.text)>524288||x.kind==='folder'&&x.text!=='')fail();const n=x.parent+'\0'+x.name.normalize('NFKC').toLowerCase();if(names.has(n))fail();names.add(n);map.set(x.id,x);total+=bytes(x.text)}
 for(const x of map.values()){let n=x,seen=new Set();while(n.parent!=='root'){if(seen.has(n.id))fail();seen.add(n.id);n=map.get(n.parent);if(!n||n.kind!=='folder')fail()}}
 if(total+(p.note===null?0:bytes(p.note))>10_000_000||bytes(JSON.stringify(p))>MAX_PLAIN||(!Object.keys(settings).length&&p.note===null&&!p.drive.length))fail();return p
}
const passCheck=p=>{if(typeof p!=='string'||p.length<12||p.length>1024)throw Error('Passphrase must contain 12–1024 characters')};
async function derive(pass,salt){passCheck(pass);const key=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
const aad=enc.encode(FORMAT+'|PBKDF2-SHA256|600000|AES-256-GCM');
export async function encrypt(p,pass){validatePayload(p);const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const key=await derive(pass,salt);const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,enc.encode(JSON.stringify(p)));return {format:FORMAT,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(cipher))}}
export async function decrypt(box,pass){
 if(!exact(box,['format','kdf','iterations','cipher','salt','iv','data'])||box.format!==FORMAT||box.kdf!=='PBKDF2-SHA256'||box.iterations!==ITERATIONS||box.cipher!=='AES-256-GCM'||JSON.stringify(box).length>MAX_ENVELOPE)fail();
 const salt=un64(box.salt),iv=un64(box.iv),cipher=un64(box.data);if(salt.length!==16||iv.length!==12||cipher.length<17||cipher.length>MAX_PLAIN+16)fail();
 const key=await derive(pass,salt);let decoded;try{decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,cipher)}catch{throw Error('Wrong passphrase or damaged package')}
 return validatePayload(JSON.parse(dec.decode(decoded)))
}
async function dbOpen(){return new Promise((ok,no)=>{const r=indexedDB.open('mil1n-drive-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('files');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('Close other Drive tabs'))})}
async function driveTx(fn){const db=await dbOpen();return new Promise((ok,no)=>{const t=db.transaction('files',fn?'readwrite':'readonly'),s=t.objectStore('files'),r=s.get('tree');let out,err;t.oncomplete=()=>{db.close();ok(out)};t.onabort=()=>{db.close();no(err||t.error)};r.onsuccess=()=>{try{const a=r.result??[];if(!Array.isArray(a))fail();out=fn?fn(a):a;if(fn)s.put(a,'tree')}catch(e){err=e;t.abort()}}})}
export const readDrive=()=>driveTx();
export async function appendCopies(p){validatePayload(p);if(p.note===null&&!p.drive.length)return null;
 return driveTx(a=>{let name='Sync '+new Date().toISOString().slice(0,10),i=2;const base=name,existing=new Set(a.filter(x=>x.parent==='root').map(x=>x.name.normalize('NFKC').toLowerCase()));while(existing.has(name.toLowerCase()))name=base+' ('+i+++')';
 const make=(parent,kind,name,text='')=>{const x={id:crypto.randomUUID(),parent,kind,name,text,mtime:Date.now(),rev:1};a.push(x);return x};
 const target=make('root','folder',name),ids=new Map([['root',target.id]]);let q=p.drive.slice();while(q.length){const next=[];for(const x of q){if(!ids.has(x.parent)){next.push(x);continue}ids.set(x.id,make(ids.get(x.parent),x.kind,x.name,x.text).id)}if(next.length===q.length)fail();q=next}
 if(p.note!==null){let n='Studio notes.md',i=2;while(a.some(x=>x.parent===target.id&&x.name.normalize('NFKC').toLowerCase()===n.toLowerCase()))n='Studio notes ('+i+++').md';make(target.id,'file',n,p.note)}
 if(a.length>500||a.reduce((n,x)=>n+(x.kind==='file'?bytes(x.text):0),0)>10_000_000)throw Error('Drive limit exceeded; originals unchanged');return name})
}
export function applySettings(storage,p,chosen,expected){const previous=new Map();try{for(const k of chosen){if(!Object.hasOwn(p.settings,k)||!Object.hasOwn(keys,k))fail();const key=keys[k],raw=storage.getItem(key);if(raw!==expected[k])throw Error('Settings changed since preview; refresh and retry');previous.set(key,raw);let v=p.settings[k];if(k==='appearance'){let old={};try{old=JSON.parse(raw)||{}}catch{}v={...old,...v}}storage.setItem(key,['language','theme'].includes(k)?v:JSON.stringify(v))}}catch(e){for(const [k,v] of previous){try{v===null?storage.removeItem(k):storage.setItem(k,v)}catch{}}throw e}}
export function endpoint(raw){const u=new URL(raw);const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);if(!(u.protocol==='https:'||u.protocol==='http:'&&loop)||u.username||u.password||u.search||u.hash)throw Error('Use HTTPS or loopback HTTP');return u.href.replace(/\/$/,'')+'/v1/package'}
export async function remoteRequest(url,token,method='GET',box=null,revision=null){if(typeof token!=='string'||token.length<32||token.length>512)throw Error('Owner token must be 32–512 characters');const headers={Authorization:'Bearer '+token};if(method==='PUT'){headers['Content-Type']='application/json';headers['If-Match']='"'+revision+'"'}const res=await fetch(endpoint(url),{method,headers,body:method==='PUT'?JSON.stringify(box):undefined,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(res.status===409)throw Error('Revision conflict: download current package and review before retry');if(!res.ok)throw Error('Server request failed: '+res.status);const len=Number(res.headers.get('Content-Length'));if(len>MAX_ENVELOPE+1024)fail();const chunks=[];let total=0;const reader=res.body?.getReader();if(!reader)fail();try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_ENVELOPE+1024){await reader.cancel();fail()}chunks.push(value)}}finally{reader.releaseLock()}const raw=new Uint8Array(total);let offset=0;for(const c of chunks){raw.set(c,offset);offset+=c.byteLength}const data=JSON.parse(dec.decode(raw));if(!Number.isSafeInteger(data.revision)||data.revision<0)fail();return data}
