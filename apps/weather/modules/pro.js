import { formatDay, formatHour, toF, toMph } from './formatters.js';
import { getCurrentHourIndex } from './rules.js';
import { STORM_CODES } from './constants.js';

export const activities = {
  walk: {label:'Прогулка', ideal:18, wind:20, rain:40},
  run: {label:'Пробежка', ideal:13, wind:18, rain:30},
  bike: {label:'Велосипед', ideal:19, wind:16, rain:25},
  trip: {label:'Поездка / экскурсия', ideal:20, wind:25, rain:40},
  kids: {label:'С ребёнком', ideal:19, wind:18, rain:25},
};
export const metrics = {
  temperature: {label:'Температура',color:'#7ce7d4'},
  precipitation: {label:'Вероятность осадков',color:'#60b9ff'},
  wind: {label:'Ветер и порывы',color:'#c6a9ff'},
  pressure: {label:'Среднее давление',color:'#f9c77c'},
  uv: {label:'UV-индекс',color:'#fdbca1'},
};
const finite = value => Number.isFinite(value) ? value : null;
const mean = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
const peak = values => values.length ? Math.max(...values) : null;

export function makeChart(weather, range, metric, units = 'metric') {
  const h=weather.hourly, d=weather.daily;
  const daily=range.endsWith('d');
  const n=range==='14d'?14:range==='7d'?7:range==='48h'?48:24;
  const start=daily?0:getCurrentHourIndex(weather);
  const times=(daily?d.time:h.time).slice(start,start+n);
  const fields={
    temperature:daily?['temperature_2m_max','temperature_2m_min']:['temperature_2m','apparent_temperature'],
    precipitation:daily?['precipitation_probability_max']:['precipitation_probability'],
    wind:daily?['wind_gusts_10m_max','wind_speed_10m_max']:['wind_gusts_10m','wind_speed_10m'],
    pressure:['surface_pressure'],uv:[daily?'uv_index_max':'uv_index']
  }[metric];
  if (!fields) throw new Error('Unknown metric');
  const labels={
    temperature:daily?['Максимум','Минимум']:['Температура','Ощущается'],
    precipitation:['Вероятность осадков'], wind:['Порывы','Ветер'],pressure:['Давление'],uv:['UV']
  }[metric];
  const convert=v=>v==null?null:metric==='temperature'&&units==='imperial'?toF(v):metric==='wind'&&units==='imperial'?toMph(v):v;
  const series=fields.map((field,k)=>({label:labels[k],color:k===0?metrics[metric].color:'#a1b5cb',values:times.map((day,i)=>{
    const value=daily&&metric==='pressure'?mean(h.time.flatMap((time,j)=>time.startsWith(day)&&Number.isFinite(h.surface_pressure?.[j])?[h.surface_pressure[j]]:[])):
      finite((daily?d:h)[field]?.[start+i]);
    return convert(value);
  })}));
  return {times,labels:times.map(t=>daily?formatDay(t):formatHour(t)),series,unit:metric==='temperature'?(units==='imperial'?'°F':'°C'):metric==='wind'?(units==='imperial'?'mph':'км/ч'):metric==='pressure'?'гПа':metric==='precipitation'?'%':'',daily};
}

// Values are accumulations for the preceding 15-minute or hourly interval, not radar observations.
export function precipitationTimeline(weather) {
  const now=weather.current.time;
  const min=weather.minutely_15;
  const useMin=Array.isArray(min?.time)&&min.time.some((time,i)=>time>now&&[min.precipitation?.[i],min.rain?.[i],min.snowfall?.[i]].some(Number.isFinite));
  const source=useMin?min:weather.hourly;
  const step=useMin?15:60;
  const rows=(source?.time||[]).flatMap((time,i)=>time>now?[{
    time,total:finite(source.precipitation?.[i]),
    rain:Number.isFinite(source.rain?.[i])?source.rain[i]+(Number.isFinite(source.showers?.[i])?source.showers[i]:0):null,
    snow:finite(source.snowfall?.[i]),
    chance:finite(source.precipitation_probability?.[i])
  }]:[]).slice(0,useMin?24:6);
  return {step,rows};
}

export function planWindows(weather,date,activity='walk',duration=1, preferences={}) {
  const profile=activities[activity];
  if(!profile||![1,2,3].includes(duration))return [];
  const {from='00:00',to='23:59',maxRain=100,daylightOnly=false}=preferences;
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(from)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(to)||from>=to||!Number.isFinite(maxRain)||maxRain<0||maxRain>100)return [];
  const h=weather.hourly, now=weather.current.time;
  const candidates=[];
  for(let i=0;i+duration<h.time.length;i++){
    const start=h.time[i],end=h.time[i+duration];
    if(!start.startsWith(date)||start<now||!end.startsWith(date)||start.slice(11,16)<from||end.slice(11,16)>to)continue;
    // Do not suggest a window with missing samples or discontinuous local timestamps.
    if(Date.parse(end+'Z')-Date.parse(start+'Z')!==duration*3600000)continue;
    const points=Array.from({length:duration},(_,j)=>i+j);
    if(!points.every(j=>[h.temperature_2m?.[j],h.wind_speed_10m?.[j],h.precipitation_probability?.[j],h.weather_code?.[j],h.uv_index?.[j]].every(Number.isFinite)))continue;
    const t=mean(points.map(j=>h.temperature_2m[j]));
    const wind=peak(points.map(j=>h.wind_speed_10m[j]));
    const gust=peak(points.flatMap(j=>Number.isFinite(h.wind_gusts_10m?.[j])?[h.wind_gusts_10m[j]]:[]));
    const rain=peak(points.map(j=>h.precipitation_probability[j]));
    const uv=peak(points.map(j=>h.uv_index[j]));
    const storm=points.some(j=>STORM_CODES.includes(h.weather_code[j]));
    const daylight=points.every(j=>Boolean(h.is_day?.[j] ?? (Number(h.time[j].slice(11,13))>=7&&Number(h.time[j].slice(11,13))<21)));
    if(rain>maxRain||daylightOnly&&!daylight)continue;
    const favorable=!storm&&rain<=profile.rain&&wind<=profile.wind&&(gust==null||gust<40)&&t>=-10&&t<=32;
    const score=100-Math.abs(t-profile.ideal)*2-rain*.6-wind*.9-(gust??wind)*.25-uv*2-(daylight?0:20)-(storm?120:0)-(favorable?0:25);
    candidates.push({start,end,t,wind,gust,rain,uv,daylight,storm,favorable,score});
  }
  const ranked=candidates.sort((a,b)=>b.score-a.score||a.start.localeCompare(b.start));
  const selected=[];
  for(const window of ranked){
    if(selected.every(other=>window.end<=other.start||window.start>=other.end))selected.push(window);
    if(selected.length===3)break;
  }
  return selected;
}

// Open-Meteo's ISO timestamps are wall-clock times. Resolve them in the city timezone,
// not the viewer timezone. Reject nonexistent/ambiguous times rather than invent one.
export function cityTimeToUtc(local,timezone) {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)||!timezone)throw new Error('Некорректное время города');
  const target=Date.parse(local+'Z');
  if(!Number.isFinite(target))throw new Error('Некорректная дата');
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const render=t=>fmt.format(new Date(t)).replace(' ','T');
  let guess=target;
  for(let i=0;i<4;i++){const delta=target-Date.parse(render(guess)+'Z');if(!delta)break;guess+=delta;}
  if(render(guess)!==local||[-7200000,-3600000,-1800000,1800000,3600000,7200000].some(offset=>render(guess+offset)===local))throw new Error('Неоднозначное время при переводе часов. Выберите другой период.');
  return new Date(guess);
}

export function calendarEvent({place,timezone,activity,window}) {
  const start=cityTimeToUtc(window.start,timezone),end=cityTimeToUtc(window.end,timezone);
  if(end<=start)throw new Error('Некорректный период');
  const stamp=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
  const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const fold=line=>{let result='', bytes=0;for(const c of line){let n=new TextEncoder().encode(c).length;if(bytes+n>74){result+='\r\n ';bytes=1;}result+=c;bytes+=n;}return result;};
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MIL1N//WeatherPulse PRO//RU','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+crypto.randomUUID()+'@weatherpulse.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),
    'SUMMARY:'+escape((activities[activity]?.label||activity)+' · '+place),
    'DESCRIPTION:'+escape('WeatherPulse: модельный прогноз, осадки до '+window.rain+'%, ветер до '+Math.round(window.wind)+' км/ч. Проверьте обновлённый прогноз перед выходом.'),
    'LOCATION:'+escape(place),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
