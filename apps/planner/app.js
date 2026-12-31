import {KEY,MAX_BYTES,empty,normalize,makeItem,mergeBackup,backup,dayKey,weekStart,shiftDay,shiftMonth,daysFor,metrics,overlap,ics,todoRead,habitRead} from './model.mjs';
const $=id=>document.getElementById(id);
const words={
 headline:['Твой день под контролем.','Make time for what matters.'],intro:['Собирай события, дедлайны и время для важных дел в одном календаре.','Events, deadlines and focused time in one calendar.'],new:['＋ Запланировать','＋ Plan something'],schedule:['РАСПИСАНИЕ','SCHEDULE'],today:['Сегодня','Today'],month:['Месяц','Month'],week:['Неделя','Week'],agenda:['Повестка','Agenda'],event:['Событие','Event'],task:['Задача','Task'],block:['Тайм-блок','Time block'],planned:['Запланировано','Planned'],habit:['Привычка','Habit'],dayPlan:['ПЛАН ДНЯ','DAY PLAN'],connected:['Локальные источники','Local sources'],sourceHelp:['Необязательный просмотр данных из приложений на этом устройстве. Только чтение.','Optional read-only views of app data on this device.'],sourceScope:['Только гостевой To-Do; гибкие недельные привычки показываются по фактическим отметкам.','Guest To-Do only; flexible weekly habits show recorded entries only.'],refresh:['↻ Обновить источники','↻ Refresh sources'],data:['Личные данные','Personal data'],privacy:['Всё в браузере. Резервная копия и календарь включают только твои записи Planner, не данные других приложений.','Everything stays in this browser. Backups and calendar exports contain Planner entries only, not other app data.'],import:['Импорт JSON','Import JSON'],title:['Название','Title'],kind:['Тип','Type'],category:['Категория','Category'],personal:['Личное','Personal'],work:['Работа','Work'],study:['Учёба','Study'],health:['Здоровье','Health'],other:['Другое','Other'],date:['Дата','Date'],start:['Начало / срок','Start / due time'],duration:['Длительность (мин.)','Duration (min.)'],notes:['Заметки','Notes'],done:['Выполнено','Completed'],save:['Сохранить','Save'],delete:['Удалить','Delete'],edit:['Редактировать','Edit'],empty:['На этот день ничего не запланировано.','Nothing planned for this day.'],on:['Чтение','Read only'],off:['Выкл.','Off'],ready:['Доступно','Available'],missing:['Нет данных','No data'],error:['Ошибка чтения','Read error'],total:['Записей Planner за период','Planner entries in period'],tasks:['Задачи Planner за период','Planner tasks in period'],overdue:['Просрочено всего','Total overdue'],focus:['Тайм-блоки за период','Time blocks in period'],completed:['Выполнено','Completed'],min:['мин','min'],saved:['Сохранено локально.','Saved locally.'],invalid:['Проверь поля: дата, время и длительность должны быть допустимыми.','Check the date, time and duration.'],conflict:['Данные изменились в другой вкладке. Перезагрузи страницу перед редактированием.','Data changed in another tab. Reload before editing.'],corrupt:['Данные повреждены или недоступны. Исходная копия не изменена.','Data is damaged or unavailable. Original copy preserved.'],fail:['Не удалось сохранить. Проверь доступное место.','Could not save; check available space.'],imported:['Копия объединена. Существующие записи сохранены.','Backup merged. Existing entries preserved.'],badImport:['Импорт отклонён: неверная схема, конфликт записи или слишком большой файл. Данные не изменены.','Import rejected: invalid schema, conflicting entry or oversized file. Data unchanged.'],overlap:['Время пересекается с другой записью. Сохранить всё равно?','This time overlaps another entry. Save anyway?'],confirmDelete:['Удалить выбранную запись?','Delete this entry?'],allDay:['Весь день','All day'],readOnly:['Только чтение','Read only'],frozen:['Заморозка','Frozen'],more:['ещё','more'],sourceRefreshed:['Источники обновлены.','Sources refreshed.'],prev:['Назад','Previous'],next:['Вперёд','Next'],close:['Закрыть','Close'],newDay:['Добавить запись','Add entry'],calendar:['Календарь','Calendar']
};
let lang;try{lang=localStorage.getItem('mil1n-os:language')==='en'?'en':'ru'}catch{lang='ru'}
const t=k=>words[k]?.[lang==='en'?1:0]??k;
const format=(v,opt)=>new Date(v+'T12:00:00').toLocaleDateString(lang,opt);
let selected=dayKey(),mode='month',editing=null,raw=null,blocked=false,state=empty(),message='';
try{raw=localStorage.getItem(KEY);if(raw!==null)state=normalize(JSON.parse(raw))}catch{blocked=true;message='corrupt'}
function setStatus(key){message=key;$('status').textContent=t(key)}
function persist(next){
 if(blocked){setStatus('corrupt');return false}
 try{
 if(localStorage.getItem(KEY)!==raw){setStatus('conflict');return false}
 const validated=normalize(next),serialized=JSON.stringify(validated);
 localStorage.setItem(KEY,serialized);state=validated;raw=serialized;setStatus('saved');return true;
 }catch{setStatus('fail');return false}
}
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
const sorted=rows=>[...rows].sort((a,b)=>(a.start||'00:00').localeCompare(b.start||'00:00')||a.title.localeCompare(b.title));
const srcStatus=(target,enabled,value)=>{$(target+'Status').textContent=t(enabled?(value.state==='ready'?'ready':value.state==='empty'?'missing':'error'):'off')};
function range(){if(mode==='month'){const from=selected.slice(0,7)+'-01';return [from,shiftDay(shiftMonth(from,1),-1)]}const from=weekStart(selected);return [from,shiftDay(from,6)]}
function render(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
 $('lang').textContent=lang==='ru'?'EN':'RU';$('previous').setAttribute('aria-label',t('prev'));$('next').setAttribute('aria-label',t('next'));$('cancel').setAttribute('aria-label',t('close'));$('addDay').setAttribute('aria-label',t('newDay'));$('grid').setAttribute('aria-label',t('calendar'));
 if(editing!==null)$('editorTitle').textContent=t('edit');
 $('todo').checked=state.sources.todo;$('habits').checked=state.sources.habits;
 const days=daysFor(selected,mode==='month'?'month':'week');
 const reader=key=>localStorage.getItem(key);
 const todo=state.sources.todo?todoRead(reader):{items:[]};
 const habits=state.sources.habits?habitRead(reader,[...new Set([...days,selected])]):{items:[]};
 srcStatus('todo',state.sources.todo,todo);srcStatus('habits',state.sources.habits,habits);
 const all=[...state.items,...todo.items,...habits.items],byDay=new Map();
 for(const x of all){if(!byDay.has(x.date))byDay.set(x.date,[]);byDay.get(x.date).push(x)}
 const [from,to]=range();const m=metrics(state.items,from,to);
 $('metrics').replaceChildren();
 for(const [label,value] of [['total',m.total],['tasks',m.done+' / '+m.tasks],['overdue',m.overdue],['focus',m.completedMinutes+' / '+m.minutes+' '+t('min')]]){
 const card=el('div','metric');card.append(el('strong','',value),el('span','',t(label)));$('metrics').append(card)}
 $('period').textContent=mode==='month'?format(selected,{month:'long',year:'numeric'}):format(from,{day:'numeric',month:'short'})+' — '+format(to,{day:'numeric',month:'short',year:'numeric'});
 $('selected').textContent=format(selected,{weekday:'long',day:'numeric',month:'long'});
 for(const key of ['month','week','agenda'])$(key).setAttribute('aria-pressed',String(mode===key));
 const grid=$('grid');grid.replaceChildren();grid.className='grid '+(mode==='week'?'weekgrid':mode==='agenda'?'agendaGrid':'');
 if(mode!=='agenda')for(const d of days.slice(0,7))grid.append(el('div','weekday',format(d,{weekday:'short'})));
 for(const d of days){
 const rows=sorted(byDay.get(d)||[]);
 const c=el('button','cell'+(d===selected?' active':'')+(d===dayKey()?' today':'')+(mode==='month'&&d.slice(0,7)!==selected.slice(0,7)?' outside':''));
 c.type='button';c.dataset.day=d;c.disabled=d<'1900-01-01'||d>'2199-12-31';c.setAttribute('aria-pressed',String(d===selected));c.setAttribute('aria-label',d+' · '+rows.length);
 c.append(el('span','daynum',mode==='agenda'?format(d,{weekday:'long',day:'numeric',month:'short'}):Number(d.slice(8))));
 const limit=mode==='month'?2:mode==='week'?7:rows.length;
 for(const x of rows.slice(0,limit)){const line=el('span','eventline '+x.kind,(x.done?'✓ ':x.start?x.start+' ':'')+x.title);line.title=x.title+(x.source?' · '+(x.source==='todo'?'To-Do':'Habit Tracker'):'');c.append(line)}
 if(rows.length>limit)c.append(el('span','more','+'+(rows.length-limit)+' '+t('more')));
 c.addEventListener('click',()=>{selected=d;render()});grid.append(c)}
 const list=$('timeline'),rows=sorted(byDay.get(selected)||[]);list.replaceChildren();
 if(!rows.length)list.append(el('div','empty',t('empty')));
 for(const x of rows){
 const row=el('article','row'),detail=el('div','detail'),title=el('strong',x.done?'done':'',x.title);
 const time=x.start?(x.duration?x.start+' · '+x.duration+' '+t('min'):x.start):t('allDay');
 detail.append(title,el('p','',t(x.kind)+' · '+time+(x.category?' · '+t(x.category):'')+(x.frozen?' · '+t('frozen'):'')));
 if(x.notes)detail.append(el('p','',x.notes));
 if(x.source){detail.append(el('p','', (x.source==='todo'?'Task Studio':'Habit Tracker')+' · '+t('readOnly')))}
 row.append(detail);
 if(!x.source){
 const check=el('button','',x.done?'↶':'✓');check.setAttribute('aria-label',t('done')+' '+x.title);check.onclick=()=>{if(persist({...state,items:state.items.map(i=>i.id===x.id?{...i,done:!i.done}:i)}))render()};
 const edit=el('button','','✎');edit.setAttribute('aria-label',t('edit')+' '+x.title);edit.onclick=()=>openEditor(x);row.append(check,edit)}
 list.append(row)}
 setStatus(message)
}
function updateKind(){
 const task=$('kind').value==='task';const block=$('kind').value==='block';$('start').required=block;
 $('durationRow').hidden=task||!$('start').value;$('duration').required=!$('durationRow').hidden;
}
function openEditor(item){
 editing=item?.id??null;$('editorTitle').textContent=t(editing?'edit':'new');
 for(const k of ['title','date','start','duration','category','kind','notes'])$(k).value=item?.[k]??({title:'',date:selected,start:'',duration:60,category:'personal',kind:'event',notes:''}[k]);
 if(item?.duration===0)$('duration').value=60;
 $('done').checked=item?.done??false;$('delete').hidden=!editing;$('formStatus').textContent='';updateKind();$('editor').showModal();$('title').focus();
}
$('new').onclick=$('addDay').onclick=()=>openEditor();
$('cancel').onclick=()=> $('editor').close();
$('kind').onchange=$('start').oninput=updateKind;
$('form').onsubmit=e=>{
 e.preventDefault();try{
 const kind=$('kind').value,start=$('start').value;
 const value=makeItem({id:editing||undefined,kind,title:$('title').value,date:$('date').value,start,duration:kind==='task'||!start?0:Number($('duration').value),category:$('category').value,notes:$('notes').value,done:$('done').checked});
 if(overlap(state.items,value)&&!confirm(t('overlap')))return;
 const items=editing?state.items.map(x=>x.id===editing?value:x):[...state.items,value];
 if(persist({...state,items})){selected=value.date;$('editor').close();render()}else $('formStatus').textContent=t(message)
 }catch{$('formStatus').textContent=t('invalid')}
};
$('delete').onclick=()=>{if(editing&&confirm(t('confirmDelete'))&&persist({...state,items:state.items.filter(x=>x.id!==editing)})){$('editor').close();render()}};
for(const view of ['month','week','agenda'])$(view).onclick=()=>{mode=view;render()};
$('today').onclick=()=>{selected=dayKey();render()};
function move(n){const next=mode==='month'?shiftMonth(selected,n):shiftDay(selected,7*n);if(next>='1900-01-01'&&next<='2199-12-31'){selected=next;render()}}
$('previous').onclick=()=>move(-1);$('next').onclick=()=>move(1);
for(const source of ['todo','habits'])$(source).onchange=()=>{persist({...state,sources:{...state.sources,[source]:$(source).checked}});render()};
$('refresh').onclick=()=>{setStatus('sourceRefreshed');render()};
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';render()};
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('ics').onclick=()=>download('mil1n-planner.ics',ics(state.items),'text/calendar;charset=utf-8');
$('export').onclick=()=>download('mil1n-planner.json',JSON.stringify(backup(state),null,2),'application/json');
$('import').onchange=async()=>{const f=$('import').files[0];$('import').value='';if(!f)return;try{if(f.size>MAX_BYTES)throw Error();const v=mergeBackup(state,JSON.parse(await f.text()));if(persist(v)){setStatus('imported');render()}}catch{setStatus('badImport')}};
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)setStatus('conflict');if(e.key==='mil1n-os:language'){lang=e.newValue==='en'?'en':'ru';render()}else if((state.sources.todo&&e.key?.startsWith('todo.'))||(state.sources.habits&&e.key?.startsWith('better-')))render()});
render();
