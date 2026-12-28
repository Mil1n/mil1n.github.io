import {ENTRIES,MAX_SELECTED,MAX_CACHES,MAX_CACHE_ENTRIES,MAX_JSON,entryFor,publicBuilds,normalizeSelection,publicCacheName,publicCacheRequest,sizeHeader,normalizeErrorCounts,cleanReport} from './model.mjs';
const $=id=>document.getElementById(id);
const dict={
ru:{subline:'Состояние системы · диагностика',export:'Экспорт JSON',eyebrow:'ЛОКАЛЬНЫЙ МОНИТОРИНГ',title:'Всё под контролем.',intro:'Проверь доступность выбранных приложений, актуальность сборок и офлайн-кэш MIL1N OS.',privacy:'Только чтение · без личных данных',refresh:'Обновить состояние',network:'Сеть',networkHint:'Индикатор браузера, не тест интернета.',build:'Версия OS',worker:'Service Worker',workerHint:'Контроллер текущего окна.',cache:'Публичный кэш',appsKicker:'01 / ДОСТУПНОСТЬ',appsTitle:'Проверить приложения',appsHint:'Выбери до 12 приложений. Проверяется только HTTP-заголовок публичной страницы, без запуска приложения и без загрузки эфиров или файлов.',clear:'Снять выбор',check:'Проверить выбранные',retry:'Повторить проверку',search:'Поиск по приложению…',onlyChecked:'С результатом',app:'Приложение',version:'Сборка',result:'HTTP-проверка',empty:'Ничего не найдено',noChecks:'Пока ничего не проверено. HTTP 200 не гарантирует, что все функции приложения работают.',cacheKicker:'02 / ОФЛАЙН',cacheTitle:'Хранилище оболочки',cacheCount:'Кэши OS',entries:'Записей',knownSize:'Размер (из заголовков)',unknownSize:'Размер неизвестен',cacheScope:'Учтены только публичные кэши MIL1N OS. Содержимое не читается. Размеры могут быть неполными; наличие входной страницы не означает полный офлайн-режим.',errorsKicker:'03 / СЕССИЯ',errorsTitle:'Ошибки рабочего стола',errorsUnavailable:'Недоступно вне поддерживаемого окна OS. Приложения не запускаются ради сбора ошибок.',windowError:'Ошибки JS оболочки',unhandledRejection:'Необработанные обещания',resourceError:'Ошибки ресурсов/загрузки',errorsHint:'Только агрегированные счётчики текущей сессии, без текстов, путей и стеков. Ноль не доказывает отсутствие ошибок.',footer:'Локальная диагностика · Не изменяет настройки и не отправляет отчёт на сервер',online:'В сети',offline:'Нет сети',root:'Активен',other:'Другой',none:'Нет',unsupported:'Недоступен',unknown:'Неизвестно',loading:'Обновляем…',updated:'Обновлено',sourceNetwork:'из HTTP',sourceCached:'из кэша',sourceUnknown:'HTTP, источник не подтверждён',sourceUnavailable:'нет манифеста',entriesUnit:'записей',partial:'частичная выборка',headerOnly:'по заголовкам',cacheYes:'Страница есть',cacheNo:'Нет в кэше OS',cacheUnknown:'Не проверено',buildNative:'Локальная',noResult:'Не проверено',checking:'Проверяем…',httpOk:'HTTP доступен',httpError:'HTTP ошибка',unexpected:'Не HTML',timeout:'Тайм-аут',unreachable:'Нет ответа',offlineCached:'Офлайн · кэш',offlineMissing:'Офлайн · нет в кэше OS',offlineUnknown:'Офлайн · кэш неизвестен',httpUnknown:'HTTP · источник неизвестен',checkDone:'Проверка завершена',checkNotice:'HEAD не запускает приложение и не проверяет его функции. Кэш страницы не подтверждает наличие всех ресурсов.',selectedLimit:'Можно выбрать до 12 приложений.',manifestNotAvailable:'Нет публичного манифеста или кэш недоступен.',sessionCurrent:'Текущая сессия оболочки OS'},
en:{subline:'System status · diagnostics',export:'Export JSON',eyebrow:'LOCAL MONITORING',title:'Everything in view.',intro:'Check selected app entry points, published builds and MIL1N OS offline cache.',privacy:'Read-only · no personal data',refresh:'Refresh snapshot',network:'Network',networkHint:'Browser hint, not an internet test.',build:'OS version',worker:'Service Worker',workerHint:'Current window controller.',cache:'Public cache',appsKicker:'01 / AVAILABILITY',appsTitle:'Check applications',appsHint:'Select up to 12 apps. Checks use only HTTP headers for public entry pages; no app execution, streams or file downloads.',clear:'Clear selection',check:'Check selected',retry:'Check again',search:'Find an app…',onlyChecked:'With results',app:'Application',version:'Build',result:'HTTP check',empty:'No matches',noChecks:'No checks yet. HTTP 200 does not guarantee app functionality.',cacheKicker:'02 / OFFLINE',cacheTitle:'Shell storage',cacheCount:'OS caches',entries:'Entries',knownSize:'Size (from headers)',unknownSize:'Unknown size',cacheScope:'Only public MIL1N OS caches are counted. No content is read. Sizes may be incomplete; a cached entry page does not mean full offline support.',errorsKicker:'03 / SESSION',errorsTitle:'Desktop errors',errorsUnavailable:'Unavailable outside a supported OS window. Apps are not launched to collect errors.',windowError:'Shell JS errors',unhandledRejection:'Unhandled promises',resourceError:'Resource/load errors',errorsHint:'Aggregated counters from the current shell session only, with no messages, paths or traces. Zero does not prove a lack of errors.',footer:'Local diagnostics · Does not modify settings or send reports to a server',online:'Online hint',offline:'Offline hint',root:'Active',other:'Other',none:'None',unsupported:'Unavailable',unknown:'Unknown',loading:'Refreshing…',updated:'Updated',sourceNetwork:'from HTTP',sourceCached:'from cache',sourceUnknown:'HTTP, source not verified',sourceUnavailable:'no manifest',entriesUnit:'entries',partial:'partial sample',headerOnly:'from headers',cacheYes:'Page cached',cacheNo:'Absent in OS cache',cacheUnknown:'Not checked',buildNative:'Local',noResult:'Not checked',checking:'Checking…',httpOk:'HTTP reachable',httpError:'HTTP error',unexpected:'Not HTML',timeout:'Timed out',unreachable:'No response',offlineCached:'Offline · cached',offlineMissing:'Offline · absent in OS cache',offlineUnknown:'Offline · cache unknown',httpUnknown:'HTTP · source unknown',checkDone:'Checks complete',checkNotice:'HEAD does not run the app or test its functions. An entry-page cache is not proof of all assets.',selectedLimit:'Select up to 12 applications.',manifestNotAvailable:'No public manifest or cache available.',sessionCurrent:'Current OS shell session'}};
let lang='ru';
try{lang=localStorage.getItem('mil1n-os:language')==='en'?'en':'ru'}catch{}
const t=k=>dict[lang][k]||k;
const started=new Date().toISOString();
let builds=publicBuilds(null,null,null),metadata={},cache=null,cachePaths=new Set(),results=new Map(),selected=new Set(),errors=null,checking=false,refreshing=false,lastUpdate=null,checkMessage='noChecks';
let worker='unsupported';
const time=at=>at?new Intl.DateTimeFormat(lang,{dateStyle:'short',timeStyle:'short'}).format(new Date(at)):'—';
const bytes=n=>n<1024?`${n} B`:n<1024**2?`${(n/1024).toFixed(1)} KiB`:`${(n/1024**2).toFixed(2)} MiB`;
function statusClass(node,key){node.className=key;return node}
function setText(id,text,cls){const node=$(id);node.textContent=text;if(cls)node.className=cls}
function renderLanguage(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
 document.querySelectorAll('[data-placeholder]').forEach(n=>n.placeholder=t(n.dataset.placeholder));
 $('lang').textContent=lang==='ru'?'EN':'RU';$('lang').ariaLabel=lang==='ru'?'English':'Русский';
 render();
}
function workerStatus(){
 try{
  if(!('serviceWorker'in navigator))return 'unsupported';
  const sw=navigator.serviceWorker.controller;if(!sw)return 'none';
  const u=new URL(sw.scriptURL);return u.origin===location.origin&&u.pathname==='/sw.js'?'root':'other';
 }catch{return 'unsupported'}
}
function hasCachedEntry(slug){
 const path=entryFor(slug)?.path;return !!path&&(cachePaths.has(path)||cachePaths.has(path+'index.html'));
}
function cacheLabel(slug){
 if(!cache?.available)return ['cacheUnknown','neutral'];if(hasCachedEntry(slug))return ['cacheYes','good'];return cache.truncated?['cacheUnknown','neutral']:['cacheNo','neutral'];
}
const resultLabels={'http-ok':['httpOk','good'],'http-error':['httpError','bad'],'unexpected-type':['unexpected','warn'],timeout:['timeout','warn'],unreachable:['unreachable','warn'],'offline-cached':['offlineCached','warn'],'offline-missing':['offlineMissing','warn'],'offline-unknown':['offlineUnknown','warn'],'http-unknown':['httpUnknown','warn'],checking:['checking','neutral']};
function elem(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function renderRows(){
 const q=$('filter').value.trim().toLowerCase(),only=$('onlyChecked').checked;
 const nodes=[];
 for(const a of builds.apps.filter(app=>(!q||`${app.title} ${app.slug}`.toLowerCase().includes(q))&&(!only||results.has(app.slug)))){
  const tr=elem('tr'),app=elem('td'),label=elem('label');
  const box=document.createElement('input');box.type='checkbox';box.checked=selected.has(a.slug);box.disabled=checking||(!box.checked&&selected.size>=MAX_SELECTED);box.dataset.slug=a.slug;box.setAttribute('aria-label',a.title);
  const stack=elem('span');stack.append(elem('strong',a.title),elem('small',a.slug));label.append(box,stack);app.append(label);
  const build=elem('td');if(a.sha){build.append(elem('code',(a.version?'v'+a.version+' · ':'')+a.sha.slice(0,8)));if(a.at)build.append(elem('small',time(a.at)));build.title=a.sha;}else if(a.slug==='desktop'&&builds.portalVersion){build.append(elem('code','v'+builds.portalVersion));}else build.append(elem('small',t('buildNative')));
  const saved=elem('td');const [cacheKey,cacheCls]=cacheLabel(a.slug);saved.append(elem('span',t(cacheKey),'state '+cacheCls));
  const result=elem('td'),r=results.get(a.slug);const [key,cls]=r?resultLabels[r.status]||['noResult','neutral']:['noResult','neutral'];result.append(elem('span',t(key)+(r?.httpCode?' '+r.httpCode:''),'state '+cls));if(r?.at)result.append(elem('small',time(r.at)+(Number.isFinite(r.ms)?` · ${r.ms} ms`:'')));
  tr.append(app,build,saved,result);nodes.push(tr);
 }
 $('rows').replaceChildren(...nodes);$('empty').hidden=nodes.length>0;
 $('selectedCount').textContent=`${selected.size} / ${MAX_SELECTED}`;
 $('check').disabled=checking||!selected.size;
 $('check').textContent=t(checking?'checking':selected.size&&[...selected].every(id=>results.has(id))?'retry':'check');
 $('clear').disabled=checking||!selected.size;
}
function render(){
 const online=navigator.onLine;worker=workerStatus();
 setText('networkValue',t(online?'online':'offline'),online?'good':'warn');
 setText('versionValue',builds.portalVersion?'v'+builds.portalVersion:'—');
 setText('versionHint',builds.updatedAt?time(builds.updatedAt)+' · '+t(({network:'sourceNetwork',cached:'sourceCached','http-unknown':'sourceUnknown'})[metadata.versions]||'sourceUnavailable'):t('manifestNotAvailable'));
 setText('workerValue',t(worker),worker==='root'?'good':'neutral');
 setText('cacheValue',cache?.available?`${cache.entries} ${t('entriesUnit')}`:'—',cache?.available?'good':'neutral');
 setText('cacheHint',cache?.available?bytes(cache.knownBytes)+' · '+t('headerOnly')+(cache.truncated?' · '+t('partial'):''):t('unknown'));
 setText('cacheCount',cache?.available?String(cache.publicCaches):'—');setText('cacheEntries',cache?.available?String(cache.entries):'—');
 setText('knownSize',cache?.available?(cache.unknownSizes&&cache.knownBytes===0?'—':bytes(cache.knownBytes)):'—');setText('unknownSize',cache?.available?String(cache.unknownSizes):'—');
 $('errorsUnavailable').hidden=!!errors;$('errorFacts').hidden=!errors;if(errors)for(const k of Object.keys(errors))setText(k,String(errors[k]));
 $('updated').textContent=refreshing?t('loading'):lastUpdate?t('updated')+' '+time(lastUpdate):'—';
 $('refresh').disabled=refreshing||checking;$('refresh').textContent=t(refreshing?'loading':'refresh');
 $('export').disabled=refreshing||checking;
 $('checkStatus').textContent=t(checkMessage)+(checkMessage==='checkDone'?' · '+t('checkNotice'):'');
 renderRows();
}
async function boundedJSON(response){
 if(!response?.ok||response.redirected)throw Error('response');
 if(!response.body){const text=await response.text();if(text.length>MAX_JSON)throw Error('size');return JSON.parse(text)}
 const reader=response.body.getReader(),decoder=new TextDecoder();let total=0,text='';
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_JSON)throw Error('size');text+=decoder.decode(value,{stream:true})}text+=decoder.decode();return JSON.parse(text)}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
async function manifest(path){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4500);
 try{
  if(navigator.onLine){
   try{const response=await fetch(path+'?mil1n-health=1',{cache:'no-store',credentials:'omit',redirect:'error',signal:ctrl.signal,headers:{Accept:'application/json, application/manifest+json'}});
    return {data:await boundedJSON(response),source:workerStatus()==='other'?'http-unknown':'network'}
   }catch{}
  }
 }finally{clearTimeout(timer)}
 // Only fixed public metadata paths in existing OS caches, not arbitrary cache entries.
 try{if('caches'in window){for(const name of (await caches.keys()).filter(publicCacheName).slice(0,MAX_CACHES)){
  const saved=await caches.match(new URL(path,location.origin).href,{cacheName:name});
  if(saved)return {data:await boundedJSON(saved),source:'cached'};
 }}}catch{}
 return {data:null,source:'unavailable'};
}
async function cacheSnapshot(){
 const at=new Date().toISOString(),summary={available:false,publicCaches:0,entries:0,uniquePaths:0,knownBytes:0,unknownSizes:0,truncated:false,at},paths=new Set();
 if(!('caches'in window))return {summary,paths};
 try{
  const names=(await caches.keys()).filter(publicCacheName);
  summary.available=true;summary.publicCaches=names.length;
  summary.truncated=names.length>MAX_CACHES;
  for(const name of names.slice(0,MAX_CACHES)){
   if(summary.entries>=MAX_CACHE_ENTRIES){summary.truncated=true;break}
   const bucket=await caches.open(name),keys=await bucket.keys();
   const matches=keys.map(request=>({request,path:publicCacheRequest(request,location.origin)})).filter(x=>x.path);
   const max=MAX_CACHE_ENTRIES-summary.entries;
   if(matches.length>max)summary.truncated=true;
   const batch=matches.slice(0,max);
   for(let i=0;i<batch.length;i+=8){
    await Promise.all(batch.slice(i,i+8).map(async({request,path})=>{
     paths.add(path);summary.entries++;
     const response=await bucket.match(request).catch(()=>null),size=sizeHeader(response);
     if(size===null)summary.unknownSizes++;else summary.knownBytes+=size;
    }));
   }
  }
  summary.uniquePaths=paths.size;
 }catch{summary.truncated=true;if(!summary.available)summary.available=false}
 return {summary,paths}
}
function requestErrors(){if(window.parent!==window)window.parent.postMessage({type:'mil1n-health-errors-request-v1'},location.origin)}
window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.origin!==location.origin||window.parent===window||e.data?.type!=='mil1n-health-errors-v1')return;
 const value=normalizeErrorCounts(e.data.counts);if(value){errors=value;render()}
});
async function refreshSnapshot(){
 if(refreshing||checking)return;refreshing=true;render();requestErrors();
 try{
  const [pr,ve,ma,cs]=await Promise.all([manifest('/projects.json'),manifest('/versions.json'),manifest('/manifest.webmanifest'),cacheSnapshot()]);
  metadata={projects:pr.source,versions:ve.source,manifest:ma.source};
  const next=publicBuilds(pr.data,ve.data,ma.data);
  // Retain already loaded public catalog during transient outage without inventing timestamps.
  if(pr.data||ve.data)builds=next;
  else if(!lastUpdate)builds=next;
  cache=cs.summary;cachePaths=cs.paths;selected=new Set([...selected].filter(s=>builds.apps.some(a=>a.slug===s)));
  lastUpdate=new Date().toISOString();
 }finally{refreshing=false;render()}
}
async function checkEntry(slug){
 const entry=entryFor(slug),at=new Date().toISOString(),cached=hasCachedEntry(slug);
 if(!entry)return;
 if(!navigator.onLine){results.set(slug,{slug,at,cached,status:cached?'offline-cached':cache?.available&&!cache.truncated?'offline-missing':'offline-unknown'});return}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000),begin=performance.now();
 let result={slug,at,cached,status:'unreachable',ms:null,httpCode:null};
 try{
  // Existing MIL1N root worker handles GET only and ignores query strings.
  // HEAD with no-store cannot launch app scripts or fetch any media body.
  const response=await fetch(entry.path+'?mil1n-health=1',{method:'HEAD',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});
  result.httpCode=response.status;
  result.status=response.ok&&!response.redirected?(/^text\/html\b/i.test(response.headers.get('content-type')||'')?(workerStatus()==='other'?'http-unknown':'http-ok'):'unexpected-type'):'http-error';
 }catch(error){result.status=controller.signal.aborted?'timeout':'unreachable'}
 finally{clearTimeout(timer);result.ms=Math.max(0,Math.round(performance.now()-begin));result.at=new Date().toISOString();results.set(slug,result)}
}
async function checkSelected(){
 if(checking||refreshing)return;const queue=normalizeSelection([...selected]);if(!queue.length)return;
 checking=true;checkMessage='checking';
 for(const slug of queue)results.set(slug,{slug,status:'checking'});
 render();
 try{
  const cs=await cacheSnapshot();cache=cs.summary;cachePaths=cs.paths;
  // Each test is independently bounded; at most 4 parallel and 12 total.
  for(let i=0;i<queue.length;i+=4){await Promise.all(queue.slice(i,i+4).map(checkEntry));renderRows()}
  checkMessage='checkDone';lastUpdate=new Date().toISOString();
 }finally{checking=false;render()}
}
function exportReport(){
 const data=cleanReport({builds,results,cache,online:navigator.onLine,worker:workerStatus(),metadata,errors,generatedAt:new Date().toISOString()});
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.href=url;a.download='MIL1N-health-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('rows').addEventListener('change',e=>{
 const slug=e.target.dataset.slug;if(!entryFor(slug)||checking)return;
 if(e.target.checked&&selected.size<MAX_SELECTED)selected.add(slug);else selected.delete(slug);
 renderRows();
});
$('filter').oninput=renderRows;$('onlyChecked').onchange=renderRows;
$('clear').onclick=()=>{selected.clear();renderRows()};$('check').onclick=checkSelected;
$('refresh').onclick=refreshSnapshot;$('export').onclick=exportReport;
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';renderLanguage()};
window.addEventListener('online',render);window.addEventListener('offline',render);
try{navigator.serviceWorker?.addEventListener('controllerchange',render)}catch{}
renderLanguage();refreshSnapshot();
