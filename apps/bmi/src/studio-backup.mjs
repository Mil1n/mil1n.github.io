/* Body Studio: encrypted local archive; never accesses legacy storage keys. */
export const ARCHIVE_LIMIT=8*1024*1024;
export const BACKUP_ITERATIONS=600000;
export const BACKUP_HEADER_SIZE=48;
const TAG_SIZE=16;
const MAX_ARCHIVE=ARCHIVE_LIMIT+BACKUP_HEADER_SIZE+TAG_SIZE;
const MAGIC=new TextEncoder().encode('BODYBK01');
const SCHEMA='body-studio-backup/v1';
const PATHS=new Set(['/studio.html','/Calculator-BMI/studio.html']);

export function canUseLocalBackup(location,secure,topLevel=true) {
  return secure===true&&topLevel===true&&['http:','https:'].includes(location?.protocol)&&
    ['localhost','127.0.0.1','[::1]'].includes(location?.hostname)&&PATHS.has(location?.pathname)&&!location?.search;
}
function localContext() {
  let topLevel=false;
  try {topLevel=globalThis.self===globalThis.top;} catch {}
  return canUseLocalBackup(globalThis.location,globalThis.isSecureContext,topLevel)&&
    Boolean(globalThis.crypto?.subtle&&globalThis.crypto?.getRandomValues);
}
function fail(code) {throw new Error(code);}
function binary(value) {
  if(value instanceof Uint8Array)return value;
  if(value instanceof ArrayBuffer)return new Uint8Array(value);
  fail('invalid-archive');
}
function secretBytes(phrase) {
  if(typeof phrase!=='string'||phrase.length>1024||[...phrase].length<12||!/\S/u.test(phrase))fail('passphrase');
  return new TextEncoder().encode(phrase);
}
async function keyFor(phrase,salt,usage,cryptoImpl) {
  const secret=secretBytes(phrase);
  try {
    const source=await cryptoImpl.subtle.importKey('raw',secret,'PBKDF2',false,['deriveKey']);
    return await cryptoImpl.subtle.deriveKey(
      {name:'PBKDF2',hash:'SHA-256',salt,iterations:BACKUP_ITERATIONS},source,
      {name:'AES-GCM',length:256},false,[usage]
    );
  } finally {secret.fill(0);}
}
function checkCrypto(cryptoImpl) {
  if(!cryptoImpl?.subtle||!cryptoImpl?.getRandomValues)fail('crypto-unavailable');
}
function validShape(state) {
  return Boolean(state&&typeof state==='object'&&!Array.isArray(state)&&state.version===1&&
    Array.isArray(state.measurements)&&Array.isArray(state.habits)&&Array.isArray(state.checks)&&
    state.legacy&&typeof state.legacy==='object'&&Array.isArray(state.legacy.history)&&Array.isArray(state.legacy.diary));
}
function validated(value,validateState) {
  if(typeof validateState!=='function'||!validShape(value))fail('invalid-state');
  let result;
  try{result=validateState(value);}catch{fail('invalid-state');}
  if(!validShape(result))fail('invalid-state');
  return result;
}
export function archiveCounts(state) {
  if(!validShape(state))fail('invalid-state');
  return {
    measurements:state.measurements.length,habits:state.habits.length,checks:state.checks.length,
    history:state.legacy.history.length,diary:state.legacy.diary.length,
  };
}
function headerFor(length,cryptoImpl) {
  const header=new Uint8Array(BACKUP_HEADER_SIZE),v=new DataView(header.buffer);
  header.set(MAGIC,0);header[8]=1;header[9]=1;header[10]=1;header[11]=0;
  v.setUint32(12,BACKUP_ITERATIONS,false);
  header.set(cryptoImpl.getRandomValues(new Uint8Array(16)),16);
  header.set(cryptoImpl.getRandomValues(new Uint8Array(12)),32);
  v.setUint32(44,length,false);
  return header;
}
export function parseBackupEnvelope(input) {
  const data=binary(input);
  if(data.length<BACKUP_HEADER_SIZE+1+TAG_SIZE||data.length>MAX_ARCHIVE)fail('invalid-archive');
  const header=data.slice(0,BACKUP_HEADER_SIZE),v=new DataView(header.buffer);
  if(!MAGIC.every((n,i)=>header[i]===n)||header[8]!==1||header[9]!==1||header[10]!==1||header[11]!==0||
    v.getUint32(12,false)!==BACKUP_ITERATIONS)fail('invalid-archive');
  const length=v.getUint32(44,false);
  if(!length||length>ARCHIVE_LIMIT||data.length!==BACKUP_HEADER_SIZE+length+TAG_SIZE)fail('invalid-archive');
  return {header,length,salt:header.slice(16,32),iv:header.slice(32,44),ciphertext:data.subarray(BACKUP_HEADER_SIZE)};
}
/** Validated snapshot of Studio only. Legacy copy included on explicit choice. */
export async function encryptBackup(state,phrase,validateState,{includeLegacy=false,cryptoImpl=globalThis.crypto}={}) {
  checkCrypto(cryptoImpl);
  if(typeof includeLegacy!=='boolean')fail('invalid-state');
  const complete=validated(state,validateState);
  const selected=validated({...complete,legacy:includeLegacy?complete.legacy:{history:[],diary:[]}},validateState);
  let plain;
  try {
    const json=JSON.stringify({schema:SCHEMA,includeLegacy,state:selected});
    // Reject oversized input before the expensive KDF.
    if(json.length>ARCHIVE_LIMIT)fail('archive-too-large');
    plain=new TextEncoder().encode(json);
    if(!plain.length||plain.length>ARCHIVE_LIMIT)fail('archive-too-large');
    const header=headerFor(plain.length,cryptoImpl);
    const key=await keyFor(phrase,header.slice(16,32),'encrypt',cryptoImpl);
    const cipher=new Uint8Array(await cryptoImpl.subtle.encrypt({
      name:'AES-GCM',iv:header.slice(32,44),additionalData:header,tagLength:128
    },key,plain));
    const result=new Uint8Array(header.length+cipher.length);
    result.set(header,0);result.set(cipher,header.length);cipher.fill(0);
    return result;
  } finally {if(plain)plain.fill(0);}
}
/** Authenticate before JSON decoding and domain validation; no state writes. */
export async function decryptBackup(input,phrase,validateState,{cryptoImpl=globalThis.crypto}={}) {
  checkCrypto(cryptoImpl);
  const envelope=parseBackupEnvelope(input);
  const key=await keyFor(phrase,envelope.salt,'decrypt',cryptoImpl);
  let plain;
  try {
    plain=new Uint8Array(await cryptoImpl.subtle.decrypt({
      name:'AES-GCM',iv:envelope.iv,additionalData:envelope.header,tagLength:128
    },key,envelope.ciphertext));
  }catch{fail('authentication-failed');}
  try {
    if(plain.length!==envelope.length)fail('invalid-archive');
    let parsed;
    try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain));}
    catch{fail('invalid-archive');}
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||parsed.schema!==SCHEMA||
       typeof parsed.includeLegacy!=='boolean'||Object.keys(parsed).some(k=>!['schema','includeLegacy','state'].includes(k)))fail('invalid-archive');
    const state=validated(parsed.state,validateState);
    if(!parsed.includeLegacy&&(state.legacy.history.length||state.legacy.diary.length))fail('invalid-state');
    return {state,includeLegacy:parsed.includeLegacy,counts:archiveCounts(state)};
  }finally{plain.fill(0);}
}

const TEXT={
  ru:{
    title:'Зашифрованный архив Body Studio',
    note:'Резервная копия содержит только данные Body Studio. AES-256-GCM, случайные соль и IV, PBKDF2-SHA-256 (600 000 итераций). Минимальная длина фразы не гарантирует её стойкость. Используйте сильную уникальную фразу; восстановить её невозможно.',
    hosted:'Архив не доступен на размещённом сайте. Не вводите медицинские данные или парольные фразы на непроверенных страницах. Для архива откройте проверенную локальную копию в отдельной вкладке.',
    run:'В каталоге проверенного исходного проекта выполните команду. Если сервер запустился без ошибки, откройте http://127.0.0.1:4173/studio.html на этом компьютере. После работы остановите сервер Ctrl+C; не открывайте порт в сеть.',
    memory:'Данные архива не отправляются в сеть. Очистка убирает фразы и предварительные результаты из интерфейса и отбрасывает незавершённые операции; браузер не гарантирует полное стирание памяти.',
    export:'Создать архив',import:'Восстановить из архива',pass:'Парольная фраза (от 12 символов)',repeat:'Повторите парольную фразу',legacy:'Включить локальную копию старой истории и дневника',
    legacyNote:'Исходные старые ключи не читаются и не меняются архивом. Если не включать копию, её поля в архиве будут пустыми.',
    make:'Зашифровать архив',download:'Скачать архив',file:'Выбрать зашифрованный архив',inspect:'Проверить архив',replace:'Заменить данные Body Studio',clear:'Очистить',
    current:'Текущие записи',incoming:'Проверенный архив',measurements:'Измерения',habits:'Привычки',checks:'Отметки',history:'Копия старой истории',diary:'Копия старого дневника',
    previewNote:'Это только предварительный просмотр. Замена удалит текущие записи Body Studio и подставит записи архива, включая его копию старых данных. Исходная история и дневник приложения не изменятся. Если ранее включено незашифрованное хранение Studio, восстановленные записи могут сохраниться в браузере открытым текстом.',
    included:'Копия старой истории включена.',excluded:'Копия старой истории не включена: при замене копия в Studio будет пустой.',
    confirm:'Заменить все текущие записи Body Studio проверенным архивом? Старые исходные записи приложения не затрагиваются.',
    passError:'Введите фразу длиной от 12 символов (не только пробелы).',mismatch:'Фразы не совпадают.',select:'Выберите файл архива.',large:'Архив превышает допустимый размер.',
    busy:'Обработка архива…',ready:'Архив готов. Скачайте его по вашей команде.',verified:'Архив проверен. Проверьте количество записей перед заменой.',
    auth:'Неверная фраза или архив повреждён. Данные не изменены.',bad:'Некорректный архив или недопустимые данные. Ничего не импортировано.',
    error:'Не удалось обработать архив. Данные не изменены.',writeError:'Не удалось применить архив. Проверьте хранилище.',
    cleared:'Фразы и предварительные результаты очищены.',cancelled:'Операция отменена; результат будет отброшен.',downloaded:'Скачивание запрошено. Архив не изменяет текущие записи.',
    restored:'Данные Body Studio заменены проверенным архивом.',noCurrent:'Не удалось проверить текущие записи.',downloadError:'Не удалось подготовить скачивание.'
  },
  en:{
    title:'Body Studio encrypted archive',
    note:'The backup contains Body Studio data only. AES-256-GCM, random salt and IV, PBKDF2-SHA-256 (600,000 iterations). Minimum length does not guarantee strength. Use a strong unique passphrase; it cannot be recovered.',
    hosted:'Archives are unavailable on the hosted site. Do not enter health data or passphrases on untrusted pages. Open a verified local copy in a separate tab to create or restore archives.',
    run:'Run the command in the verified local source folder. If the server starts without errors, open http://127.0.0.1:4173/studio.html on this computer. Stop the server with Ctrl+C afterward; do not expose the port to the network.',
    memory:'Archive data is not transmitted over the network. Clear removes passphrases and previews from the interface and discards unfinished results; browsers cannot guarantee complete memory erasure.',
    export:'Create archive',import:'Restore archive',pass:'Passphrase (at least 12 characters)',repeat:'Repeat passphrase',legacy:'Include the local copy of older history and diary',
    legacyNote:'The archive never reads or changes original legacy storage keys. If the copy is excluded, its fields in the archive will be empty.',
    make:'Encrypt archive',download:'Download archive',file:'Choose encrypted archive',inspect:'Verify archive',replace:'Replace Body Studio data',clear:'Clear',
    current:'Current records',incoming:'Verified archive',measurements:'Measurements',habits:'Habits',checks:'Check-ins',history:'Older history copy',diary:'Older diary copy',
    previewNote:'This is a preview only. Replacing will remove the current Body Studio records and use the archived records, including its legacy copy. The original history and diary from the original application are not changed. If unencrypted Studio storage was previously enabled, restored records may be saved in the browser in plaintext.',
    included:'The older history copy is included.',excluded:'The older history copy is excluded: the Studio copy will be empty after replacement.',
    confirm:'Replace all current Body Studio records with the verified archive? Original legacy app records will remain untouched.',
    passError:'Enter a passphrase of at least 12 characters (not just spaces).',mismatch:'Passphrases do not match.',select:'Choose an archive file.',large:'The archive exceeds the allowed size.',
    busy:'Processing archive…',ready:'Archive ready. Download it when you choose.',verified:'Archive verified. Review the counts before replacing.',
    auth:'Wrong passphrase or damaged archive. Data was not changed.',bad:'Invalid archive or state. Nothing was imported.',
    error:'Could not process archive. Data was not changed.',writeError:'Could not apply archive. Check the storage.',
    cleared:'Passphrases and previews cleared.',cancelled:'Operation canceled; the result will be discarded.',downloaded:'Download requested. The archive does not modify current records.',
    restored:'Body Studio data replaced with the verified archive.',noCurrent:'Current records could not be validated.',downloadError:'Could not prepare download.'
  }
};

export function mountBackup(root,ctx) {
  const t=TEXT[ctx.lang]||TEXT.ru,doc=root.ownerDocument||document;
  const el=(tag,cls='',text)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
  };
  const button=(text,handler,cls='studio-backup-button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',handler);return b;};
  const panel=el('section','studio-backup-panel');panel.append(el('h3','studio-backup-title',t.title));root.append(panel);
  if(!localContext()){
    panel.append(el('p','studio-backup-warning',t.hosted),el('p','studio-backup-note',t.run),
      el('code','studio-backup-command','python3 -m http.server 4173 --bind 127.0.0.1'));
    return {update(){},clear(){},destroy(){panel.remove();}};
  }
  panel.append(el('p','studio-backup-note',t.note),el('p','studio-backup-note',t.memory));
  const label=(title,node)=>{const l=el('label','studio-backup-field');l.append(el('span','',title),node);return l;};
  const secret=title=>{const field=el('input');field.type='password';field.autocomplete='off';field.spellcheck=false;field.autocapitalize='none';field.maxLength=1024;field.setAttribute('aria-label',title);return field;};
  const grid=el('div','studio-backup-grid');
  const exportForm=el('form','studio-backup-card');exportForm.autocomplete='off';
  const expPass=secret(t.pass),repeat=secret(t.repeat),includeLegacy=el('input');includeLegacy.type='checkbox';includeLegacy.checked=false;
  const legacyLabel=el('label','studio-backup-toggle');legacyLabel.append(includeLegacy,el('span','',t.legacy));
  const make=el('button','studio-backup-button studio-backup-primary',t.make);make.type='submit';
  const download=button(t.download,downloadArchive);download.disabled=true;
  const exActions=el('div','studio-backup-actions');exActions.append(make,download);
  exportForm.append(el('h4','',t.export),legacyLabel,el('p','studio-backup-note',t.legacyNote),
    label(t.pass,expPass),label(t.repeat,repeat),exActions);
  const importForm=el('form','studio-backup-card');importForm.autocomplete='off';
  const input=el('input');input.type='file';input.multiple=false;input.accept='.mbody,application/octet-stream';input.setAttribute('aria-label',t.file);
  const impPass=secret(t.pass);
  const inspect=el('button','studio-backup-button studio-backup-primary',t.inspect);inspect.type='submit';
  importForm.append(el('h4','',t.import),label(t.file,input),label(t.pass,impPass),inspect);
  grid.append(exportForm,importForm);
  const preview=el('section','studio-backup-card studio-backup-preview');preview.hidden=true;
  const previewData=el('div','studio-backup-preview-data');
  const replace=button(t.replace,replaceState,'studio-backup-button studio-backup-danger');replace.disabled=true;
  preview.append(previewData,el('p','studio-backup-warning',t.previewNote),replace);
  const status=el('p','studio-backup-status');status.setAttribute('role','status');
  const clearBtn=button(t.clear,()=>clear());
  panel.append(grid,preview,clearBtn,status);
  let busy=false,disposed=false,generation=0,encrypted=null,incoming=null,url=null,revokeTimer=null;
  function refreshControls() {
    for(const node of [expPass,repeat,includeLegacy,make,input,impPass,inspect])node.disabled=busy||disposed;
    download.disabled=busy||disposed||!encrypted;
    replace.disabled=busy||disposed||!incoming;
  }
  function releaseEncrypted() {
    if(revokeTimer!==null){globalThis.clearTimeout(revokeTimer);revokeTimer=null;}
    if(url){globalThis.URL.revokeObjectURL(url);url=null;}
    if(encrypted)encrypted.fill(0);encrypted=null;download.disabled=true;
  }
  function releasePreview() {incoming=null;preview.hidden=true;previewData.replaceChildren();replace.disabled=true;}
  function clear({silent=false}={}) {
    generation++;releaseEncrypted();releasePreview();expPass.value=repeat.value=impPass.value=input.value='';
    includeLegacy.checked=false;status.textContent=silent?'':busy?t.cancelled:t.cleared;refreshControls();
  }
  for(const node of [expPass,repeat,includeLegacy])node.addEventListener('input',()=>{releaseEncrypted();status.textContent='';});
  for(const node of [input,impPass])node.addEventListener('input',()=>{releasePreview();status.textContent='';});
  function message(error) {
    return error.message==='passphrase'?t.passError:
      error.message==='authentication-failed'?t.auth:
      ['invalid-archive','invalid-state'].includes(error.message)?t.bad:
      error.message==='archive-too-large'?t.large:t.error;
  }
  function checkPhrase(phrase) {
    try{const b=secretBytes(phrase);b.fill(0);return true;}
    catch{status.textContent=t.passError;return false;}
  }
  exportForm.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||disposed||!localContext())return;
    releaseEncrypted();releasePreview();
    let phrase=expPass.value;
    if(!checkPhrase(phrase))return;
    if(phrase!==repeat.value){status.textContent=t.mismatch;return;}
    const include=includeLegacy.checked;busy=true;const token=++generation;
    expPass.value=repeat.value=impPass.value=input.value='';status.textContent=t.busy;refreshControls();
    let result;
    try {
      // The parent owns the current state; make a checked snapshot before crypto.
      result=await encryptBackup(ctx.getState(),phrase,ctx.validateState,{includeLegacy:include});
      if(disposed||token!==generation)return;
      encrypted=result;result=null;status.textContent=t.ready;
    } catch(error){if(!disposed&&token===generation)status.textContent=message(error);}
    finally{phrase='';if(result)result.fill(0);busy=false;refreshControls();}
  });
  importForm.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||disposed||!localContext())return;
    releaseEncrypted();releasePreview();
    const file=input.files?.[0];if(!file||input.files.length!==1){status.textContent=t.select;return;}
    if(!Number.isSafeInteger(file.size)||file.size<0||file.size>MAX_ARCHIVE){status.textContent=t.large;return;}
    let phrase=impPass.value;if(!checkPhrase(phrase))return;
    busy=true;const token=++generation;expPass.value=repeat.value=impPass.value='';status.textContent=t.busy;refreshControls();
    let raw;
    try {
      raw=new Uint8Array(await file.arrayBuffer());if(disposed||token!==generation)return;
      if(raw.length!==file.size||raw.length>MAX_ARCHIVE)fail('archive-too-large');
      const result=await decryptBackup(raw,phrase,ctx.validateState);
      if(disposed||token!==generation)return;
      incoming=result;input.value='';renderPreview();status.textContent=t.verified;
    }catch(error){if(!disposed&&token===generation)status.textContent=message(error);}
    finally{phrase='';if(raw)raw.fill(0);busy=false;refreshControls();}
  });
  function renderPreview() {
    if(!incoming){releasePreview();return;}
    previewData.replaceChildren(el('h4','',t.incoming));
    const table=el('table','studio-backup-table');
    const head=el('thead'),header=el('tr');
    for(const title of ['',t.current,t.incoming]){const th=el('th','',title);th.scope='col';header.append(th);}
    head.append(header);table.append(head);
    let current=null;
    try{current=archiveCounts(validated(ctx.getState(),ctx.validateState));}catch{}
    const body=el('tbody');
    for(const key of ['measurements','habits','checks','history','diary']){
      const row=el('tr'),heading=el('th','',t[key]);heading.scope='row';
      row.append(heading,el('td','',current?String(current[key]):'—'),el('td','',String(incoming.counts[key])));body.append(row);
    }
    table.append(body);
    const wrap=el('div','studio-backup-table-wrap');wrap.append(table);
    previewData.append(wrap,el('p','studio-backup-note',incoming.includeLegacy?t.included:t.excluded));
    if(!current)previewData.append(el('p','studio-backup-warning',t.noCurrent));
    preview.hidden=false;
  }
  function replaceState() {
    if(disposed||busy||!incoming||!localContext())return;
    if(!globalThis.confirm(t.confirm))return;
    try {
      // Revalidate the authenticated snapshot immediately before the only write.
      const next=validated(incoming.state,ctx.validateState);
      if(ctx.setState(next)===false)fail('write-failed');
      clear({silent:true});status.textContent=t.restored;
    }catch{status.textContent=t.writeError;}
  }
  function downloadArchive() {
    if(disposed||busy||!encrypted||!localContext())return;
    try {
      if(url){globalThis.URL.revokeObjectURL(url);url=null;}
      if(revokeTimer!==null)globalThis.clearTimeout(revokeTimer);
      const nextUrl=globalThis.URL.createObjectURL(new Blob([encrypted],{type:'application/octet-stream'}));
      url=nextUrl;const a=el('a');a.href=nextUrl;a.download='body-studio.mbody';a.click();
      revokeTimer=globalThis.setTimeout(()=>{if(url===nextUrl){globalThis.URL.revokeObjectURL(nextUrl);url=null;}revokeTimer=null;},2000);
      status.textContent=t.downloaded;
    }catch{status.textContent=t.downloadError;}
  }
  function update(){if(incoming&&!disposed)renderPreview();}
  refreshControls();
  return {update,clear,destroy(){disposed=true;clear({silent:true});panel.remove();}};
}
