import { makeChart, precipitationTimeline, planWindows, calendarEvent } from './pro.js';
import { formatDay, formatHour, speed, temp } from './formatters.js';
const $=id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
function element(tag,text,className) { const el=document.createElement(tag); if(text!=null)el.textContent=text; if(className)el.className=className; return el; }
function svgEl(tag,attrs={},text) {const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text!=null)el.textContent=text;return el;}
function valueText(value,unit='') {return Number.isFinite(value)?Number(value.toFixed(1)).toLocaleString('ru-RU')+(unit?' '+unit:''):'нет данных';}
let chartData, cursorLine, chartPos;
function chartRead(index) {
  if(!chartData?.times.length)return;
  const {times,series,unit,daily}=chartData;
  const i=Math.max(0,Math.min(index,times.length-1));
  $('chartCursor').value=i;
  cursorLine?.setAttribute('x1',chartPos(i));cursorLine?.setAttribute('x2',chartPos(i));
  $('chartReading').textContent=(daily?formatDay(times[i]):formatDay(times[i].slice(0,10))+' · '+formatHour(times[i]))+' · '+series.map(s=>s.label+': '+valueText(s.values[i],unit)).join(' · ');
}
export function renderProChart(weather,range,metric,units) {
  chartData=makeChart(weather,range,metric,units);
  const {times,labels,series,unit}=chartData;
  const chart=$('chart');chart.replaceChildren();$('chartLegend').replaceChildren();
  $('chartCursor').max=Math.max(times.length-1,0);$('chartCursor').disabled=!times.length;
  const all=series.flatMap(s=>s.values.filter(Number.isFinite));
  if(!all.length){chart.append(element('p','Нет данных для этого показателя. Обновите прогноз.','hint'));$('chartReading').textContent='—';cursorLine=null;return;}
  const width=880,height=248,pad=54;
  let min=Math.min(...all),max=Math.max(...all);
  if(metric==='precipitation'){min=0;max=100;}
  else if(min===max){min-=1;max+=1;}
  else {const margin=(max-min)*.08;min-=margin;max+=margin;}
  const x=i=>pad+i*(width-pad*2)/Math.max(times.length-1,1);
  const y=v=>height-36-(v-min)/(max-min)*(height-59);
  chartPos=x;
  const svg=svgEl('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'Интерактивный график прогноза'});
  for(let i=0;i<5;i++){
    const v=min+(max-min)*i/4;
    svg.append(svgEl('line',{x1:pad,x2:width-pad,y1:y(v),y2:y(v),stroke:'#ffffff20'}));
    svg.append(svgEl('text',{x:pad-8,y:y(v)+4,'text-anchor':'end',class:'chart-label'},Number(v.toFixed(1))));
  }
  const stride=times.length<=7?1:Math.ceil(times.length/7);
  for(let i=0;i<times.length;i++)if(i%stride===0||i===times.length-1)svg.append(svgEl('text',{x:x(i),y:height-10,'text-anchor':'middle',class:'chart-label'},labels[i]));
  for(const s of series){
    const swatch=element('span'),dot=element('i');dot.style.background=s.color;swatch.append(dot,document.createTextNode(s.label));$('chartLegend').append(swatch);
    let segment=[];
    const flush=()=>{if(segment.length>1)svg.append(svgEl('polyline',{points:segment.join(' '),fill:'none',stroke:s.color,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));segment=[];};
    s.values.forEach((v,i)=>{if(!Number.isFinite(v)){flush();return;}segment.push(x(i)+','+y(v));});flush();
    s.values.forEach((v,i)=>{if(!Number.isFinite(v))return;const circle=svgEl('circle',{cx:x(i),cy:y(v),r:3,fill:s.color});circle.append(svgEl('title',{},labels[i]+': '+valueText(v,unit)));svg.append(circle);});
  }
  cursorLine=svgEl('line',{x1:x(0),x2:x(0),y1:15,y2:height-30,stroke:'#e2effa','stroke-dasharray':'4 4','pointer-events':'none'});svg.append(cursorLine);
  svg.addEventListener('click',e=>{const rect=svg.getBoundingClientRect();const pos=(e.clientX-rect.left)*width/rect.width;chartRead(Math.round((pos-pad)*Math.max(times.length-1,1)/(width-pad*2)));});
  chart.append(svg);chartRead(0);
}
$('chartCursor').addEventListener('input',e=>chartRead(Number(e.target.value)));

export function renderPrecipitation(weather) {
  const {step,rows}=precipitationTimeline(weather),list=$('precipTimeline');list.replaceChildren();
  $('precipStep').textContent=step===15?'15 минут · 6 часов':'1 час · 6 часов';
  const known=rows.filter(v=>Number.isFinite(v.total));
  const top=Math.max(1,...known.map(v=>v.total));
  const wet=known.find(v=>v.total>=.1);
  $('precipSummary').textContent=!known.length?'Количество осадков недоступно.':wet?'Осадки от 0,1 мм прогнозируются к '+formatHour(wet.time)+'.':known.length===rows.length?'Заметных осадков от 0,1 мм на этой шкале не прогнозируется.':'Данные об осадках неполные.';
  for(const row of rows){
    const tile=element('article',null,'precip-cell'+(row.snow>0?' snow':''));
    tile.append(element('strong',formatHour(row.time)));
    const area=element('div',null,'bar-area'),bar=element('div',null,'bar');
    if(Number.isFinite(row.total)){bar.style.height=Math.min(100,row.total/top*100)+'%';area.append(bar);}
    else area.append(element('small','—'));
    tile.append(area,element('b',valueText(row.total,'мм')),element('small',row.snow>0?'Снег '+valueText(row.snow,'см'):row.rain>0?'Дождь':Number.isFinite(row.chance)?row.chance+'%':'—'));
    tile.title='К '+formatHour(row.time)+' · '+valueText(row.total,'мм')+' · дождь '+valueText(row.rain,'мм')+' · снег '+valueText(row.snow,'см');
    list.append(tile);
  }
  if(!rows.length)list.append(element('p','Нет прогноза на этот период.','hint'));
}
export function renderAir(air) {
  const current=air?.current||{},cards=$('aqCards'),pollen=$('pollenCards'),forecast=$('aqForecast');cards.replaceChildren();pollen.replaceChildren();forecast.replaceChildren();
  $('aqStamp').textContent=current.time?formatDay(current.time.slice(0,10))+' '+formatHour(current.time):'Нет данных';
  const card=(list,label,value,unit)=>{const a=element('article',null,'pro-metric');a.append(element('small',label),element('b',valueText(value,unit)));list.append(a);};
  for(const [key,label,unit] of [['european_aqi','Европейский AQI',''],['us_aqi','US AQI',''],['pm2_5','PM2.5','мкг/м³'],['pm10','PM10','мкг/м³'],['ozone','Озон','мкг/м³'],['nitrogen_dioxide','NO₂','мкг/м³'],['dust','Пыль','мкг/м³']])card(cards,label,current[key],unit);
  for(const [key,label] of [['alder','Ольха'],['birch','Берёза'],['grass','Злаки'],['mugwort','Полынь'],['olive','Олива'],['ragweed','Амброзия']])card(pollen,label,current[key+'_pollen'],'зёрен/м³');
  const h=air?.hourly;
  if(h?.time&&current.time){
    const start=h.time.findIndex(t=>t>=current.time);
    if(start>=0)for(let i=start;i<Math.min(start+24,h.time.length);i+=3){
      const a=element('article');a.append(element('small',formatHour(h.time[i])),element('b','AQI '+valueText(h.european_aqi?.[i])));forecast.append(a);
    }
  }
  if(!forecast.children.length)forecast.append(element('p','Прогноз AQI недоступен.','hint'));
}
let planState;
function renderPlanner(){
  if(!planState)return;
  const {weather,place,units,stale}=planState;
  const date=$('planDate').value,activity=$('planActivity').value,duration=Number($('planDuration').value),list=$('planResults');list.replaceChildren();
  let planningWeather=weather;
  if(stale&&weather.timezone)try {
    const actual=new Intl.DateTimeFormat('sv-SE',{timeZone:weather.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).replace(' ','T');
    if(actual>weather.current.time)planningWeather={...weather,current:{...weather.current,time:actual}};
  }catch{}
  const windows=planWindows(planningWeather,date,activity,duration,{from:$('planFrom').value,to:$('planTo').value,maxRain:$('planRain').valueAsNumber,daylightOnly:$('planLight').checked});
  $('planNote').textContent=(stale?'Сохранённые данные могут устареть. ':'')+'Рекомендации основаны на прогнозе, не гарантируют безопасность. Перед активностью проверьте актуальные условия. ICS-файл содержит время в часовом поясе города.';
  if(!windows.length){list.append(element('p','Нет подходящих полных интервалов прогноза на выбранную дату.','hint'));return;}
  windows.forEach((window,i)=>{
    const card=element('article',null,'pro-plan');
    card.append(element('small',i===0?'Лучший из доступных периодов':'Другой вариант'),element('strong',formatHour(window.start)+' — '+formatHour(window.end)),element('span',temp(window.t,units)+' · осадки до '+window.rain+'%'),element('small','Ветер '+speed(window.wind,units)+(window.gust!=null?' · порывы '+speed(window.gust,units):'')+' · UV '+valueText(window.uv)),element('small',window.storm?'Возможна гроза — перенесите план':window.favorable?'Условия относительно благоприятны':'Есть неблагоприятные факторы','plan-quality'));
    const btn=element('button','Скачать в календарь');btn.disabled=!weather.timezone||window.storm;btn.onclick=()=>{
      try{
        const data=calendarEvent({place:place.name,timezone:weather.timezone,activity,window});
        const url=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
        const link=document.createElement('a');link.href=url;link.download='weatherpulse-plan.ics';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
      }catch(error){$('planNote').textContent=error.message;}
    };card.append(btn);list.append(card);
  });
}
export function updatePlanner(weather,place,units,stale){
  planState={weather,place,units,stale};
  const select=$('planDate'),previous=select.value;select.replaceChildren(...weather.daily.time.map(day=>{const o=element('option',formatDay(day));o.value=day;return o;}));
  if(weather.daily.time.includes(previous))select.value=previous;
  renderPlanner();
}
for(const id of ['planDate','planActivity','planDuration','planFrom','planTo','planRain','planLight'])$(id).addEventListener('change',renderPlanner);

for(const id of ['planFrom','planTo','planRain'])$(id).addEventListener('input',renderPlanner);
