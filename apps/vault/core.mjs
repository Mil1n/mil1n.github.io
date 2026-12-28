export const LIMITS=Object.freeze({iterations:600000,items:100,title:120,note:32000,textTotal:128000,file:512*1024,fileTotal:1024*1024,envelope:2400000,password:128});
const utf=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const fail=code=>{throw Object.assign(new Error(code),{code})};
const isObject=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function toB64(bytes){let s='';for(let i=0;i<bytes.length;i+=0x4000)s+=String.fromCharCode(...bytes.subarray(i,i+0x4000));return btoa(s)}
export function fromB64(s,max){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||s.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))fail('invalid');let raw;try{raw=atob(s)}catch{fail('invalid')}if(raw.length>max)fail('limit');const data=Uint8Array.from(raw,c=>c.charCodeAt(0));if(toB64(data)!==s)fail('invalid');return data}
export const emptyVault=()=>({version:1,items:[]});
const idPattern=/^[0-9a-f]{24}$/;
export function newId(){return [...crypto.getRandomValues(new Uint8Array(12))].map(n=>n.toString(16).padStart(2,'0')).join('')}
export function sanitizeName(name){return String(name??'file').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'_').replace(/^\.+/,'').trim().slice(0,LIMITS.title)||'file'}
export function validateData(value){
 if(!isObject(value)||value.version!==1||!Array.isArray(value.items)||value.items.length>LIMITS.items)fail('invalid');
 const ids=new Set();let textBytes=0,fileBytes=0;
 const items=value.items.map(x=>{
  if(!isObject(x)||!idPattern.test(x.id)||ids.has(x.id)||typeof x.title!=='string'||!x.title.trim()||x.title.length>LIMITS.title||!Number.isSafeInteger(x.updated)||x.updated<0||x.updated>8640000000000000)fail('invalid');
  ids.add(x.id);textBytes+=utf.encode(x.title).length;
  if(x.kind==='note'){
   if(typeof x.body!=='string'||x.body.length>LIMITS.note)fail('limit');
   textBytes+=utf.encode(x.body).length;return{id:x.id,kind:'note',title:x.title,body:x.body,updated:x.updated}
  }
  if(x.kind==='file'){
   const data=fromB64(x.data,LIMITS.file);fileBytes+=data.length;if(!data.length)fail('invalid');
   return{id:x.id,kind:'file',title:sanitizeName(x.title),data:x.data,updated:x.updated}
  }fail('invalid')
 });
 if(textBytes>LIMITS.textTotal||fileBytes>LIMITS.fileTotal)fail('limit');
 return{version:1,items};
}
export function validatePassword(password){if(typeof password!=='string'||password.length<12||password.length>LIMITS.password||!password.trim())fail('password');return password}
export function parseEnvelope(raw){
 if(typeof raw!=='string'||raw.length>LIMITS.envelope)fail('limit');let value;try{value=JSON.parse(raw)}catch{fail('invalid')}
 if(!isObject(value)||value.format!=='mil1n-vault'||value.version!==1||value.kdf!=='PBKDF2-SHA256'||value.iterations!==LIMITS.iterations||value.cipher!=='AES-256-GCM')fail('invalid');
 const salt=fromB64(value.salt,16),iv=fromB64(value.iv,12),ciphertext=fromB64(value.data,1800000);if(salt.length!==16||iv.length!==12||ciphertext.length<16)fail('invalid');
 return{format:'mil1n-vault',version:1,kdf:'PBKDF2-SHA256',iterations:LIMITS.iterations,cipher:'AES-256-GCM',salt:value.salt,iv:value.iv,data:value.data}
}
const aad=e=>utf.encode('MIL1N Vault|v1|PBKDF2-SHA256|'+e.iterations+'|AES-256-GCM|'+e.salt);
export async function deriveKey(password,salt){
 validatePassword(password);const material=await crypto.subtle.importKey('raw',utf.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:LIMITS.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function createVault(password,data=emptyVault()){
 const salt=crypto.getRandomValues(new Uint8Array(16)),key=await deriveKey(password,salt);
 const envelope=await seal(key,toB64(salt),data);return{key,envelope}
}
export async function seal(key,salt,data){
 const valid=validateData(data),plain=utf.encode(JSON.stringify(valid));const iv=crypto.getRandomValues(new Uint8Array(12));
 const e={format:'mil1n-vault',version:1,kdf:'PBKDF2-SHA256',iterations:LIMITS.iterations,cipher:'AES-256-GCM',salt,iv:toB64(iv)};
 const out=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(e),tagLength:128},key,plain);plain.fill(0);
 return parseEnvelope(JSON.stringify({...e,data:toB64(new Uint8Array(out))}))
}
export async function unlock(raw,password){
 const envelope=parseEnvelope(raw),key=await deriveKey(password,fromB64(envelope.salt,16));let plain;
 try{plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:fromB64(envelope.iv,12),additionalData:aad(envelope),tagLength:128},key,fromB64(envelope.data,1800000)));const value=validateData(JSON.parse(dec.decode(plain)));return {key,envelope,data:value}}
 catch{fail('unlock')}finally{plain?.fill(0)}
}
export function addNote(data,title,body,id=newId()){
 const item={id,kind:'note',title:title.trim(),body,updated:Date.now()};
 return validateData({version:1,items:[item,...data.items.filter(x=>x.id!==id)]})
}
export function addFile(data,title,bytes){
 const item={id:newId(),kind:'file',title:sanitizeName(title),data:toB64(bytes),updated:Date.now()};
 return validateData({version:1,items:[item,...data.items]})
}
export function summarize(data){const d=validateData(data);return{notes:d.items.filter(x=>x.kind==='note').length,files:d.items.filter(x=>x.kind==='file').length,bytes:d.items.filter(x=>x.kind==='file').reduce((n,x)=>n+fromB64(x.data,LIMITS.file).length,0)}}
