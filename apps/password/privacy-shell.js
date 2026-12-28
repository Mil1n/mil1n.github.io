import { mountFiles } from './privacy-files.js';
import { mountAliases } from './privacy-aliases.js';
import { mountAudit } from './privacy-audit.js';
import { mountHash } from './privacy-hash.js';
import { mountAcademy } from './privacy-academy.js';

const langs=['ru','en','uk'], themes=['midnight','amoled','aurora','light'];
const text={
  lang:['Язык','Language','Мова'],theme:['Тема','Theme','Тема'],
  title:['Твоя приватность. Твои правила.','Your privacy. Your rules.','Твоя приватність. Твої правила.'],
  desc:['Локальная лаборатория для проверки файлов, создания псевдонимов и обучения цифровой безопасности.','Local tools for checking files, creating aliases and learning online safety.','Локальна лабораторія для перевірки файлів, створення псевдонімів та навчання цифрової безпеки.'],
  local:['● Локальная обработка','● On-device processing','● Локальна обробка'],
  noticeTitle:['Не вводите реальные секреты на общем сайте.','Do not enter real secrets on a shared site.','Не вводьте справжні секрети на спільному сайті.'],
  notice:[' Для конфиденциальных файлов используйте доверенную локальную копию на отдельном адресе localhost. Studio не обращается к истории паролей и не отправляет содержимое файлов в сеть.',' For sensitive files, use a trusted standalone copy at a localhost origin. Studio does not access password history or send file contents online.',' Для конфіденційних файлів використовуйте довірену локальну копію за окремою адресою localhost. Studio не звертається до історії паролів і не надсилає вміст файлів у мережу.'],
  back:['← Генератор паролей','← Password generator','← Генератор паролів'],
  files:['Файлы','Files','Файли'],aliases:['Псевдонимы','Aliases','Псевдоніми'],
  audit:['Аудит','Audit','Аудит'],hash:['Crypto Lab','Crypto Lab','Crypto Lab'],
  academy:['Академия','Academy','Академія'],
  footer:['Без регистрации. Без фоновых запросов. Изменение языка очищает временные данные и текущие упражнения.','No signup. No background requests. Changing language clears temporary data and current exercises.','Без реєстрації. Без фонових запитів. Зміна мови очищає тимчасові дані й поточні вправи.'],
  error:['Раздел не смог загрузиться. Перезагрузите страницу.','This section could not load. Reload the page.','Розділ не завантажився. Перезавантажте сторінку.'],
  offline:['Не удалось подготовить офлайн-кэш.','Offline caching unavailable.','Не вдалося підготувати автономний кеш.']
};
// Read only the non-secret appearance fields of existing settings, without mutating them.
let appearance={};
try {const raw=localStorage.getItem('milinpass-settings'); if(raw&&raw.length<=100000) appearance=JSON.parse(raw)||{};} catch {}
let lang=langs.includes(appearance.language)?appearance.language:'ru';
let theme=themes.includes(appearance.theme)?appearance.theme:'midnight';
appearance=null;
const tr=key=>text[key][langs.indexOf(lang)];
const names=['files','aliases','audit','hash','academy'];
const mounts=[mountFiles,mountAliases,mountAudit,mountHash,mountAcademy];
const panels=names.map(n=>document.getElementById('privacy-'+n));
const tabs=names.map(n=>document.getElementById('privacy-tab-'+n));
const controllers=Array(5).fill(null);
let current=0;
const language=document.getElementById('privacy-language'), themeSelect=document.getElementById('privacy-theme');
function applyAppearance(){
  document.documentElement.lang=lang;
  document.documentElement.dataset.theme=theme;
  document.querySelectorAll('[data-p]').forEach(node=>{node.textContent=tr(node.dataset.p);});
  language.value=lang;language.setAttribute('aria-label',tr('lang'));
  themeSelect.value=theme;themeSelect.setAttribute('aria-label',tr('theme'));
  document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
function clear(index) { try{controllers[index]?.clear?.();}catch{} }
function select(index,{focus=false,route=true}={}){
  if(index!==current)clear(current);
  current=index;
  tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(index===i));tab.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});
  if(!controllers[index]){
    try{controllers[index]=mounts[index](panels[index],{lang})||{};}
    catch {panels[index].textContent=tr('error');}
  }
  if(focus)tabs[index].focus();
  if(route)history.replaceState(null,'','#'+names[index]);
}
tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>select(i));
  tab.addEventListener('keydown',event=>{
    const next={ArrowLeft:(i+4)%5,ArrowRight:(i+1)%5,Home:0,End:4};
    if(Object.hasOwn(next,event.key)){event.preventDefault();select(next[event.key],{focus:true});}
  });
});
function selectHash(){
  const index=names.indexOf(location.hash.slice(1));
  select(index<0?0:index,{route:false});
}
window.addEventListener('hashchange',selectHash);
language.addEventListener('change',()=>{
  if(!langs.includes(language.value))return;
  for(let i=0;i<controllers.length;i++){clear(i);try{controllers[i]?.destroy?.();}catch{}controllers[i]=null;panels[i].replaceChildren();}
  lang=language.value;applyAppearance();select(current,{route:false});
});
themeSelect.addEventListener('change',()=>{if(themes.includes(themeSelect.value)){theme=themeSelect.value;applyAppearance();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)controllers.forEach((_,i)=>clear(i));});
window.addEventListener('pagehide',()=>controllers.forEach((_,i)=>clear(i)));
applyAppearance();selectHash();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./service-worker.js').catch(()=>{document.getElementById('privacy-status').textContent=tr('offline');});
