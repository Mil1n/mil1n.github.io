'use strict';
// Local-only binary library. Never writes mil1n-drive-v1 or its Sync keys.
// Content validation uses an extension allowlist and signature checks, not caller MIME.
window.Mil1nDriveV2=(()=>{
 const DB='mil1n-drive-v2',STORE='library',KEY='files',MAX_FILE=16*1024*1024,MAX_TOTAL=128*1024*1024,MAX_ENTRIES=120,MAX_HISTORY=8,MAX_TEXT=512*1024;
 const TYPES={
  pdf:['application/pdf','pdf'],png:['image/png','image'],jpg:['image/jpeg','image'],jpeg:['image/jpeg','image'],webp:['image/webp','image'],
  csv:['text/csv','spreadsheet'],xlsx:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','spreadsheet'],
  txt:['text/plain','text'],md:['text/markdown','text'],json:['application/json','text']
 };
 const extension=name=>name.split('.').pop().toLowerCase();
 const L=(ru,en)=>typeof uiLanguage!=='undefined'&&uiLanguage==='en'?en:ru;
 const fail=(ru,en)=>{throw Error(L(ru,en))};
 const validName=name=>{
  if(typeof name!=='string')fail('Неверное имя файла.','Invalid file name.');
  name=name.trim();
  if(!name||name.startsWith('.')||name.length>100||/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name)||!name.includes('.')||!Object.hasOwn(TYPES,extension(name)))fail('Формат файла не поддерживается.','Unsupported file type.');
  return name;
 };
 async function checked(name,blob){
  name=validName(name);const ext=extension(name),[mime,kind]=TYPES[ext];
  if(!(blob instanceof Blob)||blob.size===0&&kind!=='text'&&ext!=='csv'||blob.size>MAX_FILE)fail('Размер файла должен быть до 16 МиБ.','File must be no larger than 16 MiB.');
  if(kind==='text'||ext==='csv'){
   if(blob.size>MAX_TEXT)fail('Текст не больше 512 КиБ.','Text limit is 512 KiB.');
   try{const t=new TextDecoder('utf-8',{fatal:true}).decode(await blob.arrayBuffer());if(t.includes('\u0000'))throw Error('nul')}catch{fail('Ожидается текст UTF-8.','Expected UTF-8 text.')}
  }else{
   const a=new Uint8Array(await blob.slice(0,16).arrayBuffer()),ascii=(start,end)=>String.fromCharCode(...a.slice(start,end));
   const matches=(...b)=>b.every((v,i)=>a[i]===v);
   const ok=ext==='pdf'?ascii(0,5)==='%PDF-':ext==='png'?matches(137,80,78,71,13,10,26,10):ext==='jpg'||ext==='jpeg'?matches(255,216,255):ext==='webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':ext==='xlsx'?matches(80,75,3,4):false;
   if(!ok)fail('Содержимое не соответствует формату файла.','File signature does not match the format.');
  }
  return {name,mime,kind,size:blob.size,blob:blob.slice(0,blob.size,mime)};
 }
 const meta=({blob,history,...x})=>({...x,versions:history.length});
 const versionMeta=({blob,...x})=>x;
 function open(){return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onblocked=()=>no(Error(L('Закрой другую вкладку.','Close the other tab.')));r.onerror=()=>no(r.error);r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)}})}
 function usage(rows){return rows.reduce((n,x)=>n+x.size+x.history.reduce((s,v)=>s+v.size,0),0)}
 function check(rows){if(rows.length>MAX_ENTRIES||usage(rows)>MAX_TOTAL)fail('Лимит: 120 файлов и 128 МиБ вместе с корзиной и историями.','Limit: 120 files and 128 MiB including trash and history.')}
 async function tx(fn,write=false){const db=await open();return new Promise((ok,no)=>{let result,error;const t=db.transaction(STORE,write?'readwrite':'readonly'),s=t.objectStore(STORE),r=s.get(KEY);t.oncomplete=()=>{db.close();ok(result)};t.onabort=()=>{db.close();no(error||t.error||Error('Transaction aborted'))};r.onsuccess=()=>{try{const rows=r.result===undefined?[]:r.result;if(!Array.isArray(rows)||rows.some(x=>!x||!Array.isArray(x.history)||!(x.blob instanceof Blob)))fail('Хранилище повреждено. Изменения отменены.','Storage is damaged. No changes written.');result=fn(rows);if(write){check(rows);s.put(rows,KEY)}}catch(e){error=e;t.abort()}}})}
 function get(rows,id,rev,trashed=false){const x=rows.find(x=>x.id===id);if(!x||!trashed&&x.deletedAt)fail('Файл недоступен.','File is unavailable.');if(rev!==undefined&&x.rev!==rev)fail('Файл изменился в другой вкладке. Обнови список.','File changed in another tab. Refresh.');return x}
 const normalize=s=>s.normalize('NFKC').toLowerCase();
 function fresh(rows,name){const dot=name.lastIndexOf('.'),stem=name.slice(0,dot),end=name.slice(dot);let n=name,i=2;while(rows.some(x=>!x.deletedAt&&normalize(x.name)===normalize(n))){const suffix=' ('+i+++')';n=stem.slice(0,100-end.length-suffix.length)+suffix+end}return n}
 function archive(x){if(x.history.length>=MAX_HISTORY)fail('История заполнена. Скачай или очисти старые версии вручную.','History is full. Download or clear old versions manually.');x.history.push({rev:x.rev,mtime:x.mtime,name:x.name,mime:x.mime,kind:x.kind,size:x.size,blob:x.blob})}
 const touch=x=>{x.rev++;x.mtime=Date.now()};
 const api={
  limits:Object.freeze({MAX_FILE,MAX_TOTAL,MAX_ENTRIES,MAX_HISTORY,MAX_TEXT}),
  accept:Object.keys(TYPES).map(x=>'.'+x).join(','),
  list:({kind,trash=false}={})=>tx(rows=>rows.filter(x=>Boolean(x.deletedAt)===trash&&(!kind||x.kind===kind)).map(meta)),
  storage:()=>tx(rows=>({bytes:usage(rows),files:rows.length,limit:MAX_TOTAL})),
  read:id=>tx(rows=>{const x=get(rows,id);return {...meta(x),blob:x.blob}}),
  importFiles:async files=>{files=Array.from(files||[]);if(!files.length||files.length>MAX_ENTRIES||files.reduce((n,f)=>n+((f.blob||f).size||0),0)>MAX_TOTAL)fail('Слишком много файлов.','Too many files.');const checkedFiles=[];for(const f of files)checkedFiles.push(await checked(f.name,f.blob||f));return tx(rows=>checkedFiles.map(f=>{const now=Date.now(),x={...f,name:fresh(rows,f.name),id:crypto.randomUUID(),rev:1,mtime:now,createdAt:now,history:[]};rows.push(x);return meta(x)}),true)},
  save:async(id,rev,blob)=>{const current=await api.read(id),f=await checked(current.name,blob);return tx(rows=>{const x=get(rows,id,rev);archive(x);Object.assign(x,f);touch(x);return meta(x)},true)},
  history:id=>tx(rows=>get(rows,id,undefined,true).history.map(versionMeta).reverse()),
  readVersion:(id,revision)=>tx(rows=>{const v=get(rows,id,undefined,true).history.find(v=>v.rev===revision);if(!v)fail('Версия недоступна.','Version unavailable.');return {...v}}),
  restoreVersion:(id,rev,revision)=>tx(rows=>{const x=get(rows,id,rev),v=x.history.find(v=>v.rev===revision);if(!v)fail('Версия недоступна.','Version unavailable.');archive(x);Object.assign(x,{blob:v.blob,size:v.size});touch(x);return meta(x)},true),
  clearHistory:(id,rev)=>tx(rows=>{const x=get(rows,id,rev,true);x.history=[];touch(x);return meta(x)},true),
  trash:(id,rev)=>tx(rows=>{const x=get(rows,id,rev);x.deletedAt=Date.now();touch(x);return meta(x)},true),
  restore:(id,rev)=>tx(rows=>{const x=get(rows,id,rev,true);if(!x.deletedAt)fail('Файл не в корзине.','File is not trashed.');x.name=fresh(rows,x.name);delete x.deletedAt;touch(x);return meta(x)},true),
  purge:(id,rev)=>tx(rows=>{const x=get(rows,id,rev,true);if(!x.deletedAt)fail('Сначала перемести файл в корзину.','Move file to trash first.');rows.splice(rows.indexOf(x),1)},true)
 };
 return Object.freeze(api);
})();
