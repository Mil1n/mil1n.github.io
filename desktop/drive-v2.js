'use strict';
// Local-only binary library. Never writes mil1n-drive-v1 or its Sync keys.
// Content validation uses an extension allowlist and signature checks, not caller MIME.
window.Mil1nDriveV2=(()=>{
 const DB='mil1n-drive-v2',STORE='library',KEY='files',FOLDERS='folders',ROOT='root',MAX_FOLDERS=120,ARCHIVE_MAX=24*1024*1024,MAX_FILE=16*1024*1024,MAX_TOTAL=128*1024*1024,MAX_ENTRIES=120,MAX_HISTORY=8,MAX_TEXT=512*1024;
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
 const parent=x=>x.parent||ROOT;
 const meta=({blob,history,...x})=>({...x,parent:parent(x),versions:history.length});
 const versionMeta=({blob,...x})=>x;
 function open(){return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onblocked=()=>no(Error(L('Закрой другую вкладку.','Close the other tab.')));r.onerror=()=>no(r.error);r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)}})}
 function usage(rows){return rows.reduce((n,x)=>n+x.size+x.history.reduce((s,v)=>s+v.size,0),0)}
 function check(rows){if(rows.length>MAX_ENTRIES||usage(rows)>MAX_TOTAL)fail('Лимит: 120 файлов и 128 МиБ вместе с корзиной и историями.','Limit: 120 files and 128 MiB including trash and history.')}
 const normalize=s=>s.normalize('NFKC').toLowerCase();
 function folderName(name){if(typeof name!=='string')fail('Неверное имя папки.','Invalid folder name.');name=name.trim();if(!name||name==='.'||name==='..'||name.length>100||/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name))fail('Неверное имя папки.','Invalid folder name.');return name}
 function folderBy(folders,id){return folders.find(f=>f.id===id)}
 function hidden(folders,id){const seen=new Set();while(id!==ROOT){if(seen.has(id))return true;seen.add(id);const f=folderBy(folders,id);if(!f||f.deletedAt)return true;id=parent(f)}return false}
 function ensureFolder(folders,id){if(hidden(folders,id))fail('Папка недоступна.','Folder unavailable.')}
 function inSubtree(folders,id,ancestor){const seen=new Set();while(id!==ROOT&&!seen.has(id)){if(id===ancestor)return true;seen.add(id);id=parent(folderBy(folders,id)||{})}return false}
 function getFolder(folders,id,rev,allowTrash=false){const f=folderBy(folders,id);if(!f||!allowTrash&&hidden(folders,id))fail('Папка недоступна.','Folder unavailable.');if(rev!==undefined&&f.rev!==rev)fail('Папка изменена.','Folder changed.');return f}
 async function tx(fn,write=false){const db=await open();return new Promise((ok,no)=>{let result,error;const t=db.transaction(STORE,write?'readwrite':'readonly'),s=t.objectStore(STORE),r=s.get(KEY),fr=s.get(FOLDERS);t.oncomplete=()=>{db.close();ok(result)};t.onabort=()=>{db.close();no(error||t.error||Error('Transaction aborted'))};fr.onsuccess=()=>{try{const rows=r.result===undefined?[]:r.result,folders=fr.result===undefined?[]:fr.result;if(!Array.isArray(rows)||rows.some(x=>!x||!Array.isArray(x.history)||!(x.blob instanceof Blob))||!Array.isArray(folders)||folders.some(x=>!x||typeof x.id!=='string'))fail('Хранилище повреждено. Изменения отменены.','Storage is damaged. No changes written.');result=fn(rows,folders);if(write){check(rows);if(folders.length>MAX_FOLDERS)fail('Лимит папок: 120.','Folder limit: 120.');s.put(rows,KEY);s.put(folders,FOLDERS)}}catch(e){error=e;t.abort()}}})}
 function get(rows,id,rev,trashed=false,folders=[]){const x=rows.find(x=>x.id===id);if(!x||!trashed&&(x.deletedAt||hidden(folders,parent(x))))fail('Файл недоступен.','File is unavailable.');if(rev!==undefined&&x.rev!==rev)fail('Файл изменился в другой вкладке. Обнови список.','File changed in another tab. Refresh.');return x}
 function fresh(rows,folders,name,target=ROOT,isFolder=false,exclude=null){const dot=isFolder?name.length:name.lastIndexOf('.'),stem=name.slice(0,dot),end=name.slice(dot);let n=name,i=2;while([...rows,...folders].some(x=>x.id!==exclude&&!x.deletedAt&&parent(x)===target&&normalize(x.name)===normalize(n))){const suffix=' ('+i+++')';n=stem.slice(0,100-end.length-suffix.length)+suffix+end}return n}
 function archive(x){if(x.history.length>=MAX_HISTORY)fail('История заполнена. Скачай или очисти старые версии вручную.','History is full. Download or clear old versions manually.');x.history.push({rev:x.rev,mtime:x.mtime,name:x.name,mime:x.mime,kind:x.kind,size:x.size,blob:x.blob})}
 const touch=x=>{x.rev++;x.mtime=Date.now()};
 const prepared=new WeakMap(),enc=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true}),HEADER=enc.encode('MIL1N-DRIVE-PRO\n1\n'),ITER=310000;
 const bad=()=>fail('Неверный или повреждённый архив.','Invalid or damaged archive.');
 const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)};
 const un64=s=>{if(typeof s!=='string'||s.length>Math.ceil(MAX_FILE/3)*4||s.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))bad();return Uint8Array.from(atob(s),x=>x.charCodeAt(0))};
 const validPassword=p=>{if(typeof p!=='string'||p.length<10||p.length>256)fail('Пароль: 10–256 символов.','Password: 10–256 characters.')};
 async function derive(password,salt){validPassword(password);const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 function joined(...arrays){const result=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let o=0;for(const a of arrays){result.set(a,o);o+=a.length}return result}
 async function pack(x){const {blob,history,...rest}=x;return {...rest,parent:parent(x),content:b64(new Uint8Array(await blob.arrayBuffer())),...(history?{history:await Promise.all(history.map(packVersion))}:{})}}
 async function packVersion(v){const {blob,...rest}=v;return {...rest,content:b64(new Uint8Array(await blob.arrayBuffer()))}}
 async function encryptArchive(payload,password){validPassword(password);if(usage(payload.rows)>ARCHIVE_MAX)fail('Архив ограничен 24 МиБ содержимого, включая историю.','Archive limited to 24 MiB of content, including history.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),head=joined(HEADER,salt,iv),key=await derive(password,salt);const plain=enc.encode(JSON.stringify({version:1,folders:payload.folders,rows:await Promise.all(payload.rows.map(pack))}));if(plain.length>ARCHIVE_MAX*1.5+1024*1024)bad();const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:head},key,plain);return new Blob([head,cipher],{type:'application/octet-stream'})}
 const idOK=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
 const dateOK=x=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000;
 const revOK=x=>Number.isSafeInteger(x)&&x>=1&&x<Number.MAX_SAFE_INTEGER;
 function fields(x,keys){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))bad()}
 const BASE=['id','parent','name','rev','mtime','createdAt','deletedAt'];
 function baseFields(x){if(!idOK(x.id)||!(x.parent===ROOT||idOK(x.parent))||!revOK(x.rev)||!dateOK(x.mtime)||!dateOK(x.createdAt)||('deletedAt'in x&&!dateOK(x.deletedAt)))bad()}
 async function unpackContent(x){const bytes=un64(x.content);if(x.size!==bytes.length)bad();const f=await checked(x.name,new Blob([bytes]));if(f.mime!==x.mime||f.kind!==x.kind||f.size!==x.size||f.name!==x.name)bad();return f}
 async function validatePayload(p){
  fields(p,['version','folders','rows']);if(p.version!==1||!Array.isArray(p.folders)||!Array.isArray(p.rows)||p.folders.length>=MAX_FOLDERS||p.rows.length>MAX_ENTRIES)bad();
  const ids=new Set(),folders=[],rows=[],names=new Set();let byteCount=0;const register=x=>{baseFields(x);if(ids.has(x.id))bad();ids.add(x.id);if(!x.deletedAt){const k=x.parent+'\0'+normalize(x.name);if(names.has(k))bad();names.add(k)}};
  for(const x of p.folders){fields(x,BASE);if(folderName(x.name)!==x.name)bad();register(x);folders.push({...x})}
  for(const x of p.rows){fields(x,[...BASE,'mime','kind','size','history','content']);if(validName(x.name)!==x.name||!Array.isArray(x.history)||x.history.length>MAX_HISTORY)bad();register(x);const f=await unpackContent(x),history=[];byteCount+=f.size;if(byteCount>ARCHIVE_MAX)bad();let last=0;for(const v of x.history){fields(v,['name','rev','mtime','mime','kind','size','content']);if(!revOK(v.rev)||v.rev<=last||v.rev>=x.rev||!dateOK(v.mtime)||extension(v.name)!==extension(x.name))bad();last=v.rev;const old=await unpackContent(v);byteCount+=old.size;if(byteCount>ARCHIVE_MAX)bad();history.push({...old,rev:v.rev,mtime:v.mtime})}const {content,...rest}=x;rows.push({...rest,...f,history})}
  for(const x of [...rows,...folders]){let id=x.parent;const seen=new Set([x.id]);while(id!==ROOT){if(seen.has(id))bad();seen.add(id);const f=folderBy(folders,id);if(!f)bad();id=f.parent}}
  return {rows,folders}
 }
 async function decryptArchive(blob,password){validPassword(password);if(!(blob instanceof Blob)||blob.size<HEADER.length+28+16||blob.size>ARCHIVE_MAX*1.5+1024*1024+100)bad();try{const bytes=new Uint8Array(await blob.arrayBuffer()),header=bytes.slice(0,HEADER.length+28);if(!HEADER.every((v,i)=>bytes[i]===v))bad();const salt=bytes.slice(HEADER.length,HEADER.length+16),iv=bytes.slice(HEADER.length+16,HEADER.length+28),key=await derive(password,salt);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:header},key,bytes.slice(header.length));return await validatePayload(JSON.parse(decoder.decode(plain)))}catch{fail('Не удалось открыть архив. Проверь пароль или целостность файла.','Could not open archive. Check password or file integrity.')}}
 const api={
  root:ROOT,limits:Object.freeze({MAX_FILE,MAX_TOTAL,MAX_ENTRIES,MAX_HISTORY,MAX_TEXT,MAX_FOLDERS,ARCHIVE_MAX}),
  accept:Object.keys(TYPES).map(x=>'.'+x).join(','),
  list:({kind,trash=false,folder}={})=>tx((rows,folders)=>rows.filter(x=>(trash?Boolean(x.deletedAt)&&!hidden(folders,parent(x)):!x.deletedAt&&!hidden(folders,parent(x)))&&(!kind||x.kind===kind)&&(folder===undefined||parent(x)===folder)).map(meta)),
  folders:({trash=false}={})=>tx((rows,folders)=>folders.filter(x=>trash?Boolean(x.deletedAt)&&!hidden(folders,parent(x)):!hidden(folders,x.id)).map(x=>({...x}))),
  storage:()=>tx((rows,folders)=>({bytes:usage(rows),files:rows.length,folders:folders.length,limit:MAX_TOTAL})),
  read:id=>tx((rows,folders)=>{const x=get(rows,id,undefined,false,folders);return {...meta(x),blob:x.blob}}),
  createFolder:(name,target=ROOT)=>tx((rows,folders)=>{ensureFolder(folders,target);const now=Date.now(),x={id:crypto.randomUUID(),parent:target,name:fresh(rows,folders,folderName(name),target,true),rev:1,mtime:now,createdAt:now};folders.push(x);return {...x}},true),
  renameFolder:(id,rev,name)=>tx((rows,folders)=>{const x=getFolder(folders,id,rev);x.name=fresh(rows,folders,folderName(name),parent(x),true,id);touch(x);return {...x}},true),
  moveFolder:(id,rev,target)=>tx((rows,folders)=>{const x=getFolder(folders,id,rev);ensureFolder(folders,target);if(inSubtree(folders,target,id))fail('Нельзя переместить папку в себя.','Cannot move a folder into itself.');x.name=fresh(rows,folders,x.name,target,true,id);x.parent=target;touch(x);return {...x}},true),
  trashFolder:(id,rev)=>tx((rows,folders)=>{const x=getFolder(folders,id,rev);x.deletedAt=Date.now();touch(x);return {...x}},true),
  restoreFolder:(id,rev)=>tx((rows,folders)=>{const x=getFolder(folders,id,rev,true);if(!x.deletedAt)fail('Папка не в корзине.','Folder not trashed.');const target=hidden(folders,parent(x))?ROOT:parent(x);x.name=fresh(rows,folders,x.name,target,true,id);x.parent=target;delete x.deletedAt;touch(x);return {...x}},true),
  purgeFolder:(id,rev)=>tx((rows,folders)=>{const x=getFolder(folders,id,rev,true);if(!x.deletedAt)fail('Сначала перемести папку в корзину.','Move folder to trash first.');const ids=new Set(folders.filter(f=>inSubtree(folders,f.id,id)).map(f=>f.id));for(let i=rows.length-1;i>=0;i--)if(ids.has(parent(rows[i])))rows.splice(i,1);for(let i=folders.length-1;i>=0;i--)if(ids.has(folders[i].id))folders.splice(i,1)},true),
  importFiles:async(files,target=ROOT)=>{files=Array.from(files||[]);if(!files.length||files.length>MAX_ENTRIES||files.reduce((n,f)=>n+((f.blob||f).size||0),0)>MAX_TOTAL)fail('Слишком много файлов.','Too many files.');const checkedFiles=[];for(const f of files)checkedFiles.push(await checked(f.name,f.blob||f));return tx((rows,folders)=>{ensureFolder(folders,target);return checkedFiles.map(f=>{const now=Date.now(),x={...f,name:fresh(rows,folders,f.name,target),parent:target,id:crypto.randomUUID(),rev:1,mtime:now,createdAt:now,history:[]};rows.push(x);return meta(x)})},true)},
  rename:(id,rev,name)=>tx((rows,folders)=>{const x=get(rows,id,rev,false,folders);name=validName(name);if(extension(name)!==extension(x.name))fail('Расширение файла нельзя менять.','File extension cannot change.');x.name=fresh(rows,folders,name,parent(x),false,id);touch(x);return meta(x)},true),
  move:(id,rev,target)=>tx((rows,folders)=>{const x=get(rows,id,rev,false,folders);ensureFolder(folders,target);x.name=fresh(rows,folders,x.name,target,false,id);x.parent=target;touch(x);return meta(x)},true),
  save:async(id,rev,blob)=>{const current=await api.read(id),f=await checked(current.name,blob);return tx((rows,folders)=>{const x=get(rows,id,rev,false,folders);archive(x);Object.assign(x,f);touch(x);return meta(x)},true)},
  history:id=>tx(rows=>get(rows,id,undefined,true).history.map(versionMeta).reverse()),
  readVersion:(id,revision)=>tx(rows=>{const v=get(rows,id,undefined,true).history.find(v=>v.rev===revision);if(!v)fail('Версия недоступна.','Version unavailable.');return {...v}}),
  restoreVersion:(id,rev,revision)=>tx((rows,folders)=>{const x=get(rows,id,rev,false,folders),v=x.history.find(v=>v.rev===revision);if(!v)fail('Версия недоступна.','Version unavailable.');archive(x);Object.assign(x,{blob:v.blob,size:v.size});touch(x);return meta(x)},true),
  clearHistory:(id,rev)=>tx(rows=>{const x=get(rows,id,rev,true);x.history=[];touch(x);return meta(x)},true),
  trash:(id,rev)=>tx((rows,folders)=>{const x=get(rows,id,rev,false,folders);x.deletedAt=Date.now();touch(x);return meta(x)},true),
  restore:(id,rev)=>tx((rows,folders)=>{const x=get(rows,id,rev,true);if(!x.deletedAt)fail('Файл не в корзине.','File is not trashed.');const target=hidden(folders,parent(x))?ROOT:parent(x);x.name=fresh(rows,folders,x.name,target,false,id);x.parent=target;delete x.deletedAt;touch(x);return meta(x)},true),
  purge:(id,rev)=>tx(rows=>{const x=get(rows,id,rev,true);if(!x.deletedAt)fail('Сначала перемести файл в корзину.','Move file to trash first.');rows.splice(rows.indexOf(x),1)},true),
  copyLegacy:async source=>{const files=source.filter(x=>x.kind==='file'),dirs=source.filter(x=>x.kind==='folder'),ready=[];for(const f of files)ready.push({...await checked(f.name,new Blob([f.text])),legacyParent:f.parent});return tx((rows,folders)=>{const now=Date.now(),root={id:crypto.randomUUID(),parent:ROOT,name:fresh(rows,folders,'Legacy Drive copy',ROOT,true),rev:1,mtime:now,createdAt:now};folders.push(root);const ids=new Map([[ROOT,root.id]]);let queue=[...dirs];while(queue.length){const next=[];for(const f of queue){if(!ids.has(f.parent)){next.push(f);continue}const target=ids.get(f.parent),x={id:crypto.randomUUID(),parent:target,name:fresh(rows,folders,folderName(f.name),target,true),rev:1,mtime:now,createdAt:now};folders.push(x);ids.set(f.id,x.id)}if(next.length===queue.length)bad();queue=next}for(const f of ready){const {legacyParent,...value}=f,target=ids.get(legacyParent);if(!target)bad();rows.push({...value,id:crypto.randomUUID(),parent:target,name:fresh(rows,folders,f.name,target),rev:1,mtime:now,createdAt:now,history:[]})}return {...root}},true)},
  exportArchive:async password=>encryptArchive(await tx((rows,folders)=>({rows,folders})),password),
  inspectArchive:async(blob,password)=>{const payload=await decryptArchive(blob,password);const summary={files:payload.rows.length,folders:payload.folders.length,trash:payload.rows.filter(x=>x.deletedAt||hidden(payload.folders,parent(x))).length,versions:payload.rows.reduce((n,x)=>n+x.history.length,0),bytes:usage(payload.rows)};const token=Object.freeze({...summary});prepared.set(token,payload);return token},
  importArchive:token=>{const payload=prepared.get(token);if(!payload)fail('Сначала открой архив для проверки.','Preview archive first.');prepared.delete(token);return tx((rows,folders)=>{const now=Date.now(),root={id:crypto.randomUUID(),parent:ROOT,name:fresh(rows,folders,'Archive '+new Date().toISOString().slice(0,10),ROOT,true),rev:1,mtime:now,createdAt:now};const ids=new Map([[ROOT,root.id]]);for(const x of [...payload.folders,...payload.rows])ids.set(x.id,crypto.randomUUID());folders.push(root,...payload.folders.map(x=>({...x,id:ids.get(x.id),parent:ids.get(parent(x))})));rows.push(...payload.rows.map(x=>({...x,id:ids.get(x.id),parent:ids.get(parent(x))})));return {...root}},true)}
 };
 return Object.freeze(api);
})();
