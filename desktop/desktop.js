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
 {repo:'@assistant',title:E('Помощник','Assistant'),category:'Система',description:E('Локальные команды с подтверждением','Confirmed local commands'),system:'assistant',glyph:'AI'},
 {repo:'@workflow',title:E('Сценарии','Workflows'),category:'Система',description:E('Рабочие сессии и помощник','Focus sessions and local assistant'),system:'workflow',glyph:'▶'},
 {repo:'@progress',title:E('Мой прогресс','My progress'),category:'Система',description:E('Общие достижения и фокус','Ecosystem achievements and focus'),system:'progress',glyph:'★'},
 {repo:'@transfer',title:E('Защищённый перенос','Encrypted transfer'),category:'Система',description:E('Зашифрованные резервные копии','Encrypted backups'),system:'transfer',glyph:'⇄'},
 {repo:'@studio',title:'MIL1N Studio',category:'Система',description:'Редактор кода, Markdown и JSON',system:'studio',glyph:'</>'},
 {repo:'@widgets',title:'Виджеты',category:'Система',description:'Календарь, задачи и статистика проектов',system:'widgets',glyph:'◷'},
 {repo:'@search',title:'Поиск',category:'Система',description:'Глобальный локальный поиск',system:'search',glyph:'⌕'},
 {repo:'@backup',title:'Резервные копии',category:'Система',description:'Перенос настроек и поддерживаемых данных',system:'backup',glyph:'⇅'},
 {repo:'@offline',title:'Офлайн-режим',category:'Система',description:'Подготовка приложений к работе без сети',system:'offline',glyph:'◉'},
 {repo:'@games',title:'Game Center',category:'Система',description:'Достижения и локальная игровая статистика',system:'games',glyph:'◆'},
 {repo:'@settings',title:'Настройки',category:'Система',description:'Обои и порядок ярлыков',system:'settings',glyph:'⚙'},
 {repo:'@id',title:'MIL1N ID',category:'Система',description:'Локальный профиль',system:'id',glyph:'ID'},
 {repo:'@office',title:'AI Office',category:'Система',description:'Защищённое подключение Raspberry Pi',system:'office',glyph:'AI'},
 {repo:'@store',title:'MIL1N Store',category:'Система',description:'Установка ярлыков и версии приложений',system:'store',glyph:'▦'},
 {repo:'@notice',title:'Уведомления',category:'Система',description:'Задачи, таймеры и обновления',system:'notice',glyph:'●'},
 {repo:'@drive',title:'MIL1N Drive',category:'Система',description:'Локальные файлы и папки · текстовый редактор',system:'drive',glyph:'DR'},
];
let apps=[],map=new Map(sys.map(p=>[p.repo,p])),win=new Map(),seq=0,active=null,positions=storage.read('positions',{}),geometries=storage.read('windows',{}),pins=storage.read('pins',['Calculator','To-Do','Weather-Pulse','Chat-Bot','Snake-Game','Chess']),launches=storage.read('launches',{}),profile=storage.read('profile',{name:'Mil1n'}),wallpaper=storage.read('wallpaper','aurora'),selectedLibrary=0,libraryRows=[],toastTimer,statsRendering=false;
const validWall=['aurora','violet','ember','mono'];if(!validWall.includes(wallpaper))wallpaper='aurora';
document.body.dataset.wallpaper=wallpaper;
function toast(message){$('toast').textContent=T(message);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true},2300)}
function icon(p,small=false){
 const el=node('span',small?'mini-logo':'app-logo');if(p.logo&&/^(?:apps\/[a-z0-9-]+\/[A-Za-z0-9_./-]+|project-icons\/[a-z0-9-]+\.svg)$/.test(p.logo)&&!p.logo.includes('..')){let img=document.createElement('img');img.src='/'+p.logo;img.alt='';img.draggable=false;img.addEventListener('error',()=>el.replaceChildren(vectorIcon(p)),{once:true});el.append(img)}
 else el.append(vectorIcon(p));return el
}
const launchHref=p=>p.slug?'/apps/'+encodeURIComponent(p.slug)+'/':'https://github.com/Mil1n/'+encodeURIComponent(p.repo);
function validPos(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0}
function defaultIconPos(i){const {w,h}=viewport(),rows=Math.max(2,Math.floor((h-24)/98));return {x:18+Math.floor(i/rows)*102,y:16+(i%rows)*98}}
function snapPos(x,y){const {w,h}=viewport();return {x:clamps(18+Math.round((x-18)/102)*102,0,w-92),y:clamps(16+Math.round((y-16)/98)*98,0,h-92)}}
function applyIconPositions(){const {w,h}=viewport();$('icons').classList.toggle('compact-icons',compact());$('widget-stack').classList.toggle('compact-widgets',compact());
 const items=[...$('icons').children];for(let i=0;i<items.length;i++){const e=items[i],repo=e.dataset.repo;let p=validPos(positions[repo])?positions[repo]:defaultIconPos(i);e.style.left=clamps(p.x,0,w-92)+'px';e.style.top=clamps(p.y,0,h-92)+'px'}
}
function desktopItems(){return [...apps.filter(p=>p.slug&&shortcutInstalled(p.repo)),...sys]}
function renderIcons(){const items=desktopItems();$('icons').replaceChildren(...items.map(p=>{
 const el=node('button','desktop-icon');el.type='button';el.dataset.repo=p.repo;el.setAttribute('aria-label',T('Открыть '+T(p.title)));el.title=T(T(p.title)+' · перетащи ярлык для изменения расположения');el.append(icon(p),node('span','app-label',p.title));
 let dragged=false;el.addEventListener('click',e=>{if(dragged){e.preventDefault();dragged=false;return}open(p)});
 el.addEventListener('pointerdown',e=>{
  if(compact()||e.button!==0||e.pointerType==='touch')return;
  dragged=false;const start={x:e.clientX,y:e.clientY},orig={x:el.offsetLeft,y:el.offsetTop};let moved=false;el.setPointerCapture(e.pointerId);
  const move=x=>{const dx=x.clientX-start.x,dy=x.clientY-start.y;if(!moved&&Math.hypot(dx,dy)>6){moved=true;dragged=true;el.classList.add('dragging')}if(moved){const {w,h}=viewport();el.style.left=clamps(orig.x+dx,0,w-92)+'px';el.style.top=clamps(orig.y+dy,0,h-92)+'px'}};
  const end=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);el.classList.remove('dragging');if(moved){const dest=snapPos(el.offsetLeft,el.offsetTop);const occupied=[...$('icons').children].find(x=>x!==el&&Math.abs(x.offsetLeft-dest.x)<45&&Math.abs(x.offsetTop-dest.y)<45);if(occupied)positions[occupied.dataset.repo]=snapPos(orig.x,orig.y);positions[p.repo]=dest;saveWorkspace();applyIconPositions();setTimeout(()=>{dragged=false},150)}};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)
 });
 el.addEventListener('contextmenu',e=>shortcutContext(e,p));
 return el
 }));applyIconPositions()}
function button(text,label,cls='win-button'){const b=node('button',cls,text);b.type='button';b.setAttribute('aria-label',T(label));b.title=T(label);return b}
function togglePin(p){if(!p.slug)return;if(pins.includes(p.repo))pins=pins.filter(x=>x!==p.repo);else pins.push(p.repo);saveWorkspace();renderDock();if($('library').open)renderLibrary()}
function isBrowser(p){return Boolean(p.slug)}
function tally(){return Object.values(launches).reduce((a,b)=>a+(Number.isFinite(b)&&b>=0?b:0),0)}
function metrics(){$('metric-apps').textContent=apps.filter(x=>x.slug).length;$('metric-windows').textContent=win.size;$('metric-launches').textContent=tally()}
function dockItem(p){const state=win.get(p.repo);const b=button('',p.title,'dock-button'+(state?' running':'')+(state&&active===p.repo&&!state.minimized?' active':''));b.append(icon(p));b.addEventListener('click',()=>{if(state&&!state.minimized&&active===p.repo)minimize(state);else open(p)});return b}
function renderDock(){saveWorkspace();const pinned=pins.map(x=>map.get(x)).filter(x=>x?.slug);$('dock-pins').replaceChildren(...pinned.map(dockItem));const remaining=[...win.values()].map(s=>s.p).filter(x=>!pins.includes(x.repo));$('running-sep').hidden=!remaining.length;$('dock-running').replaceChildren(...remaining.map(dockItem));metrics()}
function saveGeom(state){if(state.maximized)return;geometries[state.p.repo]={x:state.el.offsetLeft,y:state.el.offsetTop,w:state.el.offsetWidth,h:state.el.offsetHeight};saveWorkspace()}
function geometry(state,restore=null){const {w,h}=viewport(),old=restore||geometries[state.p.repo];let ww=clamps(old?.w||Math.min(960,w-80),280,w-12),hh=clamps(old?.h||Math.min(680,h-50),200,h-10);
 let x=clamps(old?.x??(w-ww)*.5+(win.size%4)*15,0,w-ww),y=clamps(old?.y??(h-hh)*.43+(win.size%4)*12,0,h-hh);
 Object.assign(state.el.style,{left:x+'px',top:y+'px',width:ww+'px',height:hh+'px'});}
function focus(state){if(state.spaceId!==currentSpaceId)return;state.minimized=false;state.el.classList.remove('minimized');active=state.p.repo;seq++;state.el.style.zIndex=String(seq);for(const s of win.values())s.el.classList.toggle('focused',s===state);renderDock()}
function minimize(state){state.minimized=true;state.el.classList.add('minimized');if(active===state.p.repo)active=null;const top=[...win.values()].filter(s=>!s.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(top)focus(top);else renderDock()}
function maximize(state){if(compact())return;if(state.maximized){state.maximized=false;state.el.classList.remove('maximized');geometry(state,state.restore)}else{saveGeom(state);state.restore=geometries[state.p.repo];state.maximized=true;state.el.classList.add('maximized')}focus(state)}
function close(state){if(state.driveCanClose&&!state.driveCanClose())return;if(!state.maximized)saveGeom(state);state.el.remove();win.delete(state.p.repo);if(active===state.p.repo)active=null;const top=[...win.values()].filter(s=>!s.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(top)focus(top);else renderDock()}
function dragWindow(state,handle,resize=false){handle.addEventListener('pointerdown',e=>{
 if(e.button!==0||state.maximized||e.target.closest('.window-controls')||compact())return;
 focus(state);e.preventDefault();handle.setPointerCapture(e.pointerId);const s={x:e.clientX,y:e.clientY,left:state.el.offsetLeft,top:state.el.offsetTop,w:state.el.offsetWidth,h:state.el.offsetHeight};
 state.el.classList.add(resize?'resizing':'dragging');const move=m=>{const v=viewport(),dx=m.clientX-s.x,dy=m.clientY-s.y;if(resize){state.el.style.width=clamps(s.w+dx,280,v.w-s.left)+'px';state.el.style.height=clamps(s.h+dy,200,v.h-s.top)+'px'}else{state.el.style.left=clamps(s.left+dx,0,v.w-s.w)+'px';state.el.style.top=clamps(s.top+dy,0,v.h-s.h)+'px'}};
 const end=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',end);handle.removeEventListener('pointercancel',end);state.el.classList.remove('dragging','resizing');saveGeom(state)};
 handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end)
})}
function open(p){
 if(!p)return;if($('library').open)$('library').close();if(p.system==='search'){ecoPalette();return;}
 if(!p.slug&&!p.system){window.open(launchHref(p),'_blank','noopener,noreferrer');return}
 if(win.has(p.repo)){focus(win.get(p.repo));if(p.system==='games')fillGameCenter(win.get(p.repo));return}
 if(adoptWindow(p))return;
 if(win.size>=7||totalWindowCount()>=12){toast('Достигнут лимит окон. Закрой одно из открытых приложений.');return}
 if(p.slug&&!restoringWorkspace){launches[p.repo]=(Number(launches[p.repo])||0)+1;storage.write('launches',launches)}
 const el=node('section','app-window');el.dataset.repo=p.repo;el.setAttribute('aria-label',T('Окно '+T(p.title)));const title=node('div','window-titlebar');title.append(icon(p,true),node('span','window-title',p.title));const controls=node('div','window-controls');
 const state={p,el,spaceId:currentSpaceId,minimized:false,maximized:false,restore:null};
 if(p.slug){const ext=button('↗','Открыть в отдельной вкладке');ext.addEventListener('click',()=>window.open(launchHref(p),'_blank','noopener,noreferrer'));controls.append(ext)}
 const min=button('−','Свернуть');const max=button('□','Развернуть или восстановить','win-button max-control');const cls=button('×','Закрыть окно','win-button close');min.addEventListener('click',()=>minimize(state));max.addEventListener('click',()=>maximize(state));cls.addEventListener('click',()=>close(state));controls.append(min,max,cls);title.append(controls);el.append(title);
 const body=node('div','window-body');state.body=body;
 if(p.slug){const iframe=document.createElement('iframe');iframe.title=p.title;iframe.src=launchHref(p);iframe.referrerPolicy='same-origin';// All embedded URLs are known, same-origin published app paths; not a security sandbox.
 body.append(iframe);state.iframe=iframe;iframe.addEventListener('load',()=>{try{iframe.contentWindow.addEventListener('pointerdown',()=>{if(active!==p.repo)focus(state)});iframe.contentWindow.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();ecoPalette()}})}catch{}})}
 else{let panel=node('div','system-panel');body.append(panel);state.panel=panel}
 const res=node('div','resize-handle');res.setAttribute('aria-hidden','true');el.append(body,res);$('windows').append(el);
 win.set(p.repo,state);geometry(state);dragWindow(state,title);dragWindow(state,res,true);title.addEventListener('dblclick',e=>{if(!e.target.closest('.window-controls'))maximize(state)});el.addEventListener('pointerdown',()=>{if(active!==p.repo)focus(state)},true);focus(state);
 if(p.system)renderSystem(state)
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
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();ecoPalette()}});
function profileBadge(){const name=typeof profile.name==='string'?profile.name.trim():'Mil1n';$('profile-button').textContent=(name.slice(0,1)||'M').toUpperCase()}
function panelHeading(p,title,description){p.replaceChildren(node('h2','panel-title',title),node('p','panel-sub',description))}
function block(parent,title,description){let c=node('section','panel-card');c.append(node('h3','',title),node('p','',description));parent.append(c);return c}
function renderSystem(state){const parent=state.panel;const kind=state.p.system;
 if(kind==='studio'){showStudio(state);return}
 if(kind==='widgets'){showWidgets(state);return}
 if(kind==='search'){ecoPalette();return}
 if(kind==='assistant'){showAssistant(state);return}
 if(kind==='workflow'){showWorkflow(state);return}
 if(kind==='progress'){showProgress(state);return}
 if(kind==='transfer'){showTransfer(state);return}
 if(kind==='backup'){showBackup(state);return}
 if(kind==='offline'){showOffline(state);return}
 if(kind==='games'){fillGameCenter(state);return}
 if(kind==='store'){showStore(state);return}
 if(kind==='notice'){showNotifications(state);return}
 if(kind==='drive'){showDrive(state);return}
 if(kind==='settings'){
  panelHeading(parent,'Настройки рабочего стола','Обои, ярлыки и параметры сохраняются только в текущем браузере.');
  const c=block(parent,'Обои','Выбери атмосферу рабочего пространства.');const choices=node('div','wallpapers');for(const [key,label] of [['aurora','Аврора'],['violet','Сумерки'],['ember','Закат'],['mono','Графит']]){const btn=node('button','wall-choice');btn.type='button';btn.setAttribute('aria-pressed',String(wallpaper===key));btn.append(node('div','wall-preview '+key),node('b','',label));btn.addEventListener('click',()=>{wallpaper=key;saveWorkspace();document.body.dataset.wallpaper=key;const perf=extraPrefs();if(perf.wall?.[currentSpaceId]){delete perf.wall[currentSpaceId];storage.write('appearance-v1',perf);appearance()}renderSystem(state)});choices.append(btn)}c.append(choices);
  const layout=block(parent,'Порядок ярлыков','Перетаскивай ярлыки на свободные места или верни исходную сетку.');const reset=button('Восстановить порядок','Восстановить порядок ярлыков','btn-secondary');reset.addEventListener('click',()=>{positions={};saveWorkspace();applyIconPositions();toast('Ярлыки восстановлены')});layout.append(reset);const organize=button(uiLanguage==='en'?'Group by category':'По группам','Организовать ярлыки по категориям','btn-secondary');organize.onclick=()=>{const rows=desktopItems().slice().sort((a,b)=>a.category.localeCompare(b.category,locale)||a.title.localeCompare(b.title,locale));positions=Object.fromEntries(rows.map((p,i)=>[p.repo,defaultIconPos(i)]));saveWorkspace();applyIconPositions();toast(uiLanguage==='en'?'Shortcuts grouped':'Ярлыки сгруппированы')};layout.append(organize);
  const pinned=block(parent,'Dock','Закрепляй и открепляй приложения звёздочкой в библиотеке.');const library=button('Открыть библиотеку','Открыть библиотеку приложений','btn-secondary');library.addEventListener('click',showLibrary);pinned.append(library);appearancePanel(parent,state);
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
 const parent=state.panel;const oldScroll=parent.scrollTop;panelHeading(parent,'Game Center','Реальные показатели локальных сохранений на этом устройстве. Синхронизация и общий серверный рейтинг пока не подключены.');
 const overview=node('div','stat-overview');const totalLaunches=apps.filter(p=>p.category==='Игры').reduce((s,p)=>s+(Number(launches[p.repo])||0),0);
 for(const [value,title] of [[data.stats.played+' / '+data.rows.length,'Игр с прогрессом'],[data.stats.badges,'Достижений в играх'],[totalLaunches,'Запусков через OS']]){const card=node('div','stat-box');card.append(node('strong','',value),node('small','',title));overview.append(card)}parent.append(overview,node('h3','section-label','Общие достижения'));
 const earned=node('div','badge-grid');for(const a of data.achievements){const c=node('div','achievement'+(!a.earned?' locked':''));const badge=node('span','achievement-icon',a.earned?a.icon:'○');const info=node('div','');info.append(node('b','',a.title),node('small','',a.text));c.append(badge,info);earned.append(c)}parent.append(earned,node('h3','section-label','Статистика по играм'));
 const grid=node('div','game-grid');for(const r of data.rows){const box=node('article','game-card');box.append(node('h3','',r.title));if(!r.data)box.append(node('p','','Локальных сохранений пока нет.'));else for(const [label,value] of r.metrics){const metric=node('div','game-metric');metric.append(node('span','',label),node('b','',value));box.append(metric)}
  const go=button('Играть ↗','Играть в '+r.title,'btn-secondary');go.addEventListener('click',()=>open(map.get(r.repo)));box.append(go);grid.append(box)}parent.append(grid);parent.scrollTop=oldScroll
 }finally{statsRendering=false}}
window.addEventListener('storage',()=>{if(win.has('@games')&&!win.get('@games').minimized)fillGameCenter(win.get('@games'))});setInterval(()=>{const s=win.get('@games');if(s&&!s.minimized&&active==='@games')fillGameCenter(s)},5000);
function startClock(){const date=new Date();$('clock').textContent=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit'}).format(date);$('clock').dateTime=date.toISOString();$('clock').title=new Intl.DateTimeFormat(locale,{dateStyle:'full',timeStyle:'short'}).format(date)}
setInterval(startClock,1000);startClock();
function networkStatus(){const off=!navigator.onLine;$('sys-status').classList.toggle('offline',off);$('status-text').textContent=T(off?'Офлайн':'Онлайн');$('status-dot').style.background=off?'#e5b95f':'';const widget=document.querySelector('.online-chip');if(widget)widget.replaceChildren(node('i',''),document.createTextNode(off?' OFFLINE':' ONLINE'))}
window.addEventListener('online',networkStatus);window.addEventListener('offline',networkStatus);networkStatus();
window.addEventListener('resize',()=>{applyIconPositions();for(const state of win.values())if(!state.maximized&&!compact()&&!state.minimized)geometry(state)});
profileBadge();
(async()=>{try{const r=await fetch('/projects.json');if(!r.ok)throw Error('catalog unavailable');const list=await r.json();apps=list.filter(p=>safeName(p.repo)&&typeof p.title==='string'&&(!p.slug||safeSlug(p.slug)));for(const p of apps)map.set(p.repo,p);bootSpaces();renderIcons();renderDock();for(const [id,repo] of [['dock-game','@games'],['dock-store','@store'],['dock-settings','@settings']])$(id).replaceChildren(icon(map.get(repo)));initNotifications();initPlus();ecoBoot()}catch(e){toast('Не удалось загрузить каталог. Попробуй обновить страницу.');renderIcons();renderDock()}})();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{}));
