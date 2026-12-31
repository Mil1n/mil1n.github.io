// Standalone app exports remain usable even when the desktop SDK is absent.
const {hasDriveHost,requestDrive}=window.parent!==window?await import('/app-sdk/drive-client.mjs').catch(()=>({hasDriveHost:()=>false,requestDrive:async()=>({code:'unavailable'})})):{hasDriveHost:()=>false,requestDrive:async()=>({code:'unavailable'})};
import {LIMITS,validateBatch} from './core.mjs';
import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
const $=id=>document.getElementById(id);
const tr={
 ru:{
 tagline:'Локальная документная мастерская',secure:'Без загрузки файлов',headline:'Документы под контролем.',subtitle:'Просматривай, собирай и редактируй PDF прямо в браузере.',private:'Файлы остаются у тебя',files:'Исходные файлы',clear:'Очистить',add:'Выбрать файлы',drop:'или перетащить PDF, PNG, JPEG',limits:'До 12 файлов, 35 МиБ каждый, 60 МиБ суммарно, 500 страниц. Изображения до 16 Мп / 48 Мп суммарно.',tools:'Инструменты',newCopy:'Новая копия',merge:'Объединить',extract:'Извлечь',split:'Разделить',rotate:'Повернуть',images:'Фото → PDF',target:'Исходный PDF',pages:'Страницы',angle:'Поворот',orientation:'Формат страницы A4',auto:'Авто',portrait:'Книжная',landscape:'Альбомная',create:'Создать PDF',cancel:'Отменить обработку',results:'Готовые файлы',disclaimer:'Оригиналы не меняются. Аннотации и интерактивные действия удаляются; закладки, формы и подписи могут не сохраниться.',preview:'Предпросмотр',emptyPreview:'Открой документ',emptyPreviewHelp:'Выбери исходный файл или готовый результат.',native:'Скачать файл ↓',footer:'Локальная обработка · pdf-lib 1.17.1 · PDF.js 4.10.38 · Файлы не сохраняются после закрытия.',mergeDesc:'Объедини все PDF в последовательности списка. Меняй порядок стрелками. Изображения не включаются.',extractDesc:'Извлеки страницы в новом порядке в отдельный PDF.',splitDesc:'Создай несколько отдельных PDF из групп страниц; разделяй группы точкой с запятой.',rotateDesc:'Поверни выбранные страницы относительно текущего положения. Остальные страницы сохраняются.',imagesDesc:'Объедини PNG и JPEG по порядку списка. Одно изображение на лист A4, без обрезки.',rangeHelp:'Пример: 1-3, 5, 4. Пустое поле = все страницы. Повторы запрещены.',splitHelp:'Пример: 1-2;3-5. От 2 до 12 частей, каждая скачивается отдельно.',none:'Файлы пока не добавлены',items:'файлов',page:'стр.',pixels:'пикс.',points:'пт',download:'Скачать',moveUp:'Выше',moveDown:'Ниже',remove:'Убрать файл',loading:'Чтение файлов…',working:'Создаём документы…',complete:'Результаты готовы. Скачай нужные файлы.',added:'Файлы добавлены.',cancelled:'Обработка отменена.',previewLoading:'Отрисовка страницы…',previewFail:'Не удалось отрисовать страницу. Исходный файл можно скачать.',noPreview:'Нет PDF для выбранного инструмента.',pagePrev:'Предыдущая страница',pageNext:'Следующая страница',needTwo:'Для объединения нужны хотя бы два PDF.',needOne:'Выбери один PDF.',needImages:'Добавь PNG или JPEG.',empty:'Сначала добавь файлы.',fileCount:'Максимум 12 исходных файлов.',fileSize:'Файл больше 35 МиБ.',totalSize:'Суммарный размер больше 60 МиБ.',pageLimit:'Не больше 500 страниц.',outputSize:'Размер результата больше 80 МиБ.',imagePixels:'Изображение слишком большое: до 16 Мп, суммарно 48 Мп.',invalid:'Некорректный или неподдерживаемый файл.',invalidPdf:'Не удалось разобрать PDF: файл повреждён или формат не поддерживается.',encrypted:'PDF защищён паролем. Защита не снимается.',unsupported:'Поддерживаются только PDF, PNG, JPEG.',wrongType:'Неверный тип файла для инструмента.',range:'Проверь номера и диапазоны страниц.',duplicate:'В одной группе есть повторяющиеся страницы.',splitRange:'Укажи от 2 до 12 непустых групп через точку с запятой.',timeout:'Обработка заняла слишком много времени. Попробуй меньше файлов.',unknown:'Неизвестный инструмент.',workerError:'Модуль обработки не загрузился. Обнови страницу.',busy:'Дождись завершения обработки.'
 },
 en:{
 tagline:'Local document workshop',secure:'No file uploads',headline:'Documents under control.',subtitle:'View, assemble and edit PDFs right in your browser.',private:'Files stay with you',files:'Source files',clear:'Clear',add:'Choose files',drop:'or drop PDF, PNG, JPEG',limits:'Up to 12 files, 35 MiB each, 60 MiB total, 500 pages. Images up to 16 MP / 48 MP total.',tools:'Tools',newCopy:'New copy',merge:'Merge',extract:'Extract',split:'Split',rotate:'Rotate',images:'Image → PDF',target:'Source PDF',pages:'Pages',angle:'Rotation',orientation:'A4 page format',auto:'Auto',portrait:'Portrait',landscape:'Landscape',create:'Create PDF',cancel:'Cancel processing',results:'Output files',disclaimer:'Originals are not changed. Annotations and interactive actions are removed; bookmarks, forms and signatures may not survive.',preview:'Preview',emptyPreview:'Open a document',emptyPreviewHelp:'Choose a source file or output.',native:'Download file ↓',footer:'Local processing · pdf-lib 1.17.1 · PDF.js 4.10.38 · Files are not retained after closing.',mergeDesc:'Combine all PDFs in list order. Reorder using the arrows. Images are not included.',extractDesc:'Extract pages into a separate PDF in the specified order.',splitDesc:'Create separate PDFs from page groups; use semicolons between groups.',rotateDesc:'Rotate selected pages relative to their current orientation. Other pages stay in place.',imagesDesc:'Combine PNG and JPEG files in list order. One image per A4 page, fitted without cropping.',rangeHelp:'Example: 1-3, 5, 4. Blank = all pages. No duplicates.',splitHelp:'Example: 1-2;3-5. 2–12 parts, each downloaded separately.',none:'No files added yet',items:'files',page:'pp.',pixels:'px',points:'pt',download:'Download',moveUp:'Move up',moveDown:'Move down',remove:'Remove file',loading:'Reading files…',working:'Creating documents…',complete:'Outputs are ready. Download the files you need.',added:'Files added.',cancelled:'Processing cancelled.',previewLoading:'Rendering page…',previewFail:'Could not render this page. You can download the source.',noPreview:'No PDF for this tool.',pagePrev:'Previous page',pageNext:'Next page',needTwo:'Merge needs at least two PDFs.',needOne:'Select one PDF.',needImages:'Add a PNG or JPEG.',empty:'Add files first.',fileCount:'At most 12 source files.',fileSize:'File exceeds 35 MiB.',totalSize:'Total size exceeds 60 MiB.',pageLimit:'Maximum 500 pages.',outputSize:'Result exceeds 80 MiB.',imagePixels:'Image too large: 16 MP each, 48 MP total.',invalid:'Invalid or unsupported file.',invalidPdf:'Could not parse PDF: damaged or unsupported format.',encrypted:'Password-protected PDF. Protection is not removed.',unsupported:'Only PDF, PNG, JPEG are supported.',wrongType:'Incorrect file type for the tool.',range:'Check page numbers and ranges.',duplicate:'Duplicate pages within one group.',splitRange:'Enter 2–12 nonempty groups separated by semicolons.',timeout:'Processing took too long. Try fewer files.',unknown:'Unknown tool.',workerError:'Processing module failed to load. Reload the page.',busy:'Wait for processing to finish.'
 }
};
Object.assign(tr.ru,{driveOpen:'Открыть PDF из Drive',driveSave:'В Drive ↗',driveSaved:'Новая копия сохранена в Drive.',driveCancelled:'Перенос отменён.',driveFailed:'Drive недоступен или файл изменился. Можно скачать файл вручную.',driveTooBig:'Для Drive доступен PDF до 16 МиБ.'});
Object.assign(tr.en,{driveOpen:'Open PDF from Drive',driveSave:'Save to Drive ↗',driveSaved:'New copy saved to Drive.',driveCancelled:'Transfer cancelled.',driveFailed:'Drive unavailable or file changed. Download the file manually instead.',driveTooBig:'Drive supports PDF up to 16 MiB.'});
let language='ru';try{const pref=localStorage.getItem('mil1n-os:language');if(pref==='en')language='en'}catch{}
const t=k=>tr[language][k]??k;
const el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x};
let files=[],results=[],selection=null,mode='merge',busy=false,job=null,cancelRequested=false,seq=0,statusKey='',statusError=false;
const driveEnabled=hasDriveHost();let driving=false;
const driveButton=$('drive-open');driveButton.hidden=!driveEnabled;
const driveStatus=result=>status(result.code==='ok'?'driveSaved':result.code==='cancelled'?'driveCancelled':'driveFailed',!['ok','cancelled'].includes(result.code));
driveButton.onclick=async()=>{if(busy||driving)return;driving=true;driveButton.disabled=true;drawResults();try{const result=await requestDrive('open-pdf');if(result.code==='ok'&&result.file?.blob instanceof Blob&&result.file.blob.type==='application/pdf'){await addFiles([new File([result.file.blob],result.file.name,{type:'application/pdf'})])}else driveStatus(result)}catch{status('driveFailed',true)}finally{driving=false;driveButton.disabled=busy;drawResults()}};
async function saveDriveCopy(r){
 if(busy||driving||!results.includes(r))return;
 if(r.bytes.byteLength>16*1024*1024)return status('driveTooBig',true);
 driving=true;driveButton.disabled=true;drawResults();
 try{const base=r.name.replace(/\.pdf$/i,'').replace(/[^\p{L}\p{N} _.-]/gu,'_').replace(/^\.+/,'').slice(0,90)||'MIL1N';driveStatus(await requestDrive('save-copy',{name:base+'.pdf',blob:new Blob([r.bytes],{type:'application/pdf'})}))}catch{status('driveFailed',true)}finally{driving=false;driveButton.disabled=busy;drawResults()}
}
const mb=n=>(n/1024/1024).toLocaleString(language,{maximumFractionDigits:2})+' MiB';
const formatSize=n=>n<1024*1024?Math.ceil(n/1024)+' KiB':mb(n);
function status(key='',error=false){statusKey=key;statusError=error;$('status').textContent=t(key);$('status').dataset.error=String(error)}
function workerRequest(data,timeout=45000){
 return new Promise((resolve,reject)=>{
  const w=new Worker('./worker.js');let finished=false;
  const finish=(e,value)=>{if(finished)return;finished=true;clearTimeout(timer);w.terminate();if(job?.worker===w)job=null;e?reject(e):resolve(value)};
  const timer=setTimeout(()=>finish('timeout'),timeout);
  job={worker:w,cancel:()=>finish('cancelled')};
  w.onmessage=e=>e.data?.ok?finish(null,e.data.result):finish(e.data?.code||'invalid');
  w.onerror=()=>finish('workerError');
  try{w.postMessage(data)}catch{finish('workerError')}
 });
}
function clearResults(){
 if(selection?.result)selectPreview(null);
 for(const r of results)URL.revokeObjectURL(r.url);
 results=[];drawResults()
}
function drawResults(){
 $('output').hidden=!results.length;$('result-list').replaceChildren(...results.map(r=>{
  const row=el('div','result-row');const view=el('button','',r.name);view.type='button';const detail=el('small','',r.pages+' '+t('page')+' · '+formatSize(r.bytes.byteLength));view.append(detail);view.onclick=()=>selectPreview(r);
  const a=el('a','',t('download'));a.href=r.url;a.download=r.name;row.append(view,a);if(driveEnabled){const b=el('button','drive-save',t('driveSave'));b.type='button';b.disabled=busy||driving;b.onclick=()=>saveDriveCopy(r);row.append(b)}return row
 }))
}
function setBusy(next){busy=next;if(next)cancelRequested=false;$('cancel').hidden=!busy;$('files').disabled=busy;driveButton.disabled=busy||driving;drawFiles();drawTools();drawResults()}
function drawFiles(){
 $('clear').disabled=busy||!files.length&&!results.length;
 $('file-stats').textContent=files.length?files.length+' '+t('items')+' · '+formatSize(files.reduce((a,f)=>a+f.data.byteLength,0)):t('none');
 $('file-list').replaceChildren(...files.map((f,i)=>{
  const row=el('div','file-row'+(selection===f?' selected':''));const main=el('button','file-main');main.type='button';main.dataset.fileId=f.id;main.disabled=busy;
  const text=el('span','file-text');text.append(el('strong','',f.name),el('small','',f.type==='pdf'?f.pages+' '+t('page')+' · '+formatSize(f.data.byteLength):f.width+' × '+f.height+' '+t('pixels')));
  main.append(el('span','file-icon',f.type.toUpperCase()),text);main.onclick=()=>{if(f.type==='pdf')$('target').value=f.id;selectPreview(f);drawTools()};row.append(main);
  const actions=el('div','file-controls');
  for(const [label,symbol,disabled,fn] of [[t('moveUp'),'↑',i===0,()=>move(i,-1)],[t('moveDown'),'↓',i===files.length-1,()=>move(i,1)],[t('remove'),'×',false,()=>remove(i)]]){
   const b=el('button','',symbol);b.type='button';b.disabled=busy||disabled;b.title=label;b.setAttribute('aria-label',label+' '+f.name);b.onclick=fn;actions.append(b)
  }row.append(actions);return row
 }))
}
function move(i,d){if(busy)return;[files[i],files[i+d]]=[files[i+d],files[i]];clearResults();drawFiles();drawTools()}
function remove(i){if(busy)return;const [f]=files.splice(i,1);if(selection===f)selectPreview(files[Math.max(0,i-1)]||null);clearResults();drawFiles();drawTools()}
function currentInputs(){
 if(mode==='merge')return files.filter(f=>f.type==='pdf');
 if(mode==='images')return files.filter(f=>f.type!=='pdf');
 return files.filter(f=>f.id===$('target').value&&f.type==='pdf')
}
function drawTools(){
 for(const btn of document.querySelectorAll('[data-mode]')){btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));btn.disabled=busy}
 const single=['extract','split','rotate'].includes(mode);
 $('tool-description').textContent=t(mode+'Desc');
 $('target-wrap').hidden=!single;$('range-wrap').hidden=!single;$('turn-wrap').hidden=mode!=='rotate';$('orientation-wrap').hidden=mode!=='images';
 const pdfs=files.filter(f=>f.type==='pdf');let old=$('target').value;
 if(!pdfs.some(f=>f.id===old))old=selection?.type==='pdf'&&!selection.result?selection.id:pdfs[0]?.id;
 $('target').replaceChildren(...pdfs.map(f=>{const o=el('option','',f.name+' ('+f.pages+' '+t('page')+')');o.value=f.id;return o}));
 if(old)$('target').value=old;
 $('target').disabled=busy||!pdfs.length;$('range').disabled=busy;$('turn').disabled=busy;$('orientation').disabled=busy;
 $('range').placeholder=mode==='split'?'1-2;3-5':'1-3, 5, 4';$('range-help').textContent=t(mode==='split'?'splitHelp':'rangeHelp');
 const inputs=currentInputs();$('run').disabled=busy||inputs.length<(mode==='merge'?2:1);
}
async function addFiles(list){
 if(busy)return;const selected=Array.from(list);if(!selected.length)return;
 try{validateBatch([...files.map(f=>({size:f.data.byteLength})),...selected])}catch(e){status(e.code||'invalid',true);return}
 setBusy(true);status('loading');const pending=[];
 try{
  for(const f of selected){
   if(cancelRequested)throw 'cancelled';const data=new Uint8Array(await f.arrayBuffer());if(cancelRequested)throw 'cancelled';
   const info=await workerRequest({kind:'inspect',bytes:data},30000);
   pending.push({...info,name:f.name.slice(0,200),data,id:'f'+(++seq)})
  }
  if(cancelRequested)throw 'cancelled';const combined=[...files,...pending];
  if(combined.reduce((s,f)=>s+(f.pages||0),0)>LIMITS.pages)throw 'pageLimit';
  if(combined.reduce((s,f)=>s+(f.type==='pdf'?0:f.width*f.height),0)>LIMITS.totalImagePixels)throw 'imagePixels';
  files=combined;clearResults();selectPreview(pending[0]);status('added')
 }catch(e){status(typeof e==='string'?e:e?.code||'invalid',e!=='cancelled')}finally{setBusy(false);$('files').value=''}
}
async function run(){
 if(busy)return;
 const inputs=currentInputs();
 if(inputs.length<(mode==='merge'?2:1)){status(mode==='merge'?'needTwo':mode==='images'?'needImages':'needOne',true);return}
 const options={range:$('range').value,turn:Number($('turn').value),orientation:$('orientation').value};
 setBusy(true);status('working');clearResults();
 try{
  const outputs=await workerRequest({kind:'operate',mode,files:inputs.map(f=>({name:f.name,bytes:f.data})),options},60000);
  if(cancelRequested)throw 'cancelled';results=outputs.map(o=>({...o,result:true,type:'pdf',data:o.bytes,url:URL.createObjectURL(new Blob([o.bytes],{type:'application/pdf'}))}));
  drawResults();selectPreview(results[0]);status('complete')
 }catch(e){status(typeof e==='string'?e:e?.code||'invalid',e!=='cancelled')}finally{setBusy(false)}
}
// Canvas preview only. Embedded annotations/actions, forms, links, scripting and XFA are not activated.
let previewEpoch=0,renderEpoch=0,task=null,pdf=null,painting=null,pageIndex=1,previewUrl=null;
function disposePreview(){
 previewEpoch++;renderEpoch++;if(painting){painting.cancel();painting=null}
 if(task){task.destroy().catch(()=>{});task=null}pdf=null;
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}
 $('image-preview').removeAttribute('src');$('canvas').width=1;$('canvas').height=1;$('canvas').hidden=true;$('image-preview').hidden=true
}
function showMessage(key){$('preview-message').textContent=t(key);$('preview-message').hidden=!key}
function previewMeta(item,info={}){
 const meta=[];
 if(item.type==='pdf')meta.push((item.pages??pdf?.numPages??0)+' '+t('page'));
 const w=info.width??item.width,h=info.height??item.height;if(w&&h)meta.push(Math.round(w)+' × '+Math.round(h)+' '+t(item.type==='pdf'?'points':'pixels'));
 meta.push(formatSize(item.data.byteLength));
 if(item.title)meta.push(item.title);
 $('preview-meta').replaceChildren(...meta.map(v=>el('span','',v)))
}
function pageControls(){
 const count=pdf?.numPages??selection?.pages??1;
 $('page-number').textContent=pageIndex+' / '+count;$('prev').disabled=!pdf||pageIndex<=1;$('next').disabled=!pdf||pageIndex>=count
}
async function paintPage(){
 if(!pdf)return;
 const own=pdf,token=++renderEpoch;const prev=painting;if(prev){prev.cancel();try{await prev.promise}catch{}}
 if(token!==renderEpoch||pdf!==own)return;
 try{
  showMessage('previewLoading');$('canvas').hidden=true;
  const page=await own.getPage(pageIndex);if(token!==renderEpoch||pdf!==own)return;
  const base=page.getViewport({scale:1});const scale=Math.min(1.7,1000/base.width,1350/base.height);
  if(!Number.isFinite(scale)||scale<=0||base.width<=0||base.height<=0)throw Error('invalid page');
  const vp=page.getViewport({scale}),canvas=$('canvas');canvas.width=Math.max(1,Math.ceil(vp.width));canvas.height=Math.max(1,Math.ceil(vp.height));
  const paint=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp,annotationMode:pdfjs.AnnotationMode.DISABLE,background:'#fff'});painting=paint;
  await paint.promise;if(token!==renderEpoch||pdf!==own)return;
  painting=null;canvas.hidden=false;showMessage('');previewMeta(selection,{width:base.width,height:base.height});pageControls()
 }catch(e){if(token===renderEpoch&&pdf===own){painting=null;showMessage('previewFail')}}
}
async function selectPreview(item){
 disposePreview();selection=item;pageIndex=1;drawFiles();
 $('preview-empty').hidden=!!item;$('preview-content').hidden=!item;
 if(!item){$('open-native').removeAttribute('href');return}
 $('preview-name').textContent=item.name;$('preview-format').textContent=item.type.toUpperCase();previewMeta(item);
 previewUrl=URL.createObjectURL(new Blob([item.data],{type:item.type==='pdf'?'application/pdf':item.type==='png'?'image/png':'image/jpeg'}));
 $('open-native').href=previewUrl;$('open-native').download=item.name;$('open-native').removeAttribute('target');
 const token=previewEpoch;
 $('page-controls').hidden=item.type!=='pdf';
 if(item.type!=='pdf'){
  $('image-preview').src=previewUrl;$('image-preview').hidden=false;showMessage('');return
 }
 pageControls();showMessage('previewLoading');
 try{
  const loading=pdfjs.getDocument({data:item.data.slice(),isEvalSupported:false,enableXfa:false,disableRange:true,disableStream:true,disableAutoFetch:true,useSystemFonts:true,useWorkerFetch:true,maxImageSize:LIMITS.imagePixels,canvasMaxAreaInBytes:16_000_000,standardFontDataUrl:new URL('./vendor/standard_fonts/',import.meta.url).href});
  task=loading;const parsed=await loading.promise;
  if(token!==previewEpoch){await loading.destroy().catch(()=>{});return}
  pdf=parsed;pageControls();await paintPage()
 }catch(e){if(token===previewEpoch)showMessage('previewFail')}
}
function changeLanguage(){
 language=language==='ru'?'en':'ru';try{localStorage.setItem('mil1n-os:language',language)}catch{}applyLanguage()
}
function applyLanguage(){
 document.documentElement.lang=language;$('lang').textContent=language==='ru'?'EN':'RU';
 for(const x of document.querySelectorAll('[data-t]'))x.textContent=t(x.dataset.t);
 $('prev').setAttribute('aria-label',t('pagePrev'));$('next').setAttribute('aria-label',t('pageNext'));
 drawFiles();drawTools();drawResults();status(statusKey,statusError);
 if(selection)previewMeta(selection);
}
$('lang').addEventListener('click',changeLanguage);
$('files').addEventListener('change',e=>addFiles(e.target.files));$('clear').onclick=()=>{if(busy)return;clearResults();files=[];selectPreview(null);drawFiles();drawTools();status('')};
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{if(busy)return;mode=btn.dataset.mode;$('range').value='';drawTools();status('')};
$('target').onchange=()=>{const f=files.find(x=>x.id===$('target').value);if(f)selectPreview(f);drawTools()};
$('run').onclick=run;$('cancel').onclick=()=>{cancelRequested=true;job?.cancel()};
$('prev').onclick=()=>{if(pdf&&pageIndex>1){pageIndex--;pageControls();paintPage()}};
$('next').onclick=()=>{if(pdf&&pageIndex<pdf.numPages){pageIndex++;pageControls();paintPage()}};
const drop=$('drop');
for(const event of ['dragenter','dragover'])drop.addEventListener(event,e=>{e.preventDefault();if(!busy)drop.classList.add('drag')});
for(const event of ['dragleave','drop'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.remove('drag')});
drop.addEventListener('drop',e=>{if(!busy)addFiles(e.dataTransfer.files)});
window.addEventListener('pagehide',()=>{job?.cancel();disposePreview();for(const r of results)URL.revokeObjectURL(r.url)});
applyLanguage();
