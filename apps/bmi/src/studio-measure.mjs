/* Body Studio measurement log. Records user-entered numbers, never classifies
   appearance, health, progress or ideal/target measurements. No network or
   direct persistence: the surrounding Studio owns state and backups. */
export const MEASUREMENT_LIMIT = 1000;
export const MEASURE_KEYS = Object.freeze(['weightKg','waistCm','hipsCm','chestCm']);
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
const DAY=86400000;
const limits = key=>key==='weightKg'?[2,500]:[10,300];
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const round2=value=>Math.round((value+Number.EPSILON)*100)/100;

export function measurementDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'0001-01-01')return null;
  const ms=Date.parse(value+'T00:00:00Z');
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==value)return null;
  return ms;
}
function canonicalValue(value,key){
  if(!MEASURE_KEYS.includes(key))return undefined;
  if(value===null)return null;
  const [min,max]=limits(key);
  if(!finite(value)||value<min||value>max)return undefined;
  return round2(value);
}
export function normalizeMeasurement(raw,today){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==5||!['date',...MEASURE_KEYS].every(key=>Object.hasOwn(raw,key))||measurementDate(raw.date)===null||
    measurementDate(today)===null||raw.date>today)return null;
  const record={date:raw.date};
  for(const key of MEASURE_KEYS){
    const value=canonicalValue(raw[key],key);
    if(value===undefined)return null;
    record[key]=value;
  }
  return MEASURE_KEYS.some(key=>record[key]!==null)?record:null;
}
export function normalizeMeasurements(raw,today){
  if(measurementDate(today)===null||!Array.isArray(raw)||raw.length>MEASUREMENT_LIMIT)throw new RangeError('measurements');
  const seen=new Set(),entries=[];
  for(const value of raw){
    const entry=normalizeMeasurement(value,today);
    if(!entry||seen.has(entry.date))throw new RangeError('measurements');
    seen.add(entry.date);entries.push(entry);
  }
  return entries.sort((a,b)=>b.date.localeCompare(a.date));
}
export function displayMeasure(value,key,units='metric'){
  if(!MEASURE_KEYS.includes(key)||value===null||!finite(value))return null;
  return units==='imperial'?value/(key==='weightKg'?KG_PER_LB:CM_PER_IN):value;
}
export function parseMeasureField(raw,key,units='metric'){
  if(typeof raw!=='string'||!MEASURE_KEYS.includes(key)||!['metric','imperial'].includes(units))return {valid:false,value:null};
  const text=raw.trim();
  if(!text)return {valid:true,value:null};
  if(!/^\d+(?:[.,]\d{1,4})?$/.test(text))return {valid:false,value:null};
  let value=Number(text.replace(',','.'));
  if(units==='imperial')value*=key==='weightKg'?KG_PER_LB:CM_PER_IN;
  // Accept rounded imperial values at the technical boundaries only if
  // their canonical rounded value is within the allowed input range.
  if(!finite(value))return {valid:false,value:null};
  const normalized=canonicalValue(round2(value),key);
  return normalized===undefined?{valid:false,value:null}:{valid:true,value:normalized};
}
export function measurementSeries(raw,key,today){
  if(!MEASURE_KEYS.includes(key))throw new RangeError('metric');
  return normalizeMeasurements(raw,today).slice().reverse().flatMap(entry=>
    entry[key]===null?[]:[{date:entry.date,value:entry[key]}]);
}
export function measurementPlot(points){
  if(!Array.isArray(points)||!points.length)return null;
  if(points.length>MEASUREMENT_LIMIT)throw new RangeError('points');
  const times=points.map(point=>measurementDate(point.date)),values=points.map(point=>point.value);
  if(times.some(time=>time===null)||values.some(value=>!finite(value)))throw new RangeError('points');
  const first=Math.min(...times),last=Math.max(...times),min=Math.min(...values),max=Math.max(...values);
  const x0=first,x1=last===first?first+DAY:last;
  // Symmetric visual padding only, not a medical reference range.
  const pad=max===min?Math.max(.5,Math.abs(max)*.02):(max-min)*.12;
  const lo=Math.max(0,min-pad),hi=max+pad;
  return {min,max,first:points[0].date,last:points.at(-1).date,lo,hi,
    points:points.map((point,i)=>({date:point.date,value:point.value,
      x:first===last ? .5 : (times[i]-x0)/(x1-x0),y:1-(values[i]-lo)/(hi-lo)}))};
}
const strings={
  ru:{
    title:'Журнал измерений',intro:'Записывайте только те измерения, которые хотите сохранить. Журнал и график показывают введённые числа, не оценивают здоровье, внешность или результат.',
    local:'Данные обрабатываются на этом устройстве; сохранение зависит от выбранного режима Studio. Не обязательно заполнять все поля; хотя бы одно измерение для записи.',
    note:'Это не медицинская оценка. Ограничения ввода нужны только для корректного формата данных.',
    date:'Дата',weightKg:'Масса тела',waistCm:'Обхват талии',hipsCm:'Обхват бёдер',chestCm:'Обхват груди',kg:'кг',cm:'см',lb:'фунт',inch:'дюйм',
    save:'Сохранить измерения',cancel:'Отмена',edit:'Редактировать',remove:'Удалить',formNew:'Новая запись',formEdit:'Редактирование записи',
    invalidDate:'Выберите корректную дату не позже сегодняшнего дня.',invalidValue:'Проверьте значения и единицы измерения.',
    required:'Введите хотя бы одно измерение.',limit:'Достигнут лимит 1000 записей. Сохраните резервную копию перед удалением старых записей.',
    replace:'Заменить измерения за дату ',move:'Перенести запись с ',to:' на ',moveReplace:' и заменить запись за новую дату?',question:'?',
    removeConfirm:'Удалить запись за ',saveError:'Не удалось сохранить запись.',saved:'Запись сохранена.',
    deleted:'Запись удалена.',invalidState:'Журнал содержит некорректные данные. Изменения отключены, чтобы не потерять записи.',
    trend:'График записанных значений',metric:'Показатель',emptyChart:'Для выбранного показателя пока нет записей.',chartHint:'Точки — записанные числа. Линия соединяет имеющиеся записи для наглядности и не означает измерений между датами.',
    records:'Сохранённые записи',none:'Нет записей.',prev:'Назад',next:'Вперёд',page:'Страница',count:'Точек на графике: ',
    sanityMetric:'Технический диапазон ввода: 2–500 кг; обхваты 10–300 см. Это не диапазон нормы.',
    sanityImperial:'Технический диапазон в исходных единицах: 2–500 кг; обхваты 10–300 см. Это не диапазон нормы.',
  },
  en:{
    title:'Measurement log',intro:'Record only the measurements you want to keep. The log and graph show entered numbers, not an assessment of health, appearance or progress.',
    local:'Data is processed on this device; saving depends on the selected Studio mode. All fields are optional; enter at least one measurement to create a record.',
    note:'This is not a medical assessment. Input limits are only for valid data formatting.',
    date:'Date',weightKg:'Body mass',waistCm:'Waist circumference',hipsCm:'Hip circumference',chestCm:'Chest circumference',kg:'kg',cm:'cm',lb:'lb',inch:'in',
    save:'Save measurements',cancel:'Cancel',edit:'Edit',remove:'Delete',formNew:'New record',formEdit:'Edit record',
    invalidDate:'Choose a valid date no later than today.',invalidValue:'Check values and units.',
    required:'Enter at least one measurement.',limit:'The log is limited to 1,000 records. Export a backup before deleting older records.',
    replace:'Replace measurements for ',move:'Move the record from ',to:' to ',moveReplace:' and replace the record on the new date?',question:'?',
    removeConfirm:'Delete the record for ',saveError:'Unable to save the record.',saved:'Record saved.',
    deleted:'Record deleted.',invalidState:'The log contains invalid data. Editing is disabled to prevent data loss.',
    trend:'Recorded values chart',metric:'Measurement',emptyChart:'No records for this measurement yet.',chartHint:'Dots represent recorded values. Lines connect existing records for readability and do not represent measurements between dates.',
    records:'Saved records',none:'No records.',prev:'Previous',next:'Next',page:'Page',count:'Chart points: ',
    sanityMetric:'Technical input limits: 2–500 kg; circumferences 10–300 cm. These are not health ranges.',
    sanityImperial:'Technical limits in original units: 2–500 kg; circumferences 10–300 cm. These are not health ranges.',
  }
};
export function mountMeasure(root,ctx){
  const t=strings[ctx.lang==='en'?'en':'ru'];
  const locale=ctx.lang==='en'?'en-US':'ru-RU';
  let units=ctx.units==='imperial'?'imperial':'metric';
  let editing=null,original=null,displayed={},page=0,invalid=false;
  const pageSize=20;
  const el=(tag,caption='',cls='')=>{const node=document.createElement(tag);node.textContent=caption;node.className=cls;return node;};
  const button=(caption,handler,cls='')=>{const node=el('button',caption,cls);node.type='button';node.addEventListener('click',handler);return node;};
  const field=(caption,control)=>{const label=el('label','','measure-field');const name=el('span',caption);label.append(name,control);return {label,name};};
  const unit=key=>key==='weightKg'?(units==='imperial'?t.lb:t.kg):(units==='imperial'?t.inch:t.cm);
  const format=value=>value===null?'—':Number(value).toLocaleString(locale,{maximumFractionDigits:2});
  const inputValue=(value,key)=>value===null?'':String(round2(displayMeasure(value,key,units)));
  const labelMetric=key=>t[key]+' ('+unit(key)+')';
  const dateLabel=value=>new Date(value+'T00:00:00Z').toLocaleDateString(locale,{timeZone:'UTC'});
  const section=el('section','','studio-measure');
  section.append(el('h3',t.title),el('p',t.intro,'measure-hint'),el('p',t.local,'measure-hint'),el('p',t.note,'measure-notice'));
  const form=el('form','','measure-form'),formTitle=el('h4',t.formNew);
  const date=el('input');date.type='date';date.name='measureDate';date.required=true;date.max=ctx.today();date.value=ctx.today();
  const values={},labels={};
  const fields=el('div','','measure-fields');fields.append(field(t.date,date).label);
  for(const key of MEASURE_KEYS){
    const input=el('input');input.type='text';input.inputMode='decimal';input.name=key;input.maxLength=14;
    const wrapped=field(labelMetric(key),input);values[key]=input;labels[key]=wrapped.name;fields.append(wrapped.label);
  }
  const saveButton=el('button',t.save,'measure-primary');saveButton.type='submit';
  const cancelButton=button(t.cancel,()=>reset());cancelButton.hidden=true;
  const controls=el('div','','measure-actions');controls.append(saveButton,cancelButton);
  const sanity=el('p',units==='imperial'?t.sanityImperial:t.sanityMetric,'measure-hint');
  const status=el('p','','measure-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  form.append(formTitle,fields,sanity,controls,status);section.append(form);
  const chartCard=el('section','','measure-card'),metricSelect=el('select');metricSelect.name='measureMetric';
  for(const key of MEASURE_KEYS){const option=el('option',labelMetric(key));option.value=key;metricSelect.append(option);}
  const chart=el('div','','measure-chart'),chartNote=el('p',t.chartHint,'measure-hint');
  chartCard.append(el('h4',t.trend),field(t.metric,metricSelect).label,chart,chartNote);
  const log=el('section','','measure-card'),entriesRoot=el('div','','measure-table-scroll'),pager=el('div','','measure-actions');
  const logStatus=el('p','','measure-hint');
  log.append(el('h4',t.records),logStatus,entriesRoot,pager);
  section.append(chartCard,log);root.replaceChildren(section);
  function currentEntries(){
    try{
      const data=normalizeMeasurements(ctx.getState().measurements,ctx.today());
      invalid=false;saveButton.disabled=false;return data;
    }catch{
      invalid=true;saveButton.disabled=true;status.textContent=t.invalidState;return [];
    }
  }
  function reset(){
    editing=null;original=null;displayed={};date.value=ctx.today();date.max=ctx.today();formTitle.textContent=t.formNew;cancelButton.hidden=true;
    for(const input of Object.values(values)){input.value='';input.removeAttribute('aria-invalid');}
    status.textContent='';
  }
  function edit(entry){
    editing=entry.date;original=entry;date.value=entry.date;date.max=ctx.today();formTitle.textContent=t.formEdit;cancelButton.hidden=false;
    displayed={};
    for(const key of MEASURE_KEYS){
      values[key].value=inputValue(entry[key],key);displayed[key]=values[key].value;values[key].removeAttribute('aria-invalid');
    }
    status.textContent='';date.focus();
  }
  function commit(next){
    try{
      const entries=normalizeMeasurements(next,ctx.today());
      const saved=ctx.setState({...ctx.getState(),measurements:entries});
      if(saved===false)throw Error('state');
      return true;
    }catch{status.textContent=t.saveError;return false;}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const entries=currentEntries();if(invalid)return;
    const today=ctx.today();
    if(measurementDate(date.value)===null||measurementDate(today)===null||date.value>today){status.textContent=t.invalidDate;return;}
    const raw={date:date.value};let failed=false;
    for(const key of MEASURE_KEYS){
      // A unit display can be rounded: preserve an unchanged original value.
      const unchanged=original&&values[key].value===displayed[key];
      const parsed=unchanged?{valid:true,value:original[key]}:parseMeasureField(values[key].value,key,units);
      values[key].setAttribute('aria-invalid',String(!parsed.valid));
      if(!parsed.valid)failed=true;
      raw[key]=parsed.value;
    }
    if(failed){status.textContent=t.invalidValue;return;}
    const entry=normalizeMeasurement(raw,today);
    if(!entry){status.textContent=t.required;return;}
    const existing=entries.some(row=>row.date===entry.date);
    if(editing&&editing!==entry.date){
      const question=t.move+dateLabel(editing)+t.to+dateLabel(entry.date)+(existing?t.moveReplace:t.question);
      if(!confirm(question))return;
    }else if(existing&&!confirm(t.replace+dateLabel(entry.date)+t.question))return;
    const next=entries.filter(row=>row.date!==entry.date&&row.date!==editing);
    if(next.length>=MEASUREMENT_LIMIT){status.textContent=t.limit;return;}
    if(commit([...next,entry])){reset();page=0;status.textContent=t.saved;render();}
  });
  const svgNode=(tag,attrs={},text='')=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [name,value] of Object.entries(attrs))node.setAttribute(name,String(value));
    if(text)node.textContent=text;return node;
  };
  function renderChart(entries){
    chart.replaceChildren();if(invalid)return;
    const key=metricSelect.value,series=measurementSeries(entries,key,ctx.today()),plot=measurementPlot(series);
    if(!plot){chart.append(el('p',t.emptyChart,'measure-hint'));return;}
    const wrap=el('div','','measure-plot-scroll');
    const svg=svgNode('svg',{viewBox:'0 0 360 200',role:'img','aria-label':t[key]+' · '+t.count+series.length});
    const left=54,right=344,top=16,bottom=162;
    const x=point=>left+point.x*(right-left),y=point=>top+point.y*(bottom-top);
    for(const n of [0,.5,1]){
      const py=top+n*(bottom-top),value=plot.hi-n*(plot.hi-plot.lo);
      svg.append(svgNode('line',{x1:left,y1:py,x2:right,y2:py,class:'measure-guide'}),
        svgNode('text',{x:left-6,y:py+4,'text-anchor':'end',class:'measure-axis'},format(displayMeasure(value,key,units))));
    }
    svg.append(svgNode('text',{x:left,y:192,class:'measure-axis'},unit(key)));
    if(plot.points.length>1){
      svg.append(svgNode('polyline',{points:plot.points.map(point=>x(point)+','+y(point)).join(' '),class:'measure-line'}));
      svg.append(svgNode('text',{x:left,y:181,class:'measure-axis'},dateLabel(plot.first)),
        svgNode('text',{x:right,y:181,'text-anchor':'end',class:'measure-axis'},dateLabel(plot.last)));
    }else svg.append(svgNode('text',{x:(left+right)/2,y:181,'text-anchor':'middle',class:'measure-axis'},dateLabel(plot.first)));
    const radius=plot.points.length>60?1.8:3.2;
    for(const point of plot.points){
      const circle=svgNode('circle',{cx:x(point),cy:y(point),r:radius,class:'measure-point'});
      if(plot.points.length<=60)circle.append(svgNode('title',{},dateLabel(point.date)+' · '+format(displayMeasure(point.value,key,units))+' '+unit(key)));
      svg.append(circle);
    }
    wrap.append(svg);chart.append(wrap,el('p',t.count+series.length,'measure-hint'));
  }
  function renderLog(entries){
    entriesRoot.replaceChildren();pager.replaceChildren();logStatus.textContent='';
    if(invalid)return;
    if(!entries.length){entriesRoot.append(el('p',t.none,'measure-hint'));return;}
    const pages=Math.ceil(entries.length/pageSize);page=Math.max(0,Math.min(page,pages-1));
    logStatus.textContent=String(entries.length)+' / '+MEASUREMENT_LIMIT;
    const table=el('table','','measure-table'),header=el('thead'),titles=el('tr');
    for(const caption of [t.date,...MEASURE_KEYS.map(labelMetric),'']){
      const th=el('th',caption);th.scope='col';
      if(!caption)th.setAttribute('aria-label',t.edit+' / '+t.remove);
      titles.append(th);
    }
    header.append(titles);table.append(header);
    const body=el('tbody');
    for(const entry of entries.slice(page*pageSize,(page+1)*pageSize)){
      const row=el('tr'),day=el('th',dateLabel(entry.date));day.scope='row';row.append(day);
      for(const key of MEASURE_KEYS)row.append(el('td',format(displayMeasure(entry[key],key,units))));
      const actions=el('td','','measure-row-actions');
      const editButton=button(t.edit,()=>edit(entry)),removeButton=button(t.remove,()=>{
        if(!confirm(t.removeConfirm+dateLabel(entry.date)+t.question))return;
        const latest=currentEntries();if(invalid)return;
        if(commit(latest.filter(item=>item.date!==entry.date))){
          if(editing===entry.date)reset();
          status.textContent=t.deleted;render();
        }
      });
      editButton.setAttribute('aria-label',t.edit+' '+dateLabel(entry.date));
      removeButton.setAttribute('aria-label',t.remove+' '+dateLabel(entry.date));
      actions.append(editButton,removeButton);row.append(actions);body.append(row);
    }
    table.append(body);entriesRoot.append(table);
    if(pages>1){
      const prev=button(t.prev,()=>{page--;renderLog(currentEntries());}),next=button(t.next,()=>{page++;renderLog(currentEntries());});
      prev.disabled=page===0;next.disabled=page>=pages-1;pager.append(prev,el('span',t.page+' '+(page+1)+' / '+pages),next);
    }
  }
  function render(){
    date.max=ctx.today();
    const entries=currentEntries();renderChart(entries);renderLog(entries);
  }
  function updateUnits(){
    const next=ctx.units==='imperial'?'imperial':'metric';
    if(next===units)return;
    // Convert a valid in-progress draft when the parent updates unit mode;
    // never reinterpret the same displayed number in a different unit.
    const draft={};
    for(const key of MEASURE_KEYS){
      const unchanged=original&&values[key].value===displayed[key];
      draft[key]=unchanged?{valid:true,value:original[key]}:parseMeasureField(values[key].value,key,units);
    }
    units=next;sanity.textContent=units==='imperial'?t.sanityImperial:t.sanityMetric;
    for(const key of MEASURE_KEYS){
      labels[key].textContent=labelMetric(key);
      const old=draft[key];values[key].value=old.valid?inputValue(old.value,key):'';
      if(original)displayed[key]=inputValue(original[key],key);
    }
    for(const option of metricSelect.options)option.textContent=labelMetric(option.value);
  }
  metricSelect.onchange=()=>renderChart(currentEntries());
  reset();render();
  return {update(){updateUnits();render();},destroy(){root.replaceChildren();}};
}
