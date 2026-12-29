'use strict';
// MIL1N OS ecosystem. Command search never sends personal data to a service.
const E=(ru,en)=>uiLanguage==='en'?en:ru;
const ecoNode=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n};
const ecoButton=(label,fn,primary=false)=>{const n=ecoNode('button',primary?'btn-primary':'btn-secondary',label);n.type='button';n.onclick=fn;return n};
const ecoKey='ecosystem-v1';
function ecoState(){const s=storage.read(ecoKey,{});return {history:Array.isArray(s?.history)?s.history.filter(x=>x&&typeof x.name==='string'&&Number.isFinite(x.finished)&&Number.isInteger(x.minutes)&&x.minutes>0&&x.minutes<=180).slice(0,100):[],session:s?.session&&typeof s.session.name==='string'&&Number.isFinite(s.session.end)&&Number.isInteger(s.session.minutes)&&s.session.minutes>0&&s.session.minutes<=180?s.session:null}}
function ecoSave(s){localStorage.setItem('mil1n-desktop:'+ecoKey,JSON.stringify(s))}
const ecoTemplates=[
 {id:'focus',ru:'Глубокая работа',en:'Deep work',textRu:'Задачи, радио и таймер',textEn:'Tasks, radio & timer',apps:['To-Do','Radio-Online','Ultimate-Timer'],minutes:25},
 {id:'project',ru:'Проектная студия',en:'Project studio',textRu:'Dev Center, заметки и Studio',textEn:'Dev Center, notes & Studio',apps:['my-project','@drive','@studio','Ultimate-Timer'],minutes:50},
 {id:'study',ru:'Учёба',en:'Study',textRu:'Задачи, калькулятор и таймер',textEn:'Tasks, calculator & timer',apps:['To-Do','Calculator','Ultimate-Timer'],minutes:30},
 {id:'play',ru:'Игровой вечер',en:'Game night',textRu:'Игровой центр и выбранные игры',textEn:'Game Center & selected games',apps:['@games','Chess','Snake-Game'],minutes:20}
];
const ecoTitle=t=>E(t.ru,t.en);
function ecoNotify(message){if(typeof toast==='function')toast(message)}
function ecoClearDialog(){const d=document.getElementById('eco-palette');if(d?.open)d.close()}
let ecoQueryGeneration=0,ecoSelected=0,ecoRows=[];
function ecoPath(entries,item){const names=[item.name];let p=item.parent;for(let i=0;i<20&&p&&p!==Mil1nDrive.root;i++){const f=entries.find(x=>x.id===p);if(!f)break;names.unshift(f.name);p=f.parent}return names.join(' / ')}
async function ecoOpenFile(id){open(map.get('@drive'));const state=win.get('@drive');if(state?.driveOpenItem)await state.driveOpenItem(id)}
function ecoMatches(q,...s){return s.some(v=>String(v||'').normalize('NFKC').toLocaleLowerCase(locale).includes(q))}
function ecoBoard(){const p=readLocal('mil1n-project-board-v1',{});return p&&typeof p==='object'?p:{}}
function ecoProjects(){const v=readLocal('mil1n-dev-center-v2',null);const b=ecoBoard();const p=v?.version===2&&v.boards&&typeof v.boards==='object'&&!Array.isArray(v.boards)?Object.values(v.boards).slice(0,200):Array.isArray(b.projects)?b.projects:[b];return p.filter(x=>x&&typeof x.name==='string'&&x.name.trim())}
// Office and builder titles stay on the device. Only these explicitly known
// collection keys and existing IDs are indexed; never enumerate localStorage.
const ecoOfficeSources=[
 {key:'mil1n-documents-v1',repo:'MIL1N-Documents',slug:'documents',array:'items',param:'id',label:'MIL1N Documents'},
 {key:'mil1n-slides-v1',repo:'MIL1N-Slides',slug:'slides',array:'items',param:'id',label:'MIL1N Slides'},
 {key:'mil1n-builder-v1',repo:'MIL1N-App-Builder',slug:'app-builder',array:'projects',param:'project',label:'MIL1N App Builder'}
];
function ecoOfficeRows(){
 const rows=[];
 for(const source of ecoOfficeSources){const value=readLocal(source.key,null);
  if(value?.version!==1||!Array.isArray(value[source.array]))continue;
  for(const item of value[source.array].slice(0,200)){if(!item||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(item.id)||typeof item.title!=='string'||!item.title.trim())continue;
   rows.push({source,id:item.id,title:item.title.trim().slice(0,160)});
  }
 }return rows
}
function ecoOpenOffice(item){
 const {source,id}=item,p=map.get(source.repo);
 if(!p||p.slug!==source.slug||!ecoOfficeRows().some(x=>x.source===source&&x.id===id)){ecoNotify(E('Запись больше не доступна','Item is no longer available'));return}
 open(p);const state=win.get(p.repo),frame=state?.iframe;if(!frame)return;
 const select=()=>{try{if(state.iframe!==frame||!state.el.isConnected)return;const u=new URL(frame.contentWindow.location.href);
  if(u.origin!==location.origin||!['/apps/'+source.slug+'/', '/apps/'+source.slug+'/index.html'].includes(u.pathname))return;
  frame.contentWindow.location.hash=source.param+'='+encodeURIComponent(id);
 }catch{ecoNotify(E('Открой запись в приложении','Open the item from the application'))}};
 if(state.el.dataset.loadState==='ready')select();else frame.addEventListener('load',select,{once:true})
}
function ecoCommands(){
 const c=[
  [E('Рабочие сценарии','Workflows'),E('Собери рабочее пространство','Set up a workspace'),'workflow automation сценарий автоматизация',()=>open(map.get('@workflow'))],
  [E('Личный помощник','Local assistant'),E('Задачи, планы, обзор','Tasks, plans, overview'),'ai assistant mil1n помощник план',()=>open(map.get('@assistant'))],
  [E('Создать текстовый файл','Create text file'),E('MIL1N Drive','MIL1N Drive'),'create file txt создать файл заметка',async()=>{open(map.get('@drive'));win.get('@drive')?.driveCreateFile?.()}],
  [E('Достижения и активность','Achievements & activity'),E('Личный профиль','Personal profile'),'profile achievements progress достижения профиль',()=>open(map.get('@progress'))],
  [E('Защищённый перенос','Encrypted transfer'),E('Резервная копия без сервера','Offline encrypted backup'),'sync backup перенос синхронизация',()=>open(map.get('@transfer'))],
  [E('Конвертация величин','Convert units'),E('Global Converter','Global Converter'),'конвертация конвертер convert units currency валюта',()=>open(map.get('Global-Converter'))],
  [E('Документы','Documents'),E('Офисный редактор','Office editor'),'документ текст word',()=>open(map.get('MIL1N-Documents'))],
  [E('Презентации','Slides'),E('Редактор слайдов','Slide editor'),'презентация слайды powerpoint',()=>open(map.get('MIL1N-Slides'))],
  [E('Диспетчер задач','Task manager'),E('Окна MIL1N OS','MIL1N OS windows'),'диспетчер задачи процессы task manager windows',()=>open(map.get('@tasks'))],
  [E('Создать задачу','Create task'),E('Открыть To-Do','Open To-Do'),'task todo создать задача',()=>open(map.get('To-Do'))],
  ...ecoTemplates.map(t=>[ecoTitle(t),E(t.textRu,t.textEn),'workflow scenario сценарий '+t.id,()=>{open(map.get('@workflow'));win.get('@workflow')?.selectScenario?.(t.id)}])
 ];return c
}
function ecoPalette(){
 if(!workspacesReady){ecoNotify(E('Каталог ещё загружается','Catalog is loading'));return}
 const d=document.getElementById('eco-palette');if(d.open){d.close();return}
 if(document.getElementById('library').open)document.getElementById('library').close();if(document.querySelector('dialog[open]'))return;
 const input=document.getElementById('eco-query');input.value='';ecoSelected=0;d.showModal();input.focus();ecoSearch()
}
async function ecoSearch(){
 const input=document.getElementById('eco-query'),list=document.getElementById('eco-results'),q=input.value.trim().normalize('NFKC').toLocaleLowerCase(locale),gen=++ecoQueryGeneration;
 let rows=[];const add=(title,detail,action)=>rows.push({title,detail,action});
 for(const [title,detail,tags,fn] of ecoCommands())if(!q||ecoMatches(q,title,detail,tags))add(title,detail,fn);
 if(q){
 for(const a of [...sys,...apps].filter(a=>ecoMatches(q,a.title,T(a.title),a.description,T(a.description),a.repo,a.category)).slice(0,18))add(T(a.title),a.system?E('Система','System'):T(a.category),()=>open(a));
 for(const t of localTasks().filter(t=>ecoMatches(q,t.title,t.notes)).slice(0,12))add(t.title,E('Задача · To-Do','Task · To-Do'),()=>open(map.get('To-Do')));
 for(const p of ecoProjects().filter(p=>ecoMatches(q,p.name,p.notes)).slice(0,8))add(p.name,'MIL1N Dev Center',()=>open(map.get('my-project')));
 for(const row of ecoOfficeRows().filter(x=>ecoMatches(q,x.title)).slice(0,12))add(row.title,row.source.label,()=>ecoOpenOffice(row));
 const d=studioData();for(const k of ['md','html','css','js','json'])if(ecoMatches(q,d[k]))add('Studio · '+k.toUpperCase(),E('Совпадение в документе','Document match'),()=>open(map.get('@studio')));
 try{const files=await Mil1nDrive.read();for(const x of files.filter(x=>ecoMatches(q,x.name,x.kind==='file'?x.text:'')).slice(0,20))add(x.name,'Drive · '+ecoPath(files,x),()=>ecoOpenFile(x.id))}catch{}
 }
 if(gen!==ecoQueryGeneration)return;
 ecoRows=rows.slice(0,60);ecoSelected=Math.max(0,Math.min(ecoSelected,ecoRows.length-1));ecoPaint();
}
function ecoPaint(){const list=document.getElementById('eco-results');list.replaceChildren(...ecoRows.map((r,i)=>{const b=ecoNode('button','eco-result'+(i===ecoSelected?' selected':''));b.type='button';b.setAttribute('aria-selected',String(i===ecoSelected));b.append(ecoNode('b','',r.title),ecoNode('small','',r.detail));b.onclick=()=>ecoRun(i);return b}));if(!ecoRows.length)list.append(ecoNode('p','muted',E('Ничего не найдено','No results')))}
function ecoRun(i){if(!ecoRows[i])return;const fn=ecoRows[i].action;ecoClearDialog();Promise.resolve().then(fn).catch(e=>ecoNotify(e.message))}
function ecoBoot(){
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.data?.type!=='MIL1N_PROJECT_WORKSPACE'||typeof e.data.name!=='string')return;const project=[...runtimeSpaces.values()].map(m=>m.get('my-project')).find(s=>s?.iframe?.contentWindow===e.source);if(!project)return;if(project.spaceId!==currentSpaceId)switchSpace(project.spaceId);open(map.get('@workflow'));win.get('@workflow')?.selectScenario?.('project',e.data.name.slice(0,24))});
 const d=document.getElementById('eco-palette'),input=document.getElementById('eco-query');input.placeholder=E('Приложения, задачи, файлы, команды…','Apps, tasks, files, commands…');input.setAttribute('aria-label',input.placeholder);
 document.getElementById('eco-title').textContent=E('Командный центр','Command center');document.getElementById('eco-caption').textContent=E('Только локальный поиск · Enter — открыть','Local search only · Enter to open');
 document.getElementById('eco-close').setAttribute('aria-label',E('Закрыть','Close'));document.getElementById('eco-close').onclick=()=>d.close();document.getElementById('eco-trigger').onclick=ecoPalette;document.getElementById('eco-trigger').title=E('Командный центр · Ctrl+K','Command center · Ctrl+K');document.getElementById('eco-trigger').setAttribute('aria-label',E('Командный центр','Command center'));input.oninput=()=>{ecoSelected=0;ecoRows=[];ecoPaint();ecoSearch()};
 input.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ecoSelected=Math.max(0,Math.min(ecoRows.length-1,ecoSelected+(e.key==='ArrowDown'?1:-1)));ecoPaint();document.querySelector('.eco-result.selected')?.scrollIntoView({block:'nearest'})}if(e.key==='Enter'){e.preventDefault();ecoRun(ecoSelected)}};
 d.addEventListener('close',()=>{ecoQueryGeneration++});
 const deepLink=()=>{const key=location.hash.slice(1);const links={workflows:'@workflow',progress:'@progress',transfer:'@transfer',assistant:'@assistant',documents:'MIL1N-Documents',slides:'MIL1N-Slides',photo:'MIL1N-Photo-Studio',builder:'MIL1N-App-Builder',tasks:'@tasks',themes:'@settings'};if(key==='commands')ecoPalette();else if(Object.hasOwn(links,key))open(map.get(links[key]))};window.addEventListener('hashchange',deepLink);deepLink();
 setInterval(()=>{try{let s=ecoState();if(s.session&&Date.now()>=s.session.end){s.history.unshift({name:s.session.name,minutes:s.session.minutes,finished:s.session.end});s.history=s.history.slice(0,100);s.session=null;ecoSave(s);ecoNotify(E('Рабочая сессия завершена!','Focus session complete!'))}}catch{}},1000);
}
function ecoWorkspace(name,ids){let existing=workspaceList.find(w=>w.name.toLocaleLowerCase(locale)===name.toLocaleLowerCase(locale));if(!existing){if(workspaceList.length>=10)throw Error(E('Лимит десять пространств. Выбери существующее.','Ten workspace limit. Choose an existing space.'));existing=normalizeWorkspace({id:'custom-'+crypto.randomUUID().slice(0,12),name,wallpaper:'violet',shortcuts:ids.filter(x=>map.get(x)?.slug),pins:ids.filter(x=>map.get(x)?.slug).slice(0,6),sessions:[]});workspaceList.push(existing)}switchSpace(existing.id);if(existing.shortcuts!==null){existing.shortcuts=[...new Set([...shortcutIds(),...ids.filter(x=>map.get(x)?.slug)])].slice(0,30);saveWorkspace();renderIcons()}return existing}
function showWorkflow(state){
 const p=state.panel;panelHeading(p,'MIL1N Workflows',E('Рабочие пространства и локальный помощник. Никаких запросов к ИИ или личному серверу.','Workspaces and local assistant. No AI or private server requests.'));
 const overview=ecoNode('section','eco-card');overview.append(ecoNode('h3','',E('Что на сегодня?','What is on today?')));
 function brief(){const tasks=localTasks().filter(t=>!t.completed);const due=tasks.filter(t=>typeof t.deadline==='string'&&t.deadline&&t.deadline<=dayKey());overviewBody.textContent=E('Открытых задач: ','Open tasks: ')+tasks.length+E(' · срок сегодня или ранее: ',' · due today or earlier: ')+due.length;briefRows.replaceChildren(...due.slice(0,5).map(t=>ecoNode('p','',t.title)))}
 const overviewBody=ecoNode('p',''),briefRows=ecoNode('div','eco-brief');overview.append(overviewBody,briefRows,ecoButton(E('Открыть задачи','Open tasks'),()=>open(map.get('To-Do'))));brief();p.append(overview);
 const template=ecoNode('section','eco-card');template.append(ecoNode('h3','',E('Конструктор сценария','Workflow builder')),ecoNode('p','muted',E('Выбери шаблон, название и приложения. Окна могут перейти из другого пространства без перезагрузки. Радио запускается как приложение, воспроизведение — только вручную.','Select a template, name, and apps. Existing windows can move without reloading. Radio opens without autoplay.')));
 const name=ecoNode('input','');name.maxLength=24;name.setAttribute('aria-label',E('Название пространства','Workspace name'));const mins=ecoNode('input','');mins.type='number';mins.min=1;mins.max=180;mins.setAttribute('aria-label',E('Минуты сессии','Focus minutes'));
 const choices=ecoNode('div','eco-choices');let selected=new Set();
 const pickers=ecoNode('div','eco-template-grid');function paintChoices(){choices.replaceChildren(...[...new Set(['my-project','To-Do','Ultimate-Timer','Radio-Online','Calculator','Global-Converter','@drive','@studio','@games','Chess','Snake-Game','Habit-Tracker','Weather-Pulse','MIL1N-Documents','MIL1N-Slides','MIL1N-Sheets','MIL1N-PDF-Studio','MIL1N-Photo-Studio','MIL1N-App-Builder'])].filter(id=>map.has(id)).map(id=>{const l=ecoNode('label','eco-option');const ck=ecoNode('input');ck.type='checkbox';ck.checked=selected.has(id);ck.onchange=()=>{if(ck.checked&&selected.size>=5){ck.checked=false;ecoNotify(E('Выбери до пяти приложений','Select up to five apps'));return}ck.checked?selected.add(id):selected.delete(id)};l.append(ck,ecoNode('span','',T(map.get(id).title)));return l}))}
 function choose(id,projectName=''){const t=ecoTemplates.find(t=>t.id===id)||ecoTemplates[0];name.value=t.id==='project'?(projectName.trim()||ecoProjects()[0]?.name||ecoTitle(t)).slice(0,24):ecoTitle(t);mins.value=t.minutes;selected=new Set(t.apps.filter(x=>map.has(x)));paintChoices()}
 state.selectScenario=choose;for(const t of ecoTemplates)pickers.append(ecoButton(ecoTitle(t),()=>choose(t.id)));template.append(pickers,ecoNode('label','eco-label',E('Название','Name')),name,ecoNode('label','eco-label',E('Продолжительность, мин','Duration, min')),mins,choices);
 const status=ecoNode('p','muted','');const launch=async()=>{const title=name.value.trim();const duration=Number(mins.value);if(!title||!Number.isInteger(duration)||duration<1||duration>180||!selected.size){status.textContent=E('Укажи название, 1–180 минут и приложения.','Enter a name, 1–180 minutes and apps.');return}if(ecoState().session){status.textContent=E('Сначала заверши активную сессию.','Finish the active session first.');return}const ids=[...selected];try{ecoWorkspace(title,ids);for(const id of ids)open(map.get(id));open(map.get('@workflow'));if(!ids.every(id=>win.has(id))){ecoNotify(E('Не все окна открылись: освободи окна и повтори запуск.','Some windows could not open: close windows and try again.'));return}let s=ecoState();s.session={name:title,end:Date.now()+duration*60000,minutes:duration};ecoSave(s);ecoNotify(E('Сессия началась','Session started'))}catch(e){status.textContent=e.message}};
 template.append(ecoButton(E('Запустить сценарий','Launch workflow'),launch,true),status);p.append(template);choose('focus');
 const activeCard=ecoNode('section','eco-card');activeCard.append(ecoNode('h3','',E('Сессия фокуса','Focus session')));const timer=ecoNode('strong','eco-timer'),timerDetail=ecoNode('p','muted');activeCard.append(timer,timerDetail);const cancel=ecoButton(E('Закончить без зачёта','End without credit'),()=>{const s=ecoState();s.session=null;ecoSave(s);tick()});activeCard.append(cancel);p.append(activeCard);
 function tick(){const s=ecoState(),sec=Math.max(0,Math.ceil(((s.session?.end||0)-Date.now())/1000));timer.textContent=s.session?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):'—';timerDetail.textContent=s.session?s.session.name:E('Нет активной сессии','No active session');cancel.disabled=!s.session}tick();const tidy=setInterval(()=>{if(!state.el.isConnected){clearInterval(tidy);return}tick()},1000)
}
async function showProgress(state){const p=state.panel;panelHeading(p,E('Мой прогресс','My progress'),E('Реальная локальная активность. Нет серверного рейтинга.','Real local activity. No online ranking.'));
 const data=ecoState(),done=localTasks().filter(t=>t.completed).length;let games={stats:{played:0,badges:0}};try{games=await window.Mil1nGames.collect()}catch{}if(!state.el.isConnected)return;
 const launched=Object.entries(launches).filter(([id,n])=>map.get(id)?.slug&&Number(n)>0).length,minutes=data.history.reduce((s,x)=>s+x.minutes,0);
 const m=ecoNode('div','eco-metrics');for(const [v,t] of [[launched,E('Приложений изучено','Apps explored')],[done,E('Задач выполнено','Tasks completed')],[minutes,E('Минут фокуса','Focus minutes')],[games.stats.badges,E('Игровых наград','Game badges')]]){const c=ecoNode('div','eco-card');c.append(ecoNode('strong','eco-timer',String(v)),ecoNode('p','muted',t));m.append(c)}p.append(m);
 const achievements=[[launched>=5,E('Исследователь','Explorer'),E('Запустить 5 разных приложений','Launch five different apps')],[done>=5,E('Довожу до конца','Finisher'),E('Выполнить 5 задач','Complete five tasks')],[minutes>=25,E('В потоке','In flow'),E('Завершить 25 минут фокуса','Complete 25 focus minutes')],[games.stats.played>=3,E('Игромастер','Game explorer'),E('Прогресс в 3 играх','Progress in three games')]];
 const list=ecoNode('section','eco-card');list.append(ecoNode('h3','',E('Достижения экосистемы','Ecosystem achievements')));for(const [ok,title,detail] of achievements){const r=ecoNode('div','eco-award'+(ok?' earned':''));r.append(ecoNode('b','',(ok?'✓ ':'○ ')+title),ecoNode('small','',detail));list.append(r)}p.append(list);
 const history=ecoNode('section','eco-card');history.append(ecoNode('h3','',E('История рабочих сессий','Focus history')));for(const x of data.history.slice(0,12))history.append(ecoNode('p','',x.name+' · '+x.minutes+' min · '+new Date(x.finished).toLocaleString(locale)));if(!data.history.length)history.append(ecoNode('p','muted',E('Пока нет завершённых сессий','No completed sessions yet')));p.append(history)
}
// Password protected portable transfer; standard Web Crypto, no network requests.
const transferFormat='mil1n-encrypted-transfer-v1',transferRounds=600000,transferLimit=32*1024*1024;
const ecoEnc=new TextEncoder(),ecoDec=new TextDecoder('utf-8',{fatal:true});
function ecoB64(bytes){let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)}
function ecoUnB64(s,max){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)||s.length%4!==0)throw Error('Invalid encrypted data');const raw=atob(s);if(raw.length>max)throw Error('Invalid encrypted data');return Uint8Array.from(raw,x=>x.charCodeAt(0))}
async function ecoKeyFor(password,salt){if(typeof password!=='string'||password.length<12||password.length>256)throw Error(E('Пароль: 12–256 символов','Passphrase: 12–256 characters'));const base=await crypto.subtle.importKey('raw',ecoEnc.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:transferRounds,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function ecoEncrypt(payload,password){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const bytes=ecoEnc.encode(JSON.stringify(payload));if(bytes.length>transferLimit)throw Error('Backup too large');const key=await ecoKeyFor(password,salt);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:ecoEnc.encode(transferFormat)},key,bytes);return {format:transferFormat,kdf:'PBKDF2-SHA256',iterations:transferRounds,cipher:'AES-256-GCM',salt:ecoB64(salt),iv:ecoB64(iv),data:ecoB64(new Uint8Array(encrypted))}}
async function ecoDecrypt(box,password){if(box?.format!==transferFormat||box.iterations!==transferRounds||box.kdf!=='PBKDF2-SHA256'||box.cipher!=='AES-256-GCM')throw Error(E('Неизвестный формат','Unknown format'));const salt=ecoUnB64(box.salt,16),iv=ecoUnB64(box.iv,12),data=ecoUnB64(box.data,transferLimit+16);if(salt.length!==16||iv.length!==12||data.length<16)throw Error('Invalid encrypted data');const key=await ecoKeyFor(password,salt);let plain;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:ecoEnc.encode(transferFormat)},key,data)}catch{throw Error(E('Неверный пароль или файл изменён','Incorrect passphrase or modified file'))}return JSON.parse(ecoDec.decode(plain))}
function ecoCleanHistory(v){if(!v||!Array.isArray(v.history)||v.history.length>100||!v.history.every(x=>x&&typeof x.name==='string'&&x.name.length<=24&&Number.isFinite(x.finished)&&x.finished>=0&&x.finished<=Date.now()+86400000&&Number.isInteger(x.minutes)&&x.minutes>=1&&x.minutes<=180))throw Error('Invalid session history');return {history:v.history.map(({name,finished,minutes})=>({name,finished,minutes})),session:null}}
function showTransfer(state){
 const p=state.panel;panelHeading(p,E('Защищённый перенос','Encrypted transfer'),E('Переноси поддерживаемые данные между ПК и телефоном. Файл шифруется AES-256-GCM в браузере; пароль не сохраняется. Это не облачная синхронизация.','Move supported data between computers and phones. AES-256-GCM encryption happens in your browser; the passphrase is never stored. This is not cloud sync.'));
 const exp=ecoNode('section','eco-card');exp.append(ecoNode('h3','',E('Создать защищённую копию','Create encrypted backup')));
 const checks=[];for(const [label,keys] of backupGroups){const l=ecoNode('label','eco-option'),ck=ecoNode('input');ck.type='checkbox';ck.checked=true;checks.push({ck,keys});l.append(ck,ecoNode('span','',T(label)));exp.append(l)}
 const drive=ecoNode('input');drive.type='checkbox';drive.checked=true;const dl=ecoNode('label','eco-option');dl.append(drive,ecoNode('span','','MIL1N Drive'));exp.append(dl);
 const hist=ecoNode('input');hist.type='checkbox';hist.checked=true;const hl=ecoNode('label','eco-option');hl.append(hist,ecoNode('span','',E('История фокуса','Focus history')));exp.append(hl);
 const pass=ecoNode('input');pass.type='password';pass.autocomplete='new-password';pass.maxLength=256;pass.placeholder=E('Пароль (12+ символов)','Passphrase (12+ characters)');pass.setAttribute('aria-label',pass.placeholder);
 const twice=ecoNode('input');twice.type='password';twice.autocomplete='new-password';twice.maxLength=256;twice.placeholder=E('Повтори пароль','Repeat passphrase');twice.setAttribute('aria-label',twice.placeholder);
 const status=ecoNode('p','muted');status.setAttribute('role','status');
 const btn=ecoButton(E('Скачать зашифрованную копию','Download encrypted backup'),async()=>{btn.disabled=true;const pw=pass.value;try{if(pw!==twice.value)throw Error(E('Пароли не совпадают','Passphrases do not match'));if(pw.length<12)throw Error(E('Минимум 12 символов','At least 12 characters'));if(Mil1nDrive.pending())throw Error(E('Дождись сохранения Drive','Wait for Drive to save'));saveWorkspace();const values={};for(const {ck,keys} of checks)if(ck.checked)for(const k of keys){const raw=localStorage.getItem(k);if(raw===null)continue;let v;try{v=JSON.parse(raw)}catch{v=raw}values[k]=await validateBackup(k,v)}if(hist.checked)values['mil1n-desktop:'+ecoKey]=ecoCleanHistory(ecoState());const payload={format:'mil1n-portable-transfer-v1',at:new Date().toISOString(),values};if(drive.checked){const rows=await Mil1nDrive.read();if(rows.length)payload.drive={format:'mil1n-drive-backup-v1',entries:rows.map(({id,parent,kind,name,text})=>({id,parent,kind,name,text}))}}if(!Object.keys(values).length&&!payload.drive)throw Error(E('Нет выбранных данных','No selected data'));const box=await ecoEncrypt(payload,pw);downloadLocal(JSON.stringify(box),'mil1n-encrypted-'+dayKey()+'.json');status.textContent=E('Копия скачана. Храни пароль отдельно.','Backup downloaded. Keep your passphrase separately.')}catch(e){status.textContent=e.message}finally{pass.value='';twice.value='';btn.disabled=false}},true);
 exp.append(pass,twice,btn,status,ecoNode('p','muted',E('Не включаются пароли приложений, сессии аккаунтов и неподдерживаемые базы данных. Без пароля копию восстановить невозможно.','App passwords, account sessions and unsupported databases are excluded. Your backup cannot be recovered without its passphrase.')));p.append(exp);
 const imp=ecoNode('section','eco-card');imp.append(ecoNode('h3','',E('Восстановить на этом устройстве','Restore on this device')),ecoNode('p','muted',E('Закрой другие вкладки MIL1N и сохрани работу. Настройки из файла заменят только выбранные наборы. Файлы Drive импортируются в отдельную папку, без перезаписи.','Close other MIL1N tabs and save work. Only included settings are replaced. Drive files go into a new folder without overwriting.')));
 const file=ecoNode('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label',E('Зашифрованный файл','Encrypted backup file'));const unlock=ecoNode('input');unlock.type='password';unlock.maxLength=256;unlock.autocomplete='off';unlock.placeholder=E('Пароль копии','Backup passphrase');unlock.setAttribute('aria-label',unlock.placeholder);
 const info=ecoNode('p','muted');info.setAttribute('role','status');let payload=null;
 const restore=ecoButton(E('Применить копию','Apply backup'),async()=>{if(!payload)return;if([...runtimeSpaces.values()].some(m=>[...m.values()].some(s=>s.driveHasUnsaved?.()))){info.textContent=E('Сначала сохрани файлы Drive','Save Drive files first');return}if(!confirm(E('Заменить перечисленные настройки и импортировать копию Drive?','Replace listed settings and import Drive backup?')))return;restore.disabled=true;const previous=new Map();try{for(const [k,v] of Object.entries(payload.values)){previous.set(k,localStorage.getItem(k));localStorage.setItem(k,['todo.theme.v1','todo.accent.v1','mil1n-os:language'].includes(k)?v:JSON.stringify(v))}if(payload.drive)await Mil1nDrive.importBackup(Mil1nDrive.root,payload.drive);workspacesReady=false;for(const m of runtimeSpaces.values())for(const w of m.values())w.el.remove();location.reload()}catch(e){for(const [k,v] of previous)try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}info.textContent=e.message;restore.disabled=false}},true);restore.disabled=true;
 const decrypt=ecoButton(E('Расшифровать и проверить','Decrypt and inspect'),async()=>{decrypt.disabled=true;restore.disabled=true;payload=null;try{const f=file.files[0];if(!f||f.size>46*1024*1024)throw Error(E('Выбери корректный файл','Select a valid file'));const d=await ecoDecrypt(JSON.parse(await f.text()),unlock.value);if(d?.format!=='mil1n-portable-transfer-v1'||!d.values||typeof d.values!=='object'||Array.isArray(d.values))throw Error('Invalid transfer format');const values={};for(const [k,v] of Object.entries(d.values)){if(k==='mil1n-desktop:'+ecoKey)values[k]=ecoCleanHistory(v);else{if(!allowedBackupKeys.has(k))throw Error('Unknown key');values[k]=await validateBackup(k,v)}}if(d.drive&&(d.drive.format!=='mil1n-drive-backup-v1'||!Array.isArray(d.drive.entries)||d.drive.entries.length>500))throw Error('Invalid Drive backup');if(!Object.keys(values).length&&!d.drive)throw Error('Empty backup');payload={values,drive:d.drive||null};info.textContent=E('Проверено наборов настроек: ','Validated settings groups: ')+Object.keys(values).length+E(' · элементов Drive: ',' · Drive entries: ')+(payload.drive?.entries.length||0);restore.disabled=false}catch(e){info.textContent=e.message}finally{unlock.value='';decrypt.disabled=false}});file.onchange=()=>{payload=null;restore.disabled=true;info.textContent=''};
 imp.append(file,unlock,decrypt,info,restore);p.append(imp);
}
function showAssistant(state){
 const p=state.panel;panelHeading(p,E('MIL1N Помощник','MIL1N Assistant'),E('Локальные команды и действия с подтверждением. Это простой помощник на правилах, не подключённая модель ИИ. Текст не отправляется на сервер.','Local commands and confirmed actions. This is a rule-based helper, not a connected AI model. Text is not sent to a server.'));
 const card=ecoNode('section','eco-card');card.append(ecoNode('h3','',E('Что сделать?','What should I do?')));
 const prompt=ecoNode('textarea','eco-command');prompt.rows=4;prompt.maxLength=2000;prompt.placeholder=E('Например: создай заметку: План на завтра…','Example: create note: Tomorrow’s plan…');prompt.setAttribute('aria-label',E('Команда помощнику','Assistant command'));
 const answer=ecoNode('div','eco-assistant-result');answer.setAttribute('aria-live','polite');const preset=ecoNode('div','eco-template-grid');
 const examples=[[E('Задачи на сегодня','Tasks today'),E('покажи задачи','show tasks')],[E('Проектная студия','Project studio'),E('сценарий проект','project workflow')],[E('Новая заметка','New note'),E('создай заметку: ','create note: ')],[E('Найти файл','Find a file'),E('найди: ','find: ')]];
 for(const [label,ex] of examples)preset.append(ecoButton(label,()=>{prompt.value=ex;prompt.focus();if(!ex.endsWith(' '))analyse()}));
 function render(text,action,label){answer.replaceChildren(ecoNode('p','',text));if(action){const go=ecoButton(label,async()=>{go.disabled=true;try{await action();answer.replaceChildren(ecoNode('p','',E('Готово','Done')))}catch(e){answer.append(ecoNode('p','muted',e.message));go.disabled=false}},true);answer.append(go)}}
 function analyse(){const raw=prompt.value.trim(),q=raw.toLocaleLowerCase(locale);
 if(/^(покажи задачи|задачи на сегодня|show tasks|tasks today)$/.test(q)){const due=localTasks().filter(t=>!t.completed&&t.deadline&&t.deadline<=dayKey());answer.replaceChildren(ecoNode('p','',E('Задач со сроком сегодня или ранее: ','Tasks due today or earlier: ')+due.length),...due.slice(0,10).map(t=>ecoNode('p','',t.title)),ecoButton(E('Открыть To-Do','Open To-Do'),()=>open(map.get('To-Do'))));return}
 if(/^(сценарий проект|project workflow)$/.test(q)){render(E('Открою конструктор проектного пространства. Сценарий можно проверить до запуска.','Open the project workspace builder. Review before launching.'),()=>{open(map.get('@workflow'));win.get('@workflow')?.selectScenario?.('project')},E('Открыть конструктор','Open builder'));return}
 let m=raw.match(/^(?:создай заметку|create note)\s*:\s*([\s\S]+)$/i);if(m){const body=m[1].trim();if(!body)return;const filename=(body.split('\n')[0].replace(/[\\/\u0000-\u001f:.?*"<>|]/g,' ').trim().slice(0,40)||E('Заметка','Note'))+'-'+crypto.randomUUID().slice(0,6)+'.txt';render(E('Создам локальный файл в Drive: ','Create a local Drive file: ')+filename+'\n'+body,async()=>{const x=await Mil1nDrive.create(Mil1nDrive.root,'file',filename,body);await ecoOpenFile(x.id)},E('Подтвердить создание','Confirm creation'));return}
 m=raw.match(/^(?:найди|find)\s*:\s*(.+)$/i);if(m){const term=m[1];render(E('Открою локальный поиск: ','Open local search: ')+term,()=>{ecoPalette();const input=document.getElementById('eco-query');if(document.getElementById('eco-palette').open){input.value=term;ecoSelected=0;ecoSearch()}},E('Найти','Search'));return}
 render(E('Пока доступны четыре команды: покажи задачи, сценарий проект, создай заметку: текст, найди: запрос.','Four commands are supported: show tasks, project workflow, create note: text, find: query.'))}
 card.append(preset,prompt,ecoButton(E('Разобрать команду','Review command'),analyse,true),answer);p.append(card)
}
