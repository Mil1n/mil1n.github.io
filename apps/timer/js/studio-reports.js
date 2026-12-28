import { dayKey, shiftDay } from './time.js';
import { isFocus } from './statistics.js';
import { summarizeWork } from './studio-worklog.js';

// Calendar dates are local dates as originally recorded in timer history, not UTC.
const validDay = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || value < '1899-01-01' || value > '9998-12-31') return false;
  const d = new Date(value + 'T12:00:00');
  return Number.isFinite(d.getTime()) && dayKey(d) === value;
};
const asDate = (day) => new Date(day + 'T12:00:00');
const move = (day,n) => dayKey(shiftDay(asDate(day),n));
const modes = ['countdown','multi','pomodoro','interval','stopwatch','scenario'];
const modeText = {
  countdown:['Таймер','Countdown'],multi:['Мульти-таймер','Multi-timer'],pomodoro:['Pomodoro','Pomodoro'],
  interval:['Тренировка','Interval training'],stopwatch:['Секундомер','Stopwatch'],scenario:['Сценарий','Scenario'],
};
function dayCount(from,to) {
  return Math.round((Date.parse(to+'T00:00Z')-Date.parse(from+'T00:00Z'))/86400000)+1;
}
function boundaries(type, anchor) {
  const d=asDate(anchor);
  if(type==='week'){
    const offset=(d.getDay()+6)%7;
    const from=move(anchor,-offset);
    return {from,to:move(from,6)};
  }
  if(type==='month'){
    return {from:dayKey(new Date(d.getFullYear(),d.getMonth(),1,12)),to:dayKey(new Date(d.getFullYear(),d.getMonth()+1,0,12))};
  }
  throw new RangeError('Invalid period');
}
export function reportPeriods(type, anchor, today = dayKey(new Date())) {
  if(!validDay(anchor)||!validDay(today)||anchor>today)throw new RangeError('Invalid report date');
  const current=boundaries(type,anchor), previous=boundaries(type,move(current.from,-1));
  const partial=current.to>today;
  const from=current.from,to=partial?today:current.to;
  const priorTo=partial ? [previous.to,move(previous.from,dayCount(from,to)-1)].sort()[0] : previous.to;
  return {from,to,previousFrom:previous.from,previousTo:priorTo,partial,days:dayCount(from,to),previousDays:dayCount(previous.from,priorTo)};
}
function add(map,key,seconds,category = '') {
  const r=map.get(key)||{name:key,category,seconds:0,count:0};
  r.seconds+=seconds;r.count++;map.set(key,r);
}
const rows = map => [...map.values()].sort((a,b)=>b.seconds-a.seconds||a.name.localeCompare(b.name));
const emptySummary = () => ({seconds:0,count:0,focus:0,training:0,stopwatch:0,scenario:0,activeDays:0,breakCount:0,invalid:0,modes:[],categories:[],tasks:[],days:[]});

export function summarizeHistory(history,from,to) {
  if(!validDay(from)||!validDay(to)||from>to)throw new RangeError('Invalid report range');
  const result=emptySummary();
  if(!Array.isArray(history))return result;
  const byMode=new Map(),byCategory=new Map(),byTask=new Map(),byDay=new Map();
  for(const entry of history){
    if(!entry||!validDay(entry.day)||entry.day<from||entry.day>to)continue;
    if(!modes.includes(entry.mode)||typeof entry.duration!=='number'||!Number.isFinite(entry.duration)||entry.duration<0||
       entry.duration>1e11||!Number.isFinite(result.seconds+entry.duration)){
      result.invalid++;continue;
    }
    // Old backups can contain explicit Pomodoro break rows. Current timer only writes focus rows.
    if(entry.mode==='pomodoro'&&['short','long'].includes(entry.kind)){result.breakCount++;continue;}
    const duration=entry.duration;
    result.count++;result.seconds+=duration;
    if(isFocus(entry))result.focus+=duration;
    if(entry.mode==='interval')result.training+=duration;
    if(entry.mode==='stopwatch')result.stopwatch+=duration;
    if(entry.mode==='scenario')result.scenario+=duration;
    add(byMode,entry.mode,duration);
    add(byDay,entry.day,duration);
    const taskName=typeof entry.task?.name==='string'?entry.task.name:'';
    const category=typeof entry.task?.category==='string'?entry.task.category:'';
    add(byCategory,category,duration);
    // Task snapshots have no ID. Group by exact historical name + category, never current task labels.
    const key=JSON.stringify([taskName,category]);
    const task=byTask.get(key)||{name:taskName,category,seconds:0,count:0};
    task.seconds+=duration;task.count++;byTask.set(key,task);
  }
  result.modes=rows(byMode);result.categories=rows(byCategory);result.tasks=rows(byTask);
  result.days=rows(byDay).sort((a,b)=>a.name.localeCompare(b.name));
  result.activeDays=byDay.size;
  return result;
}
export function compareHistory(current,previous) {
  if(!previous.count||previous.seconds<=0)return null;
  const seconds=current.seconds-previous.seconds;
  return {seconds,percent:Math.round(seconds/previous.seconds*1000)/10,count:current.count-previous.count};
}

const labels = {
  title:['Центр отчётов','Report Center'],week:['Неделя (пн–вс)','Week (Mon–Sun)'],month:['Календарный месяц','Calendar month'],
  from:['Начало','From'],to:['Конец','To'],value:['Значение','Value'],unit:['Единица','Unit'],date:['Дата в периоде','Date in period'],period:['Период','Period'],timer:['История таймеров','Timer history'],
  logged:['Учтённое время таймеров','Logged timer time'],sessions:['Завершённые сессии','Completed sessions'],
  focus:['Фокус','Focus'],training:['Рабочие интервалы тренировки','Training work intervals'],
  stopwatch:['Секундомер','Stopwatch'],scenario:['Сценарии','Scenarios'],activeDays:['Дни с записями','Days with entries'],
  breaks:['Исключённые перерывы Pomodoro','Excluded Pomodoro breaks'],invalid:['Пропущенные некорректные записи','Skipped invalid entries'],
  previous:['Предыдущий период','Previous period'],change:['Изменение учтённого времени','Change in logged timer time'],
  noCompare:['Нет данных для процентного сравнения.','Not enough data for percentage comparison.'],
  unequal:['Периоды разной длины; сравнение итогов без процентов.','Periods have different day counts; totals shown without percentages.'],
  day:['День','Day'],category:['Категория','Category'],task:['Задача','Task'],mode:['Режим','Mode'],count:['Сессии','Sessions'],seconds:['Секунды','Seconds'],
  byMode:['По режимам','By mode'],byCategory:['По категориям','By category'],byTask:['По задачам','By task'],byDay:['По дням','By day'],
  noCategory:['Без категории','Uncategorized'],noTask:['Без задачи','No task'],empty:['Нет записей за этот период.','No entries in this period.'],
  manual:['Ручной журнал работы (отдельно)','Manual work log (separate)'],
  minutes:['Учтено минут','Logged minutes'],regular:['Обычные минуты','Regular minutes'],overtime:['Сверхурочные минуты','Overtime minutes'],
  entries:['Записи журнала','Work log entries'],pay:['Расчётная сумма до удержаний, ₽','Estimated gross pay, RUB'],
  unknown:['Записи без ставки','Entries without a rate'],
  payNote:['Сумма включает только записи с указанной ставкой; это неполный расчёт при пропусках.','The estimate includes only entries with a rate; it is incomplete when rates are missing.'],
  timerNote:['Время относится к дню завершения. Суммируются записанные длительности, а не время на часах: параллельные таймеры могут перекрываться.','Entries belong to their completion day. Logged durations are added, not elapsed wall-clock time: simultaneous timers may overlap.'],
  manualNote:['Ручной журнал показан отдельно: его время может пересекаться с таймерами. Общая сумма времени намеренно не рассчитывается.','The manual log is separate: its time may overlap timer sessions. No combined time total is calculated.'],
  partial:['Текущий период до сегодня; предыдущий ограничен таким же числом дней, если возможно.','Current period through today; previous period is limited to the same day count where possible.'],
  exportCSV:['Скачать CSV','Download CSV'],exportTXT:['Скачать TXT','Download TXT'],exportNote:['Локальный экспорт агрегатов за период; имена задач/категорий включены, заметки и ставки из рабочего журнала — нет.','Local period aggregate export; task/category names are included, work log notes and individual rates are not.'],
};
const langText=(lang,key)=>labels[key][lang==='en'?1:0];
const numberText=(n)=>Number.isFinite(n)?String(Math.round(n*100)/100):'—';
function durationText(seconds,lang){
  if(!Number.isFinite(seconds))return '—';
  const rounded=Math.round(Math.abs(seconds));
  const h=Math.floor(rounded/3600),m=Math.floor(rounded%3600/60),s=rounded%60;
  const parts=[];
  if(h)parts.push(h+(lang==='en'?' h':' ч'));
  if(m)parts.push(m+(lang==='en'?' min':' мин'));
  if(s||!parts.length)parts.push(s+(lang==='en'?' s':' с'));
  return (seconds<0?'−':'')+parts.join(' ');
}
const cleanText=value=>String(value??'').replace(/[\x00-\x1f\x7f]/g,' ');
export function csvCell(value) {
  let text=cleanText(value);
  // Coerce all potentially executable spreadsheet formulas in string labels to literal text.
  if(typeof value==='string'&&(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(text)||/^[\t\r\n]/.test(value)))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
function safeWork(raw,from,to) {
  // The shared worklog helper owns validation and overnight/break calculations.
  return summarizeWork(Array.isArray(raw)?raw:[],from,to);
}
export function makeReport(history,rawWork,type,anchor,today=dayKey(new Date())){
  const period=reportPeriods(type,anchor,today);
  const current=summarizeHistory(history,period.from,period.to);
  const previous=summarizeHistory(history,period.previousFrom,period.previousTo);
  const work=safeWork(rawWork,period.from,period.to);
  // Export only aggregate work log fields, not private notes/rates or original rows.
  const manual={minutes:work.minutes,regularMinutes:work.regularMinutes,overtimeMinutes:work.overtimeMinutes,estimatedPay:work.estimatedPay,entries:work.entries,unknownPayCount:work.unknownPayCount};
  return {period,current,previous,manual,comparison:period.days===period.previousDays?compareHistory(current,previous):null};
}
function summaryMetrics(r,l){
  return [
    ['logged',r.seconds],['sessions',r.count],['focus',r.focus],['training',r.training],['stopwatch',r.stopwatch],
    ['scenario',r.scenario],['activeDays',r.activeDays],['breaks',r.breakCount],['invalid',r.invalid]
  ].map(([key,value])=>[l(key),value,['logged','focus','training','stopwatch','scenario'].includes(key)?l('seconds'):l('count')]);
}
function manualMetrics(w,l){
  return [['minutes',w.minutes],['regular',w.regularMinutes],['overtime',w.overtimeMinutes],['entries',w.entries],['pay',w.estimatedPay],['unknown',w.unknownPayCount]]
    .map(([key,value])=>[l(key),value]);
}
function tableSections(summary,lang){
  const l=k=>langText(lang,k);
  return [
    {title:l('byMode'),rows:summary.modes.map(r=>({...r,name:modeText[r.name]?.[lang==='en'?1:0]||r.name}))},
    {title:l('byCategory'),rows:summary.categories.map(r=>({...r,name:r.name||l('noCategory')}))},
    {title:l('byTask'),rows:summary.tasks.map(r=>({...r,name:(r.name||l('noTask'))+(r.category?' · '+r.category:'')}))},
    {title:l('byDay'),rows:summary.days}
  ];
}
export function reportCsv(report,lang='ru'){
  const l=k=>langText(lang,k),{period,current,previous,manual}=report;
  const data=[
    [l('title'),l('period'),l('from'),l('to'),l('value'),l('unit')],
    [l('timer'),l('period'),period.from,period.to,'',''],
    ...summaryMetrics(current,l).map(([name,value,unit])=>[l('timer'),name,period.from,period.to,value,unit]),
    ...summaryMetrics(previous,l).map(([name,value,unit])=>[l('previous'),name,period.previousFrom,period.previousTo,value,unit]),
    ...(report.comparison?[[l('previous'),l('change'),period.from,period.to,report.comparison.percent,'%']]:[]),
    ...manualMetrics(manual,l).map(([name,value])=>[l('manual'),name,period.from,period.to,value,'']),
    ...tableSections(current,lang).flatMap(section=>section.rows.flatMap(row=>[
      [section.title,row.name,period.from,period.to,row.seconds,l('seconds')],
      [section.title,row.name,period.from,period.to,row.count,l('count')]
    ])),
    [l('timer'),l('timerNote'),'','','',''],[l('manual'),l('manualNote'),'','','',''],[l('manual'),l('payNote'),'','','','']
  ];
  return '\uFEFF'+data.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function reportText(report,lang='ru'){
  const l=k=>langText(lang,k),{period,current,previous,manual}=report;
  const lines=[l('title'),period.from+' — '+period.to,l('timerNote'),'',l('timer')];
  for(const [name,value,unit] of summaryMetrics(current,l))lines.push(name+': '+(unit===l('seconds')?durationText(value,lang):numberText(value)));
  lines.push('',l('previous')+': '+period.previousFrom+' — '+period.previousTo, l('logged')+': '+durationText(previous.seconds,lang),l('sessions')+': '+previous.count);
  if(report.comparison)lines.push(l('change')+': '+numberText(report.comparison.percent)+'%');
  else lines.push(l(period.days!==period.previousDays?'unequal':'noCompare'));
  if(period.partial)lines.push(l('partial'));
  for(const section of tableSections(current,lang)){
    lines.push('',section.title);
    for(const row of section.rows)lines.push(cleanText(row.name)+': '+durationText(row.seconds,lang)+' ('+row.count+')');
    if(!section.rows.length)lines.push(l('empty'));
  }
  lines.push('',l('manual'),l('manualNote'));
  for(const [name,value] of manualMetrics(manual,l))lines.push(name+': '+numberText(value));
  lines.push(l('payNote'));
  return lines.join('\n')+'\n';
}

export function mount(ctx){
  const {root}=ctx,lang=ctx.lang==='en'?'en':'ru',l=k=>langText(lang,k),today=dayKey(new Date());
  let type='week',selected=today,report=null;
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const card=()=>el('section',undefined,'ts-card');
  const row=()=>{const r=el('div',undefined,'ts-row');r.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';return r;};
  const label=(title,node)=>{const wrapper=el('label',title);node.setAttribute('aria-label',title);wrapper.append(node);return wrapper;};
  const button=(title,fn)=>{const b=el('button',title,'ts-btn');b.type='button';b.onclick=fn;return b;};
  const choose=el('select');
  for(const id of ['week','month']){const option=el('option',l(id));option.value=id;choose.append(option);}
  const date=el('input');date.type='date';date.max=today;date.min='1900-01-01';date.value=today;
  const controls=row();controls.append(label(l('period'),choose),label(l('date'),date));
  const result=el('div',undefined,'ts-stack'),status=el('p');status.setAttribute('role','status');
  const exports=row();
  const csv=button(l('exportCSV'),()=>{if(report)ctx.download('time-studio-report-'+type+'-'+report.period.from+'.csv',reportCsv(report,lang),'text/csv;charset=utf-8');});
  const txt=button(l('exportTXT'),()=>{if(report)ctx.download('time-studio-report-'+type+'-'+report.period.from+'.txt',reportText(report,lang),'text/plain;charset=utf-8');});
  exports.append(csv,txt);
  function metricCards(items){
    const grid=el('div',undefined,'ts-grid');
    grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px';
    for(const [title,value] of items){
      const metric=card();metric.append(el('small',title),el('strong',value));metric.style.cssText='display:grid;gap:4px';grid.append(metric);
    }return grid;
  }
  function show(){
    date.value=selected;
    result.replaceChildren();status.textContent='';report=null;csv.disabled=txt.disabled=true;
    try{report=makeReport(ctx.getHistory(),ctx.load('worklog',[]),type,selected,today);}
    catch{status.textContent=lang==='en'?'Could not read the selected period.':'Не удалось прочитать данные за период.';return;}
    csv.disabled=txt.disabled=false;
    const {period,current,previous,manual,comparison}=report;
    const main=card();main.append(el('h3',l('timer')),el('p',period.from+' — '+period.to),el('p',l('timerNote')));
    main.append(metricCards(summaryMetrics(current,l).map(([name,value,unit])=>[name,unit===l('seconds')?durationText(value,lang):numberText(value)])));
    if(!current.count)main.append(el('p',l('empty')));
    const compare=card();compare.append(el('h3',l('previous')),el('p',period.previousFrom+' — '+period.previousTo),
      el('p',l('logged')+': '+durationText(previous.seconds,lang)+' · '+l('sessions')+': '+previous.count));
    if(comparison){const line=el('p',l('change')+': '+numberText(comparison.percent)+'% ('+(comparison.seconds>0?'+':'')+durationText(comparison.seconds,lang)+')');compare.append(line);}
    else compare.append(el('p',l(period.days!==period.previousDays?'unequal':'noCompare')));
    if(period.partial)compare.append(el('p',l('partial')));
    result.append(main,compare);
    for(const section of tableSections(current,lang)){
      const c=card();c.append(el('h3',section.title));
      if(!section.rows.length)c.append(el('p',l('empty')));
      else{
        const max=section.rows.reduce((acc,r)=>Math.max(acc,r.seconds),1);
        for(const record of section.rows){
          const line=row(),name=el('span',record.name),value=el('strong',durationText(record.seconds,lang)+' · '+record.count),bar=el('progress');
          name.style.flex='1 1 130px';bar.max=max;bar.value=record.seconds;bar.setAttribute('aria-label',record.name);bar.style.cssText='width:100%;height:8px';
          line.append(name,value,bar);c.append(line);
        }
      }result.append(c);
    }
    const manualCard=card();
    manualCard.append(el('h3',l('manual')),el('p',l('manualNote')),metricCards(manualMetrics(manual,l).map(([name,value])=>[name,numberText(value)])),el('p',l('payNote')));
    if(!manual.entries)manualCard.append(el('p',l('empty')));
    result.append(manualCard);
  }
  choose.onchange=()=>{type=choose.value;show();};
  date.onchange=()=>{if(validDay(date.value)&&date.value<=today){selected=date.value;show();}else date.value=selected;};
  root.replaceChildren(el('h2',l('title')),controls,status,result,exports,el('p',l('exportNote')));
  show();
}
