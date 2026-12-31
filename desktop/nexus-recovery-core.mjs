// Local recovery snapshots: explicit allowlist, strict parsing, bounded storage.
// No network, credentials, Vault, generic localStorage or entire browser dumps.
export const FORMAT='mil1n-nexus-recovery-v1';
export const MAX_BYTES=12*1024*1024,MAX_TOTAL=36*1024*1024,MAX_COUNT=8;
const enc=new TextEncoder(),size=s=>enc.encode(s).length;
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const exact=(o,keys)=>obj(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const id=s=>typeof s==='string'&&/^[\w-]{1,100}$/.test(s);
const str=(s,n)=>typeof s==='string'&&s.length<=n;
const stamp=n=>Number.isSafeInteger(n)&&n>=0;
const unique=arr=>new Set(arr.map(x=>x.id)).size===arr.length;
const validItems=(arr,max,check)=>Array.isArray(arr)&&arr.length<=max&&arr.every(check)&&unique(arr);
const doc=x=>exact(x,['id','title','content','updated'])&&id(x.id)&&str(x.title,100)&&str(x.content,100000)&&stamp(x.updated);
const slide=x=>exact(x,['id','title','body','theme','layout'])&&id(x.id)&&str(x.title,160)&&str(x.body,4000)&&['mint','light','cosmic','sunset'].includes(x.theme)&&['bullets','center','quote'].includes(x.layout);
const deck=x=>exact(x,['id','title','updated','slides'])&&id(x.id)&&str(x.title,100)&&stamp(x.updated)&&validItems(x.slides,30,slide)&&x.slides.length>0;
const widget=x=>exact(x,['id','kind','title','body','items'])&&id(x.id)&&['text','checklist','notes','form','stats'].includes(x.kind)&&str(x.title,80)&&str(x.body,1000)&&Array.isArray(x.items)&&x.items.length<=15&&x.items.every(s=>str(s,160));
const project=x=>exact(x,['id','title','theme','widgets'])&&id(x.id)&&str(x.title,80)&&['midnight','violet','light'].includes(x.theme)&&validItems(x.widgets,20,widget);
export function validateOffice(key,v){
 if(key==='mil1n-documents-v1'||key==='mil1n-slides-v1'){
  if(!obj(v)||v.version!==1||!['ru','en'].includes(v.lang)||!validItems(v.items,key==='mil1n-documents-v1'?30:20,key==='mil1n-documents-v1'?doc:deck)||
    (v.items.length>0?(!exact(v,['version','lang','selected','items'])||!v.items.some(x=>x.id===v.selected)):!(exact(v,['version','lang','items'])||exact(v,['version','lang','selected','items'])&&v.selected===null)))throw Error('invalid-office-data');
  return v;
 }
 if(key==='mil1n-builder-v1'){
  if(!exact(v,['version','projects','activeId'])||v.version!==1||!validItems(v.projects,12,project)||!v.projects.some(p=>p.id===v.activeId))throw Error('invalid-builder-data');
  return v;
 }
 throw Error('unsupported-data');
}
export function snapshotBytes(snapshot){return size(JSON.stringify(snapshot))}
export async function validateSnapshot(input,validators){
 if(!exact(input,['format','id','at','label','entries'])||input.format!==FORMAT||!id(input.id)||!stamp(input.at)||!str(input.label,80)||!input.label.trim()||
   !Array.isArray(input.entries)||!input.entries.length||input.entries.length>validators.size||snapshotBytes(input)>MAX_BYTES)throw Error('invalid-snapshot');
 const seen=new Set(),entries=[];
 for(const entry of input.entries){
  if(!obj(entry)||typeof entry.key!=='string'||seen.has(entry.key)||!validators.has(entry.key)||typeof entry.present!=='boolean')throw Error('unknown-data');
  seen.add(entry.key);
  if(!entry.present){if(!exact(entry,['key','present']))throw Error('invalid-absent');entries.push({key:entry.key,present:false});continue}
  if(!exact(entry,['key','present','value']))throw Error('invalid-entry');
  const value=await validators.get(entry.key)(entry.value);
  if(value===undefined||size(JSON.stringify(value))>MAX_BYTES)throw Error('invalid-data');
  entries.push({key:entry.key,present:true,value});
 }
 const out={format:FORMAT,id:input.id,at:input.at,label:input.label.trim(),entries};
 if(snapshotBytes(out)>MAX_BYTES)throw Error('snapshot-too-large');return out;
}
export async function capture(keys,validators,store,{label,id:uid,at=Date.now(),includeAbsent=false}){
 const entries=[];
 for(const key of [...new Set(keys)]){
  if(!validators.has(key))throw Error('unknown-data');
  const raw=store.getItem(key);
  if(raw===null){if(includeAbsent)entries.push({key,present:false});continue}
  if(size(raw)>MAX_BYTES)throw Error('snapshot-too-large');
  entries.push({key,present:true,value:JSON.parse(raw)});
 }
 return validateSnapshot({format:FORMAT,id:uid,at,label,entries},validators);
}
// Restore only explicitly selected keys. Rollback snapshot is committed BEFORE writes.
// Current values must match the captured raw strings immediately before modifications.
export async function restoreSnapshot(snapshot,keys,validators,store,checkpoint,{label,id:uid}){
 const clean=await validateSnapshot(snapshot,validators),selected=clean.entries.filter(x=>keys.includes(x.key));
 if(!selected.length)throw Error('empty-selection');
 const before=new Map(selected.map(x=>[x.key,store.getItem(x.key)]));
 const rollback=await capture(selected.map(x=>x.key),validators,store,{label,id:uid,includeAbsent:true});
 for(const [key,old] of before)if(store.getItem(key)!==old)throw Error('stale-data');
 await checkpoint(rollback);
 for(const [key,old] of before)if(store.getItem(key)!==old)throw Error('stale-data');
 const changed=[];
 try{
  for(const entry of selected){
   if(store.getItem(entry.key)!==before.get(entry.key))throw Error('stale-data');
   const next=entry.present?JSON.stringify(entry.value):null;
   if(next===before.get(entry.key))continue;
   if(next===null)store.removeItem(entry.key);else store.setItem(entry.key,next);
   changed.push([entry.key,next]);
  }
 }catch(e){
  let failed=false;
  for(const [key,written] of changed.reverse())try{
   // Do not overwrite another tab's newer write during rollback.
   if(store.getItem(key)!==written){failed=true;continue}
   const previous=before.get(key);if(previous===null)store.removeItem(key);else store.setItem(key,previous);
  }catch{failed=true}
  if(failed)throw Error('rollback-needed');throw e;
 }
 return rollback;
}
export function validateCapacity(existing,next){
 if(existing.length>=MAX_COUNT||existing.reduce((n,x)=>n+snapshotBytes(x),0)+snapshotBytes(next)>MAX_TOTAL)throw Error('recovery-capacity');
 if(existing.some(x=>x.id===next.id))throw Error('duplicate-snapshot');
 return next;
}
