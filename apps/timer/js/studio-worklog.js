/* Time Studio: independently stored, voluntary manual work estimates.
   Calendar arithmetic uses the entered local wall-clock times (not time zones).
   No payroll rules, legal thresholds, taxes, timer history or network requests. */
export const WORKLOG_KEY = 'worklog';
export const WORKLOG_LIMIT = 1000;
const DAY = 1440;
const MAX_RATE = 1000000;
const MAX_PAY_MULTIPLIER = 10;
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;

function dayNumber(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [y,m,d] = text.split('-').map(Number);
  if (y < 1900 || y > 2199) return null;
  const n = Date.UTC(y,m-1,d);
  if (new Date(n).toISOString().slice(0,10) !== text) return null;
  return n / 86400000;
}
function clock(text) {
  if(typeof text !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text))return null;
  const [h,m]=text.split(':').map(Number);
  return h*60+m;
}
function decimal(value,max) {
  if(typeof value !== 'number' || !Number.isFinite(value) || value<0 || value>max)return null;
  const minor=Math.round(value*100);
  if(Math.abs(value*100-minor)>1e-6)return null;
  return minor;
}
function inputNumber(raw,max) {
  if(typeof raw!=='string')return null;
  const text=raw.trim().replace(',','.');
  if(!/^\d+(?:\.\d{1,2})?$/.test(text))return null;
  const n=Number(text);
  return decimal(n,max)===null?null:n;
}
const int = (value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
export function validateWorkEntry(raw) {
  if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||!idPattern.test(raw.id))return null;
  const day=dayNumber(raw.date),start=clock(raw.start),end=clock(raw.end);
  if(day===null||start===null||end===null||typeof raw.overnight!=='boolean')return null;
  const shift=end-start+(raw.overnight?DAY:0);
  if(shift<=0||shift>DAY||!int(raw.breakMinutes,0,shift-1)||!int(raw.regularMinutes,0,DAY))return null;
  const rate=raw.rate===null?null:decimal(raw.rate,MAX_RATE);
  const factor=decimal(raw.multiplier,MAX_PAY_MULTIPLIER);
  if((raw.rate!==null&&rate===null)||factor===null||factor<100)return null;
  const note=raw.note;
  if(typeof note!=='string'||note.length>200||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(note))return null;
  return {id:raw.id,date:raw.date,start:raw.start,end:raw.end,overnight:raw.overnight,
    breakMinutes:raw.breakMinutes,regularMinutes:raw.regularMinutes,rate:rate===null?null:rate/100,multiplier:factor/100,note};
}
function span(entry) {
  const beginning=dayNumber(entry.date)*DAY+clock(entry.start);
  const end=dayNumber(entry.date)*DAY+clock(entry.end)+(entry.overnight?DAY:0);
  return [beginning,end];
}
export function overlapsWork(a,b) {
  const [aStart,aEnd]=span(a),[bStart,bEnd]=span(b);
  // Overlaps include breaks: a break cannot authorize overlapping shifts.
  return aStart<bEnd && bStart<aEnd;
}
export function normalizeWorkEntries(raw) {
  if(!Array.isArray(raw))return [];
  const accepted=[],ids=new Set();
  // Bound work even for malformed imported/storage values. Keep the first
  // valid non-overlapping entry in stored order, preserving a stable subset.
  // Sorted intervals allow logarithmic overlap checks rather than repeatedly
  // parsing date/time for every pair of records.
  for(const candidate of raw.slice(0,WORKLOG_LIMIT)){
    const entry=validateWorkEntry(candidate);
    if(!entry||ids.has(entry.id))continue;
    const [start,end]=span(entry);
    let low=0,high=accepted.length;
    while(low<high){const mid=(low+high)>>>1;if(accepted[mid].start<start)low=mid+1;else high=mid;}
    if((low>0&&accepted[low-1].end>start)||(low<accepted.length&&accepted[low].start<end))continue;
    ids.add(entry.id);accepted.splice(low,0,{entry,start,end});
  }
  return accepted.map(row=>row.entry);
}
export function workCalculation(raw) {
  const entry=validateWorkEntry(raw);
  if(!entry)throw new RangeError('invalid');
  const [start,end]=span(entry);
  const minutes=end-start-entry.breakMinutes;
  const regularMinutes=Math.min(minutes,entry.regularMinutes);
  const overtimeMinutes=minutes-regularMinutes;
  // Integer minor units; gross rounded to kopeks per shift.
  const rate=entry.rate===null?null:decimal(entry.rate,MAX_RATE);
  const multiplier=decimal(entry.multiplier,MAX_PAY_MULTIPLIER);
  const payKopeks=rate===null?null:Math.round((regularMinutes*rate*100+overtimeMinutes*rate*multiplier)/6000);
  return {minutes,regularMinutes,overtimeMinutes,estimatedPay:payKopeks===null?null:payKopeks/100};
}
export function summarizeWork(raw,from='',to='') {
  if((from && dayNumber(from)===null)||(to && dayNumber(to)===null)||(from&&to&&from>to))throw new RangeError('period');
  const rows=normalizeWorkEntries(raw).filter(e=>(!from||e.date>=from)&&(!to||e.date<=to));
  let minutes=0,regularMinutes=0,overtimeMinutes=0,payKopeks=0,unknownPayCount=0;
  for(const entry of rows){
    const shift=workCalculation(entry);
    minutes+=shift.minutes;regularMinutes+=shift.regularMinutes;overtimeMinutes+=shift.overtimeMinutes;
    if(shift.estimatedPay===null)unknownPayCount++;
    else payKopeks+=Math.round(shift.estimatedPay*100);
  }
  return {minutes,regularMinutes,overtimeMinutes,estimatedPay:payKopeks/100,entries:rows.length,unknownPayCount,rows};
}
export function workCsvCell(value) {
  if(typeof value==='number'&&Number.isFinite(value))return '"'+String(value)+'"';
  let text=String(value??'');
  if(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(text)||/^[\t\r\n]/.test(text))text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
}
export function workCsv(raw,from='',to='',lang='ru') {
  const result=summarizeWork(raw,from,to);
  const ru=['Дата начала','Начало','Конец','Следующий день','Перерыв (мин)','Обычное время (мин)','Сверхурочное (мин)','Всего (мин)','Ставка ₽/ч','Множитель','Оценка до налогов ₽','Заметка'];
  const en=['Start date','Start','End','Next day','Break (min)','Regular (min)','Overtime (min)','Total (min)','Rate RUB/h','Multiplier','Gross estimate RUB','Note'];
  const rows=[lang==='en'?en:ru];
  for(const entry of result.rows){
    const shift=workCalculation(entry);
    rows.push([entry.date,entry.start,entry.end,entry.overnight?1:0,entry.breakMinutes,shift.regularMinutes,
      shift.overtimeMinutes,shift.minutes,entry.rate??'',entry.multiplier,shift.estimatedPay??'',entry.note]);
  }
  return '\uFEFF'+rows.map(row=>row.map(workCsvCell).join(',')).join('\r\n')+'\r\n';
}
function localDate(){
  const now=new Date();
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}

export function mount(ctx) {
  const {root}=ctx;
  const tr=typeof ctx.tr==='function'?ctx.tr:(ru,en)=>ctx.lang==='en'?en:ru;
  const locale=ctx.lang==='en'?'en-US':'ru-RU';
  const money=n=>new Intl.NumberFormat(locale,{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(n);
  const duration=n=>Math.floor(n/60)+' '+tr('ч','h')+' '+String(n%60).padStart(2,'0')+' '+tr('мин','min');
  const loaded=ctx.load(WORKLOG_KEY,[]);
  let entries=normalizeWorkEntries(loaded),editing=null;
  let warning=Array.isArray(loaded)&&loaded.length===entries.length?'':tr('Повреждённые, повторные или пересекающиеся записи пропущены. Другие данные не затронуты.','Invalid, duplicate or overlapping records were skipped. Other data is untouched.');
  const node=(tag,text='',cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=text;return el;};
  const action=(text,handler)=>{const b=node('button',text,'ts-button');b.type='button';b.onclick=handler;return b;};
  const wrap=(caption,input)=>{const label=node('label','','ts-field');label.append(node('span',caption),input);return label;};
  const input=(type,name,value='',min='',max='',step='')=>{
    const el=node('input');el.type=type;el.name=name;el.value=String(value);
    if(min!=='')el.min=String(min);if(max!=='')el.max=String(max);if(step!=='')el.step=String(step);
    return el;
  };
  root.replaceChildren();
  root.append(node('h2',tr('Журнал работы','Work log')),node('p',tr(
    'Ручной учёт смен и оценка начислений до налогов по вашей ставке и множителю. Длительность считается по введённым местным часам без поправки на перевод часов; ночная смена относится к дате начала. Это не расчёт зарплаты, налогов или правовых норм.',
    'Manual shifts and gross estimates using your entered rate and multiplier. Duration uses entered local wall-clock times without daylight-saving adjustments; overnight shifts belong to the start date. Not payroll, tax or legal calculations.'),'ts-muted'));
  const storageStatus=node('p',warning,'ts-note');storageStatus.setAttribute('role','status');root.append(storageStatus);
  const form=node('form','','ts-card ts-form'),formTitle=node('h3',tr('Новая смена','New shift'));
  const date=input('date','date',localDate(),'1900-01-01','2199-12-31');
  const start=input('time','start','09:00'),end=input('time','end','18:00'),overnight=input('checkbox','overnight');
  const breakMinutes=input('number','breakMinutes','60',0,1439,1);
  const hours=input('number','regularHours','8',0,24,1),mins=input('number','regularExtra','0',0,59,1);
  const rate=input('text','rate');rate.inputMode='decimal';rate.maxLength=16;
  const factor=input('text','multiplier','1.5');factor.inputMode='decimal';factor.maxLength=5;
  const note=node('textarea');note.name='note';note.maxLength=200;note.rows=2;
  for(const el of [date,start,end,breakMinutes,hours,mins,factor])el.required=true;
  const submit=node('button',tr('Сохранить смену','Save shift'),'ts-button ts-primary');submit.type='submit';
  const cancel=action(tr('Отменить редактирование','Cancel edit'),()=>reset());
  cancel.hidden=true;
  const feedback=node('p','','ts-note');feedback.setAttribute('role','alert');
  const preview=node('p','','ts-muted');preview.setAttribute('aria-live','polite');
  form.append(formTitle,wrap(tr('Дата начала','Start date'),date),wrap(tr('Начало','Start'),start),wrap(tr('Конец','End'),end),
    wrap(tr('Конец на следующий день','End next day'),overnight),wrap(tr('Перерыв, минуты','Break, minutes'),breakMinutes),
    wrap(tr('Обычное время (часы)','Regular allowance (hours)'),hours),wrap(tr('Дополнительные минуты обычного времени','Additional regular minutes'),mins),
    wrap(tr('Ваша ставка ₽/ч (необязательно)','Your hourly rate RUB (optional)'),rate),wrap(tr('Ваш множитель сверхурочных (1–10)','Your overtime multiplier (1–10)'),factor),
    wrap(tr('Заметка (необязательно)','Note (optional)'),note),
    node('p',tr('Обычное время — введённый предел для оплачиваемого времени после перерыва, остаток считается сверхурочным.','Regular allowance is your entered cap on worked time after break; the remainder is overtime.'),'ts-muted'),preview,submit,cancel,feedback);
  root.append(form);
  const history=node('section','','ts-card'),filter=node('div','','ts-controls');
  const from=input('date','from',localDate().slice(0,7)+'-01','1900-01-01','2199-12-31'),to=input('date','to',localDate(),'1900-01-01','2199-12-31');
  const all=action(tr('Весь журнал','All shifts'),()=>{from.value='';to.value='';render();});
  const exportBtn=action(tr('Экспорт CSV','Export CSV'),()=>{
    try{ctx.download('time-studio-worklog.csv',workCsv(entries,from.value,to.value,ctx.lang),'text/csv;charset=utf-8');}
    catch{status.textContent=tr('Не удалось создать файл.','Unable to create file.');}
  });
  const status=node('p','','ts-note');status.setAttribute('role','status');
  const figures=node('div','','ts-metrics');
  const list=node('div','','ts-list');
  filter.append(wrap(tr('От даты начала','Start date from'),from),wrap(tr('До даты начала','Start date to'),to),all,exportBtn);
  history.append(node('h3',tr('Смены и итоги периода','Shifts and period totals')),filter,status,figures,list);
  root.append(history);
  function draft(id='preview'){
    const [regularH,regularM,rest]=[hours.value,mins.value,breakMinutes.value].map(value=>/^\d+$/.test(value)?Number(value):NaN);
    const hourlyRate=rate.value.trim()?inputNumber(rate.value,MAX_RATE):null;
    const multiplier=inputNumber(factor.value,MAX_PAY_MULTIPLIER);
    if(!int(regularH,0,24)||!int(regularM,0,59)||!int(rest,0,1439)||(rate.value.trim()&&hourlyRate===null)||multiplier===null)return null;
    return validateWorkEntry({id,date:date.value,start:start.value,end:end.value,overnight:overnight.checked,breakMinutes:rest,
      regularMinutes:regularH*60+regularM,rate:hourlyRate,multiplier,note:note.value.trim()});
  }
  function showPreview(){
    const entry=draft();
    if(!entry){preview.textContent=tr('Проверьте время, перерыв, обычные часы и ставку. Смена — не более 24 часов.','Check times, break, regular allowance and rate. Shift must not exceed 24 hours.');return;}
    const summary=workCalculation(entry);
    preview.textContent=tr('Всего: ','Total: ')+duration(summary.minutes)+' · '+tr('Обычное: ','Regular: ')+duration(summary.regularMinutes)+' · '+
      tr('Сверхурочное: ','Overtime: ')+duration(summary.overtimeMinutes)+' · '+(summary.estimatedPay===null?tr('Ставка не указана','Rate not entered'):money(summary.estimatedPay));
    if(entries.some(other=>other.id!==editing&&overlapsWork(entry,other)))preview.textContent+=' · '+tr('Пересечение с другой сменой','Overlaps an existing shift');
  }
  function reset(){
    editing=null;formTitle.textContent=tr('Новая смена','New shift');submit.textContent=tr('Сохранить смену','Save shift');cancel.hidden=true;
    date.value=localDate();start.value='09:00';end.value='18:00';overnight.checked=false;breakMinutes.value='60';hours.value='8';mins.value='0';
    rate.value='';factor.value='1.5';note.value='';feedback.textContent='';showPreview();
  }
  function persist(next){
    try{if(ctx.save(WORKLOG_KEY,next)===false)throw Error('storage');}
    catch{storageStatus.textContent=tr('Не удалось сохранить данные. Изменения не применены.','Unable to save. Changes were not applied.');return false;}
    entries=next;storageStatus.textContent='';return true;
  }
  form.addEventListener('input',showPreview);
  form.onsubmit=event=>{
    event.preventDefault();
    let id=editing;
    if(!id){id=globalThis.crypto?.randomUUID?.()??('shift-'+Date.now()+'-'+Math.random().toString(36).slice(2));}
    const entry=draft(id);
    if(!entry){feedback.textContent=tr('Некорректные данные. Укажите смену до 24 ч, перерыв меньше смены, обычное время до 24 ч, ставку до 1 млн ₽/ч или оставьте пустой, множитель 1–10.','Invalid entry. Enter a shift up to 24 h, break shorter than shift, allowance up to 24 h, optional rate up to RUB 1 million/h, multiplier 1–10.');return;}
    if(entries.some(other=>other.id!==editing&&overlapsWork(entry,other))){feedback.textContent=tr('Смена пересекается с уже записанной. Измените время, чтобы избежать двойного учёта.','Shift overlaps an existing entry. Change times to avoid double counting.');return;}
    if(!editing&&entries.length>=WORKLOG_LIMIT){feedback.textContent=tr('Достигнут лимит 1000 смен. Экспортируйте журнал перед удалением старых записей.','1,000 shift limit reached. Export before removing older entries.');return;}
    const next=normalizeWorkEntries([...entries.filter(e=>e.id!==editing),entry]);
    if(persist(next)){reset();render();}
  };
  function edit(entry){
    editing=entry.id;formTitle.textContent=tr('Редактировать смену','Edit shift');submit.textContent=tr('Сохранить изменения','Save changes');cancel.hidden=false;
    date.value=entry.date;start.value=entry.start;end.value=entry.end;overnight.checked=entry.overnight;
    breakMinutes.value=String(entry.breakMinutes);hours.value=String(Math.floor(entry.regularMinutes/60));mins.value=String(entry.regularMinutes%60);
    rate.value=entry.rate===null?'':String(entry.rate);factor.value=String(entry.multiplier);note.value=entry.note;feedback.textContent='';showPreview();date.focus();
  }
  function render(){
    list.replaceChildren();figures.replaceChildren();status.textContent='';
    let summary;
    try{summary=summarizeWork(entries,from.value,to.value);}catch{
      status.textContent=tr('Начальная дата должна быть не позже конечной.','From date must not be later than to date.');exportBtn.disabled=true;return;
    }
    exportBtn.disabled=!summary.entries;
    const metrics=[
      [tr('Смены','Shifts'),String(summary.entries)],[tr('Всего','Total worked'),duration(summary.minutes)],
      [tr('Обычное время','Regular'),duration(summary.regularMinutes)],[tr('Сверхурочное','Overtime'),duration(summary.overtimeMinutes)],
      [tr('Оценка до налогов (указанные ставки)','Gross estimate (known rates)'),summary.entries>0&&summary.unknownPayCount===summary.entries?tr('Нет ставок','No rates'):money(summary.estimatedPay)]
    ];
    for(const [caption,value] of metrics){const tile=node('div','','ts-metric');tile.append(node('span',caption),node('strong',value));figures.append(tile);}
    if(summary.unknownPayCount)status.textContent=tr('Без ставки: ','Without rate: ')+summary.unknownPayCount+tr('. Эти смены учтены по времени, но не входят в оценку начислений.','. These shifts count for time but not gross estimates.');
    if(!summary.entries){list.append(node('p',tr('В этом периоде нет смен.','No shifts in this period.'),'ts-muted'));return;}
    for(const entry of summary.rows.slice().reverse()){
      const calc=workCalculation(entry),row=node('article','','ts-card ts-work-entry');
      row.append(node('h4',entry.date+' · '+entry.start+'–'+entry.end+(entry.overnight?' (+1)':'')),
        node('p',duration(calc.minutes)+' · '+tr('Обычное ','Regular ')+duration(calc.regularMinutes)+' · '+tr('Сверхурочное ','Overtime ')+duration(calc.overtimeMinutes)),
        node('p',tr('Перерыв: ','Break: ')+duration(entry.breakMinutes)+' · '+(calc.estimatedPay===null?tr('Ставка не указана','Rate not entered'):tr('Оценка: ','Estimate: ')+money(calc.estimatedPay)),'ts-muted'));
      if(entry.note)row.append(node('p',entry.note));
      const buttons=node('div','','ts-controls');
      const editBtn=action(tr('Редактировать','Edit'),()=>edit(entry)),deleteBtn=action(tr('Удалить','Delete'),()=>{
        if(!confirm(tr('Удалить эту смену из журнала?','Delete this shift from the log?')))return;
        if(persist(entries.filter(e=>e.id!==entry.id))){if(editing===entry.id)reset();render();}
      });
      editBtn.setAttribute('aria-label',tr('Редактировать смену ','Edit shift ')+entry.date+' '+entry.start);
      deleteBtn.setAttribute('aria-label',tr('Удалить смену ','Delete shift ')+entry.date+' '+entry.start);
      buttons.append(editBtn,deleteBtn);row.append(buttons);list.append(row);
    }
  }
  from.onchange=to.onchange=render;
  showPreview();render();
  if(typeof ctx.onCleanup==='function')ctx.onCleanup(()=>{}); // No global listeners, timers or subscriptions.
}
