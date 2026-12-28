import {asDate,dayKey,shiftDay,validDay} from './planner.js';

// The studio is a view over the existing local workspace, not a second task store.
export const MAX_PLAN_TASKS=100;
export function weekRanges(today){
  if(!validDay(today))throw Error('Некорректная дата обзора.');
  const monday=shiftDay(today,-(asDate(today).getDay()+6)%7);
  return {current:{from:monday,to:shiftDay(monday,6)},previous:{from:shiftDay(monday,-7),to:shiftDay(monday,-1)},next:{from:shiftDay(monday,7),to:shiftDay(monday,13)},today};
}
const within=(day,range)=>validDay(day)&&day>=range.from&&day<=range.to;
const array=value=>Array.isArray(value)?value:[];
const taskList=data=>array(data?.tasks).filter(t=>t&&typeof t.id==='string'&&typeof t.title==='string');
const planned=t=>validDay(t.planned)?t.planned:'';
const deadline=t=>validDay(t.deadline)?t.deadline:'';
const timestampDay=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?dayKey(new Date(value)):'';
export function completionStats(data,range,today){
  // Archive entries have no task ID and are distinct event records by design.
  // archiveCompleted() moves completed records out of tasks into history.
  const end=range.to<today?range.to:today,counts=new Map(),categories=new Map(),seen=new Set();
  let taskRecords=0,archivedRecords=0;
  const add=(category,completedAt,archived)=>{
    const date=timestampDay(completedAt);if(!date||!within(date,{from:range.from,to:end}))return;
    if(archived)archivedRecords++;else taskRecords++;
    counts.set(date,(counts.get(date)||0)+1);const name=typeof category==='string'&&category.trim()?category:'Без категории';categories.set(name,(categories.get(name)||0)+1);
  };
  for(const task of taskList(data))if(task.completed&&!seen.has(task.id)){seen.add(task.id);add(task.category,task.completedAt,false);}
  for(const record of array(data?.history))if(record)add(record.category,record.completedAt,true);
  return {taskRecords,archivedRecords,total:taskRecords+archivedRecords,categories:[...categories].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ru')).map(([name,count])=>({name,count})),days:Array.from({length:7},(_,i)=>{const date=shiftDay(range.from,i);return {date,count:date<=end?(counts.get(date)||0):null};})};
}
export function reviewWorkspace(data,today){
  const periods=weekRanges(today),tasks=taskList(data),byId=new Map(tasks.map(t=>[t.id,t])),active=tasks.filter(t=>!t.completed);
  const sortByDate=(a,b)=>deadline(a).localeCompare(deadline(b))||String(a.time||'').localeCompare(String(b.time||''))||a.title.localeCompare(b.title,'ru');
  const overdue=active.filter(t=>deadline(t)&&deadline(t)<today).sort(sortByDate);
  const unscheduled=active.filter(t=>!planned(t));
  const upcoming=active.filter(t=>deadline(t)&&deadline(t)>=today&&deadline(t)<=periods.next.to).sort(sortByDate);
  const nextPlanned=active.filter(t=>within(planned(t),periods.next)).sort((a,b)=>planned(a).localeCompare(planned(b))||a.title.localeCompare(b.title,'ru'));
  const blocks=array(data?.studio?.blocks).filter(b=>b&&within(b.date,{from:today,to:periods.next.to})&&typeof b.start==='string'&&Number.isFinite(b.minutes)&&b.minutes>0).map(b=>({...b,task:byId.get(b.taskId)||null})).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
  const projects=array(data?.studio?.projects).filter(p=>p&&typeof p.name==='string').map(project=>{
    const ids=[...new Set(array(project.taskIds))],linked=ids.map(id=>byId.get(id)).filter(Boolean),milestones=array(project.milestones);
    return {id:project.id,name:project.name,total:linked.length,completed:linked.filter(t=>t.completed).length,missing:ids.length-linked.length,milestoneCount:milestones.length,milestonesDone:milestones.filter(m=>m?.done===true).length};
  });
  return {periods,current:completionStats(data,periods.current,today),previous:completionStats(data,periods.previous,today),active,overdue,unscheduled,upcoming,nextPlanned,blocks,projects};
}
export function createPlanPreview(data,today,ids,date){
  const {next}=weekRanges(today);if(!within(date,next)||!Array.isArray(ids)||!ids.length||ids.length>MAX_PLAN_TASKS||new Set(ids).size!==ids.length)throw Error('Выберите задачи и дату следующей недели.');
  const byId=new Map(taskList(data).map(t=>[t.id,t]));const entries=ids.map(id=>{const task=byId.get(id);if(!task||task.completed)throw Error('Одна из задач больше не активна. Обновите обзор.');return {id:task.id,title:task.title,oldPlan:planned(task),deadline:deadline(task),late:!!deadline(task)&&date>deadline(task)};});
  return {date,entries};
}
export function applyNextWeekPlan(data,preview,today){
  if(!preview||!Array.isArray(preview.entries))throw Error('План не подготовлен.');
  const fresh=createPlanPreview(data,today,preview.entries.map(e=>e.id),preview.date);
  // A stale preview must never silently overwrite an intervening edit.
  if(fresh.entries.some((e,i)=>e.oldPlan!==preview.entries[i].oldPlan||e.deadline!==preview.entries[i].deadline||e.title!==preview.entries[i].title))throw Error('Задачи изменились. Проверьте план ещё раз.');
  const selected=new Set(fresh.entries.map(e=>e.id));data.tasks=data.tasks.map(t=>selected.has(t.id)?{...t,planned:fresh.date}:t);return data;
}

export function mountReview(root,ctx){
  const d=root.ownerDocument,w=d.defaultView;
  let selected=new Set(),date='',query='',message='',destroyed=false;
  const el=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
  const button=(label,fn,cls='studio-review-button')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
  const group=(...children)=>{const e=el('div','','studio-review-actions');e.append(...children);return e;};
  const nice=day=>validDay(day)?asDate(day).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'—';
  const rangeLabel=range=>`${range.from} — ${range.to}`;
  const card=(title,desc='')=>{const node=el('section','','studio-review-card');node.append(el('h3',title));if(desc)node.append(el('p',desc,'studio-review-note'));return node;};
  function statsPanel(title,range,stats,partial){const section=card(title+' · '+rangeLabel(range),partial?'Текущая неделя показана по сегодняшний день; будущие дни не являются нулевыми результатами.':'Архив и завершённые задачи считаются отдельными источниками записей.');
    const metrics=el('div','','studio-review-metrics');for(const [name,value] of [['Завершено',stats.total],['В списке задач',stats.taskRecords],['В архиве',stats.archivedRecords]]){const m=el('div','','studio-review-metric');m.append(el('small',name),el('strong',String(value)));metrics.append(m);}section.append(metrics);
    const graph=el('div','','studio-review-chart');const max=Math.max(1,...stats.days.flatMap(x=>x.count===null?[]:[x.count]));for(const row of stats.days){const item=el('div','','studio-review-day'),bar=el('div','','studio-review-bar');bar.setAttribute('aria-hidden','true');if(row.count!==null){const fill=el('span');fill.style.height=100*row.count/max+'%';bar.append(fill);}else bar.classList.add('future');item.append(el('strong',row.count===null?'—':String(row.count)),bar,el('small',nice(row.date)));item.setAttribute('aria-label',`${row.date}: ${row.count===null?'будущий день':row.count+' записей'}`);graph.append(item);}section.append(graph);
    if(stats.categories.length){const list=el('ul','','studio-review-list');for(const item of stats.categories)list.append(el('li',`${item.name}: ${item.count}`));section.append(el('h4','По категориям'),list);}else section.append(el('p','Нет записей о завершении за этот период.','studio-review-note'));return section;}
  function taskRow(task,details){const row=el('li','','studio-review-task');const text=el('div');text.append(el('strong',task.title),el('small',details));row.append(text,button('Открыть',()=>ctx.openTask?.(task.id)));return row;}
  function taskSection(title,items,describe,empty){const section=card(title+' ('+items.length+')');if(!items.length){section.append(el('p',empty,'studio-review-note'));return section;}const list=el('ul','','studio-review-list studio-review-scroll');for(const task of items)list.append(taskRow(task,describe(task)));section.append(list);return section;}
  const taskDetails=t=>`${t.category||'Без категории'} · срок: ${deadline(t)||'—'}${t.time?' '+t.time:''} · план: ${planned(t)||'—'}`;
  function render(){if(destroyed)return;root.replaceChildren();const panel=el('section','','studio-review');root.append(panel);panel.append(el('h2','Обзор недели'),el('p','Подведите итоги, проверьте открытые задачи и вручную назначьте день на следующей неделе. План не меняет сроки и не завершает задачи.'));
    let data,review,today;try{data=ctx.getData();today=ctx.today();review=reviewWorkspace(data,today);}catch(error){panel.append(el('p','Не удалось построить обзор недели.','studio-review-note'));return;}
    selected=new Set([...selected].filter(id=>review.active.some(t=>t.id===id)));if(!within(date,review.periods.next))date=review.periods.next.from;
    const status=el('p',message,'studio-review-status');status.setAttribute('role','status');panel.append(status);const stats=el('div','','studio-review-grid');stats.append(statsPanel('Эта неделя',review.periods.current,review.current,true),statsPanel('Прошлая неделя',review.periods.previous,review.previous,false));panel.append(stats);
    panel.append(el('small','Архив содержит только дату и категорию; одинаковое время не означает, что записи относятся к одной задаче. Завершения учитываются по локальной дате события.'));
    const alerts=el('div','','studio-review-grid');alerts.append(taskSection('Просрочено',review.overdue,taskDetails,'Нет просроченных активных задач.'),taskSection('Без даты плана',review.unscheduled,taskDetails,'У всех активных задач есть дата плана.'));panel.append(alerts);
    const schedule=el('div','','studio-review-grid');schedule.append(taskSection('Ближайшие сроки · до '+review.periods.next.to,review.upcoming,taskDetails,'Нет активных сроков в оставшиеся дни этой и следующей недели.'),taskSection('Запланировано на следующую неделю',review.nextPlanned,taskDetails,'План следующей недели пока пуст.'));panel.append(schedule);
    const blocks=card('Ближайшие блоки времени ('+review.blocks.length+')','До конца следующей недели; это запланированные интервалы, а не фактические часы работы.');if(!review.blocks.length)blocks.append(el('p','Нет блоков времени.','studio-review-note'));else{const list=el('ul','','studio-review-list studio-review-scroll');for(const b of review.blocks){const text=`${b.date} · ${b.start} · ${b.minutes} мин${b.task?.completed?' · задача завершена':''}`;list.append(b.task?taskRow(b.task,text):el('li',`${text} · задача недоступна`));}blocks.append(list);}panel.append(blocks);
    const projects=card('Проекты','Прогресс — только по связанным задачам, которые сейчас есть в списке. Удалённые/архивированные ссылки не считаются выполненными; этапы учитываются отдельно.');if(!review.projects.length)projects.append(el('p','Нет проектов.','studio-review-note'));else{const list=el('ul','','studio-review-list');for(const p of review.projects){const row=el('li','','studio-review-project');row.append(el('strong',p.name),el('p',`Задачи: ${p.completed}/${p.total}${p.missing?' · недоступные ссылки: '+p.missing:''} · Этапы: ${p.milestonesDone}/${p.milestoneCount}`));if(p.total){const bar=el('progress');bar.max=p.total;bar.value=p.completed;bar.setAttribute('aria-label','Завершённые связанные задачи '+p.name);row.append(bar);}list.append(row);}projects.append(list);}panel.append(projects);
    const plan=card('Планирование следующей недели · '+rangeLabel(review.periods.next),'Отметьте активные задачи, выберите день и проверьте предварительный план. Чтобы сохранить изменения, потребуется подтверждение.');
    const search=el('input');search.type='search';search.value=query;search.placeholder='Поиск задач';search.setAttribute('aria-label','Поиск активных задач');const day=el('select');day.setAttribute('aria-label','День следующей недели');for(let i=0;i<7;i++){const value=shiftDay(review.periods.next.from,i),opt=el('option',asDate(value).toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}));opt.value=value;day.append(opt);}day.value=date;const fields=el('div','','studio-review-actions');fields.append(search,day);plan.append(fields);
    const choices=el('div','','studio-review-choices studio-review-scroll'),preview=el('div','','studio-review-preview'),countText=el('p','','studio-review-note');const apply=button('Подтвердить и назначить день',()=>{
      let proposed;try{proposed=createPlanPreview(data,today,[...selected],date);}catch(error){message=error.message;render();return;}
      if(!w.confirm(`Назначить ${proposed.entries.length} задач на ${proposed.date}?${proposed.entries.some(e=>e.oldPlan&&e.oldPlan!==proposed.date)?' Существующие даты плана выбранных задач будут заменены.':''}${proposed.entries.some(e=>e.late)?' Некоторые сроки раньше выбранной даты.':''} Сроки и статусы задач не изменятся.`))return;
      try{const saved=ctx.change('План следующей недели обновлён',draft=>applyNextWeekPlan(draft,proposed,ctx.today()));if(saved){selected.clear();message='План сохранён. Изменены только даты выбранных задач.';}else message='Не удалось сохранить план. Проверьте данные и повторите.';}catch(error){message=error.message;}render();
    },'studio-review-button studio-review-primary');const clear=button('Снять выбор',()=>{selected.clear();paintChoices();paintPreview();});
    function paintPreview(){preview.replaceChildren();countText.textContent=`Выбрано ${selected.size}/${MAX_PLAN_TASKS}`;apply.disabled=!selected.size;
      if(!selected.size){preview.append(el('p','Выберите задачи для предварительного плана.','studio-review-note'));return;}try{const p=createPlanPreview(data,today,[...selected],date);const list=el('ul','','studio-review-list studio-review-scroll');for(const entry of p.entries){const item=el('li',`${entry.title}: ${entry.oldPlan||'без плана'} → ${date}${entry.late?' · срок раньше выбранного дня ('+entry.deadline+')':''}`);if(entry.late)item.classList.add('studio-review-warning');list.append(item);}preview.append(el('h4','Предварительный план'),list);}catch(error){preview.append(el('p',error.message));apply.disabled=true;}}
    function paintChoices(){choices.replaceChildren();const phrase=query.trim().toLowerCase(),items=review.active.filter(t=>!phrase||`${t.title} ${t.category||''}`.toLowerCase().includes(phrase));if(!items.length){choices.append(el('p','Нет подходящих активных задач.','studio-review-note'));return;}for(const task of items){const label=el('label','','studio-review-choice'),check=el('input');check.type='checkbox';check.checked=selected.has(task.id);check.setAttribute('aria-label',task.title);const text=el('span');text.append(el('strong',task.title),el('small',taskDetails(task)));check.onchange=()=>{if(check.checked){if(selected.size>=MAX_PLAN_TASKS){check.checked=false;message='Лимит выбранных задач: '+MAX_PLAN_TASKS;status.textContent=message;return;}selected.add(task.id);}else selected.delete(task.id);paintPreview();};label.append(check,text);choices.append(label);}}
    search.oninput=()=>{query=search.value;paintChoices();};day.onchange=()=>{date=day.value;paintPreview();};plan.append(choices,countText,preview,group(apply,clear));panel.append(plan);paintChoices();paintPreview();
  }
  render();return {update:render,destroy(){destroyed=true;selected.clear();root.replaceChildren();}};
}
