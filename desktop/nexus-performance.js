'use strict';
// Browser-local performance inspector. Nothing is sampled until the user asks.
function nexusPerformanceFrameSummary(deltas){
 const sorted=deltas.filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);
 if(sorted.length<2)return null;
 return {count:sorted.length,median:sorted[Math.floor(sorted.length/2)],p95:sorted[Math.ceil(sorted.length*.95)-1]};
}
function renderNexusPerformance(state){
 const parent=state.panel;
 panelHeading(parent,E('Центр производительности','Performance Center'),E('NEXUS / Измерения этой вкладки и настройка оформления рабочего стола. Никакого фонового профилирования.','NEXUS / Measurements for this tab and desktop appearance controls. No background profiling.'));
 const root=node('div','nexus-perf');parent.append(root);
 const badge=node('div','nexus-perf-badge',E('ЛОКАЛЬНО · БЕЗ ОБЛАКА','LOCAL · NO CLOUD'));root.append(badge);
 function section(title,detail){return block(root,title,detail)}
 const scope=section(E('Снимок среды','Environment snapshot'),E('Числа доступны только в пределах браузера. Это не нагрузка CPU/GPU, не использование ОЗУ компьютера и не список процессов Windows.','These numbers are browser-scoped. They are not CPU/GPU load, host RAM usage or Windows processes.'));
 const grid=node('div','nexus-perf-grid');scope.append(grid);
 function metric(id,label,detail){
  const card=node('div','nexus-perf-metric'),value=node('strong','','—');
  const note=node('small','',detail);card.dataset.metric=id;
  card.append(node('span','',label),value,note);grid.append(card);return value
 }
 const installed=metric('apps',E('Приложения','Apps'),E('Каталог веб-приложений','Web app catalog'));
 const windows=metric('windows',E('Окна','Windows'),E('Во всех пространствах','Across all workspaces'));
 const live=metric('frames',E('Веб-окна','Web windows'),E('Открытые iframe, включая свёрнутые','Open iframes, including minimized'));
 const cores=metric('cores',E('Потоки','Threads'),E('Доступные браузеру по hardwareConcurrency','Reported browser hardwareConcurrency'));
 const memory=metric('memory',E('Память ≈','Memory ≈'),E('Грубая оценка deviceMemory, не свободная ОЗУ','Coarse deviceMemory estimate, not free RAM'));
 const disk=metric('storage',E('Хранилище сайта','Site storage'),E('Оценка использования и квоты origin, не объём SSD','Estimated origin usage and quota, not SSD size'));
 const refreshBtn=button(E('Обновить снимок','Refresh snapshot'),E('Обновить снимок','Refresh snapshot'),'btn-secondary');
 scope.append(refreshBtn);
 const advice=node('ul','nexus-perf-tips');scope.append(advice);
 let request=0;
 const unavailable=()=>E('Недоступно','Unavailable');
 const bytes=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GiB':(n/1048576).toFixed(1)+' MiB';
 function refresh(){
  const stamp=++request,rows=shell4Rows(),web=rows.filter(({s})=>!!s.iframe);
  installed.textContent=String(apps.filter(a=>a.slug).length);windows.textContent=String(rows.length);live.textContent=String(web.length);
  cores.textContent=Number.isFinite(navigator.hardwareConcurrency)&&navigator.hardwareConcurrency>0?String(navigator.hardwareConcurrency):unavailable();
  const ram=navigator.deviceMemory;memory.textContent=Number.isFinite(ram)&&ram>0?'≈ '+ram+' GiB':unavailable();
  disk.textContent=E('Запрос…','Checking…');
  const notes=[E('Сохраните работу перед закрытием или перезагрузкой окна. Свёрнутые приложения могут продолжать работу.','Save your work before closing or reloading a window. Minimized apps may keep running.')];
  if(web.length>=4)notes.push(E('Открыто несколько веб-приложений: закрытие ненужных окон вручную может уменьшить нагрузку.','Several web apps are open: manually closing unused windows may reduce load.'));
  if(Number.isFinite(ram)&&ram<=4&&ram>0)notes.push(E('Браузер сообщает небольшую оценку памяти. Попробуйте экономичный режим.','The browser reports a small memory estimate. Try the resource-saving preset.'));
  advice.replaceChildren(...notes.map(s=>node('li','',s)));
  (async()=>{try{
   const est=await navigator.storage?.estimate?.();
   if(stamp!==request||!root.isConnected)return;
   if(!Number.isFinite(est?.usage)||!Number.isFinite(est?.quota)||est.quota<=0||est.usage<0)throw Error();
   disk.textContent=bytes(est.usage)+' / '+bytes(est.quota);
   if(est.usage/est.quota>.8)advice.append(node('li','',E('Оценка использования квоты больше 80%. Сделайте резервные копии перед ручной очисткой данных.','Estimated quota usage exceeds 80%. Back up data before any manual cleanup.')));
  }catch{if(stamp===request&&root.isConnected)disk.textContent=unavailable()}})();
 }
 refreshBtn.onclick=()=>{syncAppearance();refresh()};
 const appearanceCard=section(E('Режим оформления','Visual quality'),E('Меняются только общие анимации и прозрачность оболочки. Обои, ручные позиции, размеры, темы и данные приложений не изменяются. Внутренние настройки игр не затрагиваются.','Only shared shell animations and transparency change. Wallpapers, manual positions, sizes, accents and app data stay unchanged. Internal game settings are untouched.'));
 const presetRow=node('div','nexus-perf-presets');
 const modes=[['full',true,true,E('Полный','Full'),E('Анимации + размытие','Motion + blur')],['balanced',true,false,E('Баланс','Balanced'),E('Анимации без размытия','Motion, no blur')],['eco',false,false,E('Экономия','Resource saving'),E('Без анимаций и размытия','No motion or blur')]];
 const status=node('p','nexus-perf-status');status.setAttribute('role','status');
 const presetButtons=[];
 function apply(motion,effects){
  const p=extraPrefs();if(storeAppearance({...p,motion,display:{...(p.display&&typeof p.display==='object'&&!Array.isArray(p.display)?p.display:{}),effects}})){
   status.textContent=E('Настройки сохранены.','Settings saved.');
  }else status.textContent=E('Не удалось сохранить настройки.','Settings could not be saved.');
  syncAppearance();
 }
 for(const [id,motion,effects,label,detail] of modes){
  const b=button('',label,'nexus-perf-preset');b.dataset.preset=id;b.append(node('b','',label),node('small','',detail));b.onclick=()=>apply(motion,effects);presetRow.append(b);presetButtons.push([b,motion,effects]);
 }
 appearanceCard.append(presetRow);
 const toggles=node('div','nexus-perf-toggle-row');
 function checkbox(label,change){const l=node('label','plus-toggle'),c=document.createElement('input');c.type='checkbox';l.append(c,document.createTextNode(label));c.onchange=()=>change(c.checked);toggles.append(l);return c}
 const motion=checkbox(E('Анимации','Animations'),v=>apply(v,displayPrefs().effects));
 const effects=checkbox(E('Размытие и прозрачность','Blur and transparency'),v=>apply(extraPrefs().motion!==false,v));
 const mq=matchMedia('(prefers-reduced-motion: reduce)'),system=node('p','nexus-perf-system');
 function syncAppearance(){
  motion.checked=extraPrefs().motion!==false;effects.checked=displayPrefs().effects;
  for(const [b,m,e] of presetButtons)b.setAttribute('aria-pressed',String(m===motion.checked&&e===effects.checked));
  system.textContent=mq.matches?E('Система просит уменьшить движение: анимации оболочки отключены независимо от сохранённой настройки.','System requests reduced motion: shell animations are disabled regardless of the saved preference.'):E('Системное ограничение движения не активно.','System reduced-motion preference is not active.');
 }
 appearanceCard.append(toggles,system,status);
 // A media-query change only updates copy; CSS enforces it immediately on the shell.
 const motionChange=()=>{if(root.isConnected)syncAppearance();else mq.removeEventListener?.('change',motionChange)};
 mq.addEventListener?.('change',motionChange);
 syncAppearance();
 const sample=section(E('Короткий тест отрисовки','Short rendering sample'),E('По кнопке измеряет промежутки requestAnimationFrame этой вкладки в течение ≈ 2 секунд. Это не FPS игры, не тест GPU и не оценка компьютера. Скрытие вкладки прерывает тест.','On demand, measures requestAnimationFrame intervals in this tab for ≈ 2 seconds. Not game FPS, a GPU benchmark, or a computer rating. Hiding the tab cancels the sample.'));
 const controls=node('div','plus-actions');
 const start=button(E('Измерить','Measure'),E('Измерить','Measure'),'btn-primary'),stop=button(E('Остановить','Stop'),E('Остановить','Stop'),'btn-secondary');
 stop.disabled=true;controls.append(start,stop);sample.append(controls);
 const result=node('p','nexus-perf-result',E('Измерение ещё не проводилось.','No sample taken yet.'));result.setAttribute('role','status');sample.append(result);
 let cancel=null;
 start.onclick=()=>{
  if(cancel)return;
  if(document.hidden||state.minimized||state.spaceId!==currentSpaceId){result.textContent=E('Откройте видимое окно центра.','Open the visible center window.');return}
  let frame=0,timer=0,first=null,last=null,deltas=[];
  function finish(ok){
   cancelAnimationFrame(frame);clearTimeout(timer);document.removeEventListener('visibilitychange',onHidden);
   cancel=null;start.disabled=false;stop.disabled=true;
   if(!root.isConnected)return;
   const summary=ok?nexusPerformanceFrameSummary(deltas):null;
   result.textContent=summary?E('Интервалы: медиана ','Intervals: median ')+summary.median.toFixed(1)+E(' мс · 95-й процентиль ',' ms · 95th percentile ')+summary.p95.toFixed(1)+E(' мс · выборка ',' ms · sample ')+summary.count:E('Измерение прервано или недостаточно данных.','Sample canceled or insufficient data.');
  }
  const visible=()=>root.isConnected&&!document.hidden&&!state.minimized&&state.spaceId===currentSpaceId;
  function onHidden(){if(!visible())finish(false)}
  function tick(t){
   if(!visible()){finish(false);return}
   if(first===null)first=t;
   if(last!==null)deltas.push(t-last);last=t;
   if(t-first>=2000){finish(true);return}
   frame=requestAnimationFrame(tick);
  }
  cancel=()=>finish(false);start.disabled=true;stop.disabled=false;
  result.textContent=E('Измерение…','Measuring…');
  document.addEventListener('visibilitychange',onHidden);timer=setTimeout(()=>finish(false),4500);frame=requestAnimationFrame(tick);
 };
 stop.onclick=()=>cancel?.();
 state.disposeEmbedded=()=>{request++;cancel?.();mq.removeEventListener?.('change',motionChange)};
 const tools=section(E('Управление окнами','Window controls'),E('Центр сам не закрывает, не выгружает и не перезапускает приложения. Диспетчер окон содержит ручные действия.','The center never closes, unloads or restarts apps itself. Window manager provides manual actions.'));
 const manage=button(E('Открыть диспетчер окон','Open window manager'),E('Открыть диспетчер окон','Open window manager'),'btn-secondary');manage.onclick=()=>showTaskManager();tools.append(manage);
 refresh();
}
