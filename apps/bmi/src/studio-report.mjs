import { METRICS, isCalendarDay, shiftCalendarDay, dayDistance, summarizeMetric, summarizeDiary, summarizeHabits, convertMetric } from './studio-analytics.mjs';
import { todayLocal } from './studio-store.mjs';

export const REPORT_PERIODS=Object.freeze([7,30,90]);
const MAX_DAYS=90;
const palette={weightKg:'#087f72',waistCm:'#166cba',hipsCm:'#8061a9',chestCm:'#b96c2d'};
const names={
  ru:{title:'Отчёт за период',intro:'Предпросмотр описательной статистики. Отчёт не оценивает здоровье, нормы или цели.',period:'Период',days:'дн.',from:'С даты',to:'По дату',rangeError:'Выберите корректный период до 90 дней, не позднее сегодняшней даты.',preview:'Предпросмотр PDF',measurements:'Измерения Body Studio',measurementDays:'Дней измерений',habitCount:'Привычек',diaryDays:'Дней дневника',metric:'Величина',samples:'Записей',mean:'Среднее',change:'Последнее − первое',weightKg:'Вес',waistCm:'Талия',hipsCm:'Бёдра',chestCm:'Грудь',kg:'кг',cm:'см',lb:'lb',inch:'in',h:'ч',weightChart:'Вес',bodyChart:'Обхваты',chartNote:'Точки — записанные значения на фактических датах. Пропуски не заменяются нулями.',habits:'Отметки привычек',done:'Выполнено',skipped:'Пропущено',unrecorded:'Не записано',eligible:'Доступных дней привычек',habitNote:'Учитываются дни после создания привычки. «Не записано» не означает пропуск.',diary:'Дневник (скопированные данные)',good:'Хорошее',okay:'Нейтральное',low:'Низкое',sleep:'Среднее время сна',sleepCount:'Записей сна',moodCount:'Записей настроения',legacy:'История ИМТ (скопированные данные)',adult:'Взрослые',child:'До 18 лет',unknown:'Возраст неизвестен',legacyNote:'Только количество записей по возрастным группам, без оценки ИМТ и объединения групп.',noData:'Нет данных за период',partial:'Нет значения — поле не заполнялось или недостаточно записей для сравнения.',privacy:'PDF содержит личные сведения и не зашифрован. Имена привычек, идентификаторы и текст дневника не включаются. Храните файл в безопасном месте.',download:'Скачать PDF',busy:'Создаётся PDF…',error:'Не удалось создать PDF. Попробуйте ещё раз.',ready:'PDF подготовлен. Файл содержит личные данные.',footer:'Описательная статистика записей; не медицинская оценка.',privateShort:'Личные данные · PDF не зашифрован',omitted:'Имена привычек, идентификаторы и текст дневника исключены.',counts:'Количество записей',none:'—'},
  en:{title:'Period report',intro:'Preview descriptive statistics. This report does not assess health, norms or goals.',period:'Period',days:'days',from:'From date',to:'To date',rangeError:'Choose a valid period of up to 90 days, no later than today.',preview:'PDF preview',measurements:'Body Studio measurements',measurementDays:'Measured days',habitCount:'Habits tracked',diaryDays:'Diary days',metric:'Metric',samples:'Samples',mean:'Mean',change:'Last − first',weightKg:'Weight',waistCm:'Waist',hipsCm:'Hips',chestCm:'Chest',kg:'kg',cm:'cm',lb:'lb',inch:'in',h:'h',weightChart:'Weight',bodyChart:'Circumferences',chartNote:'Dots show recorded values on actual dates. Missing values are not replaced with zeros.',habits:'Habit records',done:'Marked done',skipped:'Marked skipped',unrecorded:'Unrecorded',eligible:'Eligible habit-days',habitNote:'Days count after habit creation. Unrecorded does not mean missed.',diary:'Diary (copied data)',good:'Good',okay:'Neutral',low:'Low',sleep:'Mean sleep duration',sleepCount:'Sleep entries',moodCount:'Mood entries',legacy:'BMI history (copied data)',adult:'Adults',child:'Under 18',unknown:'Age unknown',legacyNote:'Record counts by age group only, without BMI assessment or combining groups.',noData:'No data in this period',partial:'A dash means no recorded value or insufficient samples for comparison.',privacy:'This PDF contains personal data and is not encrypted. Habit names, identifiers and diary text are omitted. Store the file securely.',download:'Download PDF',busy:'Creating PDF…',error:'Could not create the PDF. Please try again.',ready:'PDF created. The file contains personal data.',footer:'Descriptive record statistics; not a medical assessment.',privateShort:'Personal data · PDF is not encrypted',omitted:'Habit names, identifiers and diary text are omitted.',counts:'Record counts',none:'—'}
};
const locale=lang=>lang==='en'?'en':'ru';
export function reportRange(today,days) {
  if(!isCalendarDay(today)||!REPORT_PERIODS.includes(days))throw RangeError('Invalid period');
  return {from:shiftCalendarDay(today,1-days),to:today,days};
}
export function validateReportRange(from,to,today) {
  if(![from,to,today].every(isCalendarDay)||from<'0001-01-01'||from>to||to>today)throw RangeError('Invalid period');
  const days=dayDistance(from,to)+1;
  if(days<1||days>MAX_DAYS)throw RangeError('Invalid period');
  return {from,to,days};
}
export function buildPeriodReport(state,legacy,range,today) {
  range=validateReportRange(range.from,range.to,today);
  const metrics=Object.fromEntries(METRICS.map(key=>[key,summarizeMetric(state?.measurements,key,range)]));
  const measured=new Set(METRICS.flatMap(key=>metrics[key].points.map(point=>point.date))).size;
  const habits=summarizeHabits(state?.habits,state?.checks,range);
  const habitSummary=habits.reduce((out,h)=>({count:out.count+1,done:out.done+h.done,skipped:out.skipped+h.skipped,
    unrecorded:out.unrecorded+h.unrecorded,eligible:out.eligible+h.eligible}),{count:0,done:0,skipped:0,unrecorded:0,eligible:0});
  const journal=summarizeDiary(legacy?.diary,range);
  const bmiCounts={adult:0,child:0,unknown:0};
  for(const entry of Array.isArray(legacy?.history)?legacy.history:[]){
    if(!entry||typeof entry.createdAt!=='string')continue;
    const time=new Date(entry.createdAt);if(!Number.isFinite(time.getTime()))continue;
    const day=todayLocal(time);
    if(day<range.from||day>range.to)continue;
    // Do not average BMI, apply the adult scale, or expose original IDs.
    bmiCounts[entry.isChildOrTeen===true?'child':entry.isChildOrTeen===false?'adult':'unknown']++;
  }
  return {range,measured,metrics,habits:habitSummary,diary:{days:journal.entryCount,mood:{...journal.mood},moodCount:journal.moodCount,
    sleepCount:journal.sleep.count,sleepMean:journal.sleep.mean},bmiCounts};
}

function format(lang,units) {
  const language=locale(lang),t=key=>names[language][key];
  const imperial=units==='imperial';
  const num=value=>value===null||!Number.isFinite(value)?t('none'):new Intl.NumberFormat(language,{maximumFractionDigits:2}).format(Math.abs(value)<1e-8?0:value);
  const unit=metric=>t(metric==='weightKg'?(imperial?'lb':'kg'):(imperial?'inch':'cm'));
  const value=(n,metric,signed=false)=>{
    if(n===null||!Number.isFinite(n))return t('none');
    const converted=convertMetric(n,metric,units);
    return (signed&&converted>0?'+':'')+num(converted)+' '+unit(metric);
  };
  return {t,num,unit,value};
}
function chartData(report,keys,units) {
  const series=keys.map(metric=>({metric,points:report.metrics[metric].points.map(p=>({date:p.date,value:convertMetric(p.value,metric,units)}))}));
  const values=series.flatMap(s=>s.points.map(p=>p.value));
  if(!values.length)return {series,min:0,max:1,empty:true};
  const min=Math.min(...values),max=Math.max(...values);
  const pad=Math.max((max-min)*.08,Math.abs(max)*.005,.1);
  return {series,min:min-pad,max:max+pad,empty:false};
}
function position(point,report,chart,x,y,w,h) {
  const days=report.range.days;
  return {x:x+(days===1 ? .5 : dayDistance(report.range.from,point.date)/(days-1))*w,
    y:y+(chart.max-point.value)/(chart.max-chart.min)*h};
}

/** One A4 image-only PDF. Byte offsets account for the actual JPEG bytes. */
export function createPdfPage(jpeg,width,height) {
  if(!(jpeg instanceof Blob)||jpeg.type!=='image/jpeg'||jpeg.size===0||jpeg.size>12_000_000||
     !Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>2500||height>3500)throw RangeError('Invalid report image');
  const content='q 595 0 0 842 0 0 cm /Report Do Q\n';
  const objects=[
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Report 4 0 R >> >> /Contents 5 0 R >>'],
    [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`,jpeg,'\nendstream'],
    [`<< /Length ${content.length} >>\nstream\n`,content,'endstream']
  ];
  const parts=[new Blob(['%PDF-1.4\n',new Uint8Array([37,226,227,207,211,10])])];
  let size=parts[0].size,xref='xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((body,i)=>{
    xref+=String(size).padStart(10,'0')+' 00000 n \n';
    const part=new Blob([i+1,' 0 obj\n',...body,'\nendobj\n']);
    parts.push(part);size+=part.size;
  });
  parts.push(xref,`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}

export async function renderReportPdf(report,lang='ru',units='metric',doc=document) {
  // The font is the already bundled app font; no image or network fetch is needed.
  try {await doc.fonts?.ready;}catch{}
  const canvas=doc.createElement('canvas');canvas.width=1785;canvas.height=2526;
  const c=canvas.getContext('2d');if(!c)throw Error('Canvas unavailable');c.scale(3,3);
  const {t,num,value,unit}=format(lang,units);
  const ink='#172f39',muted='#506773',teal='#087f72',line='#dce8e7',soft='#eff6f5';
  const box=(x,y,w,h,fill=soft,r=9)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
  const text=(content,x,y,size=11,weight=550,color=ink,align='left',maxWidth=undefined)=>{
    c.font=`${weight} ${size}px Manrope, Arial, sans-serif`;c.fillStyle=color;c.textAlign=align;
    if(maxWidth===undefined)c.fillText(String(content),x,y);else c.fillText(String(content),x,y,maxWidth);
  };
  const rule=(x,y,w,color=line)=>{c.fillStyle=color;c.fillRect(x,y,w,1);};
  const paragraph=(copy,x,y,width,size=9,color=muted,lineHeight=12)=>{
    c.font=`500 ${size}px Manrope, Arial, sans-serif`;let current='';
    for(const word of copy.split(' ')){
      const next=current?current+' '+word:word;
      if(current&&c.measureText(next).width>width){text(current,x,y,size,500,color);y+=lineHeight;current=word;}
      else current=next;
    }
    if(current)text(current,x,y,size,500,color);
    return y;
  };
  const metricTable=()=>{
    text(t('measurements'),36,217,15,780);
    const cols=[36,278,395,559];
    [t('metric'),t('samples'),t('mean'),t('change')].forEach((label,i)=>text(label,cols[i],238,9,750,teal,i?'right':'left',i===3?145:90));
    for(const [i,key] of METRICS.entries()){
      const row=report.metrics[key],y=258+i*22;
      rule(36,y-14,523);text(t(key),36,y,11,620);text(row.count,278,y,11,650,ink,'right');
      text(value(row.mean,key),395,y,11,660,ink,'right');text(value(row.firstLast,key,true),559,y,11,660,ink,'right');
    }
    paragraph(t('partial'),36,338,523,8.5);
  };
  const drawChart=(keys,title,x,y,w,h)=>{
    box(x,y,w,h,'#f5f9f8',10);text(title,x+12,y+17,10.5,750,ink);
    const chart=chartData(report,keys,units);
    if(chart.empty){text(t('noData'),x+w/2,y+65,10,550,muted,'center',w-18);return;}
    const px=x+37,py=y+33,pw=w-49,ph=h-69;
    for(let i=0;i<3;i++){const gy=py+ph*i/2;rule(px,gy,pw,'#d9e7e5');}
    text(num(chart.max),px-4,py+4,8,500,muted,'right',32);
    text(num(chart.min),px-4,py+ph+4,8,500,muted,'right',32);
    for(const s of chart.series)for(const p of s.points){
      const xy=position(p,report,chart,px,py,pw,ph);c.fillStyle=palette[s.metric];c.beginPath();c.arc(xy.x,xy.y,2.4,0,Math.PI*2);c.fill();
    }
    const short=day=>day.slice(5);
    text(short(report.range.from),px,py+ph+12,8,500,muted);
    text(short(report.range.to),px+pw,py+ph+12,8,500,muted,'right');
    text(unit(keys[0]),x+w-12,y+17,8.5,650,muted,'right');
    let lx=x+12;
    for(const key of keys){
      c.fillStyle=palette[key];c.beginPath();c.arc(lx+3,y+h-10,3,0,Math.PI*2);c.fill();
      const label=t(key);text(label,lx+9,y+h-7,8,550,muted);c.font='550 8px Manrope, Arial, sans-serif';lx+=Math.min(83,c.measureText(label).width+18);
    }
  };
  c.fillStyle='#fff';c.fillRect(0,0,595,842);
  box(0,0,595,105,'#153944',0);
  text('MIL1N / BODY STUDIO',36,27,10,780,'#8ee5d5');
  text(t('title'),36,59,25,800,'#f7fffe');
  text(report.range.from+' — '+report.range.to,36,82,12,620,'#d7f0eb');
  text(report.range.days+' '+t('days'),559,82,11,650,'#d7f0eb','right');
  text(t('privateShort'),36,122,10,700,muted, 'left',523);
  const cards=[[t('measurementDays'),report.measured],[t('habitCount'),report.habits.count],[t('diaryDays'),report.diary.days]];
  cards.forEach(([label,n],i)=>{const x=36+i*177;box(x,137,168,59,'#e6f4f1');text(label,x+12,155,9.5,650,muted,'left',144);text(n,x+12,184,24,800,teal);});
  metricTable();
  drawChart(['weightKg'],t('weightChart'),36,342,255,124);
  drawChart(['waistCm','hipsCm','chestCm'],t('bodyChart'),303,342,256,124);
  paragraph(t('chartNote'),36,479,523,8.5);
  text(t('habits'),36,504,15,780);
  text(t('eligible')+': '+report.habits.eligible,559,504,9.5,600,muted,'right');
  const statuses=[['done','#087f72'],['skipped','#a66c36'],['unrecorded','#c5d3d5']];
  box(36,515,523,9,'#e4eceb',4);
  let hx=36;
  for(const [key,color] of statuses){
    const part=report.habits.eligible?523*report.habits[key]/report.habits.eligible:0;
    if(part>0){c.fillStyle=color;c.fillRect(hx,515,part,9);hx+=part;}
  }
  statuses.forEach(([key,color],i)=>{const x=36+i*177;c.fillStyle=color;c.beginPath();c.arc(x+4,543,4,0,Math.PI*2);c.fill();text(t(key)+': '+report.habits[key],x+13,547,9.5,680,ink,'left',160);});
  paragraph(t('habitNote'),36,565,523,8.5);
  rule(36,580,523);
  text(t('diary'),36,600,15,780);
  text(t('moodCount')+': '+report.diary.moodCount,559,600,9.5,600,muted,'right',150);
  ['good','okay','low'].forEach((key,i)=>{const x=36+i*177;box(x,612,168,39,'#eff6f5',7);text(t(key),x+9,625,9,600,muted,'left',100);text(report.diary.mood[key],x+159,638,15,760,ink,'right');});
  text(t('sleep')+': '+(report.diary.sleepMean===null?t('none'):num(report.diary.sleepMean)+' '+t('h')),36,671,11,650,ink,'left',315);
  text(t('sleepCount')+': '+report.diary.sleepCount,559,671,10,600,muted,'right',160);
  rule(36,685,523);
  text(t('legacy'),36,705,15,780);
  ['adult','child','unknown'].forEach((key,i)=>{const x=36+i*177;text(t(key)+': '+report.bmiCounts[key],x,725,10,650,ink,'left',168);});
  paragraph(t('legacyNote'),36,742,523,8.5);
  rule(36,766,523,teal);
  paragraph(t('footer'),36,782,523,9,muted);
  paragraph(t('omitted'),36,799,523,8.5,muted);
  text('BODY STUDIO · 01 / 01',559,824,8,650,teal,'right');
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
  if(jpeg?.type!=='image/jpeg')throw Error('JPEG encoding failed');
  return createPdfPage(jpeg,canvas.width,canvas.height);
}

export function mountReport(root,ctx) {
  const doc=root.ownerDocument||document;
  const lang=()=>locale(typeof ctx.lang==='function'?ctx.lang():ctx.lang);
  const units=()=>typeof ctx.units==='function'?ctx.units():ctx.units;
  const t=key=>names[lang()][key];
  const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
  const button=(label,fn,cls='bs-report-button')=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  const today=()=>ctx.today();
  let active=30,range=reportRange(today(),active),disposed=false,busy=false,current=null;
  const shell=el('section','bs-report');
  root.replaceChildren(shell);
  const top=el('div','bs-report-card'),preview=el('div','bs-report-card bs-report-preview'),status=el('p','bs-report-status');
  status.setAttribute('role','status');
  shell.append(top,preview,status);
  function controls(){
    const heading=el('h3','',t('title')),intro=el('p','bs-report-muted',t('intro'));
    const presets=el('div','bs-report-actions');
    presets.setAttribute('role','group');presets.setAttribute('aria-label',t('period'));
    for(const days of REPORT_PERIODS){const b=button(days+' '+t('days'),()=>{active=days;range=reportRange(today(),days);controls();refresh();});b.setAttribute('aria-pressed',String(active===days));presets.append(b);}
    const fields=el('div','bs-report-fields');
    const from=el('input');from.type='date';from.value=range.from;from.max=today();
    const to=el('input');to.type='date';to.value=range.to;to.max=today();
    const lab=(text,input)=>{const label=el('label','',text);label.append(input);return label;};
    fields.append(lab(t('from'),from),lab(t('to'),to));
    const change=()=>{active=null;range={from:from.value,to:to.value};presets.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));refresh();};
    from.addEventListener('change',change);to.addEventListener('change',change);
    top.replaceChildren(heading,intro,presets,fields);
  }
  function table(report,fmt) {
    const wrap=el('div','bs-report-table-wrap'),tb=el('table','bs-report-table'),head=el('thead'),row=el('tr');
    for(const key of ['metric','samples','mean','change']){const th=el('th','',t(key));th.scope='col';row.append(th);}head.append(row);tb.append(head);
    const body=el('tbody');
    for(const key of METRICS){const r=report.metrics[key],tr=el('tr');const th=el('th','',t(key));th.scope='row';tr.append(th,el('td','',r.count),el('td','',fmt.value(r.mean,key)),el('td','',fmt.value(r.firstLast,key,true)));body.append(tr);}
    tb.append(body);wrap.append(tb);return wrap;
  }
  function miniChart(report,keys,label,fmt) {
    const card=el('div','bs-report-chart');card.append(el('h4','',label));
    const chart=chartData(report,keys,units());
    if(chart.empty){card.append(el('p','bs-report-muted',t('noData')));return card;}
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 320 158');svg.setAttribute('role','img');
    svg.setAttribute('aria-label',label+' · '+chart.series.reduce((n,s)=>n+s.points.length,0)+' '+t('samples'));
    const add=(tag,attrs,text)=>{const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;svg.append(node);};
    for(let i=0;i<3;i++)add('line',{x1:42,y1:16+i*54,x2:306,y2:16+i*54,stroke:'currentColor',opacity:.14,'stroke-width':1});
    add('text',{x:38,y:20,'font-size':10,'text-anchor':'end',fill:'currentColor',stroke:'none'},fmt.num(chart.max));
    add('text',{x:38,y:128,'font-size':10,'text-anchor':'end',fill:'currentColor',stroke:'none'},fmt.num(chart.min));
    for(const s of chart.series)for(const point of s.points){const xy=position(point,report,chart,42,16,264,108);add('circle',{cx:xy.x,cy:xy.y,r:3,fill:palette[s.metric],stroke:'none'});}
    add('text',{x:42,y:143,'font-size':10,fill:'currentColor',stroke:'none'},report.range.from.slice(5));
    add('text',{x:306,y:143,'font-size':10,'text-anchor':'end',fill:'currentColor',stroke:'none'},report.range.to.slice(5));
    card.append(svg);
    const legend=el('div','bs-report-legend');
    for(const key of keys){const item=el('span','',t(key)+' · '+fmt.unit(key));const dot=el('i');dot.style.background=palette[key];item.prepend(dot);legend.append(item);}card.append(legend);
    return card;
  }
  function summaryCard(label,value){const card=el('div','bs-report-stat');card.append(el('span','',label),el('strong','',value));return card;}
  function refresh(){
    if(disposed)return;
    const fmt=format(lang(),units());
    try {
      if(active!==null)range=reportRange(today(),active);
      current=buildPeriodReport(ctx.getState(),ctx.getLegacy?.()??ctx.getState()?.legacy,range,today());
    } catch {current=null;preview.replaceChildren(el('p','bs-report-error',t('rangeError')));return;}
    const report=current;
    const cards=el('div','bs-report-stats');cards.append(summaryCard(t('measurementDays'),report.measured),summaryCard(t('habitCount'),report.habits.count),summaryCard(t('diaryDays'),report.diary.days));
    const charts=el('div','bs-report-charts');charts.append(miniChart(report,['weightKg'],t('weightChart'),fmt),miniChart(report,['waistCm','hipsCm','chestCm'],t('bodyChart'),fmt));
    const habits=el('div','bs-report-stats');for(const key of ['done','skipped','unrecorded'])habits.append(summaryCard(t(key),report.habits[key]));
    const diary=el('div','bs-report-stats');for(const key of ['good','okay','low'])diary.append(summaryCard(t(key),report.diary.mood[key]));
    const bmi=el('div','bs-report-stats');for(const key of ['adult','child','unknown'])bmi.append(summaryCard(t(key),report.bmiCounts[key]));
    const warning=el('p','bs-report-warning',t('privacy'));
    const download=button(t('download'),async()=>{
      if(busy||!current||disposed)return;
      busy=true;download.disabled=true;status.textContent=t('busy');
      const snapshot=current,language=lang(),displayUnits=units();
      try{
        const pdf=await renderReportPdf(snapshot,language,displayUnits,doc);
        if(disposed)return;
        const href=URL.createObjectURL(pdf),a=el('a');a.href=href;a.download='body-studio-report-'+snapshot.range.from+'-'+snapshot.range.to+'.pdf';a.click();
        setTimeout(()=>URL.revokeObjectURL(href),3000);status.textContent=t('ready');
      }catch{if(!disposed)status.textContent=t('error');}
      finally{busy=false;if(!disposed){const currentButton=shell.querySelector('.bs-report-primary');if(currentButton)currentButton.disabled=false;}}
    },'bs-report-button bs-report-primary');
    download.disabled=busy;
    preview.replaceChildren(el('h3','',t('preview')),el('p','bs-report-muted',report.range.from+' — '+report.range.to+' · '+report.range.days+' '+t('days')),
      cards,el('h4','',t('measurements')),table(report,fmt),el('p','bs-report-muted',t('partial')),charts,el('p','bs-report-muted',t('chartNote')),
      el('h4','',t('habits')),el('p','bs-report-muted',t('eligible')+': '+report.habits.eligible),habits,el('p','bs-report-muted',t('habitNote')),
      el('h4','',t('diary')),diary,el('p','bs-report-muted',t('moodCount')+': '+report.diary.moodCount+' · '+t('sleep')+': '+(report.diary.sleepMean===null?t('none'):fmt.num(report.diary.sleepMean)+' '+t('h'))+' · '+t('sleepCount')+': '+report.diary.sleepCount),
      el('h4','',t('legacy')),bmi,el('p','bs-report-muted',t('legacyNote')),warning,download);
  }
  controls();refresh();
  return {update(){if(disposed)return;controls();refresh();},destroy(){disposed=true;current=null;shell.remove();}};
}
