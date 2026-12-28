import {LIMITS,emptyVault,parseEnvelope,createVault,unlock,seal,addNote,addFile,validateData,fromB64,summarize} from './core.mjs';
const $=id=>document.getElementById(id),KEY='mil1n-vault:encrypted-v1';
const tr={ru:{tagline:'Личное зашифрованное пространство',headline:'Только для тебя.',subtitle:'Заметки и небольшие документы в локальном зашифрованном сейфе.',password:'Мастер-пароль',repeat:'Ещё раз',noRecovery:'Пароль не восстанавливается. Без него заметки и файлы невозможно расшифровать.',protection:'Что защищено',feature1:'Шифрование на устройстве',desc1:'Тексты, названия и файлы входят в единый зашифрованный контейнер.',feature2:'Автоблокировка',desc2:'После перезагрузки и 5 минут без действий. Несохранённые правки будут потеряны.',feature3:'Переносимая копия',desc3:'Скачай зашифрованную резервную копию. Сервер не нужен.',limits:'До 100 записей; файлы до 512 КиБ каждый и 1 МиБ суммарно. Это сейф для небольших документов.',lock:'Заблокировать',library:'Мои записи',newNote:'＋ Заметка',attach:'＋ Файл',search:'Поиск записей…',editor:'Редактор',empty:'Выбери запись или создай новую',emptyDesc:'Файлы можно скачать только после разблокировки.',title:'Название',text:'Текст',save:'Сохранить',delete:'Удалить',download:'Скачать файл',fileSafety:'Файл сохраняется на устройство. Скачанная копия вне сейфа не зашифрована.',backup:'Резервная копия',backupDesc:'Экспорт содержит только шифротекст. Импорт заменяет сейф после проверки пароля и отдельного подтверждения.',export:'Скачать копию',import:'Выбрать копию',backupPassword:'Пароль резервной копии',verify:'Проверить копию',cancel:'Отмена',replaceCheck:'Я осознанно заменяю текущий сейф этой копией.',replace:'Заменить сейф',footer:'Локальный сейф: защищает сохранённые данные, но не от вредоносного кода или доступа к разблокированной вкладке.',create:'Создать сейф',unlock:'Разблокировать',setupDesc:'Придумай мастер-пароль минимум из 12 символов. Сохрани его в надёжном месте.',unlockDesc:'Введи мастер-пароль, чтобы открыть локальные данные. Пароль не хранится.',locked:'ЗАКРЫТ',unlocked:'ОТКРЫТ',notes:'заметок',files:'файлов',unsaved:'Не сохранено',saved:'Сохранено в зашифрованном виде.',created:'Сейф создан. Теперь можно добавлять записи.',opened:'Сейф разблокирован.',closed:'Сейф заблокирован.',idle:'Автоблокировка после 5 минут без действий.',working:'Выполняется шифрование…',passwordErr:'Пароль: от 12 до 128 символов.',mismatch:'Пароли не совпадают.',badUnlock:'Неверный пароль или повреждённая копия.',invalid:'Некорректный формат или повреждённая копия.',limit:'Превышен допустимый размер или лимит записей.',storage:'Не удалось сохранить: хранилище недоступно или переполнено. Изменения не записаны.',conflict:'Сейф изменён в другой вкладке. Разблокируй заново.',deleteAsk:'Удалить выбранную запись из сейфа?',discardAsk:'Отбросить несохранённые изменения?',verified:'Копия расшифрована и проверена:',restored:'Копия восстановлена. Введи её пароль.',backupReady:'Зашифрованная копия готова к проверке.',error:'Операция не выполнена.',secureError:'Для шифрования нужен HTTPS или localhost.',encrypted:'Зашифрованный контейнер',fileNote:'Документ',note:'Заметка',noEntries:'Нет записей',downloaded:'Файл скачивается.',exported:'Зашифрованная копия скачивается.'},
en:{tagline:'Your encrypted personal space',headline:'For your eyes only.',subtitle:'Notes and small documents in a local encrypted vault.',password:'Master password',repeat:'Repeat password',noRecovery:'There is no password recovery. Without it, your notes and files cannot be decrypted.',protection:'What is protected',feature1:'On-device encryption',desc1:'Text, names and files are inside one encrypted container.',feature2:'Automatic locking',desc2:'After reload and 5 minutes of inactivity. Unsaved edits are discarded.',feature3:'Portable backup',desc3:'Download an encrypted backup. No server required.',limits:'Up to 100 records; files up to 512 KiB each, 1 MiB total. Designed for small documents.',lock:'Lock vault',library:'My records',newNote:'＋ Note',attach:'＋ File',search:'Search records…',editor:'Editor',empty:'Choose a record or create a new one',emptyDesc:'Files can only be downloaded after unlocking.',title:'Title',text:'Text',save:'Save',delete:'Delete',download:'Download file',fileSafety:'Downloads are saved to your device. A copy outside the vault is not encrypted.',backup:'Backup',backupDesc:'Export contains ciphertext only. Restore replaces the vault after password verification and explicit confirmation.',export:'Download backup',import:'Choose backup',backupPassword:'Backup password',verify:'Verify backup',cancel:'Cancel',replaceCheck:'I understand this replaces my existing vault.',replace:'Replace vault',footer:'Local vault: protects stored data, not against malicious code or access to an unlocked tab.',create:'Create vault',unlock:'Unlock',setupDesc:'Choose a master password of at least 12 characters. Keep it somewhere safe.',unlockDesc:'Enter the master password to open local data. The password is not stored.',locked:'LOCKED',unlocked:'UNLOCKED',notes:'notes',files:'files',unsaved:'Unsaved',saved:'Saved encrypted.',created:'Vault created. You can now add records.',opened:'Vault unlocked.',closed:'Vault locked.',idle:'Locked after 5 minutes of inactivity.',working:'Encrypting…',passwordErr:'Password must contain 12–128 characters.',mismatch:'Passwords do not match.',badUnlock:'Wrong password or damaged backup.',invalid:'Invalid format or damaged backup.',limit:'Size or record limit exceeded.',storage:'Unable to save: storage is unavailable or full. Changes were not written.',conflict:'Vault changed in another tab. Unlock again.',deleteAsk:'Delete this record from the vault?',discardAsk:'Discard unsaved changes?',verified:'Backup decrypted and verified:',restored:'Backup restored. Enter its password.',backupReady:'Encrypted backup is ready for verification.',error:'Operation failed.',secureError:'Encryption requires HTTPS or localhost.',encrypted:'Encrypted container',fileNote:'Document',note:'Note',noEntries:'No records',downloaded:'File download started.',exported:'Encrypted backup download started.'}};
let lang='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')lang='en'}catch{}
const t=k=>tr[lang][k]??k,el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
let raw=null,key=null,envelope=null,data=null,active=null,draft=false,dirty=false,busy=false,restore=null,verified=false,restoreCounts=null,timer=null,statusKey='',statusError=false,epoch=0;
function readRaw(){try{return localStorage.getItem(KEY)}catch{return null}}
raw=readRaw();
function status(k='',error=false){statusKey=k;statusError=error;$('status').textContent=t(k);$('status').dataset.error=String(error)}
const errorOf=e=>({password:'passwordErr',unlock:'badUnlock',invalid:'invalid',limit:'limit',storage:'storage',conflict:'conflict'}[e?.code]||'error');
function setBusy(x){busy=x;for(const id of ['auth-button','new-note','attach','save','verify','replace'])if($(id))$(id).disabled=x;draw()}
function checkDirty(){return !dirty||confirm(t('discardAsk'))}
function resetEditor(){active=null;draft=false;dirty=false;$('note-title').value='';$('note-body').value='';$('search').value=''}
function clearRestore(){restore=null;verified=false;restoreCounts=null;$('restore-password').value='';$('replace-check').checked=false;$('import').value='';$('restore').hidden=true;$('restore-confirm').hidden=true}
function lockNow(reason='closed',forced=false){
 if(!forced&&(busy||!checkDirty()))return;epoch++;clearTimeout(timer);key=null;data=null;envelope=null;resetEditor();clearRestore();$('password').value='';$('repeat').value='';raw=readRaw();busy=false;draw();status(reason,reason==='conflict')
}
function touch(){if(key){clearTimeout(timer);timer=setTimeout(()=>lockNow('idle',true),300000)}}
for(const ev of ['pointerdown','keydown','input'])document.addEventListener(ev,touch,{capture:true});
window.addEventListener('pagehide',()=>lockNow('closed',true));
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)lockNow('conflict',true)});
function writeRaw(next,expected){
 if(readRaw()!==expected)throw Object.assign(Error(),{code:'conflict'});
 try{localStorage.setItem(KEY,next)}catch{throw Object.assign(Error(),{code:'storage'})}
 raw=next;
}
async function auth(e){
 e.preventDefault();if(busy)return;if(!crypto.subtle){status('secureError',true);return}
 const password=$('password').value,repeat=$('repeat').value,existing=raw,token=epoch;
 if(!existing&&password!==repeat){status('mismatch',true);return}
 $('password').value='';$('repeat').value='';setBusy(true);status('working');
 try{
  const result=existing?await unlock(existing,password):{...await createVault(password),data:emptyVault()};
  if(token!==epoch)return;
  if(!existing)writeRaw(JSON.stringify(result.envelope),existing);
  else if(readRaw()!==existing)throw Object.assign(Error(),{code:'conflict'});
  key=result.key;data=result.data;envelope=result.envelope;status(existing?'opened':'created');touch()
 }catch(e){if(token===epoch){if(e.code==='conflict')lockNow('conflict',true);else status(errorOf(e),true)}}
 finally{if(token===epoch)setBusy(false)}
}
async function commit(next){
 if(!key||busy)return false;
 const token=epoch,expected=raw,currentKey=key,salt=envelope.salt;setBusy(true);status('working');
 try{const encrypted=await seal(currentKey,salt,next);if(token!==epoch)return false;writeRaw(JSON.stringify(encrypted),expected);data=next;envelope=encrypted;dirty=false;status('saved');touch();return true}
 catch(e){if(token===epoch){if(e.code==='conflict')lockNow('conflict',true);else status(errorOf(e),true)}return false}
 finally{if(token===epoch)setBusy(false)}
}
function edit(id){
 if(!key||busy||!checkDirty())return;
 active=id;draft=false;dirty=false;const item=data.items.find(x=>x.id===id);
 $('note-title').value=item?.kind==='note'?item.title:'';$('note-body').value=item?.kind==='note'?item.body:'';draw()
}
function newNote(){if(!key||busy||!checkDirty())return;active=null;draft=true;dirty=false;$('note-title').value='';$('note-body').value='';draw();$('note-title').focus()}
function draw(){
 const unlocked=!!key;
 $('locked').hidden=unlocked;$('unlocked').hidden=!unlocked;$('lock-state').textContent='● '+t(unlocked?'unlocked':'locked');
 $('lock-title').textContent=t(raw?'unlock':'create');$('lock-desc').textContent=t(raw?'unlockDesc':'setupDesc');$('auth-button').textContent=t(raw?'unlock':'create');$('repeat-wrap').hidden=!!raw;$('repeat').required=!raw;
 $('password').autocomplete=raw?'current-password':'new-password';$('auth-button').disabled=busy;$('export').disabled=!raw||busy;
 $('import').disabled=busy||!!raw&&!unlocked;$('verify').disabled=busy||!restore;$('replace').disabled=busy||!verified||!$('replace-check').checked;
 if(!unlocked){$('entries').replaceChildren();$('editor-empty').hidden=false;$('note-form').hidden=true;$('file-detail').hidden=true;$('note-title').value='';$('note-body').value='';$('file-name').textContent='';$('file-size').textContent='';$('notes-count').textContent='';$('files-count').textContent='';$('storage-count').textContent='';return}
 const counts=summarize(data);$('notes-count').textContent=counts.notes+' '+t('notes');$('files-count').textContent=counts.files+' '+t('files');$('storage-count').textContent=Math.ceil(counts.bytes/1024)+' / 1024 KiB';
 for(const id of ['new-note','attach','search','note-title','note-body','delete-note','delete-file','download-file','lock-now'])$(id).disabled=busy;
 $('note-form').querySelector('[type=submit]').disabled=busy;
 const q=$('search').value.trim().toLocaleLowerCase(lang);const rows=data.items.filter(x=>x.title.toLocaleLowerCase(lang).includes(q)||(x.kind==='note'&&x.body.toLocaleLowerCase(lang).includes(q)));
 $('entries').replaceChildren(...rows.map(x=>{const b=el('button','entry');b.type='button';b.dataset.id=x.id;b.disabled=busy;b.setAttribute('aria-pressed',String(x.id===active));const content=el('div');content.append(el('strong','',x.title),el('small','',t(x.kind==='note'?'note':'fileNote')));b.append(el('span','',x.kind==='note'?'▤':'◫'),content);b.onclick=()=>edit(x.id);return b}));
 if(!rows.length)$('entries').append(el('p','muted',t('noEntries')));
 const item=data.items.find(x=>x.id===active);const note=draft||item?.kind==='note',file=item?.kind==='file';
 $('editor-empty').hidden=!!(note||file);$('note-form').hidden=!note;$('file-detail').hidden=!file;$('delete-note').hidden=draft;
 $('dirty-state').hidden=!dirty;$('dirty-state').textContent=t('unsaved');$('editor-title').textContent=t(note?'note':file?'fileNote':'editor');
 if(file){$('file-name').textContent=item.title;$('file-size').textContent=Math.ceil(fromB64(item.data,LIMITS.file).length/1024)+' KiB'}
}
function dirtyChange(){if(!key)return;dirty=true;$('dirty-state').hidden=false;$('dirty-state').textContent=t('unsaved')}
$('auth').onsubmit=auth;$('lock-now').onclick=()=>lockNow();$('new-note').onclick=newNote;$('search').oninput=draw;$('note-title').oninput=dirtyChange;$('note-body').oninput=dirtyChange;
$('note-form').onsubmit=async e=>{e.preventDefault();if(!key||busy)return;try{const next=addNote(data,$('note-title').value,$('note-body').value,active||undefined);const id=next.items[0].id;if(await commit(next)){active=id;draft=false;draw()}}catch(e){status(errorOf(e),true)}};
async function deleteActive(){if(!key||busy||!active||!confirm(t('deleteAsk')))return;const next=validateData({version:1,items:data.items.filter(x=>x.id!==active)});if(await commit(next)){resetEditor();draw()}}
$('delete-note').onclick=deleteActive;$('delete-file').onclick=deleteActive;
$('attach').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||!key||busy||!checkDirty())return;if(file.size<1||file.size>LIMITS.file){status('limit',true);return}
 const token=epoch;try{const bytes=new Uint8Array(await file.arrayBuffer());if(token!==epoch||!key)return;const next=addFile(data,file.name,bytes);if(await commit(next)){active=next.items[0].id;draft=false;dirty=false;$('note-title').value='';$('note-body').value='';draw()}}catch(e){status(errorOf(e),true)}};
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('download-file').onclick=()=>{const item=data?.items.find(x=>x.id===active&&x.kind==='file');if(!item||busy)return;download(new Blob([fromB64(item.data,LIMITS.file)],{type:'application/octet-stream'}),item.title);status('downloaded')};
$('export').onclick=()=>{if(!raw||busy)return;download(new Blob([raw],{type:'application/json'}),'MIL1N-vault-backup.json');status('exported')};
$('import').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||busy||raw&&!key||!checkDirty())return;clearRestore();if(f.size>LIMITS.envelope){status('limit',true);return}
 const token=epoch;try{const value=parseEnvelope(await f.text());if(token!==epoch)return;restore=JSON.stringify(value);$('restore').hidden=false;$('restore-meta').textContent=t('encrypted')+' · '+Math.ceil(f.size/1024)+' KiB · '+value.iterations.toLocaleString(lang)+' PBKDF2';status('backupReady');draw()}catch(e){status(errorOf(e),true)}};
$('restore-cancel').onclick=()=>{if(!busy){clearRestore();draw();status('')}};
$('verify').onclick=async()=>{if(!restore||busy||raw&&!key)return;const pwd=$('restore-password').value;const token=epoch;const candidate=restore;$('restore-password').value='';verified=false;restoreCounts=null;$('restore-confirm').hidden=true;$('replace-check').checked=false;setBusy(true);status('working');
 try{const imported=await unlock(candidate,pwd);if(token!==epoch||candidate!==restore)return;restoreCounts=summarize(imported.data);verified=true;showRestoreSummary();$('restore-confirm').hidden=false;status('')}
 catch(e){if(token===epoch)status(errorOf(e),true)}finally{if(token===epoch)setBusy(false)}};
function showRestoreSummary(){if(restoreCounts)$('restore-summary').textContent=t('verified')+' '+restoreCounts.notes+' '+t('notes')+', '+restoreCounts.files+' '+t('files')}
$('replace-check').onchange=draw;
$('replace').onclick=()=>{if(!verified||!restore||!$('replace-check').checked||busy||raw&&!key||!checkDirty())return;try{writeRaw(restore,raw);lockNow('restored',true)}catch(e){status(errorOf(e),true)}};
function translate(){document.documentElement.lang=lang;$('lang').textContent=lang==='ru'?'EN':'RU';for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);for(const e of document.querySelectorAll('[data-placeholder]'))e.placeholder=t(e.dataset.placeholder);draw();showRestoreSummary();status(statusKey,statusError)}
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';try{localStorage.setItem('mil1n-os:language',lang)}catch{}translate()};
translate();if(!crypto.subtle){status('secureError',true);$('auth-button').disabled=true}
