const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MAX_BLOCKS = 1000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function calendarDate(day) {
  if (typeof day !== 'string' || !DAY.test(day)) return null;
  const d = new Date(day + 'T12:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === day ? d : null;
}
export function shiftCalendar(day, count) {
  const d = calendarDate(day);
  if (!d || !Number.isInteger(count)) return null;
  d.setUTCDate(d.getUTCDate() + count);
  const next = d.toISOString().slice(0, 10);
  return calendarDate(next) ? next : null;
}
export function weekMonday(day) {
  const d = calendarDate(day);
  return d ? shiftCalendar(day, -((d.getUTCDay()+6)%7)) : null;
}
export function weekDays(day) {
  const monday = weekMonday(day);
  return monday ? Array.from({length:7},(_,i)=>shiftCalendar(monday,i)).filter(Boolean) : [];
}
export function timeMinutes(value) {
  if (typeof value !== 'string' || !TIME.test(value)) return null;
  const [h,m] = value.split(':').map(Number);
  return h*60+m;
}
export function formatTime(minutes) {
  return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
}
export function validBlock(b, tasks) {
  const start = timeMinutes(b?.start);
  return Boolean(b && UUID.test(b.id) && typeof b.taskId === 'string' && tasks.some(t=>t.id===b.taskId)
    && calendarDate(b.date) && start !== null && Number.isInteger(b.minutes) && b.minutes>=5 && b.minutes<=720 && start+b.minutes<=1440);
}
export function blockConflict(block, blocks) {
  const start = timeMinutes(block.start);
  return blocks.find(b=>b.id!==block.id && b.date===block.date &&
    timeMinutes(b.start)!==null && start<timeMinutes(b.start)+b.minutes && timeMinutes(b.start)<start+block.minutes);
}
export function saveBlock(draft, block, editingId = null) {
  const blocks = draft.studio.blocks;
  if (!validBlock(block,draft.tasks)) throw new Error('Проверьте задачу, дату и время: 5–720 минут в пределах одного дня.');
  if (editingId && (editingId !== block.id || !blocks.some(b=>b.id===editingId))) throw new Error('Блок уже изменён или удалён.');
  if (!editingId && (blocks.length >= MAX_BLOCKS || blocks.some(b=>b.id===block.id))) throw new Error('Достигнут лимит блоков (1000) или идентификатор занят.');
  const conflict = blockConflict(block,blocks);
  if (conflict) throw new Error('Пересечение с блоком '+conflict.start+'–'+formatTime(timeMinutes(conflict.start)+conflict.minutes)+'.');
  draft.studio.blocks = editingId ? blocks.map(b=>b.id===editingId?{...block}:b) : [...blocks,{...block}];
}
const weekdays = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
function el(tag, cls, txt) { const n=document.createElement(tag); if(cls)n.className=cls; if(txt!==undefined)n.textContent=txt; return n; }
function button(text, fn, cls='secondary') { const b=el('button',cls,text); b.type='button'; b.addEventListener('click',fn);return b; }
const shortDate=day=>day.slice(8,10)+'.'+day.slice(5,7);
export function mountWeek(root,ctx) {
  let monday=weekMonday(ctx.today()), editingId=null, destroyed=false;
  root.classList.add('studio-week');
  const title=el('h2','', 'План недели');
  const intro=el('p','studio-week-note','Распределяйте задачи по времени. Блоки не меняют сроки задач и используют местное календарное время без часового пояса.');
  const nav=el('div','studio-week-nav'), range=el('strong'), grid=el('div','studio-week-grid');
  const status=el('p','studio-week-status');status.setAttribute('role','status');
  const form=el('form','studio-week-form');
  const task=el('select'),date=el('input'),start=el('input'),duration=el('input');
  date.type='date';date.required=true; start.type='time';start.required=true;duration.type='number';duration.min='5';duration.max='720';duration.step='1';duration.required=true; task.required=true;
  const submit=el('button','primary','Добавить блок');submit.type='submit';
  const cancel=button('Отмена',()=>resetForm());cancel.hidden=true;
  const actions=el('div','studio-week-actions');actions.append(submit,cancel);
  const formTitle=el('h3','','Новый блок');
  function label(name,input){const l=el('label');l.append(el('span','',name),input);return l;}
  form.append(formTitle,label('Задача',task),label('Дата',date),label('Начало',start),label('Минуты',duration),actions);
  const prev=button('←',()=>move(-7));prev.setAttribute('aria-label','Предыдущая неделя');
  const next=button('→',()=>move(7));next.setAttribute('aria-label','Следующая неделя');
  nav.append(prev,range,next,button('Сегодня',()=>{monday=weekMonday(ctx.today());render();}));
  root.replaceChildren(title,intro,nav,form,status,grid);
  function resetForm(day=ctx.today()){
    editingId=null;formTitle.textContent='Новый блок';submit.textContent='Добавить блок';cancel.hidden=true;
    date.value=day;start.value='09:00';duration.value='30';status.textContent='';
    refreshTasks();
  }
  function refreshTasks(){
    const keep=task.value, data=ctx.getData();
    const available=data.tasks.filter(t=>!t.completed || t.id===data.studio?.blocks?.find(b=>b.id===editingId)?.taskId);
    task.replaceChildren();
    const empty=el('option','','Выберите задачу');empty.value='';task.append(empty);
    for(const t of available){const option=el('option','',t.title+(t.completed?' (выполнена)':''));option.value=t.id;task.append(option);}
    if(available.some(t=>t.id===keep)) task.value=keep;
    submit.disabled=!available.length;
  }
  function move(amount){const d=shiftCalendar(monday,amount);if(d){monday=d;render();}}
  function edit(b){
    editingId=b.id;formTitle.textContent='Изменить блок';submit.textContent='Сохранить блок';cancel.hidden=false;
    refreshTasks();task.value=b.taskId;date.value=b.date;start.value=b.start;duration.value=String(b.minutes);status.textContent='';task.focus();
  }
  function remove(b){
    if(!confirm('Удалить этот блок? Сама задача останется.'))return;
    if(ctx.change('Блок удалён',draft=>{
      if(!draft.studio.blocks.some(item=>item.id===b.id))throw new Error('Блок уже удалён.');
      draft.studio.blocks=draft.studio.blocks.filter(item=>item.id!==b.id);
    })){if(editingId===b.id)resetForm();render();}
  }
  function render(){
    if(destroyed)return;
    const data=ctx.getData(),blocks=data.studio?.blocks||[],tasks=new Map(data.tasks.map(t=>[t.id,t]));
    if(editingId && !blocks.some(b=>b.id===editingId))resetForm();
    refreshTasks();
    const days=weekDays(monday);if(!days.length)return;
    range.textContent=shortDate(days[0])+' – '+shortDate(days.at(-1))+'.'+days.at(-1).slice(0,4);
    grid.replaceChildren();
    for(const [i,day] of days.entries()){
      const card=el('section','studio-week-day'); if(day===ctx.today())card.classList.add('studio-week-today');
      const list=blocks.filter(b=>b.date===day && validBlock(b,data.tasks)).sort((a,b)=>a.start.localeCompare(b.start));
      const total=list.reduce((sum,b)=>sum+b.minutes,0);
      card.append(el('h3','',weekdays[i]),el('small','',shortDate(day)+' · '+Math.floor(total/60)+' ч '+total%60+' мин'));
      if(!list.length)card.append(el('p','studio-week-empty','Свободно'));
      for(const b of list){
        const t=tasks.get(b.taskId),item=el('div','studio-week-block');
        if(t.completed)item.classList.add('studio-week-done');
        item.append(el('strong','studio-week-time',b.start+'–'+formatTime(timeMinutes(b.start)+b.minutes)),
          button(t.title,()=>ctx.openTask(b.taskId),'studio-week-task'));
        if(t.completed)item.append(el('small','','Выполнена'));
        const buttons=el('div','studio-week-actions');
        buttons.append(button('Изменить',()=>edit(b),'text-btn'),button('Удалить',()=>remove(b),'text-btn danger'));
        item.append(buttons);card.append(item);
      }
      card.append(button('+ Блок',()=>{resetForm(day);task.focus();},'secondary studio-week-add'));grid.append(card);
    }
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const id=editingId || crypto.randomUUID(),block={id,taskId:task.value,date:date.value,start:start.value,minutes:duration.valueAsNumber};
    const data=ctx.getData();
    try { saveBlock(structuredClone(data),block,editingId); }
    catch(error){status.textContent=error.message;return;}
    const currentEdit=editingId;
    if(ctx.change(currentEdit?'Блок обновлён':'Блок добавлен',draft=>saveBlock(draft,block,currentEdit))){
      monday=weekMonday(block.date);resetForm(block.date);render();status.textContent='Блок сохранён.';
    }else status.textContent='Не удалось сохранить блок. Проверьте актуальные данные.';
  });
  resetForm();render();
  return {update:render,destroy(){destroyed=true;root.replaceChildren();root.classList.remove('studio-week');}};
}
