import { RAINY_CODES, SNOWY_CODES, STORM_CODES } from './constants.js';

export const EFFECTS_KEY = 'weatherpulse.effects.v1';
export const DEFAULT_EFFECTS = Object.freeze({enabled:true,paused:false});
const HEAVY_RAIN = [55,57,65,67,81,82];
const LIGHT_RAIN = [51,53,56,61,80];
const HEAVY_SNOW = [75,86];
const LIGHT_SNOW = [71,77];

export function normalizeEffects(value) {
  return {
    enabled: typeof value?.enabled === 'boolean' ? value.enabled : DEFAULT_EFFECTS.enabled,
    paused: typeof value?.paused === 'boolean' ? value.paused : DEFAULT_EFFECTS.paused,
  };
}
export function readEffects(storage) {
  try { return normalizeEffects(JSON.parse(storage?.getItem(EFFECTS_KEY) || 'null')); }
  catch { return {...DEFAULT_EFFECTS}; }
}
export function writeEffects(storage,value) {
  try { if(!storage)return false;storage.setItem(EFFECTS_KEY,JSON.stringify(normalizeEffects(value)));return true; }
  catch { return false; }
}

export function effectForWeather(weather) {
  const current=weather?.current,code=current?.weather_code;
  const daylight=current?.is_day===1||current?.is_day===true?'day':current?.is_day===0||current?.is_day===false?'night':'unknown';
  if(!Number.isInteger(code))return {kind:'none',daylight:'unknown',intensity:'none'};
  let kind='none',intensity='medium';
  if(STORM_CODES.includes(code)){kind='storm';intensity='heavy';}
  else if(SNOWY_CODES.includes(code)){kind='snow';intensity=HEAVY_SNOW.includes(code)?'heavy':LIGHT_SNOW.includes(code)?'light':'medium';}
  else if(RAINY_CODES.includes(code)){kind='rain';intensity=HEAVY_RAIN.includes(code)?'heavy':LIGHT_RAIN.includes(code)?'light':'medium';}
  else if(code===45||code===48){kind='mist';intensity='light';}
  else if(code===2||code===3){kind='clouds';intensity=code===2?'light':'medium';}
  else if(code===0||code===1){kind=daylight==='day'?'sun':daylight==='night'?'moon':'clear';intensity='light';}
  return {kind,daylight,intensity:kind==='none'?'none':intensity};
}

export function motionFor({enabled,paused}, {hidden=false,reduced=false,stale=false}={}) {
  if(!enabled)return 'off';
  if(reduced||stale)return 'static';
  if(paused||hidden)return 'paused';
  return 'running';
}

export function particlePlan(effect) {
  const intensity=effect.intensity;
  if(effect.kind==='rain'||effect.kind==='storm'){
    const count=intensity==='heavy'?24:intensity==='light'?12:18;
    return [...Array.from({length:count},(_,i)=>({type:'rain',i})),
      ...(effect.kind==='storm'?[{type:'cloud',i:0},{type:'cloud',i:1}]:[])];
  }
  if(effect.kind==='snow')return Array.from({length:intensity==='heavy'?24:intensity==='light'?10:16},(_,i)=>({type:'snow',i}));
  if(effect.kind==='clouds'||effect.kind==='mist')return [{type:'cloud',i:0},{type:'cloud',i:1},{type:'cloud',i:2}].slice(0,intensity==='light'?2:3);
  if(effect.kind==='sun'||effect.kind==='clear')return [{type:effect.kind==='sun'?'sun':'halo',i:0}];
  if(effect.kind==='moon')return [{type:'moon',i:0},...Array.from({length:5},(_,i)=>({type:'star',i}))];
  return [];
}

const descriptions={
  none:'Нет данных о погоде для эффекта',
  rain:'Дождь',snow:'Снег',storm:'Грозовые облака и дождь — без вспышек',
  clouds:'Облачность',mist:'Туман',sun:'Солнечное небо',moon:'Ночное небо',clear:'Ясное небо',
};
function getStorage() { try { return window.localStorage; } catch { return null; } }
function element(tag,className,text) {
  const node=document.createElement(tag);if(className)node.className=className;
  if(text!==undefined)node.textContent=text;return node;
}
function makeParticle({type,i}) {
  const part=element('span','wp-effect-particle wp-effect-'+type);
  // Deterministic placements and staggered negative delays avoid a burst of
  // new pixels on every forecast refresh and need no animation loop in JS.
  const x=47+((i*37+9)%51),y=(i*41+13)%91;
  const size=2+(i*5)%5,duration=type==='rain'?(1.5+(i%7)*.15):(5+(i%11)*.4);
  part.style.setProperty('--fx-x',x+'%');
  part.style.setProperty('--fx-y',y+'%');
  part.style.setProperty('--fx-size',size+'px');
  part.style.setProperty('--fx-duration',duration.toFixed(2)+'s');
  part.style.setProperty('--fx-delay',-(i*1.73%duration).toFixed(2)+'s');
  part.style.setProperty('--fx-index',String(i));
  return part;
}

/** One isolated control panel and one pointer-transparent panorama overlay. */
export function mountEffects(root,context) {
  const storage=getStorage();
  let prefs=readEffects(storage),saveFailed=false,host=null,signature='',disposed=false;
  const media=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
  const layer=element('div','wp-effects-layer');layer.setAttribute('aria-hidden','true');
  layer.hidden=true;
  const card=element('section','wp-effects-card');
  const copy=element('div','wp-effects-copy');
  copy.append(element('h3','','Живая атмосфера'),element('p','wp-effects-help','Декоративная погода по текущим данным. Без звука и вспышек; анимацию можно остановить.'));
  const controls=element('div','wp-effects-controls');
  const toggle=element('button','wp-effects-toggle');toggle.type='button';
  const pause=element('button','wp-effects-pause');pause.type='button';
  const status=element('p','wp-effects-status');status.setAttribute('role','status');
  controls.append(toggle,pause);card.append(copy,controls,status);root.replaceChildren(card);
  function save() { saveFailed=!writeEffects(storage,prefs); }
  toggle.addEventListener('click',()=>{prefs={...prefs,enabled:!prefs.enabled};save();update();});
  pause.addEventListener('click',()=>{prefs={...prefs,paused:!prefs.paused};save();update();});
  function update() {
    if(disposed)return;
    const weather=context.getPlace?.()?context.getWeather?.():null;
    const effect=effectForWeather(weather),stale=Boolean(context.getStale?.());
    const reduced=Boolean(media?.matches),hidden=document.visibilityState==='hidden';
    const motion=motionFor(prefs,{hidden,reduced,stale});
    // A rebuild can replace the panorama. Move the one existing layer rather
    // than appending duplicate animation elements.
    const target=document.querySelector('.panorama.now');
    if(host!==target){
      host?.classList.remove('wp-effects-active');layer.remove();host=target;
      if(host)host.prepend(layer);
    }
    const show=prefs.enabled&&effect.kind!=='none'&&Boolean(host);
    layer.hidden=!show;host?.classList.toggle('wp-effects-active',show);
    const nextSignature=[effect.kind,effect.daylight,effect.intensity].join(':');
    if(nextSignature!==signature){
      layer.replaceChildren(...particlePlan(effect).map(makeParticle));
      signature=nextSignature;
    }
    layer.dataset.effect=effect.kind;layer.dataset.daylight=effect.daylight;
    layer.dataset.motion=motion;layer.dataset.intensity=effect.intensity;
    toggle.textContent=prefs.enabled?'Эффекты: вкл.':'Эффекты: выкл.';
    toggle.setAttribute('aria-pressed',String(prefs.enabled));
    toggle.setAttribute('aria-label','Декоративные погодные эффекты');
    pause.textContent=prefs.paused?'Возобновить анимацию':'Пауза анимации';
    pause.setAttribute('aria-pressed',String(prefs.paused));
    pause.disabled=!prefs.enabled||reduced;
    pause.setAttribute('aria-label',prefs.paused?'Возобновить анимацию':'Пауза анимации');
    const parts=[prefs.enabled?(show?descriptions[effect.kind]:descriptions.none):'Эффекты отключены'];
    if(prefs.enabled&&show){
      if(stale)parts.push('Последние сохранённые данные · статичный режим');
      if(reduced)parts.push('Системное ограничение движения · статичный режим');
      else if(prefs.paused)parts.push('Анимация на паузе');
      else if(hidden&&!stale)parts.push('Анимация приостановлена в фоновой вкладке');
    }
    if(saveFailed)parts.push('Настройка действует до перезагрузки: сохранить её не удалось');
    const value=parts.join(' · ');
    if(status.textContent!==value)status.textContent=value;
  }
  const motionChanged=()=>update();
  if(media?.addEventListener)media.addEventListener('change',motionChanged);
  else media?.addListener?.(motionChanged);
  document.addEventListener('visibilitychange',motionChanged);
  update();
  return {update,destroy(){
    disposed=true;layer.remove();host?.classList.remove('wp-effects-active');
    if(media?.removeEventListener)media.removeEventListener('change',motionChanged);
    else media?.removeListener?.(motionChanged);
    document.removeEventListener('visibilitychange',motionChanged);
    card.remove();
  }};
}
