'use strict';
// An intentionally separate local library so v1 tree/backup/sync remains byte-compatible.
function showDriveV2(state,back,openId=null){
 const D=window.Mil1nDriveV2,L=(ru,en)=>uiLanguage==='en'?en:ru,p=state.panel;
 let selection=openId,rows=[],inTrash=false,query='',kind='',busy=false,generation=0,url=null;
 const el=(tag,cls,text)=>rawNode(tag,cls,text),btn=(ru,en,action,cls='btn-secondary')=>{const b=el('button',cls,L(ru,en));b.type='button';b.onclick=action;return b};
 const clean=()=>{generation++;if(url){URL.revokeObjectURL(url);url=null}};
 const dispose=()=>{clean();p.ondragover=null;p.ondrop=null};
 const close=()=>!busy;
 state.disposeDrive=dispose;state.driveCanClose=close;state.driveHasUnsaved=()=>busy;state.driveMode='v2';state.driveOpenV2Item=async id=>{if(busy)return;inTrash=false;selection=id;query='';kind='';search.value='';filters.value='';await load()};
 const hero=el('div','drive2-hero');hero.append(el('h2','panel-title','Drive 2.0'),el('p','panel-sub',L('Локальная медиатека и история версий · без сервера','Local file library and version history · no server')));
 const nav=el('div','drive2-actions'),status=el('p','drive-status'),meter=el('p','drive2-meter muted');
 const file=document.createElement('input');file.type='file';file.accept=D.accept;file.multiple=true;file.hidden=true;file.setAttribute('aria-label',L('Импорт Drive 2.0','Drive 2.0 import'));
 const search=document.createElement('input');search.type='search';search.placeholder=L('Поиск файлов…','Search files…');search.setAttribute('aria-label',search.placeholder);
 const filters=document.createElement('select');filters.setAttribute('aria-label',L('Формат','Format'));for(const [v,ru,en] of [['','Все форматы','All formats'],['image','Изображения','Images'],['pdf','PDF','PDF'],['spreadsheet','Таблицы','Spreadsheets'],['text','Текст','Text']]){const o=el('option','',L(ru,en));o.value=v;filters.append(o)}
 const split=el('div','drive2-split'),side=el('div','drive2-list'),detail=el('div','drive2-detail');
 nav.append(btn('← Мой Drive','← My Drive',()=>{if(close()){dispose();back()}}),btn('＋ Импорт','＋ Import',()=>{if(!busy&&!inTrash)file.click()},'btn-primary'),btn('Библиотека','Library',()=>switchMode(false)),btn('Корзина 2.0','Recycle bin 2.0',()=>switchMode(true)),btn('↻','↻',()=>load()),file);
 const warning=el('p','muted',L('Отдельное хранилище Drive 2.0: не входит в старые резервные копии или Sync v1. До 16 МиБ на файл, 128 МиБ всего, до 8 прежних версий. Скачивай важные файлы и версии отдельно. Очистка данных браузера удалит библиотеку.','Separate Drive 2.0 storage: excluded from v1 backups and Sync. Up to 16 MiB per file, 128 MiB total, 8 previous versions. Download important files and versions separately. Clearing site data deletes the library.'));
 const filterRow=el('div','drive2-filters');filterRow.append(search,filters);split.append(side,detail);p.replaceChildren(hero,nav,status,meter,filterRow,split,warning);
 function report(msg,error=false){status.textContent=msg;status.classList.toggle('error',error)}
 const format=n=>n<1024?n+' B':n<1024*1024?(n/1024).toFixed(1)+' KiB':(n/(1024*1024)).toFixed(1)+' MiB';
 async function task(fn){if(busy)return;busy=true;try{await fn()}catch(e){report(e?.message||L('Ошибка.','Error.'),true)}finally{busy=false}}
 function choose(x){selection=x?.id||null;paint();draw(x)}
 async function switchMode(value){if(busy)return;inTrash=value;selection=null;await load()}
 async function load(){try{const [r,m]=await Promise.all([D.list({trash:inTrash}),D.storage()]);rows=r;meter.textContent=L('Использовано ','Used ')+format(m.bytes)+' / '+format(m.limit)+' · '+m.files+'/120';const item=rows.find(x=>x.id===selection);selection=item?.id||null;paint();await draw(item)}catch(e){report(e.message,true)}}
 function paint(){const visible=rows.filter(x=>(!kind||x.kind===kind)&&x.name.toLowerCase().includes(query)).sort((a,b)=>a.name.localeCompare(b.name));side.replaceChildren(...visible.map(x=>{const b=btn(x.name,x.name,()=>{if(!busy)choose(x)},'drive2-file'+(x.id===selection?' selected':''));b.append(el('small','muted',x.kind.toUpperCase()+' · '+format(x.size)+' · v'+x.rev));return b}));if(!visible.length)side.append(el('p','muted',L('Здесь пока пусто.','No files here yet.')))}
 async function importFiles(files){if(!files.length||inTrash)return;await task(async()=>{const out=await D.importFiles(files);selection=out[0].id;await load();report(L('Импортировано: ','Imported: ')+out.length)})}
 file.onchange=()=>{const files=Array.from(file.files);file.value='';importFiles(files)};
 p.ondragover=e=>{if(!inTrash&&e.dataTransfer.types.includes('Files'))e.preventDefault()};p.ondrop=e=>{if(!inTrash&&e.dataTransfer.types.includes('Files')){e.preventDefault();importFiles(Array.from(e.dataTransfer.files))}};
 function download(x){const link=document.createElement('a'),u=URL.createObjectURL(x.blob);link.href=u;link.download=x.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(u),3000)}
 function confirmTask(ru,en,action){if(!confirm(L(ru,en)))return;task(action)}
 async function draw(x){
  clean();const g=generation;detail.replaceChildren();if(!x){detail.append(el('div','drive-placeholder',L('Перетащи файлы сюда или нажми «Импорт». PDF, PNG, JPEG, WebP, CSV, XLSX, TXT, MD, JSON.','Drop files here or choose Import. PDF, PNG, JPEG, WebP, CSV, XLSX, TXT, MD, JSON.')));return}
  detail.append(el('h3','',x.name),el('p','muted',x.mime+' · '+format(x.size)+' · v'+x.rev+' · '+new Date(x.mtime).toLocaleString()));
  const actions=el('div','drive2-actions');detail.append(actions);
  if(inTrash){actions.append(btn('Восстановить','Restore',()=>task(async()=>{await D.restore(x.id,x.rev);await load()}),'btn-primary'),btn('Удалить навсегда','Delete permanently',()=>confirmTask('Удалить файл и все версии безвозвратно?','Permanently delete file and all its versions?',async()=>{await D.purge(x.id,x.rev);await load()}),'btn-secondary drive-danger'));return}
  const versionInput=document.createElement('input');versionInput.type='file';versionInput.hidden=true;versionInput.accept='.'+x.name.split('.').pop();versionInput.setAttribute('aria-label',L('Новая версия файла','New file version'));versionInput.onchange=()=>{const f=versionInput.files[0];versionInput.value='';if(f)task(async()=>{await D.save(x.id,x.rev,f);await load();report(L('Новая версия сохранена.','New version saved.'))})};
  actions.append(btn('Скачать','Download',()=>task(async()=>download(await D.read(x.id))),'btn-primary'),btn('Новая версия','New version',()=>versionInput.click()),btn('В корзину','Move to trash',()=>confirmTask('Переместить файл и историю в корзину?','Move file and history to recycle bin?',async()=>{await D.trash(x.id,x.rev);await load()}),'btn-secondary drive-danger'),versionInput);
  if(x.kind==='pdf')actions.append(btn('PDF Studio ↗','PDF Studio ↗',()=>open(map.get('MIL1N-PDF-Studio'))));
  try{
   const [f,versions]=await Promise.all([D.read(x.id),D.history(x.id)]);if(g!==generation)return;
   if(x.kind==='image'){const img=document.createElement('img');img.className='drive2-preview-image';img.alt=x.name;url=URL.createObjectURL(f.blob);img.src=url;detail.append(img)}
   else if(x.kind==='text'||x.mime==='text/csv'){const t=await f.blob.text();if(g!==generation)return;detail.append(el('pre','drive2-preview-text',t.slice(0,32000)));if(t.length>32000)detail.append(el('p','muted',L('Первые 32 000 символов.','First 32,000 characters.')))}
   else detail.append(el('p','drive2-preview-note',L('Безопасный просмотр: PDF и XLSX хранятся как файлы, не исполняются. Скачай или открой в совместимом приложении.','Safe preview: PDF and XLSX are stored as files and never executed. Download or open in a compatible app.')));
   detail.append(el('h4','',L('История версий','Version history')));
   if(!versions.length){detail.append(el('p','muted',L('Пока нет прежних версий.','No previous versions yet.')));return}
   for(const v of versions){const line=el('div','drive2-version');line.append(el('span','', 'v'+v.rev+' · '+format(v.size)+' · '+new Date(v.mtime).toLocaleString()),btn('Скачать','Download',()=>task(async()=>download(await D.readVersion(x.id,v.rev)))),btn('Вернуть','Restore',()=>confirmTask('Восстановить версию? Текущая попадёт в историю.','Restore this version? Current content will be archived.',async()=>{await D.restoreVersion(x.id,x.rev,v.rev);await load()})));detail.append(line)}
   detail.append(btn('Очистить историю','Clear history',()=>confirmTask('Удалить все прежние версии? Текущий файл останется.','Delete all previous versions? Current file will remain.',async()=>{await D.clearHistory(x.id,x.rev);await load()}),'btn-secondary drive-danger'));
  }catch(e){if(g===generation)report(e.message,true)}
 }
 search.oninput=()=>{query=search.value.toLowerCase();paint()};filters.onchange=()=>{kind=filters.value;paint()};load();
}
