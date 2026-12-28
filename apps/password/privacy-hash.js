// Local file checksums only. A digest is not a signature, encryption or password storage.
export const MAX_HASH_BYTES = 32 * 1024 * 1024;
export const HASH_ALGORITHMS = Object.freeze({'SHA-256':64,'SHA-512':128});
export const validFileSize = size => Number.isSafeInteger(size) && size >= 0 && size <= MAX_HASH_BYTES;
function assertAlgorithm(algorithm){if(!Object.hasOwn(HASH_ALGORITHMS,algorithm))throw Error('Unsupported checksum algorithm');}
export function normalizeChecksum(value,algorithm){
  assertAlgorithm(algorithm);
  if(typeof value !== 'string'||value.length>144)return null;
  const hex=value.trim();return hex.length===HASH_ALGORITHMS[algorithm]&&/^[0-9a-f]+$/i.test(hex)?hex.toLowerCase():null;
}
export function compareChecksums(actual,expected,algorithm){
  const a=normalizeChecksum(actual,algorithm),b=normalizeChecksum(expected,algorithm);
  return a===null||b===null?null:a===b;
}
export async function digestBytes(bytes,algorithm='SHA-256',subtle=globalThis.crypto?.subtle){
  assertAlgorithm(algorithm);
  if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))throw Error('Expected binary data');
  if(!validFileSize(bytes.byteLength))throw Error('File exceeds the checksum limit');
  if(!subtle||typeof subtle.digest!=='function')throw Error('Web Crypto is unavailable');
  const hash=await subtle.digest(algorithm,bytes);
  const hex=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  if(hex.length!==HASH_ALGORITHMS[algorithm])throw Error('Unexpected digest length');return hex;
}
const strings={
 ru:{title:'Crypto Lab · Контрольные суммы',intro:'Проверьте целостность локального файла с помощью SHA-256 или SHA-512. Это не шифрование, не электронная подпись и не доказательство подлинности.',privacy:'В общем портале используйте только нечувствительные тестовые файлы. Реальные конфиденциальные данные проверяйте в доверенной локальной автономной копии. Этот модуль не отправляет файл или сумму по сети и не сохраняет их.',file:'Локальный файл (до 32 МиБ)',algorithm:'Алгоритм',compute:'Вычислить сумму',working:'Вычисляем…',clear:'Очистить',result:'Вычисленная контрольная сумма',expected:'Ожидаемая сумма из доверенного источника (HEX)',compare:'Сравнить',copy:'Копировать сумму',copyNote:'Буфер обмена доступен другим приложениям. Копирование — только по нажатию.',empty:'Выберите файл и нажмите «Вычислить сумму». До этого файл не читается.',tooLarge:'Файл больше 32 МиБ или имеет неверный размер.',badFile:'Не удалось прочитать или вычислить сумму файла.',unavailable:'Web Crypto недоступен. Используйте доверенный HTTPS или localhost.',done:'Контрольная сумма вычислена.',expectedInvalid:'Введите корректную шестнадцатеричную сумму нужной длины.',match:'Суммы совпадают. Файл соответствует введённой контрольной сумме; подлинность источника не доказана.',mismatch:'Суммы различаются. Файл или ожидаемая сумма не совпадают.',copied:'Сумма скопирована в буфер обмена.',copyFailed:'Не удалось скопировать. Вы можете выделить сумму вручную.',cleared:'Данные очищены.',noFile:'Выберите файл.',ready:'Файл выбран. Нажмите «Вычислить сумму».',length:'символов HEX',size:'Размер',bytes:'байт'},
 en:{title:'Crypto Lab · File checksums',intro:'Check the integrity of a local file with SHA-256 or SHA-512. A checksum is not encryption, a digital signature, or proof of authenticity.',privacy:'Use only non-sensitive test files in the shared portal. For real confidential material, use a trusted standalone offline copy. This module does not transmit or persist the file or checksum.',file:'Local file (up to 32 MiB)',algorithm:'Algorithm',compute:'Compute checksum',working:'Computing…',clear:'Clear',result:'Computed checksum',expected:'Expected checksum from a trusted source (HEX)',compare:'Compare',copy:'Copy checksum',copyNote:'Other applications may access the clipboard. Copying is explicit only.',empty:'Choose a file and press Compute checksum. The file is not read before that.',tooLarge:'The file exceeds 32 MiB or its size is invalid.',badFile:'Could not read the file or compute its checksum.',unavailable:'Web Crypto is unavailable. Use trusted HTTPS or localhost.',done:'Checksum computed.',expectedInvalid:'Enter a valid hexadecimal checksum of the required length.',match:'Checksums match. The file matches the entered checksum; the source is not authenticated.',mismatch:'Checksums differ. The file or expected checksum does not match.',copied:'Checksum copied to the clipboard.',copyFailed:'Could not copy. You can select the checksum manually.',cleared:'Data cleared.',noFile:'Choose a file.',ready:'File selected. Press Compute checksum.',length:'HEX characters',size:'Size',bytes:'bytes'},
 uk:{title:'Crypto Lab · Контрольні суми',intro:'Перевірте цілісність локального файла за допомогою SHA-256 або SHA-512. Це не шифрування, не електронний підпис і не доказ автентичності.',privacy:'У спільному порталі використовуйте лише нечутливі тестові файли. Конфіденційні матеріали перевіряйте в довіреній локальній автономній копії. Цей модуль не надсилає файл або суму мережею і не зберігає їх.',file:'Локальний файл (до 32 МіБ)',algorithm:'Алгоритм',compute:'Обчислити суму',working:'Обчислення…',clear:'Очистити',result:'Обчислена контрольна сума',expected:'Очікувана сума з довіреного джерела (HEX)',compare:'Порівняти',copy:'Копіювати суму',copyNote:'Буфер обміну доступний іншим програмам. Копіювання лише за натисканням.',empty:'Виберіть файл і натисніть «Обчислити суму». До цього файл не читається.',tooLarge:'Файл перевищує 32 МіБ або має неправильний розмір.',badFile:'Не вдалося прочитати файл або обчислити суму.',unavailable:'Web Crypto недоступний. Використовуйте довірений HTTPS або localhost.',done:'Контрольну суму обчислено.',expectedInvalid:'Введіть коректну шістнадцяткову суму потрібної довжини.',match:'Суми збігаються. Файл відповідає введеній сумі; джерело не автентифіковано.',mismatch:'Суми відрізняються. Файл або очікувана сума не збігаються.',copied:'Суму скопійовано до буфера обміну.',copyFailed:'Не вдалося скопіювати. Ви можете виділити суму вручну.',cleared:'Дані очищено.',noFile:'Виберіть файл.',ready:'Файл вибрано. Натисніть «Обчислити суму».',length:'символів HEX',size:'Розмір',bytes:'байтів'}
};
export function mountHash(root,{lang='ru'}={}){
  const d=root.ownerDocument,w=d.defaultView;
  const language=()=>{const v=typeof lang==='function'?lang():lang;return Object.hasOwn(strings,v)?v:'ru';};
  const t=k=>strings[language()][k];
  const el=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
  const button=(label,fn)=>{const b=el('button',label,'privacy-hash-button');b.type='button';b.addEventListener('click',fn);return b;};
  const label=(title,field)=>{const e=el('label');field.setAttribute('aria-label',title);e.append(el('span',title),field);return e;};
  let request=0,reader=null,disposed=false,working=false,digest='',fileInput,algorithm,expected,result,compute,copy,compare,status,size,formatNote,comparison;
  function invalidate(){request++;if(reader&&reader.readyState===1)try{reader.abort();}catch{}reader=null;working=false;digest='';if(result)result.value='';if(comparison){comparison.textContent='';delete comparison.dataset.result;}}
  function setStatus(key){if(status)status.textContent=t(key);}
  function refreshControls(){
    const file=fileInput.files?.[0],available=!!w.crypto?.subtle;
    compute.disabled=working||!available||!file||!validFileSize(file.size);compute.textContent=t(working?'working':'compute');
    copy.disabled=!digest||working;compare.disabled=!digest||working;
    formatNote.textContent=HASH_ALGORITHMS[algorithm.value]+' '+t('length');
    size.textContent=file?t('size')+': '+new Intl.NumberFormat(language()).format(file.size)+' '+t('bytes'):'';
  }
  function clear(){if(disposed)return;invalidate();fileInput.value='';expected.value='';algorithm.value='SHA-256';setStatus('cleared');refreshControls();}
  function readFile(file,id){return new Promise((resolve,reject)=>{
    const r=new w.FileReader();reader=r;r.onload=()=>{if(reader===r)reader=null;if(id!==request||disposed){if(r.result instanceof ArrayBuffer)new Uint8Array(r.result).fill(0);reject(Error('Cancelled'));return;}resolve(r.result);};r.onerror=()=>{if(reader===r)reader=null;reject(Error('Read failed'));};r.onabort=()=>{if(reader===r)reader=null;reject(Error('Cancelled'));};r.readAsArrayBuffer(file);
  });}
  async function run(){
    const file=fileInput.files?.[0],algo=algorithm.value;if(!file){setStatus('noFile');return;}if(!validFileSize(file.size)){setStatus('tooLarge');return;}if(!w.crypto?.subtle){setStatus('unavailable');return;}
    invalidate();const id=request;working=true;setStatus('working');refreshControls();let bytes;
    try{bytes=await readFile(file,id);if(id!==request||disposed)return;const hash=await digestBytes(bytes,algo,w.crypto.subtle);if(id!==request||disposed)return;digest=hash;result.value=hash;setStatus('done');}
    catch{if(id===request&&!disposed)setStatus('badFile');}
    finally{if(bytes instanceof ArrayBuffer)new Uint8Array(bytes).fill(0);if(id===request&&!disposed){working=false;refreshControls();}}
  }
  function compareNow(){const matched=compareChecksums(digest,expected.value,algorithm.value);comparison.textContent=t(matched===null?'expectedInvalid':matched?'match':'mismatch');comparison.dataset.result=matched===null?'invalid':matched?'match':'mismatch';}
  async function copyNow(){if(!digest)return;const id=request,value=digest;try{await w.navigator.clipboard.writeText(value);if(id===request&&!disposed)setStatus('copied');}catch{if(id===request&&!disposed){result.focus();result.select();setStatus('copyFailed');}}}
  function render(){
    root.replaceChildren();const panel=el('section','','privacy-hash');root.append(panel);
    panel.append(el('h3',t('title')),el('p',t('intro')),el('p',t('privacy'),'privacy-hash-warning'));
    fileInput=el('input');fileInput.type='file';fileInput.multiple=false;fileInput.addEventListener('change',()=>{invalidate();const f=fileInput.files?.[0];setStatus(!f?'noFile':!validFileSize(f.size)?'tooLarge':!w.crypto?.subtle?'unavailable':'ready');refreshControls();});
    algorithm=el('select');for(const name of Object.keys(HASH_ALGORITHMS)){const option=el('option',name);option.value=name;algorithm.append(option);}algorithm.onchange=()=>{invalidate();setStatus(fileInput.files?.length?'ready':'empty');refreshControls();};
    size=el('small');const fields=el('div','','privacy-hash-grid');fields.append(label(t('file'),fileInput),label(t('algorithm'),algorithm));panel.append(fields,size);
    compute=button(t('compute'),()=>void run());const reset=button(t('clear'),clear);const actions=el('div','','privacy-hash-actions');actions.append(compute,reset);panel.append(actions);
    status=el('p',t(w.crypto?.subtle?'empty':'unavailable'),'privacy-hash-status');status.setAttribute('role','status');panel.append(status);
    result=el('textarea');result.rows=3;result.readOnly=true;result.spellcheck=false;result.autocomplete='off';result.setAttribute('aria-live','polite');
    panel.append(label(t('result'),result));copy=button(t('copy'),()=>void copyNow());panel.append(copy,el('small',t('copyNote')));
    expected=el('input');expected.type='text';expected.autocomplete='off';expected.autocapitalize='none';expected.spellcheck=false;expected.maxLength=144;expected.oninput=()=>{comparison.textContent='';delete comparison.dataset.result;};formatNote=el('small');panel.append(label(t('expected'),expected),formatNote);
    compare=button(t('compare'),compareNow);comparison=el('p','','privacy-hash-comparison');comparison.setAttribute('role','status');panel.append(compare,comparison);refreshControls();
  }
  function hide(){if(d.visibilityState==='hidden')clear();}
  d.addEventListener('visibilitychange',hide);render();return {clear,update(){if(disposed)return;invalidate();render();},destroy(){if(disposed)return;clear();disposed=true;d.removeEventListener('visibilitychange',hide);root.replaceChildren();}};
}
