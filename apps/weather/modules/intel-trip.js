/* Travel weather: explicit city lookup, manually timed points, no route calculation or storage. */
import { placeLabel, temp, speed } from './formatters.js';
const HOUR=3600000,MINUTE=60000,DAY=24*HOUR;
export const MAX_POINTS=5;
const MAX_LEG_MINUTES=7*24*60,MAX_TRIP_MINUTES=14*24*60;
const fields=['temperature_2m','precipitation_probability','precipitation','wind_speed_10m','wind_gusts_10m'];
const fail=code=>{throw new RangeError(code);};
function validZone(zone){
  if(typeof zone!=='string'||zone.length>100||!/^(?:UTC|GMT|[A-Za-z_+-]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(zone))return false;
  try{new Intl.DateTimeFormat('en',{timeZone:zone});return true;}catch{return false;}
}
const textField=(v,max=100)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():'';
export function normalizeTripPlace(raw){
  if(!raw||typeof raw.latitude!=='number'||typeof raw.longitude!=='number'||!Number.isFinite(raw.latitude)||!Number.isFinite(raw.longitude)||Math.abs(raw.latitude)>90||Math.abs(raw.longitude)>180||!validZone(raw.timezone))fail('place');
  const name=textField(raw.name);
  if(!name)fail('place');
  return {name,admin1:textField(raw.admin1),country:textField(raw.country),latitude:raw.latitude,longitude:raw.longitude,timezone:raw.timezone};
}
export function normalizeSearchResults(raw){
  if(!Array.isArray(raw))return [];
  const out=[],seen=new Set();
  for(const item of raw.slice(0,6)){
    try{
      const place=normalizeTripPlace(item),key=place.latitude+','+place.longitude+'|'+place.timezone;
      if(!seen.has(key)){seen.add(key);out.push(place);}
    }catch{}
  }return out;
}
export function wallTimeAt(epochMs,zone){
  if(!Number.isFinite(epochMs)||!validZone(zone))fail('time');
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(epochMs));
  const map=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return map.year+'-'+map.month+'-'+map.day+'T'+map.hour+':'+map.minute;
}
/** Zero candidates = skipped DST time, two = ambiguous DST time. */
export function departureCandidates(local,zone){
  if(typeof local!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)||!validZone(zone))fail('time');
  const wall=Date.parse(local+'Z');
  if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==local)fail('time');
  const matches=new Set();
  for(let offset=-48;offset<=48;offset+=6){
    const sample=wall+offset*HOUR;
    const zoneOffset=Date.parse(wallTimeAt(sample,zone)+'Z')-sample;
    const corrected=wall-zoneOffset;
    if(wallTimeAt(corrected,zone)===local)matches.add(corrected);
  }
  return [...matches].sort((a,b)=>a-b);
}
export function legMinutes(hours,minutes){
  const parse=v=>typeof v==='number'?v:typeof v==='string'&&/^\d{1,4}$/.test(v.trim())?Number(v):NaN;
  const h=parse(hours),m=parse(minutes);
  const sum=h*60+m;
  if(!Number.isInteger(h)||!Number.isInteger(m)||h<0||m<0||m>59||sum<1||sum>MAX_LEG_MINUTES)fail('duration');
  return sum;
}
export function buildTrip(points,departure){
  if(!Array.isArray(points)||points.length<2||points.length>MAX_POINTS||!Number.isFinite(departure))fail('route');
  let elapsed=0;
  return points.map((point,index)=>{
    const place=normalizeTripPlace(point.place);
    if(index){
      const minutes=point.minutes;
      if(!Number.isInteger(minutes)||minutes<1||minutes>MAX_LEG_MINUTES)fail('duration');
      elapsed+=minutes;
      if(elapsed>MAX_TRIP_MINUTES)fail('duration');
    }
    const at=departure+elapsed*MINUTE;
    if(!Number.isFinite(at)||!Number.isFinite(new Date(at).getTime()))fail('time');
    return {place,at,elapsed};
  });
}
export function forecastUrl(place){
  place=normalizeTripPlace(place);
  const params=new URLSearchParams({latitude:String(place.latitude),longitude:String(place.longitude),hourly:fields.join(','),forecast_days:'14',timezone:'auto',timeformat:'unixtime',temperature_unit:'celsius',wind_speed_unit:'kmh',precipitation_unit:'mm'});
  return 'https://api.open-meteo.com/v1/forecast?'+params;
}
export function geocodeUrl(query){
  if(typeof query!=='string'||query.trim().length<2||query.trim().length>100||/[\x00-\x1f\x7f]/.test(query))fail('query');
  return 'https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:query.trim(),count:'6',language:'ru',format:'json'});
}
/** Hourly timestamps are seconds since UTC epoch. Do not apply utc_offset_seconds again. */
export function hourlyAt(data,etaMs){
  if(!Number.isFinite(etaMs)||!data||data.error||!validZone(data.timezone)||!Array.isArray(data.hourly?.time))fail('forecast');
  const times=data.hourly.time;
  if(times.length<1||times.length>400||times.some((v,i)=>!Number.isSafeInteger(v)||v<0||(i>0&&v<=times[i-1])))fail('forecast');
  const eta=etaMs/1000;
  let idx=0,distance=Infinity;
  for(let i=0;i<times.length;i++){const diff=Math.abs(times[i]-eta);if(diff<distance){idx=i;distance=diff;}}
  if(distance>1800)return null;
  const take=(key,min,max)=>{
    const arr=data.hourly[key],v=Array.isArray(arr)?arr[idx]:null;
    return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
  };
  return {
    at:times[idx]*1000,timezone:data.timezone,
    temperature:take('temperature_2m',-150,100),probability:take('precipitation_probability',0,100),
    precipitation:take('precipitation',0,1000),wind:take('wind_speed_10m',0,1000),gust:take('wind_gusts_10m',0,1000)
  };
}
async function boundedFetch(url,signal){
  if(signal.aborted)throw new DOMException('Aborted','AbortError');
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  signal.addEventListener('abort',cancel,{once:true});
  const timeout=setTimeout(cancel,12000);
  try{
    const response=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:'omit'});
    if(!response.ok)throw new Error('Сервис Open-Meteo не вернул данные.');
    const data=await response.json();
    if(data?.error)throw new Error('Сервис Open-Meteo не вернул данные.');
    return data;
  }finally{clearTimeout(timeout);signal.removeEventListener('abort',cancel);}
}
const messages={place:'Выберите найденный город для каждой точки.',time:'Проверьте дату и время отправления.',duration:'Для каждого участка укажите от 1 минуты до 7 суток; весь маршрут — до 14 суток.',route:'Нужно от двух до пяти точек маршрута.',query:'Введите название города длиной 2–100 символов.',forecast:'Формат прогноза недоступен.'};
const errorText=e=>messages[e?.message]||'Данные недоступны. Проверьте подключение и повторите запрос.';
function localLabel(at,zone){return wallTimeAt(at,zone).replace('T',' ')+' · '+zone;}
function utcLabel(at){return new Date(at).toISOString().slice(0,16).replace('T',' ')+' UTC';}

export function mountTrip(root,context={}){
  const doc=root.ownerDocument;
  const el=(tag,text,cls)=>{const a=doc.createElement(tag);if(text!==undefined)a.textContent=text;if(cls)a.className=cls;return a;};
  const button=(label,fn,cls='trip-button')=>{const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;};
  const label=(title,node)=>{const a=el('label',title);node.setAttribute('aria-label',title);a.append(node);return a;};
  const grid=()=>el('div',undefined,'trip-grid');
  const panel=el('section',undefined,'trip-studio');
  let pointCounter=0;
  const newPoint=()=>({id:++pointCounter,query:'',place:null,hours:'2',minutes:'0',results:[],status:''});
  let points=[newPoint(),newPoint()],departure='',chosen=null,routeController=null,routeResults=[],requestVersion=0,disposed=false;
  const searches=new Map();
  const title=el('h2','Погода в поездке');
  const intro=el('p','Выберите города, задайте время выезда и длительность между точками. Сервис покажет прогноз для точек маршрута, а не погоду вдоль всей дороги.','trip-hint');
  const privacy=el('p','Только по явному поиску или расчёту передаются названия городов и координаты в Open-Meteo. Маршрут не сохраняется в браузере или аккаунте.','trip-hint');
  const pointList=el('div',undefined,'trip-points');
  const departureInput=el('input');departureInput.type='datetime-local';departureInput.step='60';departureInput.disabled=true;
  const zoneText=el('p','Сначала выберите город отправления.','trip-hint');
  const choice=el('select'),choiceLabel=label('Выберите точный момент отправления',choice);choiceLabel.hidden=true;
  const clockNote=el('p','', 'trip-hint');clockNote.setAttribute('role','status');
  const departureCard=el('div',undefined,'trip-card');
  departureCard.append(el('h3','Время выезда'),zoneText,label('Местные дата и время отправления',departureInput),choiceLabel,clockNote);
  const status=el('p','', 'trip-status');status.setAttribute('role','status');
  const result=el('div',undefined,'trip-results');
  const controls=el('div',undefined,'trip-actions');
  const add=button('Добавить остановку',()=>{
    if(points.length>=MAX_POINTS)return;
    points.splice(points.length-1,0,newPoint());invalidate();renderPoints();
  });
  const clear=button('Очистить маршрут',()=>{
    for(const controller of searches.values())controller.abort();searches.clear();
    invalidate();points=[newPoint(),newPoint()];departure='';chosen=null;
    renderPoints();updateClock();
  });
  const current=button('Из текущего города',()=>{
    try{
      const place=normalizeTripPlace(context.getPlace?.());
      choosePlace(points[0],place);
    }catch{status.textContent='У текущего места нет проверенного часового пояса. Найдите город вручную.';}
  });
  const calculate=button('Получить прогноз поездки',()=>{void run();},'trip-button trip-primary');
  const cancel=button('Отменить запрос',()=>{invalidate();status.textContent='Запрос отменён.';});cancel.hidden=true;
  controls.append(add,current,clear,calculate,cancel);
  panel.append(title,intro,privacy,controls,pointList,departureCard,status,result);
  root.replaceChildren(panel);

  function invalidate(){
    requestVersion++;
    routeController?.abort();routeController=null;routeResults=[];
    calculate.disabled=false;cancel.hidden=true;result.replaceChildren();status.textContent='';
  }
  function stopSearch(point){
    searches.get(point.id)?.abort();searches.delete(point.id);
  }
  function choosePlace(point,place){
    stopSearch(point);point.place=place;point.query=place.name;point.results=[];point.status='';
    if(point===points[0]){
      departure=wallTimeAt(Math.ceil((Date.now()+HOUR)/(15*MINUTE))*15*MINUTE,place.timezone);chosen=null;updateClock();
    }
    invalidate();renderPoints();
  }
  function updateClock(){
    const place=points[0]?.place;
    departureInput.disabled=!place;departureInput.value=place?departure:'';
    zoneText.textContent=place?'Местное время города отправления: '+place.timezone:'Сначала выберите город отправления.';
    choiceLabel.hidden=true;choice.replaceChildren();clockNote.textContent='';
    if(!place||!departure)return;
    try{
      const candidates=departureCandidates(departure,place.timezone);
      if(!candidates.length){clockNote.textContent='Местное время пропущено при переводе часов. Выберите другое время.';chosen=null;}
      else if(candidates.length>1){
        choiceLabel.hidden=false;
        const placeholder=el('option','Укажите ранний или поздний вариант');placeholder.value='';choice.append(placeholder);
        candidates.forEach((at,index)=>{const option=el('option',(index===0?'Ранний вариант: ':'Поздний вариант: ')+utcLabel(at));option.value=String(at);choice.append(option);});
        choice.value=candidates.includes(chosen)?String(chosen):'';
        clockNote.textContent='Это местное время повторяется при переводе часов. Уточните момент.';
      }else clockNote.textContent='Единый момент выезда: '+utcLabel(candidates[0]);
    }catch{clockNote.textContent=messages.time;}
  }
  departureInput.addEventListener('change',()=>{departure=departureInput.value;chosen=null;invalidate();updateClock();});
  departureInput.addEventListener('input',()=>{departure=departureInput.value;chosen=null;invalidate();updateClock();});
  choice.addEventListener('change',()=>{chosen=choice.value?Number(choice.value):null;invalidate();});
  function role(index){return index===0?'Отправление':index===points.length-1?'Назначение':'Остановка '+index;}
  async function search(point){
    stopSearch(point);
    let url;
    try{url=geocodeUrl(point.query);}catch(e){point.status=errorText(e);renderPoints();return;}
    const controller=new AbortController();searches.set(point.id,controller);
    point.place=null;point.results=[];point.status='Ищем города…';
    if(point===points[0]){departure='';chosen=null;updateClock();}
    invalidate();renderPoints();
    try{
      const data=await boundedFetch(url,controller.signal);
      if(disposed||controller.signal.aborted||searches.get(point.id)!==controller||!points.includes(point))return;
      point.results=normalizeSearchResults(data?.results);
      point.status=point.results.length?'Уточните город и регион:':'Города с проверенным часовым поясом не найдены.';
    }catch(e){if(!controller.signal.aborted&&searches.get(point.id)===controller)point.status=errorText(e);}
    finally{
      if(searches.get(point.id)===controller){searches.delete(point.id);if(!disposed&&points.includes(point))renderPoints();}
    }
  }
  function renderPoints(){
    pointList.replaceChildren();
    add.disabled=points.length>=MAX_POINTS;
    try{normalizeTripPlace(context.getPlace?.());current.disabled=false;}
    catch{current.disabled=true;}
    for(const [index,point] of points.entries()){
      const card=el('article',undefined,'trip-card');
      const heading=el('div',undefined,'trip-card-heading');
      heading.append(el('h3',(index+1)+'. '+role(index)));
      if(index>0&&index<points.length-1)heading.append(button('Убрать',()=>{
        stopSearch(point);points=points.filter(p=>p!==point);invalidate();renderPoints();
      }));
      card.append(heading);
      const searchBox=grid();
      const query=el('input');query.type='search';query.maxLength=100;query.value=point.query;query.placeholder='Город, страна или регион';
      const go=button('Найти город',()=>{void search(point);});
      searchBox.append(label('Город — '+role(index),query),go);card.append(searchBox);
      const selected=el('p',point.place?placeLabel(point.place)+' · '+point.place.timezone:'Город не выбран.',point.place?'trip-selected':'trip-hint');
      const searchStatus=el('p',point.status,'trip-hint');searchStatus.setAttribute('role','status');
      const found=el('div',undefined,'trip-search-results');
      for(const location of point.results)found.append(button(placeLabel(location)+' · '+location.timezone,()=>choosePlace(point,location)));
      query.addEventListener('input',()=>{
        point.query=query.value;point.place=null;point.results=[];point.status='';
        selected.className='trip-hint';selected.textContent='Город не выбран.';searchStatus.textContent='';found.replaceChildren();
        stopSearch(point);invalidate();
        if(point===points[0]){departure='';chosen=null;updateClock();}
      });
      query.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();void search(point);}});
      card.append(selected,searchStatus,found);
      if(index>0){
        const durations=grid();
        const hours=el('input');hours.type='number';hours.min='0';hours.max='168';hours.step='1';hours.value=point.hours;
        const minutes=el('input');minutes.type='number';minutes.min='0';minutes.max='59';minutes.step='1';minutes.value=point.minutes;
        hours.addEventListener('input',()=>{point.hours=hours.value;invalidate();});
        minutes.addEventListener('input',()=>{point.minutes=minutes.value;invalidate();});
        durations.append(label('Часы от предыдущей точки',hours),label('Минуты от предыдущей точки',minutes));
        card.append(el('p','Длительность от предыдущей точки (включая запланированные задержки).','trip-hint'),durations);
      }
      pointList.append(card);
    }
  }
  function actualDeparture(){
    if(!points[0].place)fail('place');
    const candidates=departureCandidates(departure,points[0].place.timezone);
    if(!candidates.length)throw new RangeError('time');
    const at=candidates.length===1?candidates[0]:candidates.includes(chosen)?chosen:null;
    if(at===null){status.textContent='Выберите ранний или поздний вариант времени отправления.';return null;}
    const now=Date.now();
    if(at<Math.floor(now/MINUTE)*MINUTE||at>now+14*DAY)throw new RangeError('time');
    return at;
  }
  async function run(){
    if(routeController)return;
    let trip;
    try{
      const at=actualDeparture();if(at===null)return;
      trip=buildTrip(points.map((p,index)=>({place:p.place,minutes:index?legMinutes(p.hours,p.minutes):0})),at);
    }catch(e){status.textContent=errorText(e);return;}
    invalidate();const controller=new AbortController(),version=requestVersion;
    routeController=controller;calculate.disabled=true;cancel.hidden=false;
    status.textContent='Получаем прогноз для выбранных точек…';
    const requests=new Map();
    const tasks=trip.map(async row=>{
      const key=row.place.latitude+','+row.place.longitude;
      try{
        if(!requests.has(key))requests.set(key,boundedFetch(forecastUrl(row.place),controller.signal));
        const data=await requests.get(key);
        return {...row,sample:hourlyAt(data,row.at),error:''};
      }catch(e){return {...row,sample:null,error:errorText(e)};}
    });
    try{
      const rows=await Promise.all(tasks);
      if(disposed||controller.signal.aborted||version!==requestVersion)return;
      routeResults=rows;renderResults();
      const missing=rows.filter(r=>!r.sample).length;
      status.textContent=missing?'Есть точки без прогноза ('+missing+'). Проверьте дату или повторите запрос.':'Прогноз получен. Проверьте время в каждом городе.';
    }finally{
      if(routeController===controller){routeController=null;calculate.disabled=false;cancel.hidden=true;}
    }
  }
  function renderResults(){
    result.replaceChildren();if(!routeResults.length)return;
    const units=context.getUnits?.()==='imperial'?'imperial':'metric';
    result.append(el('h3','Прогноз по точкам'));
    const number=(v,unit,digits=1)=>v===null?'нет данных':Number(v.toFixed(digits)).toLocaleString('ru-RU')+' '+unit;
    for(const [index,row] of routeResults.entries()){
      const card=el('article',undefined,'trip-card trip-result');
      card.append(el('h3',(index+1)+'. '+placeLabel(row.place)),el('p',(index===0?'Выезд: ':'Плановое прибытие: ')+localLabel(row.at,row.place.timezone)),el('p',utcLabel(row.at),'trip-hint'));
      if(row.sample){
        const s=row.sample,metrics=grid();
        card.append(el('p','Ближайший час прогноза: '+localLabel(s.at,s.timezone),'trip-hint'));
        const metric=(label,value)=>{const part=el('div',undefined,'trip-metric');part.append(el('small',label),el('strong',value));metrics.append(part);};
        metric('Температура',s.temperature===null?'нет данных':temp(s.temperature,units));
        metric('Вероятность осадков',number(s.probability,'%'));
        metric('Осадки',units==='imperial'?number(s.precipitation===null?null:s.precipitation/25.4,'in',2):number(s.precipitation,'мм'));
        metric('Ветер',s.wind===null?'нет данных':speed(s.wind,units));
        metric('Порывы',s.gust===null?'нет данных':speed(s.gust,units));
        card.append(metrics);
      }else card.append(el('p',row.error||'На выбранное время нет почасового прогноза (горизонт до 14 дней).','trip-hint'));
      result.append(card);
    }
    const source=el('a','Open-Meteo');source.href='https://open-meteo.com/en/docs';source.target='_blank';source.rel='noopener noreferrer';
    const warning=el('p','Почасовой прогноз приблизителен. Осадки, вероятность и порывы относятся к часу перед указанным временем прогноза. Условия между городами, пробки, состояние дорог и предупреждения не проверяются. Это не навигация; перед выездом сверяйтесь с официальными источниками. Источник: ','trip-hint');
    warning.append(source);result.append(warning);
  }
  renderPoints();updateClock();
  return {
    update(){if(disposed)return;try{normalizeTripPlace(context.getPlace?.());current.disabled=false;}catch{current.disabled=true;}renderResults();},
    destroy(){disposed=true;invalidate();for(const controller of searches.values())controller.abort();searches.clear();}
  };
}
