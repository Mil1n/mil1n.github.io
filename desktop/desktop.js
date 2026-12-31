'use strict';
const $=id=>document.getElementById(id);
const storage={read(k,d){try{return JSON.parse(localStorage.getItem('mil1n-desktop:'+k))??d}catch{return d}},write(k,v){try{localStorage.setItem('mil1n-desktop:'+k,JSON.stringify(v))}catch{}}};
const viewport=()=>({w:$('workspace').clientWidth,h:$('workspace').clientHeight});
const compact=()=>viewport().w<750||viewport().h<390;
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=T(text);return e};
const clamps=(x,min,max)=>Math.max(min,Math.min(x,Math.max(min,max)));
const safeName=n=>typeof n==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(n);
const safeSlug=n=>typeof n==='string'&&/^[a-z0-9-]{1,40}$/.test(n);
const sys=[
 {repo:'@atlas-home',title:'ATLAS Home',category:'Система',description:E('Интерактивный центр рабочего стола','Interactive desktop home'),system:'atlas-home',glyph:'A'},
 {repo:'@workspace-studio',title:'Workspace Studio',category:'Система',description:E('Вкладки окон, раскладки и сохранённые наборы','Window tabs, layouts and saved arrangements'),system:'workspace-studio',glyph:'▣'},
 {repo:'@projects',title:E('Project Manager','Project Manager'),category:'Система',description:E('Локальные проекты, задачи, файлы и рабочие пространства','Local projects, tasks, files and workspaces'),system:'projects',glyph:'▤'},
 {repo:'@automation',title:E('Automation Studio','Automation Studio'),category:'Система',description:E('Локальные сценарии, условия и расписания','Local scenarios, conditions and schedules'),system:'automation',glyph:'▶'},
 {repo:'@security',title:E('Центр безопасности','Security Center'),category:'Система',description:E('Локальные возможности приложений и приватность','Local app capabilities and privacy'),system:'security',glyph:'◇'},
 {repo:'@assistant',title:E('Помощник','Assistant'),category:'Система',description:E('Локальные команды с подтверждением','Confirmed local commands'),system:'assistant',glyph:'AI'},
 {repo:'@workflow',title:E('Сценарии','Workflows'),category:'Система',description:E('Рабочие сессии и помощник','Focus sessions and local assistant'),system:'workflow',glyph:'▶'},
 {repo:'@progress',title:E('Мой прогресс','My progress'),category:'Система',description:E('Общие достижения и фокус','Ecosystem achievements and focus'),system:'progress',glyph:'★'},
 {repo:'@transfer',title:E('Защищённый перенос','Encrypted transfer'),category:'Система',description:E('Зашифрованные резервные копии','Encrypted backups'),system:'transfer',glyph:'⇄'},
 {repo:'@studio',title:'MIL1N Studio',category:'Система',description:'Редактор кода, Markdown и JSON',system:'studio',glyph:'</>'},
 {repo:'@widgets',title:E('Widget Studio','Widget Studio'),category:'Система',description:E('Календарь и настраиваемые виджеты','Calendar and customizable widgets'),system:'widgets',glyph:'◷'},
 {repo:'@search',title:'Поиск',category:'Система',description:'Глобальный локальный поиск',system:'search',glyph:'⌕'},
 {repo:'@backup',title:'Резервные копии',category:'Система',description:'Перенос настроек и поддерживаемых данных',system:'backup',glyph:'⇅'},
 {repo:'@recovery',title:E('Центр восстановления','Recovery Center'),category:'Система',description:E('Локальные точки восстановления и откат выбранных данных','Local recovery points and selected data rollback'),system:'recovery',glyph:'↶'},
 {repo:'@performance',title:E('Центр производительности','Performance Center'),category:'Система',description:E('Измерения браузера и экономия ресурсов','Browser measurements and resource savings'),system:'performance',glyph:'◴'},
 {repo:'@offline',title:'Офлайн-режим',category:'Система',description:'Подготовка приложений к работе без сети',system:'offline',glyph:'◉'},
 {repo:'@games',title:'Gaming Hub',category:'Система',description:E('Игровая библиотека и локальный прогресс','Game library and local progress'),system:'games',glyph:'◆'},
 {repo:'@settings',title:'Настройки',category:'Система',description:'Обои и порядок ярлыков',system:'settings',glyph:'⚙'},
 {repo:'@id',title:'MIL1N ID',category:'Система',description:'Локальный профиль',system:'id',glyph:'ID'},
 {repo:'@office',title:'AI Office',category:'Система',description:'Защищённое подключение Raspberry Pi',system:'office',glyph:'AI'},
 {repo:'@store',title:'MIL1N Store',category:'Система',description:E('Ярлыки, версии и проверенные офлайн-сборки','Shortcuts, versions and verified offline editions'),system:'store',glyph:'▦'},
 {repo:'@tasks',title:E('Диспетчер окон','Window manager'),category:'Система',description:E('Открытые окна и рабочие пространства','Live windows and workspaces'),system:'tasks',glyph:'▣'},
 {repo:'@notice',title:'Уведомления',category:'Система',description:'Задачи, таймеры и обновления',system:'notice',glyph:'●'},
 {repo:'@drive',title:'MIL1N Drive',category:'Система',description:E('Drive PRO · вложенные папки, версии и защищённые архивы','Drive PRO · nested folders, versions and encrypted archives'),system:'drive',glyph:'DR'},
];
let apps=[],map=new Map(sys.map(p=>[p.repo,p])),win=new Map(),seq=0,active=null,positions=storage.read('positions',{}),geometries=storage.read('windows',{}),pins=storage.read('pins',['Calculator','To-Do','Weather-Pulse','Chat-Bot','Snake-Game','Chess']),launches=storage.read('launches',{}),profile=storage.read('profile',{name:'Mil1n'}),wallpaper=storage.read('wallpaper','aurora'),selectedLibrary=0,libraryRows=[],toastTimer,statsRendering=false;
const validWall=['aurora','violet','ember','mono','cosmic','alpine','neon','ocean','dunes','moon','grid','ink'];if(!validWall.includes(wallpaper))wallpaper='aurora';
document.body.dataset.wallpaper=wallpaper;
function toast(message){$('toast').textContent=T(message);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true},2300)}
function icon(p,small=false){
 const el=node('span',small?'mini-logo':'app-logo');if(p.logo&&/^(?:apps\/[a-z0-9-]+\/[A-Za-z0-9_./-]+|project-icons\/[a-z0-9-]+\.svg)$/.test(p.logo)&&!p.logo.includes('..')){let img=document.createElement('img');img.src='/'+p.logo;img.alt='';img.draggable=false;img.addEventListener('error',()=>el.replaceChildren(vectorIcon(p)),{once:true});el.append(img)}
 else el.append(vectorIcon(p));return el
}
const launchHref=p=>p.slug?(window.Mil1nAtlasStore?.launchPath(p.slug)||('/apps/'+encodeURIComponent(p.slug)+'/'+(p.slug==='vector'&&navigator.onLine?'?launch='+Date.now():''))):'https://github.com/Mil1n/'+encodeURIComponent(p.repo);
function validPos(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0}
function defaultIconPos(i){const {w,h}=viewport(),rows=Math.max(2,Math.floor((h-24)/98));return {x:18+Math.floor(i/rows)*102,y:16+(i%rows)*98}}
function snapPos(x,y){const {w,h}=viewport();return {x:clamps(18+Math.round((x-18)/102)*102,0,w-92),y:clamps(16+Math.round((y-16)/98)*98,0,h-92)}}
const groupOrder=[
 {id:'system',label:['Система','System'],category:'Система'},
 {id:'productivity',label:['Продуктивность','Productivity'],category:'Продуктивность'},
 {id:'ai',label:['AI и разработка','AI & development'],category:'AI и разработка'},
 {id:'media',label:['Медиа','Media'],category:'Медиа'},
 {id:'other',label:['Другие приложения','Other apps']},
 {id:'games',label:['Игры','Games'],category:'Игры'},
 {id:'tools',label:['Инструменты','Utilities'],category:'Инструменты'}
];
let desktopLayout='grouped';
const layoutMode=v=>v==='manual'?'manual':'grouped';
const categoryGroup=p=>groupOrder.find(g=>g.category===p.category)||groupOrder.find(g=>g.id==='other');
function groupShortcuts(items,makeIcon){
 const buckets=new Map(groupOrder.map(g=>[g.id,[]]));
 for(const p of items)buckets.get(categoryGroup(p).id).push(p);
 const columns=[['games','tools'],['productivity','ai','media','other'],['system']];
 return columns.map((ids,i)=>{
  const col=node('div','shortcut-column shortcut-column-'+i);
  for(const id of ids){const g=groupOrder.find(x=>x.id===id),rows=buckets.get(id);
   if(!rows.length)continue;
   const section=node('section','shortcut-group');section.dataset.category=id;
   const h=node('h2','shortcut-group-heading');h.append(node('span','',E(...g.label)),node('span','group-count',String(rows.length)));section.append(h);
   const grid=node('div','shortcut-group-grid');grid.append(...rows.sort((a,b)=>a.title.localeCompare(b.title,locale)).map(makeIcon));section.append(grid);col.append(section);
  }
  return col;
 }).filter(c=>c.children.length);
}
function applyIconPositions(){const {w,h}=viewport();const grouped=desktopLayout==='grouped';$('workspace').classList.toggle('grouped-desktop',grouped);$('workspace').classList.toggle('compact-workspace',compact());
 $('icons').classList.toggle('grouped-icons',grouped);
$('icons').classList.toggle('compact-icons',compact());$('widget-stack').classList.toggle('compact-widgets',compact());
 if(grouped)return; const items=[...$('icons').children];for(let i=0;i<items.length;i++){const e=items[i],repo=e.dataset.repo;let p=validPos(positions[repo])?positions[repo]:defaultIconPos(i);e.style.left=clamps(p.x,0,w-92)+'px';e.style.top=clamps(p.y,0,h-92)+'px'}
}
function desktopItems(){return [...apps.filter(p=>p.slug&&shortcutInstalled(p.repo)),...sys]}
function renderIcons(){const items=desktopItems();const makeIcon=p=>{
 const el=node('button','desktop-icon');el.type='button';el.dataset.repo=p.repo;el.setAttribute('aria-label',T('Открыть '+T(p.title)));el.title=desktopLayout==='manual'?T(T(p.title)+' · перетащи ярлык для изменения расположения'):T(p.title);el.append(icon(p),node('span','app-label',p.title));
 let dragged=false;el.addEventListener('click',e=>{if(dragged){e.preventDefault();dragged=false;return}open(p)});
 el.addEventListener('pointerdown',e=>{
  if(desktopLayout!=='manual'||compact()||e.button!==0||e.pointerType==='touch')return;
  dragged=false;const start={x:e.clientX,y:e.clientY},orig={x:el.offsetLeft,y:el.offsetTop};let moved=false;el.setPointerCapture(e.pointerId);
  const move=x=>{const dx=x.clientX-start.x,dy=x.clientY-start.y;if(!moved&&Math.hypot(dx,dy)>6){moved=true;dragged=true;el.classList.add('dragging')}if(moved){const {w,h}=viewport();el.style.left=clamps(orig.x+dx,0,w-92)+'px';el.style.top=clamps(orig.y+dy,0,h-92)+'px'}};
  const end=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);el.classList.remove('dragging');if(moved){const dest=snapPos(el.offsetLeft,el.offsetTop);const occupied=[...$('icons').children].find(x=>x!==el&&Math.abs(x.offsetLeft-dest.x)<45&&Math.abs(x.offsetTop-dest.y)<45);if(occupied)positions[occupied.dataset.repo]=snapPos(orig.x,orig.y);positions[p.repo]=dest;saveWorkspace();applyIconPositions();setTimeout(()=>{dragged=false},150)}};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 });
 el.addEventListener('contextmenu',e=>shortcutContext(e,p));
 return el
 };$('icons').replaceChildren(...(desktopLayout==='grouped'?groupShortcuts(items,makeIcon):items.map(makeIcon)));applyIconPositions()}
function button(text,label,cls='win-button'){const b=node('button',cls,text);b.type='button';b.setAttribute('aria-label',T(label));b.title=T(label);return b}
function togglePin(p){if(!p.slug)return;if(pins.includes(p.repo))pins=pins.filter(x=>x!==p.repo);else pins.push(p.repo);saveWorkspace();renderDock();if($('library').open)renderLibrary()}
function isBrowser(p){return Boolean(p.slug)}
function tally(){return Object.values(launches).reduce((a,b)=>a+(Number.isFinite(b)&&b>=0?b:0),0)}
function metrics(){$('metric-apps').textContent=apps.filter(x=>x.slug).length;$('metric-windows').textContent=win.size;$('metric-launches').textContent=tally()}
function dockItem(p){const state=win.get(p.repo);const b=button('',p.title,'dock-button'+(state?' running':'')+(state&&active===p.repo&&!state.minimized?' active':''));b.append(icon(p));b.addEventListener('click',()=>{if(state&&!state.minimized&&active===p.repo)minimize(state);else open(p)});return b}
function renderDock(){saveWorkspace();const pinned=pins.map(x=>map.get(x)).filter(x=>x?.slug);$('dock-pins').replaceChildren(...pinned.map(dockItem));const remaining=[...win.values()].map(s=>s.p).filter(x=>!pins.includes(x.repo));$('running-sep').hidden=!remaining.length;$('dock-running').replaceChildren(...remaining.map(dockItem));metrics();AtlasWorkspace.refresh();AtlasShell.refresh()}
function saveGeom(state){if(state.maximized)return;geometries[state.p.repo]={x:state.el.offsetLeft,y:state.el.offsetTop,w:state.el.offsetWidth,h:state.el.offsetHeight};saveWorkspace()}
function geometry(state,restore=null){const {w,h}=viewport(),old=restore||geometries[state.p.repo];let ww=clamps(old?.w||(state.p.slug?Math.min(1280,w-32):Math.min(960,w-80)),280,w-12),hh=clamps(old?.h||(state.p.slug?h-24:Math.min(680,h-50)),200,h-10);
 let x=clamps(old?.x??(w-ww)*.5+(win.size%4)*15,0,w-ww),y=clamps(old?.y??(h-hh)*.43+(win.size%4)*12,0,h-hh);
 Object.assign(state.el.style,{left:x+'px',top:y+'px',width:ww+'px',height:hh+'px'});}
const allowedScales=['auto',80,85,90,100];
function cleanScale(v){return allowedScales.includes(v)?v:'auto'}
function cleanScalePrefs(v){
 const o=v&&typeof v==='object'&&!Array.isArray(v)?v:{}, per=o.perApp&&typeof o.perApp==='object'&&!Array.isArray(o.perApp)?o.perApp:{};
 return {global:cleanScale(o.global),perApp:Object.fromEntries(Object.entries(per).filter(([k,v])=>safeName(k)&&[80,85,90,100].includes(v)).slice(0,100))}
}
const scalePrefs=()=>cleanScalePrefs(storage.read('app-scale-v1',{}));
const effectiveScale=p=>{const pref=scalePrefs();return pref.perApp[p.repo]??(pref.global==='auto'?(compact()?100:85):pref.global)};
function applyWindowScale(state){if(!state.iframe)return;const s=effectiveScale(state.p);state.body.style.setProperty('--app-scale',String(s/100));state.body.style.setProperty('--app-viewport-size',String(10000/s)+'%');if(state.scaleSelect)state.scaleSelect.value=String(scalePrefs().perApp[state.p.repo]??'auto');if(state.scaleLabel)state.scaleLabel.textContent=s+'%';if(state.scaleSelect)state.scaleSelect.title=E('Масштаб приложения: ','App zoom: ')+s+'%';state.el.dataset.appScale=String(s)}
function updateWindowScales(){for(const runtime of runtimeSpaces.values())for(const s of runtime.values())applyWindowScale(s)}
function setScale(value,repo){const p=scalePrefs(),v=cleanScale(value);if(repo){if(v==='auto')delete p.perApp[repo];else p.perApp[repo]=v}else p.global=v;storage.write('app-scale-v1',p);updateWindowScales()}
function scalePicker(label,value,onChange){
 const select=node('select','scale-picker');select.setAttribute('aria-label',label);select.title=label;
 for(const v of allowedScales){const option=node('option','',v==='auto'?E('Авто','Auto'):v+'%');option.value=String(v);select.append(option)}
 select.value=String(value);select.addEventListener('change',()=>onChange(select.value==='auto'?'auto':Number(select.value)));return select
}
function focus(state){if(state.spaceId!==currentSpaceId)return;state.minimized=false;state.el.classList.remove('minimized');active=state.p.repo;seq++;state.el.style.zIndex=String(seq);for(const s of win.values())s.el.classList.toggle('focused',s===state);renderDock()}
function minimize(state){state.minimized=true;state.el.classList.add('minimized');if(active===state.p.repo)active=null;const top=[...win.values()].filter(s=>!s.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(top)focus(top);else renderDock()}
function maximize(state){if(compact())return;if(state.maximized){state.maximized=false;state.el.classList.remove('maximized');geometry(state,state.restore)}else{saveGeom(state);state.restore=geometries[state.p.repo];state.maximized=true;state.el.classList.add('maximized')}focus(state)}
function close(state){if(state.driveCanClose&&!state.driveCanClose())return;state.disposeDrive?.();state.disposeEmbedded?.();if(!state.maximized)saveGeom(state);state.el.remove();win.delete(state.p.repo);if(active===state.p.repo)active=null;const top=[...win.values()].filter(s=>!s.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(top)focus(top);else renderDock()}
function dragWindow(state,handle,resize=false){handle.addEventListener('pointerdown',e=>{
 if(e.button!==0||state.maximized||e.target.closest('.window-controls')||compact())return;
 focus(state);e.preventDefault();handle.setPointerCapture(e.pointerId);const s={x:e.clientX,y:e.clientY,left:state.el.offsetLeft,top:state.el.offsetTop,w:state.el.offsetWidth,h:state.el.offsetHeight};
 state.el.classList.add(resize?'resizing':'dragging');const move=m=>{const v=viewport(),dx=m.clientX-s.x,dy=m.clientY-s.y;if(resize){state.el.style.width=clamps(s.w+dx,280,v.w-s.left)+'px';state.el.style.height=clamps(s.h+dy,200,v.h-s.top)+'px'}else{state.el.style.left=clamps(s.left+dx,0,v.w-s.w)+'px';state.el.style.top=clamps(s.top+dy,0,v.h-s.h)+'px'}};
 const end=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);state.el.classList.remove('dragging','resizing');saveGeom(state)};
 handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end)
})}
// A browser may dispatch iframe "load" even for an opaque network-error page.
 // Only a known failed *initial* load is eligible for one automatic retry.
function setupEmbedded(state){
 const {body,p}=state;
 body.classList.add('embedded-body');
 const overlay=node('div','app-load-state');overlay.setAttribute('role','status');overlay.setAttribute('aria-live','polite');
 const card=node('div','app-load-card'),mark=node('span','app-load-mark','↻'),heading=node('strong','app-load-heading'),detail=node('p','app-load-detail');
 mark.setAttribute('aria-hidden','true');
 const actions=node('div','app-load-actions');
 const retry=button(E('Повторить','Retry'),E('Повторить загрузку только этого окна','Retry only this window'),'btn-primary');
 const external=button(E('В новой вкладке ↗','New tab ↗'),E('Открыть в отдельной вкладке','Open in a separate tab'),'btn-secondary');
 external.addEventListener('click',()=>window.open(launchHref(p),'_blank','noopener,noreferrer'));
 actions.append(retry,external);card.append(mark,heading,detail,actions);overlay.append(card);body.append(overlay);
 let phase='loading',attempt=null,watchdog=0,retryTimer=0,observer=null,everReady=false,autoRetries=0,disposed=false,knownFailure=false;
 function connected(){return !disposed&&state.el.isConnected}
 function cancelChecks(){clearTimeout(watchdog);clearTimeout(retryTimer);observer?.disconnect();observer=null}
 function show(next){
  phase=next;state.el.dataset.loadState=next;overlay.hidden=next==='ready';
  if(next==='ready')return;
  overlay.classList.toggle('app-load-soft',next==='slow'||next==='unavailable');
  retry.hidden=next==='loading';external.hidden=next==='loading';
  const offline=!navigator.onLine;
  if(next==='loading'){
   mark.textContent='↻';heading.textContent=E('Загружаем приложение…','Loading app…');
   detail.textContent=offline?E('Нет сети. Проверяем локальную копию.','Offline. Checking the local copy.'):E('Другие окна продолжают работать.','Other windows keep running.');
  }else if(next==='slow'){
   mark.textContent='◷';heading.textContent=E('Приложение загружается дольше обычного','App is taking longer than usual');
   detail.textContent=E('Можно подождать. Повторный запуск затронет только это окно.','You can wait. Retrying affects only this window.');
  }else{
   mark.textContent='!';heading.textContent=offline?E('Нет подключения к интернету','No internet connection'):E('Не удалось открыть приложение','Unable to open app');
   detail.textContent=knownFailure&&!everReady&&autoRetries===0?E('Повторим первую загрузку один раз при восстановлении сети.','We will retry the first load once when the connection returns.'):E('Нажми «Повторить» или открой приложение в отдельной вкладке. Остальные окна не изменятся.','Select Retry or open the app in a separate tab. Other windows stay unchanged.');
  }
 }
 function maybeRetry(){
  if(!connected()||everReady||!knownFailure||phase!=='failed'||autoRetries>=1||!navigator.onLine||retryTimer)return;
  retryTimer=setTimeout(()=>{retryTimer=0;if(!connected()||everReady||!knownFailure||phase!=='failed'||!navigator.onLine)return;autoRetries++;start()},350);
 }
 function failure(confirmed){
  if(confirmed&&attempt&&!attempt.healthCounted){attempt.healthCounted=true;healthBump('resourceError')}
  cancelChecks();knownFailure=confirmed&&!everReady;show(knownFailure?'failed':'unavailable');maybeRetry();
 }
 function ready(frame){
  cancelChecks();everReady=true;knownFailure=false;show('ready');
  try{frame.contentWindow.addEventListener('pointerdown',()=>{if(active!==p.repo)focus(state)});frame.contentWindow.addEventListener('keydown',e=>{if(!shell4Typing(e)&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'){e.preventDefault();ecoPalette()}})}catch{}
 }
 function inspect(frame,started){
  if(!connected()||attempt!==started)return;
  let doc,href;
  try{doc=frame.contentDocument;href=doc?.location?.href}catch{}
  if(!doc||!href){
   // Opaque origin can also mean a legitimate cross-origin redirect. Do not
   // reload such a document automatically unless the attempted load lost network.
   failure(started.offlineSeen||!navigator.onLine);return;
  }
  if(href==='about:blank')return;
  // Read only browser navigation metadata, not app data. A real HTTP error
  // is a known failed load; app-specific offline fallback is also recognizable.
  let responseStatus=0;
  try{responseStatus=doc.defaultView.performance.getEntriesByType('navigation')[0]?.responseStatus||0}catch{}
  if(responseStatus>=400||(p.slug==='echo-arena'&&!doc.getElementById('root')&&doc.body?.textContent?.trim()==='Откройте игру один раз с сетью.')){failure(true);return}
  // Echo's shell is an empty React root until its module actually mounts.
  // Never infer failure from an empty root alone: asynchronous rendering is valid.
  if(p.slug==='echo-arena'&&doc.getElementById('root')&&!doc.getElementById('root').hasChildNodes()){
   observer?.disconnect();
   observer=new MutationObserver(()=>{if(attempt===started&&connected()&&doc.getElementById('root')?.hasChildNodes())ready(frame)});
   observer.observe(doc.getElementById('root'),{childList:true});
   return;
  }
  ready(frame);
 }
 function start(){
  cancelChecks();knownFailure=false;
  const frame=document.createElement('iframe');frame.title=p.title;frame.referrerPolicy='same-origin';if(p.slug==='slides')frame.allowFullscreen=true;
  const started={offlineSeen:!navigator.onLine};attempt=started;
  frame.addEventListener('load',()=>inspect(frame,started));
  frame.addEventListener('error',()=>{if(attempt===started&&connected())failure(true)});
  // Replace only this particular frame, never the desktop or other apps.
  const old=state.iframe;state.iframe=frame;frame.src=launchHref(p);
  if(old)old.replaceWith(frame);else body.prepend(frame);
  applyWindowScale(state);show('loading');
  watchdog=setTimeout(()=>{
   if(attempt!==started||!connected()||phase!=='loading')return;
   // Some Chromium builds emit neither error nor load after an offline navigation.
   // Confirm only a never-ready blank/opaque frame after the timeout, never a
   // mounted cached app. A completed load can still recover on its own.
   let hasDocument=false,emptyEcho=false;
   try{const doc=frame.contentDocument,href=doc?.location?.href;hasDocument=!!href&&href!=='about:blank';const root=doc?.getElementById('root');emptyEcho=p.slug==='echo-arena'&&!!root&&!root.hasChildNodes()}catch{}
   if((!hasDocument||emptyEcho)&&started.offlineSeen&&!navigator.onLine){
    // A cached HTML shell with no mounted app may be missing its JS while offline.
    // Preserve the mount observer so a late cached mount can still signal ready.
    knownFailure=!everReady;show(knownFailure?'failed':'unavailable');maybeRetry();return
   }
   if(!hasDocument&&autoRetries>0){failure(false);return}
   show('slow')
  },10000);
 }
 function manual(){
  if((everReady||!knownFailure)&&phase!=='failed'&&!confirm(E('Перезагрузить только это приложение? Несохранённые данные в нём могут потеряться.','Reload only this app? Unsaved changes in this window may be lost.')))return;
  start();
 }
 retry.addEventListener('click',manual);
 state.reloadEmbedded=manual;
 state.embeddedNetwork=()=>{if(!connected())return;if(attempt&&!navigator.onLine)attempt.offlineSeen=true;if(phase==='failed'||phase==='unavailable'||phase==='loading')show(phase);maybeRetry()};
 state.disposeEmbedded=()=>{disposed=true;cancelChecks()};
 start();
}
function open(p){
 if(!p)return;if($('library').open)$('library').close();if(p.system==='search'){ecoPalette();return;}
 if(!p.slug&&!p.system){window.open(launchHref(p),'_blank','noopener,noreferrer');return}
 if(win.has(p.repo)){focus(win.get(p.repo));if(p.system==='games')fillGameCenter(win.get(p.repo));return}
 if(adoptWindow(p))return;
 if(win.size>=7||totalWindowCount()>=12){toast('Достигнут лимит окон. Закрой одно из открытых приложений.');return}
 if(p.slug&&!restoringWorkspace){launches[p.repo]=(Number(launches[p.repo])||0)+1;storage.write('launches',launches)}
 const el=node('section','app-window');el.dataset.repo=p.repo;el.setAttribute('aria-label',T('Окно '+T(p.title)));const title=node('div','window-titlebar');title.append(icon(p,true),node('span','window-title',p.title));const controls=node('div','window-controls');
 const state={p,el,spaceId:currentSpaceId,minimized:false,maximized:false,restore:null};
 if(p.slug){const scale=node('label','window-scale-control');const label=node('span','window-scale-value');label.setAttribute('aria-hidden','true');const select=scalePicker(E('Масштаб приложения','App zoom'),scalePrefs().perApp[p.repo]??'auto',v=>setScale(v,p.repo));scale.append(label,select);state.scaleSelect=select;state.scaleLabel=label;controls.append(scale);const ext=button('↗','Открыть в отдельной вкладке');ext.addEventListener('click',()=>window.open(launchHref(p),'_blank','noopener,noreferrer'));const reload=button('↻',E('Перезагрузить это приложение','Reload this app'),'win-button reload-app');reload.addEventListener('click',()=>state.reloadEmbedded?.());controls.append(reload,ext)}
 const snap=button('◫',E('Прикрепить к половине рабочего стола','Tile to half desktop'),'win-button snap-control');snap.addEventListener('click',()=>shell4Snap(state,state.el.offsetLeft<viewport().w/4?'right':'left'));controls.append(snap);
 const min=button('−','Свернуть');const max=button('□','Развернуть или восстановить','win-button max-control');const cls=button('×','Закрыть окно','win-button close');min.addEventListener('click',()=>minimize(state));max.addEventListener('click',()=>maximize(state));cls.addEventListener('click',()=>close(state));controls.append(min,max,cls);title.append(controls);el.append(title);
 const body=node('div','window-body');state.body=body;
 if(!p.slug){let panel=node('div','system-panel');body.append(panel);state.panel=panel}
 const res=node('div','resize-handle');res.setAttribute('aria-hidden','true');el.append(body,res);$('windows').append(el);
 win.set(p.repo,state);geometry(state);dragWindow(state,title);dragWindow(state,res,true);title.addEventListener('dblclick',e=>{if(!e.target.closest('.window-controls'))maximize(state)});el.addEventListener('pointerdown',()=>{if(active!==p.repo)focus(state)},true);focus(state);
 if(p.slug)setupEmbedded(state);else if(p.system)renderSystem(state)
}
function renderLibrary(){const q=$('library-search').value.toLowerCase().trim();const entries=[...sys,...apps].filter(p=>!q||[p.title,p.repo,p.category,p.description,T(p.title),T(p.category),T(p.description)].some(s=>String(s||'').toLowerCase().includes(q)));if(q){const exact=p=>[p.title,T(p.title),p.repo].some(x=>String(x).toLowerCase()===q);entries.sort((a,b)=>Number(exact(b))-Number(exact(a)))}libraryRows=entries;selectedLibrary=clamps(selectedLibrary,0,entries.length-1);
 $('library-list').replaceChildren(...entries.map((p,i)=>{
 const r=node('div','library-card'+(i===selectedLibrary?' selected':''));const b=node('button','library-open');b.type='button';b.setAttribute('aria-label','Запустить '+p.title);
 const text=node('span','');text.append(node('b','',p.title),node('small','',p.system?'Системное окно':p.slug?p.category+' · В браузере':p.category+' · GitHub'));b.append(icon(p),text);b.addEventListener('click',()=>open(p));r.append(b);
 if(p.slug){let pin=button(pins.includes(p.repo)?'★':'☆','Закрепить '+p.title,'pin-button');pin.setAttribute('aria-pressed',String(pins.includes(p.repo)));pin.addEventListener('click',()=>togglePin(p));r.append(pin)}
 return r}));if(!entries.length)$('library-list').append(node('p','muted','Ничего не найдено'))}
function showLibrary(){if($('library').open){$('library').close();return}selectedLibrary=0;$('library-search').value='';$('library').showModal();$('app-menu').setAttribute('aria-expanded','true');renderLibrary();$('library-search').focus()}
$('library').addEventListener('close',()=>$('app-menu').setAttribute('aria-expanded','false'));$('library-search').addEventListener('input',()=>{selectedLibrary=0;renderLibrary()});
$('library-search').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();open(libraryRows[selectedLibrary])}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();selectedLibrary=clamps(selectedLibrary+(e.key==='ArrowDown'?1:-1),0,libraryRows.length-1);renderLibrary();$('library-list').querySelector('.selected')?.scrollIntoView({block:'nearest'})}});
for(const id of ['start','app-menu','widget-open'])$(id).addEventListener('click',showLibrary);$('close-library').addEventListener('click',()=>$('library').close());
for(const [id,r] of [['menu-game','@games'],['dock-game','@games'],['widget-game','@games'],['menu-settings','@settings'],['dock-settings','@settings'],['profile-button','@id'],['widget-office','@office']])$(id).addEventListener('click',()=>open(map.get(r)));
shell4Boot();
function profileBadge(){const name=typeof profile.name==='string'?profile.name.trim():'Mil1n';$('profile-button').textContent=(name.slice(0,1)||'M').toUpperCase()}
function panelHeading(p,title,description){p.replaceChildren(node('h2','panel-title',title),node('p','panel-sub',description))}
function block(parent,title,description){let c=node('section','panel-card');c.append(node('h3','',title),node('p','',description));parent.append(c);return c}
function renderSystem(state){const parent=state.panel;const kind=state.p.system;
 if(kind==='atlas-home'){AtlasShell.render(state);return}
 if(kind==='workspace-studio'){AtlasWorkspace.render(state);return}
 if(kind==='projects'){AtlasProjects.render(state);return}
 if(kind==='automation'){AtlasAutomation.render(state);return}
 if(kind==='security'){AtlasSecurity.render(state);return}
 if(kind==='studio'){showStudio(state);return}
 if(kind==='widgets'){showWidgets(state);NexusWidgets.renderPanel(state.panel);return}
 if(kind==='search'){ecoPalette();return}
 if(kind==='assistant'){showAssistant(state);return}
 if(kind==='workflow'){showWorkflow(state);return}
 if(kind==='progress'){showProgress(state);return}
 if(kind==='transfer'){showTransfer(state);return}
 if(kind==='backup'){showBackup(state);return}
 if(kind==='recovery'){NexusRecovery.render(state);return}
 if(kind==='performance'){renderNexusPerformance(state);return}
 if(kind==='offline'){showOffline(state);return}
 if(kind==='games'){fillGameCenter(state);return}
 if(kind==='store'){showStore(state);return}
 if(kind==='notice'){showNotifications(state);return}
 if(kind==='tasks'){renderTaskManager(state);return}
 if(kind==='drive'){showDrive(state);return}
 if(kind==='settings'){
  panelHeading(parent,'Настройки рабочего стола','Обои, ярлыки и параметры сохраняются только в текущем браузере.');
  appearancePanel(parent,state);AtlasShell.renderSettings(parent);
  const layout=block(parent,E('Порядок ярлыков','Shortcut layout'),E('Группы собирают игры слева сверху, инструменты под ними; система и другие приложения отдельно, виджеты справа. Ручная раскладка хранится независимо.','Groups place games in the upper left, utilities below, system and other apps separately, and widgets on the right. Manual positions are kept independently.'));
  const arrangement=node('div','plus-actions');
  for(const [mode,label] of [['grouped',E('По категориям','Grouped')],['manual',E('Ручной режим','Manual')]]){
   const b=button(label,label,'btn-secondary');b.setAttribute('aria-pressed',String(desktopLayout===mode));b.onclick=()=>{desktopLayout=mode;saveWorkspace();renderIcons();renderSystem(state)};arrangement.append(b)
  }
  const reset=button(E('Сброс ручных позиций','Reset manual positions'),E('Сбросить только ручное расположение ярлыков','Reset only manual shortcut positions'),'btn-secondary');
  reset.addEventListener('click',()=>{if(!confirm(E('Сбросить только ручные позиции ярлыков текущего пространства?','Reset only the manual shortcut positions in this workspace?')))return;positions={};saveWorkspace();renderIcons();toast(E('Ручные позиции сброшены','Manual positions reset'))});arrangement.append(reset);layout.append(arrangement);
  const zoom=block(parent,E('Масштаб приложений','App zoom'),E('Авто: 85% на компьютере, 100% на маленьком экране. Масштаб отдельного приложения можно изменить в заголовке окна.','Auto: 85% on desktop, 100% on smaller screens. Individual overrides are available in each app titlebar.'));
  zoom.append(scalePicker(E('Общий масштаб приложений','Global app zoom'),scalePrefs().global,v=>setScale(v)));
  const pinned=block(parent,'Dock','Закрепляй и открепляй приложения звёздочкой в библиотеке.');const library=button('Открыть библиотеку','Открыть библиотеку приложений','btn-secondary');library.addEventListener('click',showLibrary);pinned.append(library);
 }else if(kind==='id'){
  panelHeading(parent,'MIL1N ID','Профиль рабочего стола. Сейчас доступен локальный режим; серверная синхронизация не настроена.');
  const c=block(parent,'Локальное имя','Это имя сохраняется на этом устройстве. Пароль не нужен и не запрашивается.');const form=node('form','profile-form');const input=document.createElement('input');input.type='text';input.maxLength=32;input.required=true;input.placeholder=T('Имя профиля');input.setAttribute('aria-label',T('Имя профиля'));input.value=profile.name||'Mil1n';const submit=node('button','btn-primary','Сохранить');submit.type='submit';form.append(input,submit);form.addEventListener('submit',e=>{e.preventDefault();profile={name:input.value.trim().slice(0,32)||'Mil1n'};storage.write('profile',profile);profileBadge();toast('Локальный профиль сохранён')});c.append(form);
  const account=block(parent,'Синхронизация между устройствами','Для общего аккаунта потребуется защищённый сервер с аутентификацией. Локальные данные не отправляются на сервер.');account.append(node('span','panel-status','Сервер не подключён'),ecoButton(E('Зашифрованный перенос','Encrypted transfer'),()=>open(map.get('@transfer'))));
 }else if(kind==='office'){
  panelHeading(parent,'AI Office','Будущая личная панель MIL1N. Фактических данных Raspberry Pi сейчас нет.');
  const status=block(parent,'Подключение','Панель не имеет доступа к Raspberry Pi. Никаких команд и запросов на личный сервер из публичного сайта не отправляется.');status.append(node('span','panel-status','Ожидает защищённого подключения'));
  block(parent,'Что будет после подключения','Статус сервера, CPU, оперативная память, SSD и состояние агентов. Доступ только после аутентификации. Управление сервисами будет отделено от просмотра показателей.');
  block(parent,'Публичная часть портала','GitHub Pages остаётся статическим публичным сайтом. Секреты, приватные проекты и данные агентов не должны храниться в репозитории портала.');
 }}
async function fillGameCenter(state){if(statsRendering||!state?.panel||!win.has('@games'))return;statsRendering=true;try{
 const data=await window.Mil1nGames.collect();if(!win.has('@games')||state!==win.get('@games'))return;
 window.Mil1nNexusGames.render(state.panel,{data,apps,launches,open,translate:E,icon});
 }finally{statsRendering=false}}
window.addEventListener('storage',()=>{if(win.has('@games')&&!win.get('@games').minimized)fillGameCenter(win.get('@games'))});setInterval(()=>{const s=win.get('@games');if(s&&!s.minimized&&active==='@games')fillGameCenter(s)},5000);
function startClock(){const date=new Date();$('clock').textContent=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit'}).format(date);$('clock').dateTime=date.toISOString();$('clock').title=new Intl.DateTimeFormat(locale,{dateStyle:'full',timeStyle:'short'}).format(date)}
setInterval(startClock,1000);startClock();
function networkStatus(){const off=!navigator.onLine;$('sys-status').classList.toggle('offline',off);$('status-text').textContent=T(off?'Офлайн':'Онлайн');$('status-dot').style.background=off?'#e5b95f':'';const widget=document.querySelector('.online-chip');if(widget)widget.replaceChildren(node('i',''),document.createTextNode(off?' OFFLINE':' ONLINE'))}
function embeddedNetworkStatus(){networkStatus();for(const space of runtimeSpaces.values())for(const state of space.values())state.embeddedNetwork?.()}
window.addEventListener('online',embeddedNetworkStatus);window.addEventListener('offline',embeddedNetworkStatus);networkStatus();
window.addEventListener('resize',()=>{applyIconPositions();updateWindowScales();for(const state of win.values())if(!state.maximized&&!compact()&&!state.minimized)geometry(state)});
profileBadge();
(async()=>{try{const r=await fetch('/projects.json');if(!r.ok)throw Error('catalog unavailable');const list=await r.json();apps=list.filter(p=>safeName(p.repo)&&typeof p.title==='string'&&(!p.slug||safeSlug(p.slug)));for(const p of apps)map.set(p.repo,p);
 AtlasWorkspace.init({spaceId:()=>currentSpaceId,viewport,live:()=>win,active:()=>active,catalog:()=>[...map.values()],locate:repo=>[...runtimeSpaces.values()].map(m=>m.get(repo)).find(Boolean),open:repo=>open(map.get(repo)),focus,minimize,saveGeom,toast,translate:E,total:totalWindowCount});
 AtlasShell.init();
 AtlasAutomation.init({apps:()=>apps,workspaces:()=>workspaceList,isReady:()=>workspacesReady&&noticeInit,
  openApp:id=>{const p=map.get(id);if(!p)return false;open(p);return win.has(id)&&!win.get(id).minimized},
  focusSpace:id=>{if(!runtimeSpaces.has(id)&&workspaceList.find(x=>x.id===id)?.sessions?.length)return false;switchSpace(id);return currentSpaceId===id},
  notify:(id,title,detail)=>{if(!noticeInit)return false;const latest=storage.read('notices-v1',[]);if(Array.isArray(latest))notices=latest.filter(n=>n&&typeof n.id==='string'&&typeof n.title==='string'&&typeof n.detail==='string'&&typeof n.source==='string'&&Number.isFinite(n.at)).slice(0,60).filter(n=>!dismissedNotices.has(n.id));const ok=addNotice(id,title,detail,'@automation');updateNoticeBadge();win.get('@notice')?.refreshNotices?.();return ok},
  translate:E,locale:()=>locale});
 NexusWidgets.init({spaceId:()=>currentSpaceId,translate:E,locale:()=>locale,open:repo=>{if(map.has(repo))open(map.get(repo))},toast,gameLaunches:()=>apps.filter(p=>p.category==='Игры').reduce((n,p)=>n+(Number(launches[p.repo])||0),0)});bootSpaces();NexusWidgets.refresh();renderIcons();renderDock();for(const [id,repo] of [['dock-game','@games'],['dock-store','@store'],['dock-settings','@settings']])$(id).replaceChildren(icon(map.get(repo)));initNotifications();initPlus();ecoBoot();AtlasShell.onBoot();NexusRecovery.autoCheckpoint()}catch(e){toast('Не удалось загрузить каталог. Попробуй обновить страницу.');renderIcons();renderDock()}})();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{}));

// Narrow bridge for the two trusted native workflow tools. The frame identity
// is derived from the running window (never from message-supplied identity).
import('/app-sdk/bridge.mjs').then(({installBridge})=>installBridge({
 senderFor(source){
  for(const id of ['MIL1N-Flow','MIL1N-Command-Center']){
   const s=win.get(id);
   if(s?.iframe?.contentWindow===source&&s.el?.isConnected&&!s.minimized&&s.spaceId===currentSpaceId&&s.el.dataset.loadState==='ready'){
    try{return {id,path:s.iframe.contentWindow.location.pathname}}catch{return null}
   }
  }
  return null
 },authorize:sender=>AtlasSecurity.allows(sender.id,'launch'),targetFor:id=>map.get(id),openTarget:p=>{open(p);return win.has(p.repo)&&!win.get(p.repo).minimized}
})).catch(()=>{});

// Current session, aggregate diagnostics only. No raw errors, URLs, stack traces,
// user data or persistence. Only the known Health Center frame can ask for counts.
const healthCounts={windowError:0,unhandledRejection:0,resourceError:0};
function healthBump(key){healthCounts[key]=Math.min(999999,healthCounts[key]+1)}
window.addEventListener('error',event=>healthBump(event.target===window?'windowError':'resourceError'),true);
window.addEventListener('unhandledrejection',()=>healthBump('unhandledRejection'));
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||!event.source||event.data?.type!=='mil1n-health-errors-request-v1'||Object.keys(event.data).length!==1)return;
 const s=win.get('MIL1N-Health-Center');
 if(!s?.el?.isConnected||s.spaceId!==currentSpaceId||s.minimized||s.iframe?.contentWindow!==event.source)return;
 try{
  const path=s.iframe.contentWindow.location.pathname;
  if(path!=='/apps/health-center/'&&path!=='/apps/health-center/index.html')return;
  event.source.postMessage({type:'mil1n-health-errors-v1',counts:{...healthCounts}},location.origin);
 }catch{}
});

// NEXUS file capability: two reviewed native apps, exact live frame and route.
import('/app-sdk/drive-bridge.mjs').then(({installDriveBridge})=>installDriveBridge({
 senderFor(source){for(const id of ['MIL1N-Documents','MIL1N-PDF-Studio']){const s=win.get(id);if(s?.iframe?.contentWindow===source&&s.el?.isConnected&&!s.minimized&&s.spaceId===currentSpaceId&&s.el.dataset.loadState==='ready'){try{return {id,path:s.iframe.contentWindow.location.pathname}}catch{return null}}}return null},
 authorize:sender=>AtlasSecurity.allows(sender.id,'drive'),driveFor:()=>window.Mil1nDriveV2
})).catch(()=>{});
