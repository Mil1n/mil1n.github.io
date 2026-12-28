/* Body Studio: neutral, voluntary routine check-ins. Shared state only. */
export const MAX_HABITS=24;
export const MAX_CHECKS=2000;
const ID=/^[A-Za-z0-9_-]{1,64}$/;
const DAY=86400000;
const fail=code=>{throw new RangeError(code);};
export function validHabitDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'0001-01-01')return false;
  const time=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value;
}
export function shiftHabitDate(date,days){
  if(!validHabitDate(date)||!Number.isInteger(days))fail('date');
  const next=new Date(Date.parse(date+'T00:00:00Z')+days*DAY);
  if(!Number.isFinite(next.getTime()))fail('date');
  const value=next.toISOString().slice(0,10);
  if(!validHabitDate(value))fail('date');
  return value;
}
export function habitDayCount(from,to){
  if(!validHabitDate(from)||!validHabitDate(to)||from>to)return 0;
  return Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/DAY)+1;
}
export function habitName(value){
  if(typeof value!=='string')fail('name');
  const name=value.trim();
  if(name.length<1||name.length>64||/[\p{Cc}\p{Cf}]/u.test(name))fail('name');
  return name;
}
function validateHabit(habit,today){
  if(!habit||typeof habit.id!=='string'||!ID.test(habit.id)||!validHabitDate(today)||!validHabitDate(habit.createdOn)||habit.createdOn>today)fail('date');
  return {id:habit.id,name:habitName(habit.name),createdOn:habit.createdOn};
}
function requireHabits(state){
  if(!state||!Array.isArray(state.habits)||!Array.isArray(state.checks))fail('state');
  return state.habits;
}
export function addHabit(state,habit,today){
  const habits=requireHabits(state);
  if(habits.length>=MAX_HABITS)fail('limit');
  const clean=validateHabit(habit,today);
  if(habits.some(h=>h.id===clean.id))fail('id');
  return {...state,habits:[...habits,clean]};
}
export function renameHabit(state,id,name){
  const habits=requireHabits(state);
  if(!habits.some(h=>h.id===id))fail('missing');
  const clean=habitName(name);
  return {...state,habits:habits.map(h=>h.id===id?{...h,name:clean}:h)};
}
export function removeHabit(state,id){
  const habits=requireHabits(state);
  if(!habits.some(h=>h.id===id))fail('missing');
  return {...state,habits:habits.filter(h=>h.id!==id),checks:state.checks.filter(c=>c.habitId!==id)};
}
export function markHabit(state,id,date,status,today){
  const habits=requireHabits(state),habit=habits.find(h=>h.id===id);
  if(!habit)fail('missing');
  if(!validHabitDate(date)||!validHabitDate(today)||date<habit.createdOn||date>today)fail('date');
  if(!['done','skipped','unmarked'].includes(status))fail('status');
  const checks=state.checks.filter(c=>!(c.habitId===id&&c.date===date));
  if(status==='unmarked')return {...state,checks};
  if(checks.length>=MAX_CHECKS)fail('checkLimit');
  return {...state,checks:[...checks,{habitId:id,date,status}]};
}
/** Separate logged/eligible calendar coverage and done/logged completion.
 * The window ends on the selected day, clipped to the routine's start date.
 */
export function habitStats(habit,checks,end,days){
  if(!habit||!validHabitDate(habit.createdOn)||!validHabitDate(end)||![7,30].includes(days))fail('date');
  const start=habitDayCount('0001-01-01',end)<days?'0001-01-01':shiftHabitDate(end,-(days-1));
  const eligibleFrom=habit.createdOn>start?habit.createdOn:start;
  const eligible=habitDayCount(eligibleFrom,end);
  const byDay=new Map();
  if(Array.isArray(checks)&&eligible){
    for(const check of checks){
      if(check?.habitId!==habit.id||!validHabitDate(check.date)||check.date<eligibleFrom||check.date>end||!['done','skipped'].includes(check.status))continue;
      byDay.set(check.date,check.status);
    }
  }
  let done=0,skipped=0;
  for(const status of byDay.values())status==='done'?done++:skipped++;
  const logged=done+skipped;
  return {from:eligibleFrom,to:end,days,eligible,logged,done,skipped,unmarked:Math.max(0,eligible-logged),
    coverage:eligible?Math.round(logged/eligible*100):null,completion:logged?Math.round(done/logged*100):null};
}
const L={
  heading:['Привычки и отметки','Habits & check-ins'],
  intro:['Выберите привычки, которые подходят вам: прогулка, отметка о сне, движение или любая другая полезная рутина. Никаких обязательных норм и оценок веса.','Choose routines that suit you: a walk, a sleep check-in, movement, or any other helpful routine. No required targets or weight scores.'],
  date:['Дата отметки','Check-in date'],today:['Сегодня','Today'],
  create:['Добавить привычку','Add habit'],name:['Название привычки','Habit name'],placeholder:['Например, прогулка','For example, a walk'],start:['Дата начала','Start date'],
  add:['Добавить','Add'],empty:['Пока нет привычек. Добавьте то, что хотите отмечать для себя.','No habits yet. Add something you would like to check in on.'],
  done:['Выполнено','Done'],skipped:['Пропущено','Skipped'],unmarked:['Без отметки','Unmarked'],
  started:['Начало: ','Started: '],notStarted:['На выбранную дату привычка ещё не началась.','This routine had not started on the selected date.'],
  note:['Пропуск и отсутствие отметки не означают неудачу. Отмечайте только то, что хотите зафиксировать.','Skipped and unmarked days are not failures. Record only what you choose to track.'],
  stats:['Отметки за период','Check-ins by period'],day7:['7 дней','7 days'],day30:['30 дней','30 days'],
  coverage:['Охват','Coverage'],completion:['Выполнено среди отмеченных','Done among logged'],logged:['отмечено','logged'],eligible:['доступных календарных дней','eligible calendar days'],entries:['отметок','check-ins'],none:['Нет данных','No data'],
  denominator:['Охват = отмеченные дни / календарные дни после начала привычки. Выполнение = «выполнено» / (выполнено + пропущено). Дни без отметок не входят в долю выполнения.','Coverage = logged days / calendar days since the habit began within the period. Completion = done / (done + skipped). Unmarked days are excluded from completion.'],
  rename:['Изменить название','Rename'],save:['Сохранить','Save'],cancel:['Отмена','Cancel'],remove:['Удалить','Delete'],
  confirmPrefix:['Удалить привычку и все связанные отметки (','Delete this habit and all related check-ins ('],
  confirmSuffix:[')? Это действие нельзя отменить.',')? This cannot be undone.'],
  added:['Привычка добавлена.','Habit added.'],updated:['Название изменено.','Name updated.'],deleted:['Привычка и связанные отметки удалены.','Habit and related check-ins deleted.'],marked:['Отметка сохранена.','Check-in saved.'],cleared:['Отметка удалена.','Check-in cleared.'],
  nameError:['Название: от 1 до 64 символов без управляющих символов.','Name: 1–64 characters without control characters.'],
  dateError:['Проверьте дату: не позже сегодня и не раньше начала привычки.','Check the date: not after today or before the habit started.'],
  limitError:['Допустимо не более 24 привычек.','Up to 24 habits are supported.'],
  checkLimitError:['Достигнут лимит 2000 отметок. Можно изменить или снять существующую отметку.','The 2,000 check-in limit is reached. You can edit or clear an existing check-in.'],
  genericError:['Не удалось сохранить изменение. Попробуйте ещё раз.','Could not save the change. Try again.'],
  count:['Привычки','Habits']
};
export function mountHabits(root,ctx){
  const doc=root.ownerDocument,win=doc.defaultView;
  const t=k=>L[k][ctx.lang==='en'?1:0];
  const el=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const btn=(title,fn,cls='habit-button')=>{const b=el('button',title,cls);b.type='button';b.addEventListener('click',fn);return b;};
  const label=(title,node)=>{const a=el('label',title);node.setAttribute('aria-label',title);a.append(node);return a;};
  const panel=el('section',undefined,'body-habits');
  let selected=ctx.today(),createName='',startDate=selected,editId=null,editName='',disposed=false,message='',messageError=false;
  const errorMap={name:'nameError',date:'dateError',limit:'limitError',checkLimit:'checkLimitError'};
  const get=()=>ctx.getState();
  function commit(next,success,after){
    try{
      const saved=ctx.setState(next);
      if(saved===false)throw Error('state');
      after?.();message=t(success);messageError=false;render();
    }catch(error){showError(error);}
  }
  function showError(error){
    message=t(errorMap[error?.message]||'genericError');messageError=true;render();
  }
  function action(fn,success){
    try{commit(fn(get()),success);}catch(error){showError(error);}
  }
  const percent=value=>value===null?'—':value+'%';
  function metrics(habit,state,days){
    const s=habitStats(habit,state.checks,selected,days),box=el('div',undefined,'habit-period');
    box.append(el('strong',t(days===7?'day7':'day30')));
    if(!s.eligible){box.append(el('p',t('none'),'habit-muted'));return box;}
    const coverage=el('p',t('coverage')+': '+s.logged+'/'+s.eligible+' ('+percent(s.coverage)+')');
    const completion=el('p',t('completion')+': '+(s.logged?s.done+'/'+s.logged+' ('+percent(s.completion)+')':'—'));
    box.append(coverage,completion,el('small',t('done')+': '+s.done+' · '+t('skipped')+': '+s.skipped+' · '+t('unmarked')+': '+s.unmarked,'habit-muted'));
    return box;
  }
  function render(){
    if(disposed)return;
    const today=ctx.today(),state=get(),habits=requireHabits(state);
    if(!validHabitDate(selected)||selected>today)selected=today;
    if(!validHabitDate(startDate)||startDate>today)startDate=selected;
    const heading=el('h2',t('heading'));
    const intro=el('p',t('intro'),'habit-muted'),note=el('p',t('note'),'habit-muted');
    const date=el('input');date.type='date';date.min='0001-01-01';date.max=today;date.value=selected;
    date.addEventListener('change',()=>{
      if(validHabitDate(date.value)&&date.value<=today){selected=date.value;startDate=selected;message='';messageError=false;render();}
      else date.value=selected;
    });
    const dates=el('div',undefined,'habit-actions');
    dates.append(label(t('date'),date),btn(t('today'),()=>{selected=ctx.today();startDate=selected;message='';render();}));
    const create=el('form',undefined,'habit-card');
    const name=el('input');name.type='text';name.maxLength=64;name.required=true;name.value=createName;name.placeholder=t('placeholder');
    name.addEventListener('input',()=>{createName=name.value;});
    const start=el('input');start.type='date';start.min='0001-01-01';start.max=today;start.required=true;start.value=startDate;
    start.addEventListener('input',()=>{startDate=start.value;});
    const createFields=el('div',undefined,'habit-grid');
    createFields.append(label(t('name'),name),label(t('start'),start));
    const submit=el('button',t('add'),'habit-button habit-primary');submit.type='submit';submit.disabled=habits.length>=MAX_HABITS;
    create.append(el('h3',t('create')),createFields,submit,el('small',t('count')+': '+habits.length+'/'+MAX_HABITS,'habit-muted'));
    create.addEventListener('submit',event=>{
      event.preventDefault();
      try{
        let id;
        do{id='h-'+(win.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));}while(habits.some(h=>h.id===id));
        const next=addHabit(get(),{id,name:createName,createdOn:startDate},ctx.today());
        commit(next,'added',()=>{createName='';startDate=selected;});
      }catch(error){showError(error);}
    });
    const list=el('div',undefined,'habit-list');
    if(!habits.length)list.append(el('p',t('empty'),'habit-muted'));
    for(const habit of habits){
      const card=el('article',undefined,'habit-card');
      const top=el('div',undefined,'habit-top');top.append(el('h3',habit.name),el('small',t('started')+habit.createdOn,'habit-muted'));card.append(top);
      if(editId===habit.id){
        const form=el('form',undefined,'habit-actions'),input=el('input');
        input.type='text';input.maxLength=64;input.required=true;input.value=editName;
        input.addEventListener('input',()=>{editName=input.value;});
        const save=el('button',t('save'),'habit-button habit-primary');save.type='submit';
        form.append(label(t('rename'),input),save,btn(t('cancel'),()=>{editId=null;editName='';render();}));
        form.addEventListener('submit',event=>{
          event.preventDefault();
          try{
            const next=renameHabit(get(),habit.id,editName);
            commit(next,'updated',()=>{editId=null;editName='';});
          }catch(error){showError(error);}
        });card.append(form);
      }else{
        const manage=el('div',undefined,'habit-actions');
        manage.append(btn(t('rename'),()=>{editId=habit.id;editName=habit.name;render();}),
          btn(t('remove'),()=>{
            const count=get().checks.filter(c=>c.habitId===habit.id).length;
            if(win.confirm(t('confirmPrefix')+count+t('confirmSuffix'))){
              if(editId===habit.id){editId=null;editName='';}
              action(state=>removeHabit(state,habit.id),'deleted');
            }
          },'habit-button habit-remove'));
        card.append(manage);
      }
      const existing=state.checks.find(c=>c.habitId===habit.id&&c.date===selected)?.status||'unmarked';
      const choices=el('div',undefined,'habit-actions habit-statuses');
      if(selected<habit.createdOn)card.append(el('p',t('notStarted'),'habit-muted'));
      else for(const status of ['done','skipped','unmarked']){
        const b=btn(t(status),()=>{
          if(status===existing)return;
          action(s=>markHabit(s,habit.id,selected,status,ctx.today()),status==='unmarked'?'cleared':'marked');
        });
        b.setAttribute('aria-pressed',String(status===existing));b.setAttribute('aria-label',habit.name+' · '+t(status));choices.append(b);
      }
      card.append(choices);
      const stats=el('div',undefined,'habit-grid');stats.append(metrics(habit,state,7),metrics(habit,state,30));card.append(stats);list.append(card);
    }
    const status=el('p',message,'habit-feedback'+(messageError?' habit-error':''));status.setAttribute('role',messageError?'alert':'status');
    panel.replaceChildren(heading,intro,note,dates,create,status,list,el('p',t('denominator'),'habit-muted'));
  }
  root.replaceChildren(panel);render();
  return {update:render,destroy(){disposed=true;root.replaceChildren();}};
}
