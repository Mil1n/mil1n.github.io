import {emptyState,validateState,parseStudio,copyLegacy,todayLocal,STUDIO_KEY,PERSIST_KEY} from './studio-store.mjs';
import {mountMeasure} from './studio-measure.mjs';
import {mountAnalytics} from './studio-analytics.mjs';
import {mountHabits} from './studio-habits.mjs';
import {mountReport} from './studio-report.mjs';
import {mountBackup} from './studio-backup.mjs';

const messages={
  language:['Язык','Language'],units:['Единицы','Units'],theme:['Тема','Theme'],
  system:['Системная','System'],light:['Светлая','Light'],dark:['Тёмная','Dark'],
  title:['Записывай. Наблюдай. Заботься о себе.','Log. Observe. Take care.'],
  desc:['Личный дневник измерений и повседневных привычек. Без диагнозов, оценок внешности и навязанных целей.','A personal log of measurements and everyday routines. No diagnoses, appearance judgments or imposed goals.'],
  local:['● Локальная обработка','● On-device processing'],back:['← Калькулятор ИМТ','← BMI calculator'],
  private:['Приватность и данные','Privacy & data'],
  storageNote:['По умолчанию новые данные живут только в открытой вкладке. Можно явно включить незашифрованное хранение в этом браузере. На общем сайте другие приложения того же origin могут иметь доступ к хранилищу. Для реальных личных данных предпочтительна доверенная локальная копия.','New data stays in the current tab by default. You may explicitly enable unencrypted browser storage. Apps on the same origin can access shared storage. Prefer a trusted standalone copy for real personal data.'],
  persist:['Сохранять на устройстве','Save on this device'],stopPersist:['Отключить хранение','Disable storage'],
  legacy:['Подключить старые измерения и дневник','Copy old measurements & diary'],
  reset:['Очистить только Studio','Clear Studio only'],
  measure:['Измерения','Measurements'],analytics:['Тренды','Trends'],habits:['Привычки','Habits'],report:['PDF','PDF'],backup:['Архив','Archive'],
  footer:['Данные не отправляются на сервер. Статистика описывает только записи, а не здоровье или диагноз. Смена языка и единиц закрывает незавершённые формы.','Data is not sent to a server. Statistics describe logged records, not health or diagnosis. Changing language or units closes unfinished forms.'],
  askPersist:['Включить незашифрованное хранение Body Studio? Любой человек с доступом к этому профилю браузера или код того же origin может прочитать данные. Если ранее была отдельная копия Studio, она будет заменена текущим состоянием.','Enable unencrypted Body Studio storage? Anyone with access to this browser profile or same-origin code can read it. An existing separate Studio copy will be replaced by the current state.'],
  askStop:['Удалить только сохранённую копию Body Studio из браузера? В этой открытой вкладке записи останутся до её закрытия. Старые расчёты и дневник ИМТ не затрагиваются.','Remove only the saved Body Studio copy from this browser? Entries remain in this open tab until it closes. Old BMI calculations and diary are unaffected.'],
  askLegacy:['Скопировать старые измерения ИМТ и дневник, включая личные заметки, в Body Studio? Прежние записи не изменятся. Копия в Studio будет заменена; если включено хранение, она сохранится открытым текстом.','Copy your old BMI history and diary, including personal notes, into Body Studio? Original records will not change. The Studio copy is replaced; if storage is enabled, it is saved unencrypted.'],
  askReset:['Очистить только все записи Body Studio, включая скопированные данные, привычки и сохранённую копию? Оригинальная история ИМТ и дневник останутся нетронутыми.','Clear all Body Studio records, including copied data, habits and its saved copy? Original BMI history and diary are untouched.'],
  session:['Режим: только эта вкладка. При её закрытии новые данные исчезнут.','Mode: current tab only. New data is lost when it closes.'],
  persisted:['Режим: незашифрованное локальное хранение включено.','Mode: unencrypted local storage is enabled.'],
  copied:['Скопировано измерений / записей дневника: ','Copied measurements / diary entries: '],
  skipped:[' · пропущено некорректных/дублированных: ',' · invalid/duplicate records skipped: '],
  readError:[' · некоторые старые данные недоступны.',' · some older data could not be read.'],
  conflict:['Сохранённая копия изменилась в другой вкладке. Новые изменения остаются в этой вкладке; автоматическая запись выключена.','The saved copy changed in another tab. New changes remain in this tab; automatic writes are off.'],
  invalidStorage:['Не удалось прочитать или сохранить копию. Существующий файл хранилища не перезаписывается автоматически.','Could not read or save the local copy. Existing stored data is not automatically overwritten.'],
  resetDone:['Body Studio очищен. История ИМТ и дневник без изменений.','Body Studio cleared. BMI history and diary are unchanged.'],
  notRemoved:['Копия изменилась в другой вкладке и не была удалена.','The saved copy changed in another tab and was not deleted.'],
  error:['Раздел не загрузился. Перезагрузите страницу.','This section could not load. Reload the page.'],
  offline:['Не удалось подготовить офлайн-кэш.','Offline caching unavailable.']
};
const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
let lang=read('bmi-lang')==='en'?'en':'ru',units=read('bmi-units')==='imperial'?'imperial':'metric';
let theme=['system','light','dark'].includes(read('bmi-calculator-theme'))?read('bmi-calculator-theme'):'system';
const tr=key=>messages[key][lang==='en'?1:0];
const names=['measure','analytics','habits','report','backup'];
const mounts=[mountMeasure,mountAnalytics,mountHabits,mountReport,mountBackup];
const $=id=>document.getElementById(id);
const tabs=names.map(n=>$('studio-tab-'+n)),panels=names.map(n=>$('studio-'+n));
const controllers=Array(5).fill(null);
let current=0,state=emptyState(),persist=false,lastRaw=null;
let noticeKey='',noticeExtra='';
try{
  if(localStorage.getItem(PERSIST_KEY)==='1'){
    lastRaw=localStorage.getItem(STUDIO_KEY);
    if(lastRaw!==null)state=parseStudio(lastRaw);
    persist=true;
  }
}catch{noticeKey='invalidStorage';lastRaw=null;persist=false;}
function status(key='',extra=''){noticeKey=key;noticeExtra=extra;renderStatus();}
function renderStatus(){
  $('studio-data-status').textContent=(noticeKey?tr(noticeKey):'')+noticeExtra;
  $('studio-storage-mode').textContent=tr(persist?'persisted':'session');
  $('studio-persist').textContent=tr(persist?'stopPersist':'persist');
  $('studio-persist').setAttribute('aria-pressed',String(persist));
}
function save(){
  if(!persist)return;
  try{
    if(localStorage.getItem(STUDIO_KEY)!==lastRaw){persist=false;status('conflict');return;}
    const raw=JSON.stringify(state);localStorage.setItem(STUDIO_KEY,raw);lastRaw=raw;
  }catch{persist=false;status('invalidStorage');}
}
function setState(input){
  state=validateState(input);
  save();
  controllers[current]?.update?.();
}
function context(){return {lang,units,today:todayLocal,getState:()=>structuredClone(state),
  setState,validateState:input=>validateState(input),getLegacy:()=>structuredClone(state.legacy)};}
function applyTheme(){
  const actual=theme==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):theme;
  document.documentElement.dataset.theme=actual;
  document.querySelector('meta[name=theme-color]').content=actual==='dark'?'#101c23':'#079888';
}
function appearance(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-bs]').forEach(node=>node.textContent=tr(node.dataset.bs));
  $('studio-lang').value=lang;$('studio-lang').setAttribute('aria-label',tr('language'));
  $('studio-units').value=units;$('studio-units').setAttribute('aria-label',tr('units'));
  $('studio-theme').value=theme;$('studio-theme').setAttribute('aria-label',tr('theme'));
  applyTheme();renderStatus();
}
function clear(index){try{controllers[index]?.clear?.();}catch{}}
function select(index,{focus=false,route=true}={}){
  if(current!==index)clear(current);
  current=index;
  tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});
  if(!controllers[index]){
    try{controllers[index]=mounts[index](panels[index],context())||{};}
    catch{panels[index].textContent=tr('error');}
  }else controllers[index]?.update?.();
  if(focus)tabs[index].focus();
  if(route)history.replaceState(null,'','#'+names[index]);
}
function fromHash(){const index=names.indexOf(location.hash.slice(1));select(index<0?0:index,{route:false});}
tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>select(i));
  tab.addEventListener('keydown',event=>{const next={ArrowLeft:(i+4)%5,ArrowRight:(i+1)%5,Home:0,End:4};if(Object.hasOwn(next,event.key)){event.preventDefault();select(next[event.key],{focus:true});}});
});
function rebuild(){
  for(let i=0;i<controllers.length;i++){clear(i);try{controllers[i]?.destroy?.();}catch{}controllers[i]=null;panels[i].replaceChildren();}
  appearance();select(current,{route:false});
}
$('studio-lang').addEventListener('change',()=>{lang=$('studio-lang').value==='en'?'en':'ru';rebuild()});
$('studio-units').addEventListener('change',()=>{units=$('studio-units').value==='imperial'?'imperial':'metric';rebuild()});
$('studio-theme').addEventListener('change',()=>{theme=$('studio-theme').value;applyTheme()});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(theme==='system')applyTheme()});
$('studio-persist').addEventListener('click',()=>{
  if(persist){
    if(!confirm(tr('askStop')))return;
    try{
      if(localStorage.getItem(STUDIO_KEY)!==lastRaw){persist=false;status('notRemoved');return;}
      localStorage.removeItem(STUDIO_KEY);localStorage.removeItem(PERSIST_KEY);lastRaw=null;persist=false;status();
    }catch{persist=false;status('invalidStorage');}
  }else{
    if(!confirm(tr('askPersist')))return;
    try{
      const raw=JSON.stringify(state);
      localStorage.setItem(STUDIO_KEY,raw);lastRaw=raw;
      localStorage.setItem(PERSIST_KEY,'1');persist=true;status();
    }catch{persist=false;status('invalidStorage');}
  }
});
$('studio-legacy').addEventListener('click',()=>{
  if(!confirm(tr('askLegacy')))return;
  try{
    const result=copyLegacy(localStorage);
    if(result.unavailable){status('invalidStorage');return;}
    status();
    setState({...state,legacy:result.legacy});
    if(!persist&&['conflict','invalidStorage'].includes(noticeKey))return;
    status('copied',result.legacy.history.length+' / '+result.legacy.diary.length+(result.skipped?tr('skipped')+result.skipped:''));
  }catch{status('invalidStorage');}
});
$('studio-reset').addEventListener('click',()=>{
  if(!confirm(tr('askReset')))return;
  let removed=true;
  try{
    if(localStorage.getItem(STUDIO_KEY)===lastRaw){localStorage.removeItem(STUDIO_KEY);localStorage.removeItem(PERSIST_KEY);lastRaw=null;}
    else removed=false;
  }catch{removed=false;}
  persist=false;state=emptyState();rebuild();status(removed?'resetDone':'notRemoved');
});
window.addEventListener('storage',e=>{if(persist&&(!e.key||e.key===STUDIO_KEY)&&read(STUDIO_KEY)!==lastRaw){persist=false;status('conflict');}});
window.addEventListener('hashchange',fromHash);
document.addEventListener('visibilitychange',()=>{if(document.hidden)controllers.forEach((_,i)=>clear(i));});
window.addEventListener('pagehide',()=>controllers.forEach((_,i)=>clear(i)));
appearance();fromHash();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{$('studio-offline').textContent=tr('offline');});
