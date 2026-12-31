'use strict';
// Per-app local editions; state mirrored in localStorage only for synchronous launches.
// The service worker validates each byte, each request and each edition identifier.
window.Mil1nAtlasStore=(()=>{
 const SLUGS=['calculator','snake','guess','checkers','todo','timer'],KEY='mil1n-atlas-active-v1';
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||'{}');return Object.fromEntries(SLUGS.filter(slug=>hex(x?.[slug])).map(slug=>[slug,x[slug]]))}catch{return {}}};
 const launchPath=slug=>{const id=read()[slug];return SLUGS.includes(slug)&&hex(id)?'/__atlas/'+slug+'/'+id+'/':null};
 function mirror(slug,id){try{const p=read();if(hex(id))p[slug]=id;else delete p[slug];localStorage.setItem(KEY,JSON.stringify(p));return true}catch{return false}}
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 function call(action,slug,id){
  return new Promise((resolve,reject)=>{
   const sw=navigator.serviceWorker?.controller;
   if(!sw)return reject(Error('uncontrolled'));
   const ch=new MessageChannel(),timer=setTimeout(()=>{ch.port1.close();reject(Error('timeout'))},action==='prepare'?120000:30000);
   ch.port1.onmessage=e=>{clearTimeout(timer);ch.port1.close();e.data?.ok?resolve(e.data.data):reject(Error(e.data?.error||'failed'))};
   const m={type:'ATLAS_STORE_V1',action,slug};if(id!==undefined)m.id=id;
   try{sw.postMessage(m,[ch.port2])}catch(e){clearTimeout(timer);ch.port1.close();reject(e)}
  })
 }
 function mount(parent,{apps,translate:t,icon,open}){
  const area=el('section','atlas-store'),heading=el('header','as-hero');
  heading.append(el('span','as-label','MIL1N STORE / ATLAS'),el('h3','','App Store 2.0'),el('p','',t('Локальные проверенные редакции приложений. Не устанавливает программы Windows и не копирует пользовательские данные.','Verified local app editions. Does not install Windows software or copy user data.')));
  area.append(heading);
  const explain=el('details','as-explain');explain.append(el('summary','',t('Как работает локальная редакция','How local editions work')),el('p','',t('Подготовка загружает только файлы публичной сборки и проверяет SHA-256 каждого файла. При обновлении сохраняются две последние полные редакции, если они действительно были подготовлены на этом устройстве. Текущая публикация и локальная редакция различаются. Сетевая синхронизация, внутренние обновления приложений и PWA-установка в локальной редакции недоступны. Сохранения остаются общими с обычной версией. Перед открытием старой редакции сделай резервную копию: старый код может не понимать более новые сохранения. Уже открытые окна не перезагружаются автоматически.','Prepare downloads public build files only and checks SHA-256 per file. Updates retain the two latest complete editions actually prepared on this device. The published version and local edition differ. Network sync, in-app updates and PWA installation are unavailable in local editions. Saves are shared with the regular version. Back up before opening an older edition: old code may not understand newer saves. Existing windows are not reloaded automatically.')));
  area.append(explain);
  const grid=el('div','as-grid');area.append(grid);parent.append(area);
  const msg=e=>({uncontrolled:t('Служба офлайн ещё не управляет страницей. Обнови рабочий стол.','Offline worker is not controlling the page yet. Reload the desktop.'),timeout:t('Операция не завершилась. Проверь состояние повторно.','Operation timed out. Check status again.'),manifest:t('Манифест сборки недействителен.','Edition manifest is invalid.'),fingerprint:t('Файлы не совпадают с манифестом. Предыдущая копия сохранена.','Files do not match the manifest. Previous copy kept.'),fetch:t('Не удалось получить публичные файлы. Существующие копии сохранены.','Unable to obtain public files. Existing copies kept.'),damaged:t('Локальная копия неполная или повреждена. Сними выбор этой копии, удали её и подготовь снова.','Local edition is incomplete or damaged. Unpin, remove it and prepare again.'),'active-previous':t('Сначала переключись с предыдущей редакции, чтобы не удалить активную копию.','Switch away from the previous edition first to avoid removing the active copy.'),active:t('Сначала выбери публикацию либо другую редакцию.','Select the published or another edition first.'),'not-found':t('Редакция больше недоступна.','Edition is no longer available.')})[e.message]||t('Не удалось выполнить операцию. Проверь состояние и повтори.','Could not complete the operation. Check status and retry.');
  for(const slug of SLUGS){
   const app=apps.find(p=>p.slug===slug);if(!app)continue;
   const box=el('article','as-card'),head=el('div','as-head'),text=el('div');text.append(el('b','',app.title),el('small','',t('Публичные статические файлы','Public static files')));head.append(icon(app,true),text);
   const actions=el('div','as-controls'),rows=el('div','as-editions'),status=el('p','as-status');status.setAttribute('role','status');
   box.append(head,status,rows,actions);grid.append(box);
   let latest=null,busy=false;
   const btn=(name,fn)=>{const b=el('button','as-button',name);b.type='button';b.onclick=fn;return b};
   const fsize=x=>new Intl.NumberFormat(t('ru','en'),{maximumFractionDigits:1}).format(x/1024)+t(' КиБ',' KiB');
   function paint(){
    actions.replaceChildren();rows.replaceChildren();
    if(latest){
     for(const [slot,edition] of [['current',latest.current],['previous',latest.previous]]){
      const label=slot==='current'?t('Текущая локальная','Current local'):t('Предыдущая локальная','Previous local');
      const line=el('div','as-edition');line.append(el('strong','',label));
      if(!edition){line.append(el('small','',t('Нет сохранённой редакции','No saved edition')));rows.append(line);continue}
      const selected=latest.active===edition.id;
      const verified=latest.verification?.[slot];
      line.append(el('code','',edition.id.slice(0,12)),el('small','',edition.files+t(' файлов · ',' files · ')+fsize(edition.total)),el('small','',new Date(edition.at).toLocaleString(t('ru','en'),{dateStyle:'short',timeStyle:'short'})));
      line.append(el('span','as-chip'+(selected?' selected':''),selected?t('Выбрана','Selected'):verified===true?t('Проверена','Verified'):verified===false?t('Повреждена','Damaged'):t('Сохранена','Saved')));
      const controls=el('div','as-controls');
      const activate=btn(slot==='previous'?t('Выбрать предыдущую','Select previous'):t('Выбрать текущую','Select current'),()=>{
       if(slot==='previous'&&!confirm(t('Выбрать предыдущую редакцию? Сохранения остаются общими; старый код может не поддерживать новые данные. Создай резервную копию и закрой открытое приложение.','Select the previous edition? Saves remain shared; older code may not support newer data. Back up and close the open app.')))return;
       run('activate',edition.id)
      });activate.disabled=busy||selected||verified===false;
      const remove=btn(t('Удалить копию','Remove copy'),()=>{if(confirm(t('Удалить только файлы этой локальной редакции? Игровые сохранения и документы не затрагиваются.','Remove only the files of this local edition? Saves and documents are not affected.')))run('remove',edition.id)});remove.disabled=busy||selected;
      controls.append(activate,remove);line.append(controls);rows.append(line)
     }
     actions.append(btn(t('Подготовить публикацию','Prepare published build'),()=>{
       if(latest.previous&&!confirm(t('Подготовить актуальные файлы? При появлении третьей редакции самая старая неактивная копия будет удалена.','Prepare the published files? A third edition will replace the oldest inactive copy.')))return;run('prepare')
     }),btn(t('Проверить копии','Verify copies'),()=>run('verify')),btn(t('Использовать публикацию','Use published version'),()=>run('live')),btn(t('Открыть ↗','Open ↗'),()=>open(app)));
    }else actions.append(btn(t('Проверить состояние','Check status'),()=>run('status')));
    for(const b of actions.querySelectorAll('button'))b.disabled=busy||(!latest&&b.textContent===t('Проверить состояние','Check status')&&busy);
   }
   async function run(action,id){
    if(busy)return;busy=true;status.textContent=action==='prepare'?t('Загружаем и проверяем публичные файлы…','Downloading and checking public files…'):t('Проверяем…','Checking…');paint();
    try{
     const prior=read()[slug];latest=await call(action,slug,id);
     // Keep the mirror only when the authoritative metadata accepts the exact edition.
     if(!mirror(slug,latest.active))throw Error('storage');
     status.textContent=latest.active?t('Новые запуски: локальная редакция.','New launches: local edition.'):prior&&action==='status'?t('Локальная редакция больше не выбрана. Новые запуски используют публикацию.','Local edition is no longer selected. New launches use the published version.'):t('Новые запуски: опубликованная версия.','New launches: published version.');
     if(action==='verify'&&Object.entries(latest.verification||{}).some(([slot,v])=>latest[slot]&&v===false))status.textContent=t('Обнаружена неполная или повреждённая копия. Она не будет подменяться сетью.','Incomplete or damaged edition found. It will not be replaced by network content.');
    }catch(e){status.textContent=msg(e)}finally{busy=false;paint()}
   }
   run('status');
  }
 }
 return {mount,launchPath}
})();
