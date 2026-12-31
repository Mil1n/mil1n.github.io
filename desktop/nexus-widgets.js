/* Widget Studio — local, opt-in and workspace scoped. No external requests. */
(function(root){
'use strict';
const KEY='mil1n-desktop:nexus-widgets-v1', IDS=['clock','calendar','weather','tasks','notes','games','radio','market'];
const TYPES={
 clock:['Часы','Clock','◷'], calendar:['Календарь','Calendar','▦'], weather:['Погода','Weather','☁'],
 tasks:['Задачи','Tasks','✓'], notes:['Заметка','Note','✎'], games:['Игры','Games','◆'], radio:['Радио','Radio','♫'], market:['STALZONE Market','STALZONE Market','↗']
};
const validSpace=id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/.test(id);
function normalize(value){
 const seen=new Set(),rows=[];
 for(const item of Array.isArray(value?.rows)?value.rows:[]){
  if(!IDS.includes(item?.id)||seen.has(item.id))continue;
  seen.add(item.id);rows.push({id:item.id,on:item.on===true,size:item.size==='large'?'large':'small'});
 }
 for(const id of IDS)if(!seen.has(id))rows.push({id,on:false,size:'small'});
 return {rows,legacy:value?.legacy!==false,note:typeof value?.note==='string'?value.note.slice(0,2000):''};
}
function readAll(storage){
 try{const raw=JSON.parse(storage.getItem(KEY)||'{}');return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};}catch{return {}}
}
function saveSpace(storage,id,value){
 if(!validSpace(id))return false;
 try{const all=readAll(storage);const cleaned={};for(const key of Object.keys(all).filter(validSpace).slice(0,30))if(key!==id)cleaned[key]=normalize(all[key]);cleaned[id]=normalize(value);storage.setItem(KEY,JSON.stringify(cleaned));return true;}catch{return false}
}
function cachedWeather(read,now=Date.now()){
 const recent=read('weatherPulseRecent',[]),city=Array.isArray(recent)?recent[0]:null;
 if(!city||typeof city.name!=='string'||city.name.length>150||!Number.isFinite(city.latitude)||!Number.isFinite(city.longitude))return null;
 const cached=read('weatherPulseForecast:'+city.name+'|'+city.latitude+'|'+city.longitude,null);
 const age=now-cached?.savedAt,temperature=cached?.weather?.current?.temperature_2m;
 if(!Number.isFinite(age)||age<0||age>72*3600000||!Number.isFinite(temperature)||temperature < -100||temperature>70)return null;
 return {city:city.name,temperature,savedAt:cached.savedAt,stale:age>15*60000};
}
// Deliberate file handoff only. The public web OS does not contact a private
// local server, request credentials, or receive portfolio/account information.
const MARKET_KEY='mil1n-desktop:market-summary-v1:';
function marketSummary(raw,now=Date.now()){
 const keys=['schema','region','createdAt','sourceAt','freshVariants','catalogVariants','qualifiedLots','bestScenarioProfit'];
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==keys.length||keys.some(k=>!Object.hasOwn(raw,k)))return null;
 const n=(v,max=1000000)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 if(raw.schema!=='mil1n-market-summary-v1'||typeof raw.region!=='string'||!/^[A-Z0-9_-]{1,12}$/.test(raw.region)||typeof raw.createdAt!=='string'||typeof raw.sourceAt!=='string'||raw.createdAt.length>40||raw.sourceAt.length>40)return null;
 const created=Date.parse(raw.createdAt),source=Date.parse(raw.sourceAt);
 if(!Number.isFinite(created)||!Number.isFinite(source)||created>now+60000||source>created||source<created-3600000||
    !n(raw.freshVariants)||!n(raw.catalogVariants)||!n(raw.qualifiedLots)||raw.freshVariants>raw.catalogVariants||raw.freshVariants===0||
    (raw.bestScenarioProfit===null?raw.qualifiedLots!==0:!n(raw.bestScenarioProfit,100000000000000)||raw.bestScenarioProfit===0||raw.qualifiedLots===0))return null;
 return Object.fromEntries(keys.map(k=>[k,raw[k]]));
}
function marketAge(raw,now=Date.now()){return Math.max(0,now-Date.parse(raw.sourceAt))}
function move(rows,id,target){const from=rows.findIndex(x=>x.id===id);if(from<0||target<0||target>=rows.length||from===target)return rows;const next=rows.slice();next.splice(target,0,...next.splice(from,1));return next;}
let env,studio,stack,layout,legacy=[],interval,space='',panel=null,drag=null;
const el=(tag,cls,text)=>{const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d};
const tr=(ru,en)=>env?.translate?.(ru,en)??ru;
const title=id=>tr(...TYPES[id].slice(0,2));
const locale=()=>env?.locale?.()||'ru-RU';
function button(text,label,action){const b=el('button','nwx-button',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=action;return b;}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
function current(){return normalize(readAll(localStorage)[env.spaceId()]);}
function launch(repo){env.open(repo);}
function save(value){
 if(!saveSpace(localStorage,env.spaceId(),value)){env.toast?.(tr('Не удалось сохранить виджеты','Unable to save widgets'));return false;}
 drawDesktop();return true;
}
function apply(mutator){const next=current();mutator(next);return save(next);}
function textAction(card,repo,label){card.append(button(label,label,()=>launch(repo)));}
function metric(card,value,detail){card.append(el('strong','nwx-metric',value),el('p','nwx-detail',detail));}
function cardContent(card,row,prefs){
 const date=new Date(),dateFmt=opts=>date.toLocaleDateString(locale(),opts);
 switch(row.id){
 case 'clock': metric(card,date.toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'}),dateFmt({weekday:'long',day:'numeric',month:'long'}));break;
 case 'calendar': metric(card,dateFmt({day:'numeric',month:'short'}),dateFmt({weekday:'long',year:'numeric'}));if(row.size==='large'){const grid=el('div','nwx-calendar');for(const day of (locale().startsWith('en')?['M','T','W','T','F','S','S']:['П','В','С','Ч','П','С','В']))grid.append(el('small','',day));const month=new Date(date.getFullYear(),date.getMonth(),1),offset=(month.getDay()+6)%7,days=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();for(let i=0;i<offset;i++)grid.append(el('span'));for(let i=1;i<=days;i++){const day=el('span',i===date.getDate()?'nwx-today':'',String(i));if(i===date.getDate())day.setAttribute('aria-current','date');grid.append(day)}card.append(grid);}textAction(card,'MIL1N-Planner',tr('Открыть Planner ↗','Open Planner ↗'));break;
 case 'weather': {
  const d=cachedWeather(read);if(d)metric(card,Math.round(d.temperature)+' °C',d.city+' · '+tr(d.stale?'Устаревший прогноз':'Сохранённый прогноз',d.stale?'Stale forecast':'Cached forecast')+' · '+new Date(d.savedAt).toLocaleString(locale(),{dateStyle:'short',timeStyle:'short'}));
  else metric(card,'—',tr('Нет сохранённого прогноза. Обнови его в Weather Pulse.','No saved forecast. Refresh it in Weather Pulse.'));
  textAction(card,'Weather-Pulse',tr('Открыть погоду ↗','Open weather ↗'));break;
 }
 case 'tasks': {
  const data=read('todo.v4.local',{}),tasks=(Array.isArray(data?.tasks)?data.tasks:[]).filter(t=>t&&typeof t.title==='string'&&!t.completed);
  metric(card,String(tasks.length),tr('активных задач · только количество','active tasks · count only'));textAction(card,'To-Do',tr('Открыть To-Do ↗','Open To-Do ↗'));break;
 }
 case 'notes': {
  const field=el('textarea','nwx-note');field.maxLength=2000;field.value=prefs.note;field.rows=row.size==='large'?5:2;field.placeholder=tr('Быстрая заметка…','Quick note…');field.setAttribute('aria-label',tr('Заметка рабочего пространства','Workspace note'));
  const status=el('small','nwx-detail',tr('Только в этом браузере','This browser only'));
  const originalSpace=env.spaceId();field.dataset.space=originalSpace;const write=()=>{if(env.spaceId()!==originalSpace)return;const next=current();next.note=field.value;if(saveSpace(localStorage,originalSpace,next)){status.textContent=tr('Сохранено локально','Saved locally');for(const other of document.querySelectorAll('.nwx-note'))if(other!==field&&other!==document.activeElement&&other.dataset.space===originalSpace)other.value=field.value;}else status.textContent=tr('Не сохранено','Not saved');};field.oninput=write;card.append(field,status);break;
 }
 case 'games': metric(card,String(env.gameLaunches?.()??0),tr('запусков игр через ОС','game launches through OS'));textAction(card,'@games',tr('Gaming Hub ↗','Gaming Hub ↗'));break;
 case 'radio': metric(card,'♫',tr('Открой плеер, чтобы включить радио. Без автозапуска.','Open the player to listen. No autoplay.'));textAction(card,'Radio-Online',tr('Открыть радио ↗','Open radio ↗'));break;
 case 'market': {
  const localSpace=env.spaceId(),key=MARKET_KEY+localSpace,raw=marketSummary(read(key,null)),fmt=n=>n.toLocaleString(locale());
  const freshness=el('small','nwx-detail nwx-market-age');
  if(raw){metric(card,fmt(raw.qualifiedLots),tr('подходящих лотов на момент выгрузки · ','qualifying lots at export · ')+raw.region);
   card.append(el('small','nwx-detail',tr('Свежие варианты: ','Fresh variants: ')+fmt(raw.freshVariants)+' / '+fmt(raw.catalogVariants)));
   if(marketAge(raw)<=30*60000&&raw.bestScenarioProfit!==null)card.append(el('small','nwx-detail nwx-market-profit',tr('Сценарная прибыль: ','Scenario profit: ')+fmt(raw.bestScenarioProfit)+' ₽'));
   freshness.textContent=marketAge(raw)>30*60000?tr('Устаревший снимок, не текущие цены','Stale snapshot, not current prices'):tr('Локальный снимок, не прямой эфир','Local snapshot, not live');
   freshness.dataset.source=raw.sourceAt; freshness.title=new Date(raw.sourceAt).toLocaleString(locale());card.append(freshness,el('small','nwx-detail',new Date(raw.createdAt).toLocaleString(locale(),{dateStyle:'short',timeStyle:'short'})));
  }else metric(card,'—',tr('Выгрузи сводку из INTELLIGENCE и выбери JSON.','Export a summary from INTELLIGENCE and choose its JSON.'));
  const control=el('input'); control.type='file';control.accept='.json,application/json';control.className='nwx-market-file';control.setAttribute('aria-label',tr('Импорт сводки STALZONE Market','Import STALZONE Market summary'));
  control.onchange=async()=>{const file=control.files?.[0];if(!file)return;try{
    if(file.size>4096)throw Error('size');const validated=marketSummary(JSON.parse(await file.text()));if(!validated)throw Error('invalid');
    if(env.spaceId()!==localSpace)return;
    const previous=marketSummary(read(key,null));if(previous&&Date.parse(validated.createdAt)<Date.parse(previous.createdAt)&&!confirm(tr('Заменить новым импортом более свежий снимок?','Replace the newer stored snapshot with this older import?')))return;
    localStorage.setItem(key,JSON.stringify(validated));drawDesktop();if(panel?.isConnected)renderPanel(panel);env.toast?.(tr('Сводка сохранена только в браузере','Summary stored in this browser only'));
   }catch{env.toast?.(tr('Некорректный файл сводки. Предыдущий снимок сохранён.','Invalid summary file. Previous snapshot retained.'))}finally{control.value=''}};
  card.append(control,el('small','nwx-detail',tr('Только этот браузер и пространство. Без облака и доступа к аккаунту.','This browser and workspace only. No cloud or account access.')));
  if(raw)card.append(button(tr('Удалить снимок','Clear snapshot'),tr('Удалить локальную сводку','Clear local market summary'),()=>{if(env.spaceId()!==localSpace||!confirm(tr('Удалить только локальную сводку рынка?','Clear only the local market summary?')))return;try{localStorage.removeItem(key);drawDesktop();if(panel?.isConnected)renderPanel(panel)}catch{env.toast?.(tr('Не удалось удалить','Unable to clear'))}}));
  break;
 }

 }
}
function createCard(row,prefs){const card=el('article','nwx-card nwx-'+row.size);card.dataset.widget=row.id;const head=el('div','nwx-card-head');head.append(el('span','nwx-symbol',TYPES[row.id][2]),el('h3','',title(row.id)));card.append(head);cardContent(card,row,prefs);return card;}
function renderCards(parent,prefs){
 const rows=prefs.rows.filter(x=>x.on);const wide=row=>row.size==='large'||['calendar','weather','notes','radio','market'].includes(row.id);
 const cards=rows.map(row=>createCard(row,prefs));
 for(let i=0;i<rows.length;i++){if(wide(rows[i]))continue;if(i+1<rows.length&&!wide(rows[i+1])){i++;continue;}cards[i].classList.add('nwx-unpaired');}
 parent.replaceChildren(...cards);
}
function refreshCardBodies(){
 if(!layout)return;
 const prefs=current();
 for(const card of [...layout.children,...(panel?.isConnected&&panel.dataset.nwxSpace===env.spaceId()?panel.querySelectorAll('.nwx-preview > .nwx-card'):[])]){const row=prefs.rows.find(x=>x.id===card.dataset.widget);if(!row||row.id==='notes'||card.contains(document.activeElement))continue;if(row.id==='market'){const age=card.querySelector('.nwx-market-age');if(age&&Date.now()-Date.parse(age.dataset.source)>30*60000){age.textContent=tr('Устаревший снимок, не текущие цены','Stale snapshot, not current prices');card.querySelector('.nwx-market-profit')?.remove()}continue;}const heading=card.firstChild;card.replaceChildren(heading);cardContent(card,row,prefs);}
}
function drawDesktop(){
 if(!layout)return;
 const prefs=current();space=env.spaceId();
 for(const item of legacy)item.classList.toggle('nwx-legacy-off',!prefs.legacy);
 renderCards(layout,prefs);
 studio.textContent=tr('Настроить виджеты','Customize widgets')+' · '+prefs.rows.filter(x=>x.on).length;
}
function renderPanel(target){
 panel=target;target.dataset.nwxSpace=env.spaceId();const scroll=target.scrollTop;
 const prefs=current(),id=env.spaceId(),section=el('section','nwx-studio');section.setAttribute('aria-label','Widget Studio');
 section.append(el('h3','nwx-title','Widget Studio'),el('p','nwx-detail',tr('Свой набор для каждого пространства. Виджеты выключены, пока ты их не включишь. Данные не отправляются в сеть.','A setup for each workspace. Widgets are off until enabled. No data leaves this browser.')));
 const old=el('label','nwx-switch');const checked=el('input');checked.type='checkbox';checked.checked=prefs.legacy;checked.onchange=()=>{if(env.spaceId()===id&&apply(p=>p.legacy=checked.checked))renderPanel(target)};old.append(checked,el('span','',tr('Показывать прежние виджеты','Show previous widgets')));section.append(old);
 const list=el('div','nwx-list'),preview=el('div','nwx-preview');
 const mutate=(fn,focusId,control)=>{if(env.spaceId()!==id)return;if(apply(fn)){renderPanel(target);if(focusId){const rowEl=[...target.querySelectorAll('.nwx-editor-row')].find(e=>e.dataset.widget===focusId);rowEl?.querySelector('[data-control="'+control+'"]')?.focus();}}};
 prefs.rows.forEach((row,index)=>{
  const item=el('div','nwx-editor-row');item.dataset.widget=row.id;
  const handle=el('span','nwx-grip','⠿');handle.draggable=true;handle.setAttribute('aria-hidden','true');handle.title=tr('Перетащить','Drag to reorder');
  handle.ondragstart=e=>{drag={id:row.id,space:id};e.dataTransfer.setData('text/plain',row.id);e.dataTransfer.effectAllowed='move';};
  handle.ondragend=()=>{drag=null;list.querySelectorAll('.nwx-drop').forEach(x=>x.classList.remove('nwx-drop'))};
  item.ondragover=e=>{if(drag?.space===id){e.preventDefault();item.classList.add('nwx-drop');}};
  item.ondragleave=()=>item.classList.remove('nwx-drop');
  item.ondrop=e=>{if(drag?.space!==id)return;e.preventDefault();const source=drag.id;drag=null;mutate(p=>p.rows=move(p.rows,source,index));};
  const label=el('label','nwx-switch'),toggle=el('input');toggle.type='checkbox';toggle.checked=row.on;toggle.dataset.control='toggle';toggle.onchange=()=>mutate(p=>p.rows[index].on=toggle.checked,row.id,'toggle');label.append(toggle,el('span','',TYPES[row.id][2]+' '+title(row.id)));
  const size=el('select','nwx-size');size.setAttribute('aria-label',title(row.id)+' · '+tr('Размер','Size'));size.dataset.control='size';for(const value of ['small','large']){const o=el('option','',value==='small'?tr('Компактный','Compact'):tr('Большой','Large'));o.value=value;size.append(o);}size.value=row.size;size.onchange=()=>mutate(p=>p.rows[index].size=size.value,row.id,'size');
  const up=button('↑',title(row.id)+' · '+tr('Выше','Move up'),()=>mutate(p=>p.rows=move(p.rows,row.id,index-1),row.id,'up'));up.disabled=index===0;up.dataset.control='up';
  const down=button('↓',title(row.id)+' · '+tr('Ниже','Move down'),()=>mutate(p=>p.rows=move(p.rows,row.id,index+1),row.id,'down'));down.disabled=index===prefs.rows.length-1;down.dataset.control='down';
  item.append(handle,label,size,up,down);list.append(item);
 });
 section.append(list,el('h4','nwx-title',tr('Активные виджеты','Active widgets')));
 renderCards(preview,prefs);
 if(!preview.children.length)preview.append(el('p','nwx-detail',tr('Выбери виджет сверху.','Choose a widget above.')));
 section.append(preview);
 const prior=target.querySelector('.nwx-studio');if(prior)prior.replaceWith(section);else target.prepend(section);target.scrollTop=scroll;
}
function init(options){
 if(layout)return;
 env=options;stack=document.getElementById('widget-stack');if(!stack)return;
 legacy=Array.from(stack.children);
 studio=button('Widget Studio','Widget Studio',()=>launch('@widgets'));studio.classList.add('nwx-launch');
 layout=el('div','nwx-layout');stack.prepend(studio,layout);drawDesktop();
 interval=setInterval(()=>{if(space!==env.spaceId()){drawDesktop();return;}refreshCardBodies();},10000);
 window.addEventListener('storage',e=>{if(e.key===KEY){drawDesktop();if(panel?.isConnected)renderPanel(panel);}else if(e.key===MARKET_KEY+env.spaceId()){drawDesktop();if(panel?.isConnected)renderPanel(panel);}else if(e.key?.startsWith('weatherPulse')||e.key==='todo.v4.local')refreshCardBodies();});
}
function refresh(){if(!layout)return;drawDesktop();}
const api={init,renderPanel,refresh,normalize,move,saveSpace,cachedWeather,marketSummary,marketAge};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NexusWidgets=api;
})(typeof window!=='undefined'?window:globalThis);
