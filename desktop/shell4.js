'use strict';
// MIL1N process overview reports only actual live windows in this browser.
function shell4Typing(e){
 const target=e.target;
 return e.defaultPrevented||e.isComposing||e.repeat||target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),iframe')||!!document.querySelector('dialog[open]');
}
function shell4Key(e){
 if(shell4Typing(e))return;
 const control=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
 if(control&&!e.altKey&&!e.shiftKey&&key==='k'){e.preventDefault();ecoPalette();return}
 if(!workspacesReady||!control||!e.altKey)return;
 if(/^[1-9]$/.test(e.key)){const space=workspaceList[Number(e.key)-1];if(space){e.preventDefault();switchSpace(space.id)}return}
 if(key==='m'){e.preventDefault();showTaskManager();return}
 if(key==='n'){e.preventDefault();open(map.get('@notice'));return}
 if(key==='w'){e.preventDefault();showSpaces();return}
 if(key==='arrowup'||key==='arrowdown'){
  e.preventDefault();const index=workspaceList.findIndex(a=>a.id===currentSpaceId);switchSpace(workspaceList[(index+(key==='arrowup'?-1:1)+workspaceList.length)%workspaceList.length].id);return
 }
 const s=win.get(active);
 if(!s||s.minimized)return;
 if(key==='arrowleft'||key==='arrowright'){if(compact()||viewport().w<750)return;e.preventDefault();shell4Snap(s,key==='arrowleft'?'left':'right')}
}
function shell4Snap(s,side){
 if(!s||s.spaceId!==currentSpaceId||compact()||viewport().w<750)return;
 if(s.maximized){s.maximized=false;s.el.classList.remove('maximized');geometry(s,s.restore)}
 const v=viewport(),w=Math.floor(v.w/2)-5;
 Object.assign(s.el.style,{left:(side==='left'?4:v.w-w-4)+'px',top:'4px',width:w+'px',height:(v.h-8)+'px'});
 focus(s);saveGeom(s);
}
function showTaskManager(){open(map.get('@tasks'))}
function shell4Rows(){
 return workspaceList.flatMap(a=>[...runtimeSpaces.get(a.id)?.values()||[]].map(s=>({a,s})));
}
function renderTaskManager(state){
 const parent=state.panel;
 panelHeading(parent,E('Диспетчер окон','Window manager'),E('Живые окна MIL1N OS на всех рабочих столах. Это не диспетчер процессов ПК: данные CPU и памяти здесь недоступны.','Live MIL1N OS windows across all workspaces. This is not the host process manager: CPU and RAM metrics are unavailable here.'));
 const overview=node('div','stat-overview'),total=node('strong'),visible=node('strong'),spaces=node('strong');
 for(const [value,title] of [[total,E('Открытых окон','Open windows')],[visible,E('В текущем пространстве','In current workspace')],[spaces,E('Активных пространств','Active workspaces')]]){
  const card=node('div','stat-box');card.append(value,node('small','',title));overview.append(card);
 }
 const tools=node('div','plus-actions task-toolbar'),refreshButton=button(E('Обновить','Refresh'),E('Обновить список окон','Refresh window list'),'btn-secondary');
 const spacesButton=button(E('Рабочие пространства','Workspaces'),E('Рабочие пространства','Workspaces'),'btn-secondary');spacesButton.onclick=()=>showSpaces();tools.append(refreshButton,spacesButton);
 const list=node('div','task4-list');parent.append(overview,tools,list);
 let last='';
 function refresh(force=false){
  const rows=shell4Rows();
  const signature=JSON.stringify(rows.map(({a,s})=>[a.id,a.name,s.p.repo,s.minimized,s.maximized,s.el.dataset.loadState,s.spaceId,s===win.get(active)]));
  total.textContent=String(rows.length);visible.textContent=String(win.size);spaces.textContent=String(new Set(rows.map(r=>r.a.id)).size);
  if(!force&&signature===last)return;last=signature;
  list.replaceChildren(...rows.map(({a,s})=>{
   const row=node('article','task4-row');row.dataset.repo=s.p.repo;row.dataset.space=a.id;
   const left=node('div','task4-label');left.append(icon(s.p));const info=node('div','');
   let status=s.minimized?E('Свёрнуто','Minimized'):s.spaceId===currentSpaceId?(s===win.get(active)?E('На переднем плане','Focused'):E('Открыто','Open')):E('В другом пространстве','Other workspace');
   if(!s.minimized&&s.p.slug){const phase=s.el.dataset.loadState;if(phase&&phase!=='ready')status+=' · '+({failed:E('Нет сети','Network unavailable'),unavailable:E('Не удалось загрузить','Unavailable'),slow:E('Медленная загрузка','Slow loading'),loading:E('Загрузка','Loading')}[phase]||phase)}
   info.append(rawNode('b','',s.p.title),rawNode('small','',a.builtin?T(a.name):a.name),rawNode('span','task4-status',status));left.append(info);
   const actions=node('div','task4-actions');const here=()=>{if(s.spaceId!==currentSpaceId)switchSpace(s.spaceId);return win.get(s.p.repo)===s};
   const add=(name,action,disabled=false)=>{const b=button(name,name,'btn-secondary');b.disabled=disabled;b.onclick=action;actions.append(b)};
   add(E('Показать','Show'),()=>{if(here())focus(s)});
   if(s.p.slug)add(E('Перезагрузить','Reload'),()=>{if(here())s.reloadEmbedded?.()});
   if(!compact()&&s!==state){add(E('← Половина','← Half'),()=>{if(here())shell4Snap(s,'left')});add(E('Половина →','Half →'),()=>{if(here())shell4Snap(s,'right')})}
   add(E('Закрыть','Close'),()=>{if(!confirm(E('Закрыть это окно? Несохранённые изменения могут потеряться.','Close this window? Unsaved changes may be lost.')))return;if(here())close(s);refresh(true)},s===state);
   row.append(left,actions);return row;
  }));
 }
 refreshButton.onclick=()=>refresh(true);state.refreshTasks=refresh;refresh(true);
 const shortcuts=block(parent,E('Горячие клавиши','Keyboard shortcuts'),E('Работают на рабочем столе вне полей ввода и модальных окон.','Available on the desktop outside editing fields and modal dialogs.'));
 for(const [key,desc] of [['Ctrl+K',E('Поиск и запуск','Search & launch')],['Ctrl+Alt+M',E('Диспетчер окон','Window manager')],['Ctrl+Alt+N',E('Уведомления','Notifications')],['Ctrl+Alt+W',E('Пространства','Workspaces')],['Ctrl+Alt+1…9',E('Выбрать пространство','Select workspace')],['Ctrl+Alt+↑ / ↓',E('Предыдущее / следующее пространство','Previous / next workspace')],['Ctrl+Alt+← / →',E('Закрепить текущее окно на половине рабочего стола','Tile current window to half desktop')]]){
  const row=node('div','task4-shortcut');row.append(node('kbd','',key),node('span','',desc));shortcuts.append(row);
 }
}
function shell4TaskRefresh(){
 // Task manager is a regular window, not a second monitoring process. Ignore
 // inactive or hidden managers and update only their list on meaningful changes.
 for(const s of runtimeSpaces.get(currentSpaceId)?.values()||[])if(s.p.system==='tasks'&&!s.minimized)s.refreshTasks?.();
}
function shell4Boot(){
 $('task-manager-button')?.addEventListener('click',showTaskManager);
 document.addEventListener('keydown',shell4Key);
 setInterval(shell4TaskRefresh,1000);
}
