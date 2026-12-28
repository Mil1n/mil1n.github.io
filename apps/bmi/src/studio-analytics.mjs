// Descriptive, local-only analytics; no health interpretation or targets.
export const METRICS=Object.freeze(['weightKg','waistCm','hipsCm','chestCm']);
const DAYS=Object.freeze([7,30,90]);
const DAY_MS=86_400_000;
export function isCalendarDay(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const ms=Date.parse(day+'T00:00:00Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===day;
}
const timestamp=day=>Date.parse(day+'T00:00:00Z');
export function shiftCalendarDay(day,offset){
  if(!isCalendarDay(day)||!Number.isSafeInteger(offset))throw Error('Invalid calendar day');
  return new Date(timestamp(day)+offset*DAY_MS).toISOString().slice(0,10);
}
export function dayDistance(first,last){if(!isCalendarDay(first)||!isCalendarDay(last))throw Error('Invalid calendar day');return (timestamp(last)-timestamp(first))/DAY_MS;}
export function periodRanges(today,days){
  if(!isCalendarDay(today)||!DAYS.includes(days))throw Error('Invalid period');
  return {current:{from:shiftCalendarDay(today,1-days),to:today},previous:{from:shiftCalendarDay(today,1-2*days),to:shiftCalendarDay(today,-days)},days};
}
const inRange=(date,range)=>isCalendarDay(date)&&date>=range.from&&date<=range.to;
const validMeasurement=(v,metric)=>typeof v==='number'&&Number.isFinite(v)&&v>=(metric==='weightKg'?2:10)&&v<=(metric==='weightKg'?500:300);
const validSleep=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=24;
// Last record per day is used defensively if duplicates reach the analytics.
// A missing value in that record stays missing; it is not replaced with zero.
function dailyRecords(rows,range){const records=new Map();for(const row of Array.isArray(rows)?rows:[])if(row&&inRange(row.date,range))records.set(row.date,row);return [...records.values()].sort((a,b)=>a.date.localeCompare(b.date));}
function stats(points){
  const count=points.length;
  const mean=count?points.reduce((sum,p)=>sum+p.value/count,0):null;
  return {count,mean,firstLast:count>=2?points.at(-1).value-points[0].value:null,points};
}
export function summarizeMetric(rows,metric,range){
  if(!METRICS.includes(metric))throw Error('Unknown measurement');
  return stats(dailyRecords(rows,range).filter(row=>validMeasurement(row[metric],metric)).map(row=>({date:row.date,value:row[metric]})));
}
export function summarizeDiary(rows,range){
  const days=dailyRecords(rows,range),mood={good:0,okay:0,low:0};
  for(const row of days)if(typeof row.mood==='string'&&Object.hasOwn(mood,row.mood))mood[row.mood]++;
  return {sleep:stats(days.filter(row=>validSleep(row.sleep)).map(row=>({date:row.date,value:row.sleep}))),mood,moodCount:mood.good+mood.okay+mood.low,entryCount:days.length};
}
export function summarizeHabits(habits,checks,range){
  const distinct=new Map();for(const h of Array.isArray(habits)?habits:[])if(h&&typeof h.id==='string'&&typeof h.name==='string'&&isCalendarDay(h.createdOn)&&h.createdOn<=range.to&&!distinct.has(h.id))distinct.set(h.id,h);
  const saved=new Map();for(const c of Array.isArray(checks)?checks:[]){const h=distinct.get(c?.habitId);if(!h||!inRange(c.date,range)||c.date<h.createdOn||!['done','skipped'].includes(c.status))continue;saved.set(JSON.stringify([c.habitId,c.date]),c.status);}
  const byHabit=new Map([...distinct].map(([id,h])=>[id,{id,name:h.name,eligible:dayDistance(h.createdOn>range.from?h.createdOn:range.from,range.to)+1,done:0,skipped:0,unrecorded:0}]));
  for(const [key,status] of saved){const [id]=JSON.parse(key);byHabit.get(id)[status]++;}
  return [...byHabit.values()].map(h=>({...h,unrecorded:h.eligible-h.done-h.skipped}));
}
export function buildAnalytics(state,today,days,legacy=state?.legacy){
  const ranges=periodRanges(today,days),measurements=state?.measurements;
  return {ranges,metrics:Object.fromEntries(METRICS.map(metric=>[metric,{current:summarizeMetric(measurements,metric,ranges.current),previous:summarizeMetric(measurements,metric,ranges.previous)}])),
    diary:{current:summarizeDiary(legacy?.diary,ranges.current),previous:summarizeDiary(legacy?.diary,ranges.previous)},
    habits:{current:summarizeHabits(state?.habits,state?.checks,ranges.current),previous:summarizeHabits(state?.habits,state?.checks,ranges.previous)}};
}
export function convertMetric(value,metric,units='metric'){
  if(value===null||typeof value!=='number'||!Number.isFinite(value))return null;
  if(units!=='imperial')return value;
  return metric==='weightKg'?value*2.2046226218487757:value/2.54;
}
const names={ru:{title:'Аналитика',intro:'Описательная статистика ваших записей. Сравнение равных календарных периодов без оценок здоровья, нормы или целей.',weightKg:'Вес',waistCm:'Талия',hipsCm:'Бёдра',chestCm:'Грудь',body:'Новые измерения Body Studio',bodyNote:'У каждой величины свой набор измеренных дней. Пропущенные даты не заменяются нулями. Среднее по фактическим записям; разность — последнее минус первое измерение периода, только если есть хотя бы два дня.',period:'Период',days:'дн.',current:'Текущий период',previous:'Предыдущий период',metric:'Показатель',count:'Дней с записью',mean:'Среднее',firstLast:'Последнее − первое',chart:'График измерений',chartNote:'Точки стоят на фактических календарных датах. Между пропущенными датами нет интерполяции.',noData:'Нет измерений этой величины за выбранный период.',date:'Дата',value:'Значение',measurements:'Фактические записи текущего периода',diary:'Дневник из ранее импортированных данных',diaryNote:'Отдельные записи дневника; без объединения с измерениями, ИМТ или выводов о причинах. Сон и настроение описываются только по имеющимся данным.',sleep:'Сон, ч',sleepUnit:'ч',mood:'Записанное настроение',good:'Хорошее',okay:'Нейтральное',low:'Низкое',noDiary:'Нет записей дневника в обоих периодах.',habits:'Записи привычек',habitsNote:'Дни до создания привычки не учитываются. «Не записано» не означает пропуск или невыполнение.',habit:'Привычка',done:'Отмечено выполнено',skipped:'Отмечено пропущено',unrecorded:'Не записано',eligible:'Доступных дней',noHabits:'Нет привычек для этих периодов.',empty:'Нет данных',day:'день',of:'из'},en:{title:'Analytics',intro:'Descriptive statistics of your records. Compare equal calendar periods without health assessments, norms or goals.',weightKg:'Weight',waistCm:'Waist',hipsCm:'Hips',chestCm:'Chest',body:'New Body Studio measurements',bodyNote:'Each metric has its own measured dates. Missing days are not replaced with zeros. Mean uses actual entries only; difference means last minus first within the period, shown only for at least two measured days.',period:'Period',days:'days',current:'Current period',previous:'Previous period',metric:'Metric',count:'Measured days',mean:'Mean',firstLast:'Last − first',chart:'Measurement chart',chartNote:'Dots are placed on actual calendar dates. Missing dates are not interpolated.',noData:'No measurements for this metric in the selected period.',date:'Date',value:'Value',measurements:'Actual entries in the current period',diary:'Diary copied from earlier data',diaryNote:'Separate diary entries; no merging with body measurements or BMI, and no causal inference. Sleep and mood describe available records only.',sleep:'Sleep, h',sleepUnit:'h',mood:'Recorded mood',good:'Good',okay:'Neutral',low:'Low',noDiary:'No diary entries in either period.',habits:'Habit records',habitsNote:'Days before a habit was created are excluded. “Unrecorded” does not mean missed or failed.',habit:'Habit',done:'Marked done',skipped:'Marked skipped',unrecorded:'Unrecorded',eligible:'Eligible days',noHabits:'No habits in these periods.',empty:'No data',day:'day',of:'of'}};
export function mountAnalytics(root,ctx){
  const d=root.ownerDocument;let days=30,metric='weightKg',destroyed=false;
  const locale=()=>ctx.lang==='en'?'en':'ru';const t=k=>names[locale()][k];const units=()=>ctx.units==='imperial'?'imperial':'metric';
  const el=(tag,text='',cls='')=>{const node=d.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;};
  const fmt=value=>value===null||!Number.isFinite(value)?'—':new Intl.NumberFormat(locale(),{maximumFractionDigits:2}).format(Math.abs(value)<1e-8?0:value);
  const signed=value=>value===null?'—':(value>=.005?'+':'')+fmt(Math.abs(value)<.005?0:value);
  const unit=key=>key==='weightKg'?(units()==='imperial'?'lb':locale()==='ru'?'кг':'kg'):(units()==='imperial'?'in':locale()==='ru'?'см':'cm');
  const fieldValue=(value,key,sign=false)=>value===null?'—':(sign?signed:fmt)(convertMetric(value,key,units()))+' '+unit(key);
  const dateLabel=date=>new Date(date+'T12:00:00Z').toLocaleDateString(locale(),{day:'numeric',month:'short',timeZone:'UTC'});
  const rangeLabel=range=>`${range.from} — ${range.to}`;
  function btn(label,fn,pressed){const node=el('button',label,'body-analytics-button');node.type='button';if(pressed!==undefined)node.setAttribute('aria-pressed',String(pressed));node.addEventListener('click',fn);return node;}
  function table(caption,headers,rows){const wrap=el('div','','body-analytics-table-wrap'),tb=el('table');tb.append(el('caption',caption));const head=el('thead'),tr=el('tr');for(const h of headers){const th=el('th',h);th.scope='col';tr.append(th);}head.append(tr);tb.append(head);const body=el('tbody');for(const row of rows){const line=el('tr');row.forEach((value,i)=>{const cell=el(i===0?'th':'td',String(value));if(i===0)cell.scope='row';line.append(cell);});body.append(line);}tb.append(body);wrap.append(tb);return wrap;}
  function bodyTable(data,key){const rows=METRICS.map(m=>{const s=data.metrics[m][key];return [t(m),s.count,fieldValue(s.mean,m),fieldValue(s.firstLast,m,true)];});return table(t(key)+' · '+rangeLabel(data.ranges[key]),[t('metric'),t('count'),t('mean'),t('firstLast')],rows);}
  function chart(data){
    const section=el('section','','body-analytics-card');section.append(el('h3',t('chart')));const select=el('select');select.setAttribute('aria-label',t('metric'));for(const m of METRICS){const opt=el('option',t(m));opt.value=m;select.append(opt);}select.value=metric;select.addEventListener('change',()=>{metric=select.value;render();});const label=el('label',t('metric')+' ');label.append(select);section.append(label,el('small',t('chartNote')));
    const points=data.metrics[metric].current.points;if(!points.length){section.append(el('p',t('noData')));return section;}
    const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 640 220');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${t(metric)}: ${points.length} ${t('of')} ${data.ranges.days} ${t('days')}`);svg.classList.add('body-analytics-chart');
    const add=(tag,attrs,text)=>{const node=d.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;svg.append(node);return node;};
    const values=points.map(p=>convertMetric(p.value,metric,units())),min=Math.min(...values),max=Math.max(...values),padding=Math.max((max-min)*.12,metric==='weightKg'?.3:.2),low=min-padding,high=max+padding;
    const left=65,right=620,top=14,bottom=178,range=data.ranges.current;
    const x=date=>left+dayDistance(range.from,date)/(data.ranges.days-1)*(right-left),y=value=>bottom-(value-low)/(high-low)*(bottom-top);
    for(const fraction of [0,.5,1]){const value=low+(high-low)*fraction,py=y(value);add('line',{x1:left,x2:right,y1:py,y2:py,class:'body-analytics-guide'});add('text',{x:left-8,y:py+4,'text-anchor':'end',class:'body-analytics-axis'},fmt(value));}
    for(const fraction of [0,.5,1]){const date=shiftCalendarDay(range.from,Math.round((data.ranges.days-1)*fraction)),px=x(date);add('text',{x:px,y:204,'text-anchor':fraction===0?'start':fraction===1?'end':'middle',class:'body-analytics-axis'},dateLabel(date));}
    points.forEach((p,i)=>{const node=add('circle',{cx:x(p.date),cy:y(values[i]),r:5,class:'body-analytics-dot'});const title=d.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=p.date+': '+fieldValue(p.value,metric);node.append(title);});
    section.append(svg,table(t('measurements'),[t('date'),t('value')],points.map(p=>[p.date,fieldValue(p.value,metric)])));return section;
  }
  function diaryPanel(data){const section=el('section','','body-analytics-card');section.append(el('h3',t('diary')),el('p',t('diaryNote')));if(!data.diary.current.entryCount&&!data.diary.previous.entryCount){section.append(el('p',t('noDiary')));return section;}
    section.append(table(t('sleep'),[t('period'),t('count'),t('mean'),t('firstLast')],['current','previous'].map(key=>{const s=data.diary[key].sleep;return [t(key),s.count,s.mean===null?'—':fmt(s.mean)+' '+t('sleepUnit'),s.firstLast===null?'—':signed(s.firstLast)+' '+t('sleepUnit')];})),table(t('mood'),[t('period'),t('count'),t('good'),t('okay'),t('low')],['current','previous'].map(key=>{const s=data.diary[key];return [t(key),s.moodCount,s.moodCount?s.mood.good:'—',s.moodCount?s.mood.okay:'—',s.moodCount?s.mood.low:'—'];})));return section;}
  function habitPanel(data){const section=el('section','','body-analytics-card');section.append(el('h3',t('habits')),el('p',t('habitsNote')));if(!data.habits.current.length&&!data.habits.previous.length){section.append(el('p',t('noHabits')));return section;}for(const key of ['current','previous']){const rows=data.habits[key];section.append(rows.length?table(t(key)+' · '+rangeLabel(data.ranges[key]),[t('habit'),t('eligible'),t('done'),t('skipped'),t('unrecorded')],rows.map(h=>[h.name,h.eligible,h.done,h.skipped,h.unrecorded])):el('p',t(key)+': '+t('noHabits')));}return section;}
  function render(){if(destroyed)return;root.replaceChildren();const panel=el('section','','body-analytics');root.append(panel);panel.append(el('h2',t('title')),el('p',t('intro')));
    const controls=el('div','','body-analytics-actions');for(const n of DAYS)controls.append(btn(`${n} ${t('days')}`,()=>{days=n;render();},days===n));panel.append(controls);let state,legacy,data;try{state=ctx.getState();legacy=ctx.getLegacy?.()??state?.legacy;data=buildAnalytics(state,ctx.today(),days,legacy);}catch{const empty=el('p',t('empty'));empty.setAttribute('role','status');panel.append(empty);return;}
    const body=el('section','','body-analytics-card');body.append(el('h3',t('body')),el('p',t('bodyNote')),bodyTable(data,'current'),bodyTable(data,'previous'));panel.append(body,chart(data),diaryPanel(data),habitPanel(data));
  }
  render();return {update:render,destroy(){destroyed=true;root.replaceChildren();}};
}
