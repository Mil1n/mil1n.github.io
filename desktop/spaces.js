'use strict';
// Workspace state belongs to this browser. Live frames stay mounted while switching.
let workspaceList=[],currentSpaceId='personal',workspacesReady=false,restoringWorkspace=false,workspaceReadyVersion=null;
const runtimeSpaces=new Map();
const workspaceDefaults=[
 {id:'personal',name:'Личный',label:'Все приложения',wallpaper:'aurora',shortcuts:null,pins:null,sessions:[]},
 {id:'study',name:'Учёба',label:'Задачи, таймер, заметки',wallpaper:'mono',shortcuts:['MIL1N-Planner','To-Do','Habit-Tracker','Calculator','Ultimate-Timer','Global-Converter','Chat-Bot'],pins:['MIL1N-Planner','To-Do','Ultimate-Timer','Calculator','Habit-Tracker'],sessions:[{repo:'To-Do'},{repo:'Ultimate-Timer'}]},
 {id:'dev',name:'Разработка',label:'Milo, инструменты, задачи',wallpaper:'violet',shortcuts:['Chat-Bot','Chat-Bot-Hacker','To-Do','Calculator','Global-Converter','Password-Generator','Weather-Pulse'],pins:['Chat-Bot','Chat-Bot-Hacker','To-Do','Calculator'],sessions:[{repo:'Chat-Bot'},{repo:'Chat-Bot-Hacker'}]},
 {id:'gaming',name:'Игры',label:'Игры и достижения',wallpaper:'ember',shortcuts:['Snake-Game','Tic-Tac-Toe-Game','Guess-The-Number-Game','Checkers','Chess','3D-Game-Vector','MAISON-ROYALE','Echo-Arena-Survival'],pins:['Snake-Game','Tic-Tac-Toe-Game','Chess','3D-Game-Vector','MAISON-ROYALE'],sessions:[{repo:'@games'}]}
];
const activeWorkspace=()=>workspaceList.find(x=>x.id===currentSpaceId);
const validObj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const knownAppIds=()=>apps.filter(x=>x.slug).map(x=>x.repo);
function cleanAppList(v,fallback=[]){return Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&map.get(x)?.slug))].slice(0,30):fallback}
function cleanSessions(v){return Array.isArray(v)?v.filter(x=>x&&map.has(x.repo)&&(map.get(x.repo).slug||map.get(x.repo).system)).slice(0,7).map(x=>({repo:x.repo,minimized:x.minimized===true,maximized:x.maximized===true})):[]}
function totalWindowCount(){return [...runtimeSpaces.values()].reduce((s,r)=>s+r.size,0)}
function shortcutIds(){const a=activeWorkspace();return a?.shortcuts===null||!a?knownAppIds():cleanAppList(a.shortcuts)}
function shortcutInstalled(repo){return shortcutIds().includes(repo)}
function normalizeWorkspace(candidate,def){
 const c=validObj(candidate),d=def||{};
 const name=typeof c.name==='string'?c.name.trim().slice(0,24):d.name||'Моё пространство';
 const id=typeof c.id==='string'&&/^[a-z0-9-]{1,60}$/.test(c.id)?c.id:d.id;
 const wall=validWall.includes(c.wallpaper)?c.wallpaper:validWall.includes(d.wallpaper)?d.wallpaper:'aurora';
 const shorts=c.shortcuts===null?null:Array.isArray(c.shortcuts)?cleanAppList(c.shortcuts):d.shortcuts===null?null:cleanAppList(d.shortcuts);
 const pin=Array.isArray(c.pins)?cleanAppList(c.pins):cleanAppList(d.pins);
 const ses=Array.isArray(c.sessions)?cleanSessions(c.sessions):cleanSessions(d.sessions);
 return {id,name:name||'Пространство',label:d.label||'Свой набор приложений',wallpaper:wall,shortcuts:shorts,pins:pin,layout:layoutMode(c.layout),positions:validObj(c.positions),geometries:validObj(c.geometries),sessions:ses,active:typeof c.active==='string'?c.active:null,builtin:!!def}
}
function saveWorkspace(){
 if(!workspacesReady||restoringWorkspace)return;
 const a=activeWorkspace();if(!a)return;
 a.layout=desktopLayout;a.positions=positions;a.geometries=geometries;a.pins=[...pins];a.wallpaper=wallpaper;a.active=active;
 a.sessions=[...win.values()].sort((a,b)=>Number(a.el.style.zIndex)-Number(b.el.style.zIndex)).map(s=>({repo:s.p.repo,minimized:s.minimized,maximized:s.maximized}));
 storage.write('spaces-v1',{current:currentSpaceId,spaces:workspaceList})
}
function updateWorkspaceLabel(){const a=activeWorkspace();if(a)$('space-name').textContent=a.builtin?T(a.name):a.name;$('local-label').textContent=a?(a.builtin?T(a.name):a.name):T('локальный режим')}
function applyWorkspace(a){desktopLayout=layoutMode(a.layout);positions=validObj(a.positions);geometries=validObj(a.geometries);pins=cleanAppList(a.pins);wallpaper=validWall.includes(a.wallpaper)?a.wallpaper:'aurora';document.body.dataset.wallpaper=wallpaper;active=a.active||null;updateWorkspaceLabel();appearance()}
function restoreSessions(a){
 const saved=cleanSessions(a.sessions),savedActive=a.active;restoringWorkspace=true;
 for(const entry of saved){const p=map.get(entry.repo);if(!p)continue;open(p);const state=win.get(p.repo);if(!state)continue;if(entry.maximized)maximize(state);if(entry.minimized)minimize(state)}
 const target=win.get(savedActive);if(target&&!target.minimized)focus(target);restoringWorkspace=false;saveWorkspace();renderDock()
}
function bootSpaces(){
 const saved=storage.read('spaces-v1',null);const old=Array.isArray(saved?.spaces)?saved.spaces:[];
 workspaceList=workspaceDefaults.map(d=>{
  const found=old.find(c=>c?.id===d.id);
  if(d.id==='personal'&&!found)return normalizeWorkspace({id:d.id,name:d.name,wallpaper,positions,geometries,pins,shortcuts:null,sessions:[]},d);
  return normalizeWorkspace(found||d,d)
 });
 for(const x of old){if(workspaceList.length>=10)break;if(x?.id&&!workspaceList.some(a=>a.id===x.id)&&/^custom-[a-z0-9-]+$/.test(x.id))workspaceList.push(normalizeWorkspace(x))}
 currentSpaceId=workspaceList.some(x=>x.id===saved?.current)?saved.current:'personal';runtimeSpaces.set(currentSpaceId,win);applyWorkspace(activeWorkspace());workspacesReady=true;
 restoreSessions(activeWorkspace());saveWorkspace();
 $('spaces-open').addEventListener('click',showSpaces);$('close-spaces').addEventListener('click',()=>$('spaces-dialog').close());
 $('space-create').addEventListener('submit',e=>{e.preventDefault();const name=$('space-input').value.trim().slice(0,24);if(!name)return;if(workspaceList.length>=10){toast('Максимум 10 рабочих пространств.');return}if(workspaceList.some(x=>x.name.toLowerCase()===name.toLowerCase())){toast('Такое название уже есть.');return}const id='custom-'+Math.random().toString(36).slice(2,10);workspaceList.push(normalizeWorkspace({id,name,wallpaper:'aurora',shortcuts:[],pins:[],sessions:[]}));$('space-input').value='';switchSpace(id)});
 for(const [id,repo] of [['notifications-button','@notice'],['dock-store','@store']])$(id).addEventListener('click',()=>open(map.get(repo)));
 window.addEventListener('pagehide',saveWorkspace);updateWorkspaceLabel()
}
function switchSpace(id){
 if(!workspacesReady||id===currentSpaceId){if($('spaces-dialog').open)$('spaces-dialog').close();return}
 const a=workspaceList.find(x=>x.id===id);if(!a)return;
 saveWorkspace();for(const s of win.values())s.el.classList.add('space-hidden');
 currentSpaceId=id;const exists=runtimeSpaces.has(id);if(!exists)runtimeSpaces.set(id,new Map());win=runtimeSpaces.get(id);applyWorkspace(a);
 if(exists){for(const s of win.values())s.el.classList.remove('space-hidden');const current=win.get(active);if(current&&!current.minimized)focus(current);else {const top=[...win.values()].filter(s=>!s.minimized).sort((a,b)=>Number(b.el.style.zIndex)-Number(a.el.style.zIndex))[0];if(top)focus(top);else active=null}}
 else restoreSessions(a);
 renderIcons();renderDock();NexusWidgets.refresh();if(win.get('@widgets')?.panel)NexusWidgets.renderPanel(win.get('@widgets').panel);win.get('@notice')?.refreshNotices?.();saveWorkspace();if($('spaces-dialog').open)$('spaces-dialog').close();toast('Пространство: '+a.name)
}
// One live frame per browser app prevents two stale copies from overwriting the same
// localStorage-backed task list or game save. Opening it in another workspace moves
// the existing window without reloading the iframe.
function adoptWindow(p){
 if(!p.slug&&!['studio','drive'].includes(p.system))return false;
 for(const [id,other] of runtimeSpaces){
  if(id===currentSpaceId||!other.has(p.repo))continue;
  if(restoringWorkspace)return true;
  const s=other.get(p.repo),source=workspaceList.find(x=>x.id===id);
  other.delete(p.repo);if(source){source.sessions=source.sessions.filter(x=>x.repo!==p.repo);if(source.active===p.repo)source.active=null}
  s.spaceId=currentSpaceId;win.set(p.repo,s);s.el.classList.remove('space-hidden');if(!s.maximized)geometry(s);focus(s);saveWorkspace();toast('Окно '+p.title+' перенесено в '+activeWorkspace().name);return true
 }return false
}
function showSpaces(){
 if($('spaces-dialog').open){$('spaces-dialog').close();return}
 renderSpaceList();$('spaces-dialog').showModal()
}
function renderSpaceList(){
 $('spaces-list').replaceChildren(...workspaceList.map(a=>{
  const r=node('div','space-card'+(a.id===currentSpaceId?' current':''));
  const preview=node('div','space-preview '+a.wallpaper);const image=visibleCustomWall(a.id);if(image)preview.style.backgroundImage='url("'+image+'")';preview.append(node('span','space-mini-mark','M.'),node('span','space-mini-dock','•••'));
  const body=node('div','space-card-body');const index=workspaceList.indexOf(a);if(index<9){const key=node('span','space-key','Ctrl+Alt+'+(index+1));key.setAttribute('aria-hidden','true');preview.append(key)}body.append(rawNode('b','',a.builtin?T(a.name):a.name),node('small','',a.label),node('span','space-details',(a.shortcuts===null?knownAppIds().length:a.shortcuts.length)+' ярлыков · '+(runtimeSpaces.get(a.id)?.size??a.sessions.length)+' окон'));
  const action=button(a.id===currentSpaceId?'Текущее':'Открыть','Открыть пространство '+a.name,'btn-secondary');action.addEventListener('click',()=>switchSpace(a.id));r.append(preview,body,action);
  if(!a.builtin&&a.id!==currentSpaceId){const remove=button('Удалить','Удалить пространство '+a.name,'btn-secondary danger-space');remove.addEventListener('click',()=>{if([...runtimeSpaces.get(a.id)?.values()||[]].some(s=>s.driveCanClose&&!s.driveCanClose()))return;if(!confirm('Удалить пространство «'+a.name+'»? Его окна закроются, ярлыки и обои будут удалены; данные приложений останутся.'))return;for(const s of runtimeSpaces.get(a.id)?.values()||[]){s.disposeDrive?.();s.disposeEmbedded?.();s.el.remove()}runtimeSpaces.delete(a.id);workspaceList=workspaceList.filter(x=>x.id!==a.id);saveWorkspace();renderSpaceList();toast('Пространство удалено')});r.append(remove)}
  return r
 }))
}
function setShortcut(repo,installed){
 const a=activeWorkspace();if(!a||!map.get(repo)?.slug)return;
 let ids=shortcutIds();if(installed&&!ids.includes(repo))ids.push(repo);if(!installed)ids=ids.filter(x=>x!==repo);
 a.shortcuts=ids;saveWorkspace();renderIcons();toast(installed?'Ярлык установлен в '+a.name:'Ярлык убран. Данные приложения сохранены.')
}
// Store: shortcuts are workspace-local; no package installation or deleting app data.
function showStore(state){
 const parent=state.panel;panelHeading(parent,'MIL1N Store','Устанавливай ярлыки в текущее пространство. Все приложения уже доступны в портале; удаление ярлыка не удаляет данные.');
 window.Mil1nAtlasStore?.mount(parent,{apps,translate:E,icon,open});
 const scope=node('div','store-scope');scope.append(node('span','eyebrow','ПРОСТРАНСТВО'),rawNode('b','',activeWorkspace()?.builtin?T(activeWorkspace().name):(activeWorkspace()?.name||T('Личный'))));parent.append(scope);
 const toolbar=node('div','store-toolbar');const input=document.createElement('input');input.type='search';input.placeholder=T('Найти приложение…');input.setAttribute('aria-label',T('Поиск в магазине'));const select=document.createElement('select');select.setAttribute('aria-label',T('Фильтр магазина'));for(const [v,l] of [['all','Все'],['installed','Установленные'],['available','Доступные'],['unseen','Не просмотренные сборки']]){const opt=node('option','',l);opt.value=v;select.append(opt)}toolbar.append(input,select);parent.append(toolbar);
 const grid=node('div','store-grid');parent.append(grid);
 function render(){
  const q=input.value.toLowerCase().trim();const builds=MilinBuilds.list([...(workspaceReadyVersion?.apps||[]),...(workspaceReadyVersion?.manualApps||[])]);const known=MilinBuilds.seen();const unread=new Set(builds.filter(v=>MilinBuilds.isUnread(v,known)).map(v=>v.repo));const rows=apps.filter(p=>p.slug&&(!q||[p.title,p.repo,p.category,p.description,T(p.title),T(p.category),T(p.description)].some(s=>String(s||'').toLowerCase().includes(q)))&&(select.value==='all'||(select.value==='unseen'?unread.has(p.repo):select.value==='installed'?shortcutInstalled(p.repo):!shortcutInstalled(p.repo))));
  grid.replaceChildren(...rows.map(p=>{const installed=shortcutInstalled(p.repo);const card=node('article','store-card');let title=node('div','store-head');title.append(icon(p));const text=node('div','');text.append(node('b','',p.title),node('small','muted',p.category));title.append(text);card.append(title,node('p','',p.description));
   const v=builds.find(a=>a.repo===p.repo||a.slug===p.slug);card.append(node('span','store-version',v?'Сборка '+MilinBuilds.label(v):'Браузерная версия'));if(v){const badge=node('small','store-published',new Date(v.publishedAt).toLocaleString(locale,{dateStyle:'short',timeStyle:'short'}));card.append(badge);if(unread.has(p.repo))card.append(node('span','store-new','Не просмотрено'));}
   const actions=node('div','store-actions');let install=button(installed?'✓ Установлено':'＋ Установить',installed?'Убрать ярлык '+p.title:'Установить ярлык '+p.title,installed?'btn-secondary installed-btn':'btn-primary');
   if(installed){install.textContent=T('Убрать ярлык');install.title=T('Удалить только ярлык из пространства');}install.addEventListener('click',()=>{setShortcut(p.repo,!installed);render()});
   let launch=button('Открыть ↗','Открыть '+p.title,'btn-secondary');launch.addEventListener('click',()=>{if(v)MilinBuilds.mark([v]);open(p)});actions.append(install,launch);if(v&&unread.has(p.repo)){const viewed=button('✓','Отметить просмотренным','btn-secondary');viewed.addEventListener('click',()=>{MilinBuilds.mark([v]);render()});actions.append(viewed)}card.append(actions);return card}));
  if(!rows.length)grid.append(node('p','muted','Нет приложений по выбранному фильтру.'))
 }
 input.addEventListener('input',render);select.addEventListener('change',render);state.refreshStore=render;render()
}
// Local notification inbox. Collect only due-date counts and completed timer entries, never task titles or account data.
let notices=[],dismissedNotices=new Set(),noticeInit=false,noticeTimer=null,noticeVersion=null,lastNoticeSignature='';
function readLocal(k,fallback=null){try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}}
function dayKey(date=new Date()){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')}
function persistNotices(){storage.write('notices-v1',notices.slice(0,60))}
function addNotice(id,title,detail,source,at=Date.now()){if(dismissedNotices.has(id)||notices.some(n=>n.id===id))return false;notices.unshift({id,title,detail,source,at,read:false});notices=notices.sort((a,b)=>b.at-a.at).slice(0,60);persistNotices();return true}
function updateNoticeBadge(){const count=notices.filter(x=>!x.read).length;$('notice-count').hidden=!count;$('notice-count').textContent=count>99?'99+':count}
function currentUpdateCount(){
 const known=workspaceReadyVersion?.apps;if(!Array.isArray(known))return 0;
 const memo=readLocal('mil1n-os:version-check-v1',null);const signature=known.map(x=>x.repo+':'+x.publishedSha).join('|');
 if(memo?.signature===signature&&memo.heads)return known.filter(x=>/^[a-f0-9]{40}$/.test(memo.heads[x.repo]?.sha||'')&&memo.heads[x.repo].sha!==x.publishedSha).length;
 return known.filter(x=>workspaceReadyVersion.latestHeads?.[x.repo]&&workspaceReadyVersion.latestHeads[x.repo]!==x.publishedSha).length
}
function scanNotices(){
 if(!noticeInit)return;let changed=false;const now=Date.now(),today=dayKey();
 const taskData=readLocal('todo.v4.local',{});const tasks=Array.isArray(taskData?.tasks)?taskData.tasks:[];
 const overdue=tasks.filter(x=>x&&!x.completed&&/^\d{4}-\d{2}-\d{2}$/.test(x.deadline||'')&&x.deadline<today).length;
 const due=tasks.filter(x=>x&&!x.completed&&x.deadline===today).length;
 if(overdue||due)changed=addNotice('todo:'+today+':'+overdue+':'+due,'To-Do: задачи по сроку',overdue+' просрочено · '+due+' на сегодня','To-Do',now)||changed;
 const timer=readLocal('ultimateTimer.v3',null),history=Array.isArray(timer?.history)?timer.history:[];
 for(const h of history.filter(x=>Number.isFinite(x?.at)&&x.at<=now&&x.at>now-86400000).slice(0,8)){
  const modes={countdown:'Таймер',pomodoro:'Pomodoro',scenario:'Сценарий',stopwatch:'Секундомер',multi:'Таймер',interval:'Интервалы'};const label=modes[h.mode]||'Таймер';
  changed=addNotice('timer:'+h.at+':'+String(h.mode).slice(0,20),label+': завершённая сессия',Number.isFinite(h.duration)?'Длительность: '+Math.round(Math.max(0,h.duration)/60)+' мин.':'Сессия сохранена в истории','Ultimate-Timer',h.at)||changed;
 }
 const pending=currentUpdateCount();if(pending){const v=workspaceReadyVersion?.portalVersion||'2.5';const signature=workspaceReadyVersion?.apps?.map(x=>x.publishedSha).join('').slice(0,80)||'';changed=addNotice('updates:'+v+':'+pending+':'+signature,'Доступны обновления приложений',pending+' веб-версий имеют новые коммиты. Подробности в центре обновлений.','@updates',now)||changed}
 updateNoticeBadge();const activeNotice=win.get('@notice');if(changed&&activeNotice&&!activeNotice.minimized)activeNotice.refreshNotices?.()
}
async function refreshVersions(){
 try{const r=await fetch('/versions.json',{cache:'no-store'});if(!r.ok)return;const data=await r.json();if(!Array.isArray(data.apps))return;
  workspaceReadyVersion=data;const versionLabel=$('desktop-version');if(versionLabel)versionLabel.textContent=(typeof data.portalVersion==='string'?data.portalVersion:'—')+' / DESKTOP';for(const state of win.values())if(state.p.repo==='@store')state.refreshStore?.();const old=storage.read('published-heads',null),published=[...data.apps,...MilinBuilds.list(data.manualApps)],heads=Object.fromEntries(published.map(x=>[x.repo,x.publishedSha]));
  if(old){const diff=published.filter(x=>old[x.repo]&&old[x.repo]!==x.publishedSha);if(diff.length){const names=diff.slice(0,4).map(x=>x.title).join(', ')+(diff.length>4?' и ещё '+(diff.length-4):'');addNotice('published:'+diff.map(x=>x.publishedSha).join(':'),'Опубликованы новые веб-версии',names,'@updates')}}
  storage.write('published-heads',heads);updateNoticeBadge();const n=win.get('@notice');if(n&&!n.minimized)n.refreshNotices?.()
 }catch{}
}
async function initNotifications(){
 if(noticeInit)return;noticeInit=true;const dismissed=storage.read('dismissed-notices-v1',[]);dismissedNotices=new Set(Array.isArray(dismissed)?dismissed.filter(id=>typeof id==='string').slice(-500):[]);notices=storage.read('notices-v1',[]);if(!Array.isArray(notices))notices=[];notices=notices.filter(n=>n&&typeof n.id==='string'&&typeof n.title==='string'&&typeof n.detail==='string'&&typeof n.source==='string'&&Number.isFinite(n.at)).slice(0,60).filter(n=>!dismissedNotices.has(n.id));
 await refreshVersions()
 const version=workspaceReadyVersion?.portalVersion;if(version)addNotice('portal:'+version,'MIL1N OS '+version,'Открой центр обновлений, чтобы увидеть опубликованные веб-сборки.','@news');
 scanNotices();updateNoticeBadge();noticeTimer=setInterval(scanNotices,8000);setInterval(refreshVersions,300000);window.addEventListener('milin-builds-seen',()=>{for(const state of win.values())if(state.p.repo==='@store')state.refreshStore?.()});window.addEventListener('storage',e=>{if(e.key===MilinBuilds.key){for(const state of win.values())if(state.p.repo==='@store')state.refreshStore?.()}if(['todo.v4.local','ultimateTimer.v3','mil1n-os:version-check-v1'].includes(e.key))scanNotices()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)scanNotices()});
 for(const state of win.values())if(state.p.repo==='@store')state.refreshStore?.()
}
function showNotifications(state){
 const parent=state.panel;panelHeading(parent,'Центр уведомлений','Уведомления формируются на этом устройстве из реальных локальных задач, завершённых таймеров, сценариев и проверенных версий. Закрытое приложение может не фиксировать завершение таймера до следующего открытия.');
 const toolbar=node('div','notice-toolbar');const counter=node('b','');const readAll=button('Прочитать все','Отметить все прочитанными','btn-secondary');const clearRead=button(E('Очистить прочитанные','Clear read'),E('Очистить прочитанные','Clear read'),'btn-secondary');const clearAll=button(E('Очистить все','Clear all'),E('Очистить все уведомления','Clear all notifications'),'btn-secondary');const filter=node('select','notice-filter');filter.setAttribute('aria-label',E('Фильтр уведомлений','Notification filter'));for(const [v,label] of [['all',E('Все','All')],['unread',E('Непрочитанные','Unread')],['read',E('Прочитанные','Read')]]){const opt=node('option','',label);opt.value=v;filter.append(opt)}toolbar.append(counter,filter,readAll,clearRead,clearAll);parent.append(toolbar);
 const list=node('div','notice-list');parent.append(list);
 const extra=block(parent,'AI Office','Уведомления от агентов появятся после подключения приватного сервера.');extra.append(node('span','panel-status','Сервер не подключён'));
 const refresh=()=>{
  const unread=notices.filter(x=>!x.read).length;counter.textContent=E(unread+' непрочитанных',unread+' unread');clearRead.disabled=!notices.some(n=>n.read);clearAll.disabled=!notices.length;readAll.disabled=!unread;const filtered=notices.filter(n=>filter.value==='all'||(filter.value==='read'?n.read:!n.read));list.replaceChildren(...filtered.map(n=>{
   const row=node('article','notice-row'+(!n.read?' unread':''));const badge=node('span','notice-source',n.source==='@updates'?'↻':n.source==='@news'?'M.':n.source==='To-Do'?'✓':'◷');const content=node('div','notice-content');content.append(node('b','',n.title),node('p','',n.detail),node('small','muted',new Date(n.at).toLocaleString(locale,{dateStyle:'short',timeStyle:'short'})));row.append(badge,content);
   if(!n.read){const b=button('✓','Отметить прочитанным','btn-secondary');b.addEventListener('click',()=>{n.read=true;persistNotices();updateNoticeBadge();refresh()});row.append(b)}
   if(n.source==='@updates'||n.source==='@news'){const b=button('↗','Открыть центр версий','btn-secondary');b.addEventListener('click',()=>window.open('/#updates','_blank','noopener,noreferrer'));row.append(b)}else if(map.has(n.source)){const b=button('↗','Открыть '+n.source,'btn-secondary');b.addEventListener('click',()=>open(map.get(n.source)));row.append(b)}
   return row}));if(!filtered.length)list.append(node('p','muted',E('Нет уведомлений по этому фильтру.','No notifications match this filter.')));
 };
 function clear(predicate){const removed=notices.filter(predicate);if(!removed.length||!confirm(E('Очистить эти уведомления? Задачи, таймеры и данные приложений сохранятся.','Clear these notifications? Tasks, timers and app data will be preserved.')))return;for(const n of removed)dismissedNotices.add(n.id);dismissedNotices=new Set([...dismissedNotices].slice(-500));storage.write('dismissed-notices-v1',[...dismissedNotices]);notices=notices.filter(n=>!predicate(n));persistNotices();updateNoticeBadge();refresh()}
 clearRead.onclick=()=>clear(n=>n.read);clearAll.onclick=()=>clear(()=>true);filter.onchange=refresh;readAll.addEventListener('click',()=>{notices.forEach(n=>n.read=true);persistNotices();updateNoticeBadge();refresh()});state.refreshNotices=refresh;refresh()
}
