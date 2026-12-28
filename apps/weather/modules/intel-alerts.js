/* Personalized, local-only WeatherPulse thresholds. Never fetches or schedules alarms. */
import { CACHE_TTL_MS } from './constants.js';
import { cityTimeToUtc } from './pro.js';

export const ALERT_STORAGE_KEY = 'weatherPulseIntelAlerts:v1';
export const ALERT_RULES = Object.freeze({
  rain: Object.freeze({ label:'Вероятность осадков', detail:'Дождь, снег и другие осадки', field:'precipitation_probability', kind:'rain', direction:'max', min:0, max:100, defaultValue:60 }),
  frost: Object.freeze({ label:'Холод / заморозки', detail:'Температура воздуха', field:'temperature_2m', kind:'temperature', direction:'min', min:-70, max:20, defaultValue:0 }),
  heat: Object.freeze({ label:'Жара', detail:'Температура воздуха', field:'temperature_2m', kind:'temperature', direction:'max', min:-20, max:70, defaultValue:30 }),
  wind: Object.freeze({ label:'Сильный ветер', detail:'Скорость ветра', field:'wind_speed_10m', kind:'wind', direction:'max', min:0, max:300, defaultValue:35 }),
  gust: Object.freeze({ label:'Порывы ветра', detail:'Скорость порывов', field:'wind_gusts_10m', kind:'wind', direction:'max', min:0, max:300, defaultValue:50 }),
});
const KEYS = Object.keys(ALERT_RULES);
const HOUR = 3600000;
const LIMIT = 2000;
const validNumber = value => typeof value === 'number' && Number.isFinite(value);
export const defaults = () => Object.fromEntries(KEYS.map(key => [key, { enabled:true, threshold:ALERT_RULES[key].defaultValue }]));
export function normalizeAlertSettings(input) {
  const clean=defaults();
  if (!input || typeof input !== 'object' || Array.isArray(input)) return clean;
  for (const key of KEYS) {
    const row=input[key], rule=ALERT_RULES[key];
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    if (typeof row.enabled === 'boolean') clean[key].enabled=row.enabled;
    if (validNumber(row.threshold) && row.threshold>=rule.min && row.threshold<=rule.max) clean[key].threshold=row.threshold;
  }
  return clean;
}
function storage(provided) {
  if (provided!==undefined) return provided;
  try { return globalThis.localStorage || null; } catch { return null; }
}
export function readAlertSettings(provided) {
  const store=storage(provided);
  if (!store) return {settings:defaults(),available:false};
  try {
    const raw=store.getItem(ALERT_STORAGE_KEY);
    if (raw===null) return {settings:defaults(),available:true};
    if (typeof raw!=='string' || raw.length>4000) return {settings:defaults(),available:true,invalid:true};
    try {
      return {settings:normalizeAlertSettings(JSON.parse(raw)),available:true};
    } catch { return {settings:defaults(),available:true,invalid:true}; }
  } catch { return {settings:defaults(),available:false}; }
}
export function saveAlertSettings(input,provided) {
  const store=storage(provided);
  if (!store) return false;
  try { store.setItem(ALERT_STORAGE_KEY,JSON.stringify(normalizeAlertSettings(input)));return true; }
  catch { return false; }
}
export function displayThreshold(value,kind,units='metric') {
  if (units!=='imperial') return value;
  return kind==='temperature' ? value*9/5+32 : kind==='wind' ? value/1.609344 : value;
}
export function canonicalThreshold(value,kind,units='metric') {
  if (!validNumber(value)) return null;
  const result=units!=='imperial'?value:kind==='temperature'?(value-32)*5/9:kind==='wind'?value*1.609344:value;
  return Math.round(result*1e6)/1e6;
}
function validReading(value,rule) {
  if (!validNumber(value)) return false;
  if (rule.kind==='rain') return value>=0&&value<=100;
  if (rule.kind==='temperature') return value>=-100&&value<=100;
  return value>=0&&value<=500;
}
function cityWallTime(instant,timezone) {
  // Consistent ISO-like wall-clock format independent of viewer time zone.
  return new Intl.DateTimeFormat('sv-SE',{
    timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).format(new Date(instant)).replace(' ','T');
}
function candidateHours(weather,now) {
  if (!weather?.hourly || !Array.isArray(weather.hourly.time) || !weather.hourly.time.length ||
      weather.hourly.time.length>LIMIT || !validNumber(now)) return {status:'no-data',hours:[],skippedTimes:0};
  if (typeof weather.timezone!=='string'||!weather.timezone) return {status:'invalid-timezone',hours:[],skippedTimes:0};
  let wallStart;
  try { wallStart=Date.parse(cityWallTime(now,weather.timezone)+'Z'); }
  catch { return {status:'invalid-timezone',hours:[],skippedTimes:0}; }
  if (!Number.isFinite(wallStart)) return {status:'invalid-timezone',hours:[],skippedTimes:0};
  const byTime=new Map(), duplicates=new Set();
  let skippedTimes=0;
  for (const [index,time] of weather.hourly.time.entries()) {
    if (typeof time!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)) {skippedTimes++;continue;}
    const wall=Date.parse(time+'Z');
    if (!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,16)!==time) {skippedTimes++;continue;}
    // A broad wall-clock envelope covers offset changes; use absolute time
    // below to select exactly the next 24h, never the viewer's local time.
    if (wall<wallStart-3*HOUR || wall>wallStart+27*HOUR) continue;
    let utc;
    try { utc=cityTimeToUtc(time,weather.timezone).getTime(); }
    catch {
      // DST overlap/gap: never arbitrarily assign an ambiguous hour.
      if (wall>=wallStart && wall<=wallStart+24*HOUR) skippedTimes++;
      continue;
    }
    if (utc<now || utc>=now+24*HOUR) continue;
    if (byTime.has(utc)||duplicates.has(utc)) {
      if (!duplicates.has(utc)) {duplicates.add(utc);byTime.delete(utc);skippedTimes++;}
      continue;
    }
    byTime.set(utc,{index,time,utc});
  }
  const hours=[...byTime.values()].sort((a,b)=>a.utc-b.utc);
  return {status:hours.length?'ok':'no-data',hours,skippedTimes};
}

/**
 * Evaluate actual loaded hourly points in the next 24 hours. Hourly ISO
 * labels are city wall times, not browser wall times. No values are inferred
 * from missing fields, and a partial forecast cannot guarantee clear weather.
 */
export function evaluateWeatherAlerts(weather,input,{now=Date.now()}={}) {
  const settings=normalizeAlertSettings(input), window=candidateHours(weather,now);
  const items=KEYS.map(key=>{
    const rule=ALERT_RULES[key], pref=settings[key], matches=[], values=[];
    if (!pref.enabled) return {key,enabled:false,status:'disabled',available:0,count:0,threshold:pref.threshold,peak:null,first:null,last:null};
    const series=weather?.hourly?.[rule.field];
    for (const hour of window.hours) {
      const value=Array.isArray(series)?series[hour.index]:null;
      if (!validReading(value,rule)) continue;
      values.push(value);
      if (rule.direction==='min'?value<=pref.threshold:value>=pref.threshold) matches.push({...hour,value});
    }
    const peak=matches.length?(rule.direction==='min'?Math.min(...matches.map(p=>p.value)):Math.max(...matches.map(p=>p.value))):null;
    return {key,enabled:true,status:matches.length?'triggered':values.length?'clear':'unknown',available:values.length,
      count:matches.length,threshold:pref.threshold,peak,first:matches[0]?.time??null,last:matches.at(-1)?.time??null};
  });
  return { status:window.status, expectedHours:24, availableHours:window.hours.length, skippedTimes:window.skippedTimes,
    firstHour:window.hours[0]?.time??null,lastHour:window.hours.at(-1)?.time??null,items };
}
export function forecastFreshness(savedAt,stale,now=Date.now()) {
  const valid=validNumber(savedAt)&&savedAt>=0&&savedAt<=now;
  return { stale:Boolean(stale)||!valid||now-savedAt>CACHE_TTL_MS, savedAt:valid?savedAt:null };
}
const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const unitLabel=(kind,units)=>kind==='rain'?'%':kind==='temperature'?(units==='imperial'?'°F':'°C'):(units==='imperial'?'mph':'км/ч');
const roundedInput=value=>String(Math.round(value*10000)/10000);
function showValue(value,rule,units) {
  return fmt.format(displayThreshold(value,rule.kind,units))+' '+unitLabel(rule.kind,units);
}
function wallLabel(value) {
  if (!value) return '—';
  const date=new Date(value+'Z');
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
}

export function mountAlerts(root, context) {
  const doc=root.ownerDocument||document;
  const el=(tag,cls='',text)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
  };
  const loaded=readAlertSettings();
  let settings=loaded.settings, currentUnits='metric';
  let preferenceMessage=loaded.available?(loaded.invalid?'Сохранённые пороги повреждены; показаны стандартные.':''):'Локальное хранилище недоступно; настройки действуют до закрытия страницы.';
  const panel=el('section','intel-alerts-panel');
  panel.append(el('h2','intel-alerts-title','Мои погодные сигналы'),
    el('p','intel-alerts-note','Пороги работают только на уже загруженном прогнозе при открытии или обновлении этого раздела. Это не официальные предупреждения, не фоновые уведомления и не гарантия погоды.'),
    el('p','intel-alerts-note','Сохраняются только переключатели и пороги в этом браузере, без городов и координат.'));
  const freshness=el('p','intel-alerts-freshness');
  const coverage=el('p','intel-alerts-note');
  const storageStatus=el('p','intel-alerts-note');storageStatus.setAttribute('role','status');
  const grid=el('div','intel-alerts-grid');
  const cards={};
  for (const key of KEYS) {
    const rule=ALERT_RULES[key], card=el('article','intel-alert-card');
    const title=el('label','intel-alert-toggle');
    const checkbox=el('input');checkbox.type='checkbox';checkbox.setAttribute('aria-label','Включить: '+rule.label);
    title.append(checkbox,el('span','',rule.label));
    const input=el('input');input.type='number';input.step='any';input.inputMode='decimal';
    input.setAttribute('aria-label','Порог: '+rule.label);
    const field=el('label','intel-alert-threshold');
    const label=el('span','',rule.direction==='min'?'При значении не выше':'При значении не ниже');
    const unit=el('span','intel-alert-unit');
    field.append(label,input,unit);
    const result=el('p','intel-alert-result');
    const detail=el('small','intel-alerts-note');
    card.append(title,el('small','intel-alerts-note',rule.detail),field,result,detail);grid.append(card);
    cards[key]={checkbox,input,label,unit,result,detail,card};
    checkbox.addEventListener('change',()=>{
      settings={...settings,[key]:{...settings[key],enabled:checkbox.checked}};
      persist();update();
    });
    input.addEventListener('change',()=>{
      const raw=input.value.trim(), value=raw===''?null:canonicalThreshold(Number(raw),rule.kind,currentUnits);
      if (value===null||value<rule.min-0.001||value>rule.max+0.001) {
        preferenceMessage='Некорректный порог «'+rule.label+'». Допустимо '+showValue(rule.min,rule,currentUnits)+' — '+showValue(rule.max,rule,currentUnits)+'.';
        update();return;
      }
      settings={...settings,[key]:{...settings[key],threshold:Math.min(rule.max,Math.max(rule.min,value))}};
      persist();update();
    });
  }
  const reset=el('button','intel-alert-reset','Стандартные пороги');reset.type='button';
  reset.addEventListener('click',()=>{settings=defaults();persist();update();});
  panel.append(freshness,coverage,grid,reset,storageStatus);root.append(panel);
  function persist() {
    preferenceMessage=saveAlertSettings(settings)?'Пороги сохранены в этом браузере.':'Не удалось сохранить; пороги действуют до закрытия страницы.';
  }
  function update() {
    const now=Date.now(), place=context.getPlace?.(), weather=place?context.getWeather?.():null;
    currentUnits=context.getUnits?.()==='imperial'?'imperial':'metric';
    const evaluation=evaluateWeatherAlerts(weather,settings,{now});
    const stamp=forecastFreshness(context.getSavedAt?.(),context.getStale?.(),now);
    freshness.dataset.stale=String(stamp.stale);
    if (!weather) freshness.textContent='Прогноз не загружен. Выберите город или обновите погоду.';
    else {
      let date='время сохранения неизвестно';
      if(stamp.savedAt!==null)try {
        date=new Intl.DateTimeFormat('ru-RU',{timeZone:weather.timezone,day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(stamp.savedAt))+' (время города)';
      } catch {
        date=new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(stamp.savedAt))+' UTC';
      }
      freshness.textContent=(stamp.stale?'⚠ Сохранённый прогноз может устареть · ':'Прогноз сохранён · ')+date+(place?.name?' · '+String(place.name):'');
    }
    coverage.textContent=evaluation.status==='invalid-timezone'?'Часовой пояс города неизвестен: нельзя надёжно определить следующие 24 часа.':
      evaluation.status==='no-data'?'Нет почасовых данных в следующие 24 часа. Сигналы не рассчитаны.':
      'Ближайшие 24 часа: '+evaluation.availableHours+'/24 доступных почасовых точек (местное время: '+wallLabel(evaluation.firstHour)+' — '+wallLabel(evaluation.lastHour)+').'+
      (evaluation.availableHours<24?' Покрытие неполное.':'')+
      (evaluation.skippedTimes?' Пропущены некорректные, повторные или неоднозначные метки времени.':'');
    for (const item of evaluation.items) {
      const rule=ALERT_RULES[item.key], pref=settings[item.key], {card,checkbox,input,unit,result,detail}=cards[item.key];
      checkbox.checked=pref.enabled;input.disabled=!pref.enabled;
      input.min=roundedInput(displayThreshold(rule.min,rule.kind,currentUnits));
      input.max=roundedInput(displayThreshold(rule.max,rule.kind,currentUnits));
      input.value=roundedInput(displayThreshold(pref.threshold,rule.kind,currentUnits));
      unit.textContent=unitLabel(rule.kind,currentUnits);
      card.dataset.state=item.status;
      if(item.status==='disabled'){result.textContent='Выключено';detail.textContent='';}
      else if(item.status==='unknown'){result.textContent='Нет данных';detail.textContent='Невозможно проверить этот порог.';}
      else if(item.status==='triggered'){
        result.textContent='⚠ Порог достигнут · '+item.count+' ч. с совпадением';
        detail.textContent='Первое: '+wallLabel(item.first)+' · последнее: '+wallLabel(item.last)+' · '+(rule.direction==='min'?'минимум ':'максимум ')+showValue(item.peak,rule,currentUnits)+
          ' · проверено '+item.available+'/24 ч. Совпадения не обязательно непрерывны.';
      } else {
        result.textContent='Порог не достигнут в доступных данных';
        detail.textContent='Проверено '+item.available+'/24 ч.'+(item.available<24?' Недостающие часы не проверены.':'');
      }
    }
    storageStatus.textContent=preferenceMessage;
    if (typeof context.onAlertSummary==='function') context.onAlertSummary({
      count:evaluation.items.filter(item=>item.status==='triggered').length,
      stale:stamp.stale,
      available:evaluation.status==='ok'&&evaluation.items.some(item=>item.enabled&&item.available>0)
    });
  }
  update();
  return {update};
}
