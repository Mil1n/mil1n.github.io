import { isFocus } from './statistics.js';
import { dayKey, shiftDay } from './time.js';

// Own local planner: blocks never mutate timers, tasks or the historical completion log.
export const DAY_KEY = 'day-planner';
export const MAX_BLOCKS = 1000, MAX_DAY = 64;
const MAX_DATE = '2200-12-31', MIN_DATE = '1900-01-01';
const fail = () => { throw new Error('Invalid planner data'); };
const text = (value,max=100,optional=false) => {
  if(typeof value !== 'string'||value.length>max||/[\u0000-\u001f\u007f]/.test(value)||(!optional&&!value.trim()))fail();
  return value.trim();
};
export function validDay(date){
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<MIN_DATE||date>MAX_DATE)return false;
  const d=new Date(date+'T12:00');return !Number.isNaN(d.getTime())&&dayKey(d)===date;
}
export function minutes(value){
  if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
  const [h,m]=value.split(':').map(Number);return h*60+m;
}
export function cleanTask(task){
  if(!task||typeof task!=='object')fail();text(task.name,100);text(task.category,40,true);return {name:task.name,category:task.category};
}
const taskKey=task=>JSON.stringify([task.name,task.category]);
export function validatePlan(input){
  if(!Array.isArray(input)||input.length>MAX_BLOCKS)fail();
  const seen=new Set(),counts=new Map();
  return Array.from(input,b=>{
    if(!b||typeof b!=='object'||!validDay(b.date)||typeof b.id!=='string'||!/^[\w-]{1,80}$/.test(b.id)||seen.has(b.id))fail();
    const begin=minutes(b.start),end=minutes(b.end);if(begin===null||end===null||end<=begin)fail();
    if(b.actual!==null&&(!Number.isInteger(b.actual)||b.actual<0||b.actual>1440))fail();
    const count=(counts.get(b.date)||0)+1;if(count>MAX_DAY)fail();counts.set(b.date,count);seen.add(b.id);
    return {id:b.id,date:b.date,start:b.start,end:b.end,title:text(b.title),task:b.task===null?null:cleanTask(b.task),actual:b.actual};
  });
}
export function readPlan(ctx){try{const raw=ctx.load(DAY_KEY,[]);return {blocks:validatePlan(raw),bad:false};}catch{return {blocks:[],bad:true};}}
export function overlapIds(blocks){
  const collisions=new Set();for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
    const a=blocks[i],b=blocks[j];if(a.date===b.date&&minutes(a.start)<minutes(b.end)&&minutes(b.start)<minutes(a.end)){collisions.add(a.id);collisions.add(b.id);}
  }return collisions;
}
export function summaryForDay(blocks,history,date){
  const rows=blocks.filter(b=>b.date===date).slice().sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||a.id.localeCompare(b.id));
  const intervals=rows.map(b=>[minutes(b.start),minutes(b.end)]);let covered=0,lastStart=null,lastEnd=null;
  for(const [a,b] of intervals){if(lastEnd===null||a>lastEnd){if(lastStart!==null)covered+=lastEnd-lastStart;lastStart=a;lastEnd=b;}else lastEnd=Math.max(lastEnd,b);}
  if(lastStart!==null)covered+=lastEnd-lastStart;
  const tasks=new Map();for(const b of rows)if(b.task&&!tasks.has(taskKey(b.task)))tasks.set(taskKey(b.task),{task:b.task,seconds:0,count:0});
  let allFocus=0,loggedFocus=0;
  for(const h of Array.isArray(history)?history:[]){
    if(!h||h.day!==date||!isFocus(h)||typeof h.duration!=='number'||!Number.isFinite(h.duration)||h.duration<0)continue;
    allFocus+=h.duration;
    if(!h.task)continue;let key;try{key=taskKey(cleanTask(h.task));}catch{continue;}
    const record=tasks.get(key);if(!record)continue;record.seconds+=h.duration;record.count++;loggedFocus+=h.duration;
  }
  return {rows,planned:intervals.reduce((sum,[a,b])=>sum+b-a,0),covered,manual:rows.reduce((sum,b)=>sum+(b.actual??0),0),manualCount:rows.filter(b=>b.actual!==null).length,allFocus,loggedFocus,tasks:[...tasks.values()],overlaps:overlapIds(rows)};
}
const makeId=()=>globalThis.crypto?.randomUUID?.()||'day-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const taskLabel=task=>task.name+(task.category?' · '+task.category:'');

export function mount(ctx){
  const {root}=ctx,d=root.ownerDocument,w=d.defaultView;
  const t=(ru,en)=>ctx.tr?ctx.tr(ru,en):ctx.lang==='en'?en:ru;
  const dateDefault=dayKey(Date.now());let date=validDay(dateDefault)?dateDefault:'2026-01-01';
  const restored=readPlan(ctx);let blocks=restored.blocks, editing='', message=restored.bad?t('Сохранённый план повреждён; данные таймера не затронуты.','Saved planner data is invalid; timer data is untouched.'):'';
  let draft={title:'',start:'09:00',end:'10:00',task:null,actual:''};
  const el=(tag,content='',cls='')=>{const e=d.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e;};
  const button=(label,fn)=>{const e=el('button',label,'ts-btn');e.type='button';e.addEventListener('click',fn);return e;};
  const row=(...children)=>{const e=el('div','','ts-row');e.append(...children);return e;};
  const label=(title,field)=>{const e=el('label');field.setAttribute('aria-label',title);e.append(el('span',title),field);return e;};
  const mins=v=>`${Math.floor(v/60)} ${t('ч','h')} ${v%60} ${t('мин','min')}`;
  function seconds(v){v=Math.round(v);return `${mins(Math.floor(v/60))}${v%60?` ${v%60} ${t('с','s')}`:''}`;}
  const reset=()=>{editing='';draft={title:'',start:'09:00',end:'10:00',task:null,actual:''};};
  function moveDate(next){if(!validDay(next)){message=t('Неверная дата.','Invalid date.');render();return;}date=next;reset();message='';render();}
  function save(next,success){try{const checked=validatePlan(next);blocks=checked;let ok;try{ok=ctx.save(DAY_KEY,blocks)!==false;}catch{ok=false;}message=ok?success:t('Не удалось сохранить в браузере. Изменения действуют до перезагрузки.','Browser storage failed. Changes last until reload.');return true;}catch{message=t('Проверьте время, заголовок и лимит блоков (64 в день).','Check times, title and block limit (64 per day).');return false;}}
  function commit(){
    const raw=draft.actual.trim();let actual=null;if(raw){if(!/^\d{1,4}$/.test(raw)||Number(raw)>1440){message=t('Факт вручную: от 0 до 1440 минут.','Manual actual: 0 to 1440 minutes.');render();return;}actual=Number(raw);}
    const block={id:editing||makeId(),date,start:draft.start,end:draft.end,title:draft.title,task:draft.task,actual};
    if(save(editing?blocks.map(b=>b.id===editing?block:b):[...blocks,block],t('Блок сохранён.','Block saved.')))reset();render();
  }
  function field(key,title,type,max){const e=el('input');e.type=type;if(max)e.maxLength=max;e.value=draft[key];e.oninput=()=>{draft[key]=e.value;};return label(title,e);}
  function render(){
    root.replaceChildren(el('h2',t('План дня','Day planner')),el('p',t('Расписание и фактический фокус из истории — в одном месте. План не запускает таймер автоматически.','Plan your schedule and compare with focus sessions. Blocks never start a timer automatically.')));
    const status=el('p',message,'ts-status');status.setAttribute('role','status');root.append(status);
    const picker=el('input');picker.type='date';picker.min=MIN_DATE;picker.max=MAX_DATE;picker.value=date;picker.onchange=()=>moveDate(picker.value);
    root.append(row(button(t('← День','← Day'),()=>moveDate(dayKey(shiftDay(new Date(date+'T12:00'),-1)))),label(t('Дата','Date'),picker),button(t('День →','Day →'),()=>moveDate(dayKey(shiftDay(new Date(date+'T12:00'),1)))),button(t('Сегодня','Today'),()=>moveDate(dateDefault))));
    let history=[],current=[];try{history=ctx.getHistory()||[];}catch{}try{current=ctx.getTasks()||[];}catch{}
    const stats=summaryForDay(blocks,history,date);const report=el('section','','ts-card');report.append(el('h3',t('План и факт','Plan and actual')),
      el('p',`${t('Запланировано (сумма блоков)','Planned (sum of blocks)')}: ${mins(stats.planned)} · ${t('Без повторного учёта пересечений','Covered without counting overlaps twice')}: ${mins(stats.covered)}`),
      el('p',`${t('Фокус по связанным задачам','Logged focus for linked tasks')}: ${seconds(stats.loggedFocus)} · ${t('Весь фокус за день','All focus for the day')}: ${seconds(stats.allFocus)}`),
      el('p',`${t('Факт вручную (отдельно)','Manual actual (separate)')}: ${stats.manualCount?mins(stats.manual):t('нет данных','no data')}`),
      el('small',t('История учитывается по сохранённой дате завершения и точным имени/категории задачи. Повторы одной задачи в блоках не удваивают её фокус. Это длительность сессий, не измерение времени на часах. Ручной факт не прибавляется к фокусу.','History uses the stored completion day and exact task name/category. Multiple blocks for one task do not duplicate focus. These are session durations, not measured wall-clock time. Manual actual is separate.')));
    if(stats.tasks.length){const list=el('ul');for(const task of stats.tasks)list.append(el('li',`${taskLabel(task.task)} · ${seconds(task.seconds)} · ${task.count} ${t('сесс.','sessions')}`));report.append(list);}
    if(stats.overlaps.size){const warning=el('p',t('⚠ Некоторые блоки пересекаются. Время не изменено автоматически.','⚠ Some blocks overlap. No times were changed.'),'ts-warning');warning.setAttribute('role','status');report.append(warning);}
    root.append(report);
    const list=el('section','','ts-card');list.append(el('h3',t('Блоки дня','Day blocks')));if(!stats.rows.length)list.append(el('p',t('На этот день ничего не запланировано.','Nothing planned for this day.')));
    for(const block of stats.rows){const title=el('div');title.append(el('strong',`${block.start}–${block.end} · ${block.title}`));if(block.task)title.append(el('p',taskLabel(block.task)));if(block.actual!==null)title.append(el('p',`${t('Факт вручную','Manual actual')}: ${mins(block.actual)}`));if(stats.overlaps.has(block.id))title.append(el('p',t('Пересечение','Overlap'),'ts-warning'));
      const entry=row(title,button(t('Изменить','Edit'),()=>{editing=block.id;draft={title:block.title,start:block.start,end:block.end,task:block.task,actual:block.actual===null?'':String(block.actual)};message='';render();}),button(t('Удалить','Delete'),()=>{if(w.confirm(t('Удалить этот блок?','Delete this block?'))){if(save(blocks.filter(b=>b.id!==block.id),t('Блок удалён.','Block removed.'))&&editing===block.id)reset();render();}}));entry.classList.add('ts-card');list.append(entry);}
    root.append(list);
    const editor=el('section','','ts-card');editor.append(el('h3',editing?t('Изменить блок','Edit block'):t('Новый блок','New block')),field('title',t('Название блока','Block title'),'text',100),row(field('start',t('Начало','Start'),'time'),field('end',t('Конец','End'),'time')));
    const options=new Map();for(const task of Array.isArray(current)?current:[]){try{const cleaned=cleanTask(task);options.set(taskKey(cleaned),cleaned);}catch{}}
    if(draft.task)options.set(taskKey(draft.task),draft.task);
    const select=el('select');const no=el('option',t('Без привязки','No linked task'));no.value='';select.append(no);for(const [key,task] of options){const option=el('option',taskLabel(task));option.value=key;select.append(option);}select.value=draft.task?taskKey(draft.task):'';select.onchange=()=>{draft.task=options.get(select.value)||null;if(!draft.title&&draft.task){draft.title=draft.task.name;render();}};
    const manual=el('input');manual.type='text';manual.inputMode='numeric';manual.maxLength=4;manual.value=draft.actual;manual.oninput=()=>{draft.actual=manual.value;};editor.append(label(t('Задача (необязательно)','Linked task (optional)'),select),label(t('Факт вручную, мин (необязательно)','Manual actual, minutes (optional)'),manual),row(button(t('Сохранить блок','Save block'),commit),button(t('Отменить ввод','Cancel editing'),()=>{reset();message='';render();})));
    root.append(editor);
  }
  render();
}
