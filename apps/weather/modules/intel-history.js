import { getCoordinates, fetchJson } from './api.js';
import { placeLabel } from './formatters.js';

// Open-Meteo Historical Weather API, explicitly using the ERA5 reanalysis:
// https://open-meteo.com/en/docs/historical-weather-api
export const ARCHIVE_START = '1940-01-01';
export const MAX_PERIOD_DAYS = 366;
export const MAX_COMPARE_YEARS = 5;
const DAY=86400000;
const fields = {
  min:'temperature_2m_min', max:'temperature_2m_max',
  precipitation:'precipitation_sum', wind:'wind_speed_10m_max', gusts:'wind_gusts_10m_max',
};
const empty = date=>({date,min:null,max:null,precipitation:null,wind:null,gusts:null});
const finite = value=>typeof value==='number'&&Number.isFinite(value);
const iso = ms=>new Date(ms).toISOString().slice(0,10);
export function dateMs(value) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const ms=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(ms)&&iso(ms)===value?ms:null;
}
export function archiveCutoff(now=new Date()){
  // ERA5 is usually available with a five-day delay. One more day is
  // reserved because different time zones/server updates vary.
  const day=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  return iso(day-6*DAY);
}
export function makeHistoryPlan(date,periodDays=30,previousYears=3,now=new Date()){
  const end=dateMs(date);
  if(end===null||date<ARCHIVE_START||date>archiveCutoff(now))throw new Error('Выберите дату в доступном архивном диапазоне.');
  if(![1,30,90,365,366].includes(periodDays)||!Number.isInteger(previousYears)||previousYears<0||previousYears>MAX_COMPARE_YEARS)throw new Error('Некорректный диапазон запроса.');
  const start=Math.max(dateMs(ARCHIVE_START),end-(periodDays-1)*DAY);
  const years=Number(date.slice(0,4)),suffix=date.slice(4);
  const comparables=[];
  for(let n=1;n<=previousYears;n++){
    const year=years-n,day=String(year)+suffix;
    comparables.push({year,date:dateMs(day)!==null&&day>=ARCHIVE_START?day:null,
      unavailable:year<1940?'outside':dateMs(day)===null?'leap':null});
  }
  return {date,start:iso(start),end:date,days:(end-start)/DAY+1,comparables};
}
function validatePlace(place){
  if(!place||!finite(place.latitude)||!finite(place.longitude)||place.latitude<-90||place.latitude>90||place.longitude<-180||place.longitude>180)throw new Error('Выберите город с корректными координатами.');
  return {...place,latitude:place.latitude,longitude:place.longitude};
}
export function archiveUrl(place,start,end){
  validatePlace(place);
  const from=dateMs(start),to=dateMs(end);
  if(from===null||to===null||start<ARCHIVE_START||to<from||(to-from)/DAY+1>MAX_PERIOD_DAYS)throw new Error('Недопустимый архивный диапазон.');
  const query=new URLSearchParams({
    latitude:String(place.latitude),longitude:String(place.longitude),start_date:start,end_date:end,
    models:'era5',daily:Object.values(fields).join(','),timezone:'auto',
    temperature_unit:'celsius',wind_speed_unit:'kmh',precipitation_unit:'mm'
  });
  return 'https://archive-api.open-meteo.com/v1/archive?'+query;
}
export function parseArchive(data,start,end){
  const from=dateMs(start),to=dateMs(end);
  if(from===null||to===null||to<from||(to-from)/DAY+1>MAX_PERIOD_DAYS)throw new Error('Некорректный период.');
  const daily=data?.daily;
  if(!daily||!Array.isArray(daily.time)||daily.time.length>MAX_PERIOD_DAYS)throw new Error('Архив не вернул корректный дневной ряд.');
  const expectedUnits={min:'°C',max:'°C',precipitation:'mm',wind:'km/h',gusts:'km/h'};
  for(const [key,name] of Object.entries(fields)){
    if(data.daily_units?.[name]&&data.daily_units[name]!==expectedUnits[key])throw new Error('Неожиданные единицы данных архива.');
    if(daily[name]!==undefined&&(!Array.isArray(daily[name])||daily[name].length!==daily.time.length))throw new Error('Некорректная длина дневного ряда архива.');
  }
  const map=new Map();
  for(const [i,date] of daily.time.entries()){
    if(dateMs(date)===null||date<start||date>end||map.has(date))throw new Error('Архив вернул некорректные даты.');
    const row=empty(date);
    for(const [key,name] of Object.entries(fields)){
      const value=daily[name]?.[i];
      if(finite(value)&&(key==='min'||key==='max'||value>=0))row[key]=value;
    }
    if(finite(row.min)&&finite(row.max)&&row.min>row.max)row.min=row.max=null;
    map.set(date,row);
  }
  const result=[];
  // Missing calendar days are represented explicitly, never as zero.
  for(let ms=from;ms<=to;ms+=DAY){const date=iso(ms);result.push(map.get(date)??empty(date));}
  return result;
}
const available = row=>Object.keys(fields).some(key=>finite(row?.[key]));
export function archiveExtrema(rows){
  const extrema={};
  for(const key of Object.keys(fields)){
    let best=null,count=0;
    for(const row of rows){
      const value=row[key];if(!finite(value))continue;count++;
      if(!best||(key==='min'?value<best.value:value>best.value))best={date:row.date,value};
    }
    extrema[key]={...best,count};
  }
  return {days:rows.length,availableDays:rows.filter(available).length,metrics:extrema};
}
export async function loadArchive(place,plan,signal,{fetcher=fetchJson,onProgress=()=>{}}={}){
  validatePlace(place);
  if(!plan||!Array.isArray(plan.comparables)||plan.comparables.length>MAX_COMPARE_YEARS||plan.date!==plan.end||dateMs(plan.date)===null)throw new Error('Некорректный архивный план.');
  signal?.throwIfAborted();
  const total=1+plan.comparables.filter(item=>item.date).length;
  let completed=0;
  // Sequential requests and at most six total. Never trigger them automatically.
  const range=await fetcher(archiveUrl(place,plan.start,plan.end),'Архивный период недоступен. Попробуйте позже.',signal);
  signal?.throwIfAborted();
  const rows=parseArchive(range,plan.start,plan.end);
  onProgress(++completed,total);
  const comparison=[{year:Number(plan.date.slice(0,4)),date:plan.date,row:rows.at(-1),selected:true}];
  for(const item of plan.comparables){
    signal?.throwIfAborted();
    if(!item.date){comparison.push({...item,row:null});continue;}
    try{
      const data=await fetcher(archiveUrl(place,item.date,item.date),'Дата недоступна.',signal);
      signal?.throwIfAborted();
      comparison.push({...item,row:parseArchive(data,item.date,item.date)[0]});
    }catch(error){
      signal?.throwIfAborted();
      if(error?.name==='AbortError')throw error;
      comparison.push({...item,row:null,unavailable:'request'});
    }
    onProgress(++completed,total);
  }
  return {plan,rows,comparison,extrema:archiveExtrema(rows)};
}
const safePlace=place=>{try{return validatePlace(place);}catch{return null;}};
const locationKey=place=>place?JSON.stringify([place.name,place.country,place.admin1,place.latitude,place.longitude]):'';
const calendarDate=date=>date?new Date(date+'T00:00:00Z').toLocaleDateString('ru-RU',{timeZone:'UTC',day:'2-digit',month:'2-digit',year:'numeric'}):'—';
function metric(value,key,units){
  if(!finite(value))return '—';
  let n=value,unit='°C';
  if(key==='min'||key==='max'){if(units==='imperial'){n=value*9/5+32;unit='°F';}}
  else if(key==='precipitation'){unit=units==='imperial'?'дюйм':'мм';if(units==='imperial')n=value/25.4;}
  else{unit=units==='imperial'?'миль/ч':'км/ч';if(units==='imperial')n=value/1.609344;}
  return n.toLocaleString('ru-RU',{maximumFractionDigits:units==='imperial'&&key==='precipitation'?2:1,minimumFractionDigits:0})+' '+unit;
}

export function mountHistory(root,context){
  const make=(tag,caption='',cls='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=caption;return el;};
  const action=(caption,handler)=>{const el=make('button',caption,'secondary-btn');el.type='button';el.addEventListener('click',handler);return el;};
  const field=(caption,control)=>{const label=make('label','','history-input');label.append(make('span',caption),control);return label;};
  root.replaceChildren();
  const card=make('section','','history-intel pro-panel');
  const intro=make('div','','history-heading');
  intro.append(make('p','TIME MACHINE','eyebrow'),make('h3','Погода в прошлом'));
  const description=make('p','Архив Open-Meteo / ERA5 с 1940 года: реконструкция погоды по наблюдениям и моделям, сетка около 25 км. Это не показания конкретной станции. Запаздывает примерно на 5 дней.','hint');
  const privacy=make('p','Название направляется в геокодер только по кнопке поиска; координаты выбранного места и даты — только по кнопке загрузки архива. Раздел ничего не запрашивает в фоне и не сохраняет местоположение.','hint');
  const initial=safePlace(context.getPlace?.());
  let currentPlace=initial,place=initial,followCurrent=!!initial,results=null;
  let units=context.getUnits?.()==='imperial'?'imperial':'metric';
  let controller=null,searchController=null,revision=0,searchRevision=0;
  const location=make('p','','history-selected');location.setAttribute('role','status');
  const search=make('form','','history-city-form');
  const query=make('input');query.type='search';query.maxLength=100;query.placeholder='Название города';query.required=true;
  const find=make('button','Найти город','secondary-btn');find.type='submit';
  const useCurrent=action('Использовать текущий город',()=>{
    searchController?.abort();searchRevision++;searchController=null;find.disabled=false;
    found.replaceChildren();chooseCurrent(true);
  });
  const found=make('div','','history-city-results');
  search.append(field('Другой город',query),find,useCurrent);
  const searchStatus=make('p','','hint');searchStatus.setAttribute('role','status');
  const dates=make('form','','history-dates');
  const date=make('input');date.type='date';date.min=ARCHIVE_START;date.max=archiveCutoff();date.value=date.max;date.required=true;
  const period=make('select');for(const [value,name] of [[1,'Только выбранный день'],[30,'30 дней до выбранной даты'],[90,'90 дней до выбранной даты'],[365,'365 дней до выбранной даты']]){
    const option=make('option',name);option.value=String(value);period.append(option);
  }period.value='30';
  const years=make('select');for(const value of [0,1,3,5]){const option=make('option',value===0?'Без сравнения':'Предыдущих лет: '+value);option.value=String(value);years.append(option);}years.value='3';
  const load=make('button','Загрузить архив','primary-btn');load.type='submit';
  const cancel=action('Отменить запрос',()=>{invalidate();status.textContent='Запрос отменён.';});cancel.hidden=true;
  dates.append(field('Дата в прошлом',date),field('Доступные экстремумы',period),field('Сравнение того же дня',years),load,cancel);
  const status=make('p','','history-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const output=make('div','','history-output');
  const source=make('p','Источник: '),link=make('a','Open-Meteo Historical Weather API');link.href='https://open-meteo.com/en/docs/historical-weather-api';link.target='_blank';link.rel='noopener noreferrer';
  source.className='hint';source.append(link,document.createTextNode(' · ERA5 (Copernicus/ECMWF). Дневные значения агрегированы по часовому поясу API; фиксированное смещение в диапазоне может не учитывать исторические переходы на летнее время.'));
  card.append(intro,description,privacy,location,search,searchStatus,found,dates,status,output,source);root.append(card);
  function refreshLocation(){
    location.textContent=place?'Место для архива: '+(placeLabel(place)||'Выбранное место'):'Выберите текущий или найдите другой город.';
    useCurrent.disabled=!currentPlace;
    load.disabled=!place||!!controller;
  }
  function invalidate(){
    revision++;controller?.abort();controller=null;results=null;output.replaceChildren();status.textContent='';
    cancel.hidden=true;load.disabled=!place;
  }
  function chooseCurrent(explicit=false){
    followCurrent=true;place=currentPlace;invalidate();refreshLocation();
    if(explicit&&place)status.textContent='Выбран текущий город. Нажмите «Загрузить архив».';
  }
  function selectPlace(value){
    const checked=safePlace(value);if(!checked)return;
    followCurrent=false;place=checked;invalidate();refreshLocation();found.replaceChildren();searchStatus.textContent='Место выбрано. Загрузите архив.';
  }
  search.addEventListener('submit',async event=>{
    event.preventDefault();
    const text=query.value.trim();if(text.length<2){searchStatus.textContent='Введите не менее двух символов.';return;}
    searchController?.abort();const local=new AbortController();searchController=local;
    const generation=++searchRevision;find.disabled=true;found.replaceChildren();searchStatus.textContent='Ищем город…';
    try{
      const matches=await getCoordinates(text,6,local.signal);
      if(generation!==searchRevision||local.signal.aborted)return;
      const candidates=(Array.isArray(matches)?matches:[]).slice(0,6).map(safePlace).filter(Boolean);
      searchStatus.textContent=candidates.length?'Выберите нужный город. Архив пока не запрошен.':'Город не найден.';
      for(const candidate of candidates)found.append(action(placeLabel(candidate)||'Выбранное место',()=>selectPlace(candidate)));
    }catch(error){if(generation===searchRevision&&!local.signal.aborted)searchStatus.textContent='Не удалось найти город. Проверьте подключение.';}
    finally{if(generation===searchRevision){find.disabled=false;searchController=null;}}
  });
  query.addEventListener('input',()=>{
    searchController?.abort();searchRevision++;searchController=null;find.disabled=false;found.replaceChildren();searchStatus.textContent='';
  });
  for(const control of [date,period,years])control.addEventListener('change',()=>invalidate());
  dates.addEventListener('submit',async event=>{
    event.preventDefault();
    let plan,target;
    try{target=validatePlace(place);plan=makeHistoryPlan(date.value,Number(period.value),Number(years.value));}
    catch(error){invalidate();status.textContent=error.message;return;}
    invalidate();const local=new AbortController();controller=local;
    const generation=revision;load.disabled=true;cancel.hidden=false;status.textContent='Загружаем архив…';
    try{
      const data=await loadArchive(target,plan,local.signal,{onProgress:(done,total)=>{
        if(generation===revision&&!local.signal.aborted)status.textContent='Загружено запросов: '+done+' / '+total;
      }});
      if(generation!==revision||local.signal.aborted)return;
      results={...data,place:target};render();
    }catch(error){
      if(generation===revision&&!local.signal.aborted)status.textContent='Не удалось загрузить архив: '+(error instanceof Error?error.message:'проверьте интернет.');
    }finally{
      if(generation===revision){controller=null;cancel.hidden=true;load.disabled=!place;}
    }
  });
  function tile(label,value,extra=''){
    const box=make('article','','history-tile');box.append(make('span',label),make('strong',value));if(extra)box.append(make('small',extra));return box;
  }
  function render(){
    output.replaceChildren();if(!results)return;
    const {plan,comparison,extrema}=results;
    status.textContent='Архив: '+(placeLabel(results.place)||'Выбранное место')+'.'+(!extrema.availableDays?' В выбранном периоде нет доступных значений.':'');
    const chosen=comparison[0].row;
    const daily=make('section','','history-result');daily.append(make('h4','Выбранный день · '+calendarDate(plan.date)));
    const chosenGrid=make('div','','history-metrics');
    for(const [key,label] of [['min','Мин. температура'],['max','Макс. температура'],['precipitation','Осадки за сутки'],['wind','Макс. ветер'],['gusts','Макс. порывы']])chosenGrid.append(tile(label,metric(chosen[key],key,units)));
    daily.append(chosenGrid);
    const record=make('section','','history-result');record.append(make('h4','Экстремумы доступного периода'),make('p',calendarDate(plan.start)+' — '+calendarDate(plan.end)+' · есть хотя бы один показатель за '+extrema.availableDays+' из '+extrema.days+' дней. Это не исторические рекорды за всё время.','hint'));
    const recordGrid=make('div','','history-metrics');
    for(const [key,label] of [['min','Самый холодный минимум'],['max','Самый тёплый максимум'],['precipitation','Наибольшие осадки за сутки'],['wind','Макс. скорость ветра'],['gusts','Макс. порывы']]){
      const number=extrema.metrics[key];
      recordGrid.append(tile(label,metric(number.value,key,units),number.date?calendarDate(number.date)+' · данных за '+number.count+'/'+extrema.days+' дней':'Нет данных'));
    }
    record.append(recordGrid);
    output.append(daily,record);
    if(comparison.length>1){
      const section=make('section','','history-result');section.append(make('h4','Тот же календарный день в прошлые годы'));
      const scroll=make('div','','history-table-scroll');const table=make('table','','history-table'),thead=make('thead'),header=make('tr');
      for(const label of ['Дата','Мин.','Макс.','Осадки','Ветер','Данные']){const th=make('th',label);th.scope='col';header.append(th);}
      thead.append(header);table.append(thead);const body=make('tbody');
      for(const item of comparison){
        const tr=make('tr');if(item.selected)tr.className='history-current-row';
        const first=make('th',item.date?calendarDate(item.date):String(item.year));first.scope='row';tr.append(first);
        for(const key of ['min','max','precipitation','wind'])tr.append(make('td',metric(item.row?.[key],key,units)));
        const reason=item.unavailable==='outside'?'До 1940 г.':item.unavailable==='leap'?'Нет 29 февраля':item.unavailable==='request'?'Запрос недоступен':available(item.row)?(item.selected?'Выбранная дата':'Есть значения'):'Нет данных';
        tr.append(make('td',reason));body.append(tr);
      }
      table.append(body);scroll.append(table);section.append(scroll);output.append(section);
    }
  }
  refreshLocation();
  return {update(){
    const next=safePlace(context.getPlace?.());
    const changed=locationKey(next)!==locationKey(currentPlace);
    currentPlace=next;
    const nextUnits=context.getUnits?.()==='imperial'?'imperial':'metric';
    if(changed&&followCurrent)chooseCurrent();
    else refreshLocation();
    if(units!==nextUnits){units=nextUnits;render();}
  },destroy(){
    invalidate();searchController?.abort();searchRevision++;
  }};
}
