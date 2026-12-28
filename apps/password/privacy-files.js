/* MilinPass local file privacy. Explicit single-file operations only. */
export const FILE_LIMIT = 16 * 1024 * 1024;
export const FILE_ITERATIONS = 600000;
export const HEADER_SIZE = 48;
const NAME_LIMIT = 1024;
const TAG_SIZE = 16;
const MAGIC = new TextEncoder().encode('MPFILE01');
const MAX_PAYLOAD = FILE_LIMIT + NAME_LIMIT + 2;
const MAX_ENVELOPE = HEADER_SIZE + MAX_PAYLOAD + TAG_SIZE;
const paths = new Set([
  '/privacy.html', '/Password-Generator/privacy.html',
  '/MilinPass/privacy.html', '/milinpass/privacy.html'
]);

export function canUseLocalFiles(location, secure, topLevel = true) {
  return secure === true && topLevel === true &&
    ['http:', 'https:'].includes(location?.protocol) &&
    ['localhost', '127.0.0.1', '[::1]'].includes(location?.hostname) &&
    paths.has(location?.pathname) && !location?.search;
}
function isLocalContext() {
  let topLevel = false;
  try { topLevel = globalThis.self === globalThis.top; } catch {}
  return canUseLocalFiles(globalThis.location, globalThis.isSecureContext, topLevel) &&
    Boolean(globalThis.crypto?.subtle && globalThis.crypto?.getRandomValues);
}
function fail(code) { throw new Error(code); }
function bytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  fail('invalid-bytes');
}
function passBytes(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length > 1024 ||
      [...passphrase].length < 12 || !/\S/u.test(passphrase)) fail('passphrase');
  return new TextEncoder().encode(passphrase);
}
async function derive(phrase, salt, usage, cryptoImpl) {
  const secret = passBytes(phrase);
  try {
    const source = await cryptoImpl.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
    return await cryptoImpl.subtle.deriveKey(
      {name:'PBKDF2',hash:'SHA-256',salt,iterations:FILE_ITERATIONS},
      source, {name:'AES-GCM',length:256}, false, [usage]
    );
  } finally { secret.fill(0); }
}
function requireCrypto(cryptoImpl) {
  if (!cryptoImpl?.subtle || !cryptoImpl?.getRandomValues) fail('crypto-unavailable');
}
function makeHeader(payloadLength, cryptoImpl) {
  const header = new Uint8Array(HEADER_SIZE);
  header.set(MAGIC, 0);
  header[8] = 1;    // format version
  header[9] = 1;    // PBKDF2-SHA256
  header[10] = 1;   // AES-256-GCM, 128-bit tag
  header[11] = 0;   // reserved, must remain zero
  const view = new DataView(header.buffer);
  view.setUint32(12, FILE_ITERATIONS, false);
  header.set(cryptoImpl.getRandomValues(new Uint8Array(16)), 16);
  header.set(cryptoImpl.getRandomValues(new Uint8Array(12)), 32);
  view.setUint32(44, payloadLength, false);
  return header;
}
export function parseEnvelope(input) {
  const data = bytes(input);
  if (data.length < HEADER_SIZE + 2 + TAG_SIZE || data.length > MAX_ENVELOPE) fail('invalid-envelope');
  const header = data.slice(0, HEADER_SIZE);
  const view = new DataView(header.buffer);
  if (!MAGIC.every((value,index) => header[index] === value) ||
      header[8] !== 1 || header[9] !== 1 || header[10] !== 1 || header[11] !== 0 ||
      view.getUint32(12, false) !== FILE_ITERATIONS) fail('invalid-envelope');
  const payloadLength = view.getUint32(44, false);
  if (payloadLength < 2 || payloadLength > MAX_PAYLOAD ||
      data.length !== HEADER_SIZE + payloadLength + TAG_SIZE) fail('invalid-envelope');
  return {header, salt:header.slice(16,32), iv:header.slice(32,44), payloadLength,
    ciphertext:data.subarray(HEADER_SIZE)};
}
export function safeOutputName(value) {
  // Avoid path traversal, hidden/system filenames, separators, controls and
  // reserved names. Never interpret a name as a filesystem path.
  if (typeof value !== 'string' || !value || value.length > 180 ||
      /^\.|[. ]$/u.test(value) || /[\/\\<>:"|?*\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value) ||
      /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/iu.test(value)) return 'decrypted-file.bin';
  return value;
}
export async function encryptFile(input, filename, passphrase, {cryptoImpl=globalThis.crypto}={}) {
  requireCrypto(cryptoImpl);
  const data=bytes(input);
  if (data.byteLength>FILE_LIMIT) fail('file-too-large');
  if (typeof filename!=='string') fail('invalid-filename');
  const name=new TextEncoder().encode(filename);
  if (!name.length || name.length>NAME_LIMIT) fail('invalid-filename');
  const payload=new Uint8Array(2+name.length+data.length);
  try {
    new DataView(payload.buffer).setUint16(0,name.length,false);
    payload.set(name,2);payload.set(data,2+name.length);
    const header=makeHeader(payload.length,cryptoImpl);
    const salt=header.slice(16,32),iv=header.slice(32,44);
    const key=await derive(passphrase,salt,'encrypt',cryptoImpl);
    const cipher=new Uint8Array(await cryptoImpl.subtle.encrypt(
      {name:'AES-GCM',iv,additionalData:header,tagLength:128},key,payload
    ));
    const result=new Uint8Array(header.length+cipher.length);
    result.set(header,0);result.set(cipher,header.length);
    cipher.fill(0);
    return result;
  } finally { payload.fill(0); name.fill(0); }
}
export async function decryptFile(input,passphrase,{cryptoImpl=globalThis.crypto}={}) {
  requireCrypto(cryptoImpl);
  const envelope=parseEnvelope(input);
  const key=await derive(passphrase,envelope.salt,'decrypt',cryptoImpl);
  let payload;
  try {
    payload=new Uint8Array(await cryptoImpl.subtle.decrypt(
      {name:'AES-GCM',iv:envelope.iv,additionalData:envelope.header,tagLength:128},key,envelope.ciphertext
    ));
  } catch { fail('authentication-failed'); }
  try {
    if(payload.length!==envelope.payloadLength || payload.length<2) fail('invalid-payload');
    const nameLength=new DataView(payload.buffer,payload.byteOffset,payload.byteLength).getUint16(0,false);
    if (!nameLength || nameLength>NAME_LIMIT || 2+nameLength>payload.length ||
        payload.length-2-nameLength>FILE_LIMIT) fail('invalid-payload');
    let filename;
    try { filename=new TextDecoder('utf-8',{fatal:true}).decode(payload.subarray(2,2+nameLength)); }
    catch { fail('invalid-payload'); }
    return {filename:safeOutputName(filename),data:payload.slice(2+nameLength)};
  } finally { payload.fill(0); }
}

const TEXT={
  ru:{
    title:'Шифрование файла',mode:'Операция',encrypt:'Зашифровать',decrypt:'Расшифровать',file:'Выбрать один файл',
    pass:'Парольная фраза (от 12 символов)',confirm:'Повторите парольную фразу',start:'Выполнить',download:'Скачать результат',clear:'Очистить',
    note:'Один файл до 16 МиБ. Обработка выполняется локально. Исходный файл не изменяется и не удаляется. Результат скачивается только по вашей команде.',
    security:'AES-256-GCM, случайные соль и IV, PBKDF2-SHA-256 (600 000 итераций). Минимальная длина фразы не гарантирует безопасность. Храните сильную уникальную фразу отдельно; восстановить её нельзя.',
    memory:'Данные не отправляются и не сохраняются приложением. Очистка убирает их из интерфейса и отбрасывает незавершённый результат; браузер не гарантирует полное стирание памяти.',
    hosted:'Шифрование недоступно на размещённой версии. Не вводите секреты на чужих или непроверенных страницах. Для реальных файлов откройте проверенную локальную копию исходного проекта отдельной вкладкой.',
    run:'В каталоге проверенного исходного проекта запустите команду ниже. Откройте http://127.0.0.1:8000/privacy.html на этом компьютере; после работы остановите сервер Ctrl+C. Не открывайте порт в сеть.',
    unsafe:'Требуется защищённый локальный контекст, отдельная вкладка и WebCrypto.',
    select:'Выберите файл.',large:'Файл превышает лимит 16 МиБ или допустимый размер контейнера.',passError:'Введите фразу длиной от 12 символов (не только пробелы).',
    mismatch:'Фразы не совпадают.',busy:'Обработка файла…',ready:'Готово. Скачайте новый файл; исходник остаётся нетронутым.',
    cleared:'Файл, фраза и результат очищены.',cancelled:'Результат отменён и будет отброшен.',downloaded:'Скачивание запрошено. Проверьте скачанный файл; исходник остаётся на месте.',
    bad:'Некорректный или неподдерживаемый контейнер.',auth:'Неверная фраза или файл повреждён. Ничего не расшифровано.',
    error:'Не удалось обработать файл. Никакие файлы не изменены.',downloadError:'Не удалось подготовить скачивание.'
  },
  en:{
    title:'File encryption',mode:'Operation',encrypt:'Encrypt',decrypt:'Decrypt',file:'Choose one file',
    pass:'Passphrase (at least 12 characters)',confirm:'Repeat passphrase',start:'Process file',download:'Download result',clear:'Clear',
    note:'One file up to 16 MiB. Processing stays local. The original file is not modified or deleted. Download the result only when you choose.',
    security:'AES-256-GCM, random salt and IV, PBKDF2-SHA-256 (600,000 iterations). Minimum length does not guarantee strength. Keep a strong unique passphrase separately; it cannot be recovered.',
    memory:'The app does not transmit or persist your data. Clear removes it from the interface and discards unfinished results; browsers cannot guarantee complete memory erasure.',
    hosted:'File encryption is unavailable on the hosted version. Do not enter secrets on untrusted pages. Open a verified local copy of the source project in a separate tab for real files.',
    run:'In the verified local source folder, run the command below. Open http://127.0.0.1:8000/privacy.html on this computer; stop the server with Ctrl+C afterward. Do not expose the port to the network.',
    unsafe:'A secure local context, separate tab and WebCrypto are required.',
    select:'Choose a file.',large:'The file exceeds the 16 MiB limit or the maximum container size.',passError:'Enter a passphrase of at least 12 characters (not just spaces).',
    mismatch:'Passphrases do not match.',busy:'Processing file…',ready:'Ready. Download the new file; the original is untouched.',
    cleared:'File, passphrase and result cleared.',cancelled:'The result is canceled and will be discarded.',downloaded:'Download requested. Verify the downloaded file; the original remains in place.',
    bad:'Invalid or unsupported container.',auth:'Wrong passphrase or damaged file. Nothing was decrypted.',
    error:'Could not process file. No files were modified.',downloadError:'Could not prepare download.'
  },
  uk:{
    title:'Шифрування файлу',mode:'Операція',encrypt:'Зашифрувати',decrypt:'Розшифрувати',file:'Вибрати один файл',
    pass:'Парольна фраза (від 12 символів)',confirm:'Повторіть парольну фразу',start:'Виконати',download:'Завантажити результат',clear:'Очистити',
    note:'Один файл до 16 МіБ. Обробка виконується локально. Початковий файл не змінюється та не видаляється. Результат завантажується лише за вашою командою.',
    security:'AES-256-GCM, випадкові сіль та IV, PBKDF2-SHA-256 (600 000 ітерацій). Мінімальна довжина не гарантує стійкості. Зберігайте надійну унікальну фразу окремо; відновити її неможливо.',
    memory:'Застосунок не надсилає та не зберігає дані. Очищення прибирає їх з інтерфейсу та відкидає незавершений результат; браузер не гарантує повне стирання пам’яті.',
    hosted:'Шифрування недоступне у розміщеній версії. Не вводьте секрети на неперевірених сторінках. Для реальних файлів відкрийте перевірену локальну копію вихідного проєкту в окремій вкладці.',
    run:'У каталозі перевіреного вихідного проєкту виконайте команду нижче. Відкрийте http://127.0.0.1:8000/privacy.html на цьому комп’ютері; після роботи зупиніть сервер Ctrl+C. Не відкривайте порт у мережу.',
    unsafe:'Потрібні захищений локальний контекст, окрема вкладка та WebCrypto.',
    select:'Виберіть файл.',large:'Файл перевищує ліміт 16 МіБ або допустимий розмір контейнера.',passError:'Введіть фразу від 12 символів (не лише пробіли).',
    mismatch:'Фрази не збігаються.',busy:'Обробка файлу…',ready:'Готово. Завантажте новий файл; початковий залишився незмінним.',
    cleared:'Файл, фразу та результат очищено.',cancelled:'Результат скасовано та буде відкинуто.',downloaded:'Завантаження запитано. Перевірте завантажений файл; початковий залишився на місці.',
    bad:'Некоректний або непідтримуваний контейнер.',auth:'Неправильна фраза або файл пошкоджений. Нічого не розшифровано.',
    error:'Не вдалося обробити файл. Жоден файл не змінено.',downloadError:'Не вдалося підготувати завантаження.'
  }
};

export function mountFiles(root,{lang='ru'}={}) {
  const t=TEXT[lang]||TEXT.ru,doc=root.ownerDocument||document;
  const el=(tag,cls='',text)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
  };
  const button=(text,handler)=>{const node=el('button','privacy-file-button',text);node.type='button';node.addEventListener('click',handler);return node;};
  const panel=el('section','privacy-files');
  panel.append(el('h3','privacy-file-title',t.title),el('p','privacy-file-note',t.note));
  root.append(panel);
  if (!isLocalContext()) {
    panel.append(el('p','privacy-file-warning',t.hosted),el('p','privacy-file-note',t.unsafe),
      el('p','privacy-file-note',t.run),el('code','privacy-file-command','python -m http.server 8000 --bind 127.0.0.1'));
    return {clear(){},destroy(){panel.remove();}};
  }
  panel.append(el('p','privacy-file-note',t.security),el('p','privacy-file-note',t.memory));
  const form=el('form','privacy-file-form'); form.autocomplete='off';
  const label=(title,node)=>{const wrapper=el('label','privacy-file-field');wrapper.append(el('span','',title),node);return wrapper;};
  const mode=el('select');mode.setAttribute('aria-label',t.mode);
  for(const [value,title] of [['encrypt',t.encrypt],['decrypt',t.decrypt]]){
    const option=el('option','',title);option.value=value;mode.append(option);
  }
  const input=el('input');input.type='file';input.multiple=false;input.setAttribute('aria-label',t.file);
  const password=el('input');password.type='password';password.autocomplete='off';password.spellcheck=false;password.autocapitalize='none';password.maxLength=1024;password.setAttribute('aria-label',t.pass);
  const repeat=el('input');repeat.type='password';repeat.autocomplete='off';repeat.spellcheck=false;repeat.autocapitalize='none';repeat.maxLength=1024;repeat.setAttribute('aria-label',t.confirm);
  const confirmLabel=label(t.confirm,repeat);
  const status=el('p','privacy-file-status');status.setAttribute('role','status');
  const actions=el('div','privacy-file-actions');
  const start=el('button','privacy-file-button privacy-file-primary',t.start);start.type='submit';
  const download=button(t.download,downloadResult);download.disabled=true;
  const clearBtn=button(t.clear,()=>clear());
  actions.append(start,download,clearBtn);
  form.append(label(t.mode,mode),label(t.file,input),label(t.pass,password),confirmLabel,actions);
  panel.append(form,status);
  let generation=0,busy=false,disposed=false,output=null,outputName='',url=null,revokeTimer=null;
  function refreshControls() {
    mode.disabled=input.disabled=password.disabled=start.disabled=busy||disposed;
    repeat.disabled=busy||disposed||mode.value==='decrypt';
    confirmLabel.hidden=mode.value==='decrypt';
    download.disabled=busy||disposed||!output;
  }
  function releaseOutput() {
    if (revokeTimer!==null) {globalThis.clearTimeout(revokeTimer);revokeTimer=null;}
    if (url) {globalThis.URL.revokeObjectURL(url);url=null;}
    if(output)output.fill(0);
    output=null;outputName='';download.disabled=true;
  }
  function clear({silent=false}={}) {
    generation++;releaseOutput();input.value=password.value=repeat.value='';
    status.textContent=silent?'':busy?t.cancelled:t.cleared;refreshControls();
  }
  mode.addEventListener('change',()=>clear({silent:true}));
  // A changed file/passphrase invalidates any previous output.
  for(const node of [input,password,repeat])node.addEventListener('input',()=>{releaseOutput();status.textContent='';});
  function downloadResult() {
    if(disposed||busy||!output)return;
    try {
      if(url){globalThis.URL.revokeObjectURL(url);url=null;}
      if(revokeTimer!==null)globalThis.clearTimeout(revokeTimer);
      const blob=new Blob([output],{type:'application/octet-stream'});
      const nextUrl=globalThis.URL.createObjectURL(blob);
      url=nextUrl;
      const link=el('a');link.href=nextUrl;link.download=outputName;link.click();
      revokeTimer=globalThis.setTimeout(()=>{if(url===nextUrl){globalThis.URL.revokeObjectURL(nextUrl);url=null;}revokeTimer=null;},2000);
      status.textContent=t.downloaded;
    } catch {status.textContent=t.downloadError;}
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(disposed||busy||!isLocalContext())return;
    releaseOutput();
    const file=input.files?.[0], operation=mode.value;
    if(!file||input.files.length!==1){status.textContent=t.select;return;}
    if(!Number.isSafeInteger(file.size)||file.size<0||file.size>(operation==='decrypt'?MAX_ENVELOPE:FILE_LIMIT)){status.textContent=t.large;return;}
    let phrase=password.value;
    try {const test=passBytes(phrase);test.fill(0);}catch{status.textContent=t.passError;return;}
    if(operation==='encrypt'&&phrase!==repeat.value){status.textContent=t.mismatch;return;}
    busy=true;const token=++generation;refreshControls();status.textContent=t.busy;
    // Remove visible secrets immediately; no persistence or clipboard access.
    password.value=repeat.value='';
    let raw,result;
    try {
      raw=new Uint8Array(await file.arrayBuffer());
      if(disposed||token!==generation)return;
      if(raw.length!==file.size||raw.length>(operation==='decrypt'?MAX_ENVELOPE:FILE_LIMIT))fail('file-too-large');
      if(operation==='decrypt'){
        const decrypted=await decryptFile(raw,phrase);
        result=decrypted.data;
        if(disposed||token!==generation)return;
        output=result;result=null;outputName=decrypted.filename;
      }else{
        result=await encryptFile(raw,file.name,phrase);
        if(disposed||token!==generation)return;
        output=result;result=null;outputName='milinpass-file.mpf';
      }
      input.value='';status.textContent=t.ready;
    }catch(error){
      if(disposed||token!==generation)return;
      status.textContent=error.message==='authentication-failed'?t.auth:
        ['invalid-envelope','invalid-payload'].includes(error.message)?t.bad:
        error.message==='file-too-large'?t.large:t.error;
    }finally{
      phrase='';if(raw)raw.fill(0);if(result)result.fill(0);
      busy=false;refreshControls();
    }
  });
  refreshControls();
  return {clear,destroy(){disposed=true;clear({silent:true});panel.remove();}};
}
