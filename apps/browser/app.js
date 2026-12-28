import {shortcuts, parseAddress, fromShortcut, fromStored, sanitizeList, addRecent, SessionNavigation} from './core.mjs';
const $=id=>document.getElementById(id);
const strings={
 ru:{ tagline:'Навигатор рабочего пространства',headline:'Твой интернет. Твоё пространство.',subtitle:'Сайты, поисковые запросы и приложения MIL1N в одном месте.',address:'Адрес HTTPS или поисковый запрос',open:'Открыть ↗',engine:'Поисковик',explicit:'↗ Сайты открываются в новой вкладке обычного браузера.',last:'Выбранный адрес',reopen:'Открыть ↗',bookmark:'☆ В закладки',quick:'Быстрый доступ',apps:'MIL1N + WEB',bookmarks:'Закладки',clear:'Очистить',bookmarkPolicy:'Закладки сохраняют только домен сайта или приложение, не запросы, пути и параметры.',history:'История',remember:'Запоминать домены и приложения',historyPolicy:'По умолчанию выключено. Не сохраняются поисковые запросы, пути, пароли и параметры адресов.',foot:'Локальный навигатор MIL1N, без прокси и встроенных сторонних сайтов. Приватный режим относится только к этому приложению, не к истории обычного браузера.',portal:'MIL1N Portal',privateOff:'◉ Приватность',privateOn:'◉ Приватный режим',empty:'Пока пусто',invalid:'Введи корректный HTTPS-адрес или поисковый запрос без учётных данных.',scheme:'Разрешены только HTTPS-ссылки.',opened:'Запрошено открытие в новой вкладке. Разреши новые вкладки, если браузер заблокировал её.',selected:'Адрес выбран. Нажми «Открыть», чтобы перейти.',saved:'Закладка сохранена (только домен/приложение).',privateStarted:'Приватный режим: история сеанса очищена, записи отключены.',privateEnded:'Приватный режим завершён.',cleared:'Удалено из этого приложения.',back:'Назад по выбранным адресам',forward:'Вперёд по выбранным адресам',home:'Очистить адрес',remove:'Удалить',cannotSave:'Поисковые запросы и приватный сеанс не сохраняются.',storageFailed:'Локальное хранилище недоступно. Изменения действуют до закрытия страницы.',confirmClear:'Удалить все записи этого раздела?'},
 en:{ tagline:'Workspace web navigator',headline:'Your internet. Your space.',subtitle:'Websites, search queries and MIL1N apps in one place.',address:'HTTPS address or search query',open:'Open ↗',engine:'Search engine',explicit:'↗ Websites open in a real browser’s new tab.',last:'Selected address',reopen:'Open ↗',bookmark:'☆ Bookmark',quick:'Quick access',apps:'MIL1N + WEB',bookmarks:'Bookmarks',clear:'Clear',bookmarkPolicy:'Bookmarks retain only the site origin or app, not queries, paths or parameters.',history:'History',remember:'Remember site origins and apps',historyPolicy:'Off by default. Search queries, paths, passwords and URL parameters are not stored.',foot:'Local MIL1N navigator; no proxy or embedded third-party sites. Private mode applies only to this app, not the real browser’s history.',portal:'MIL1N Portal',privateOff:'◉ Privacy',privateOn:'◉ Private mode',empty:'Nothing here yet',invalid:'Enter a valid HTTPS address or search query without credentials.',scheme:'Only HTTPS links are allowed.',opened:'Requested a new tab. Allow new tabs if your browser blocks it.',selected:'Address selected. Press Open to visit it.',saved:'Bookmark saved (site origin/app only).',privateStarted:'Private mode: session history cleared, recording paused.',privateEnded:'Private mode ended.',cleared:'Removed from this app.',back:'Previous selected address',forward:'Next selected address',home:'Clear address',remove:'Remove',cannotSave:'Search queries and private sessions are not saved.',storageFailed:'Local storage is unavailable. Changes last until the page closes.',confirmClear:'Remove all entries in this section?'}
};
const key='mil1n.browser.v1.';
function read(name,fallback){try{let raw=localStorage.getItem(key+name);return raw===null ? fallback : JSON.parse(raw)}catch{return fallback}}
// Match the OS language on first launch; an explicit app choice can override it.
let shellLanguage='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')shellLanguage='en'}catch{}
let language=read('language',shellLanguage)==='en'?'en':'ru';
let engine=read('engine','duck')==='google'?'google':'duck';
let bookmarks=sanitizeList(read('bookmarks',[]));
let history=sanitizeList(read('history',[]));
let historyEnabled=read('historyEnabled',false)===true;
let privateMode=false;
let message='';
let error=false;
const navigation=new SessionNavigation();
const translate=id=>strings[language][id]||id;
function status(id,failed=false){message=id;error=failed;$('status').textContent=translate(id);$('status').dataset.error=String(failed);}
function save(name,value){try{localStorage.setItem(key+name,JSON.stringify(value));return true}catch{status('storageFailed',true);return false}}
function labelFor(destination){if(destination.kind==='app')return shortcuts.find(x=>x.id===destination.label)?.[language]||destination.label;return destination.label;}
function select(destination,add=true){
 if(!destination || destination.error){status(destination?.error||'invalid',true);return false}
 if(add) navigation.add(destination);
 $('address').value=destination.kind==='search'?destination.label:destination.url;
 renderCurrent();
 return true;
}
function launch(destination,add=true){
 if(!select(destination,add))return;
 // Explicit click/submit only, no access to the opened window and no referrer.
 window.open(destination.url,'_blank','noopener,noreferrer');
 status('opened');
 if(!privateMode && historyEnabled && destination.stored){history=addRecent(history,destination);save('history',history)}
 renderLists();
}
function renderCurrent(){
 const current=navigation.current;
 $('current').hidden=!current;
 $('currentLabel').textContent=current?labelFor(current):'';
 $('bookmark').disabled=!current?.stored||privateMode;
 $('back').disabled=!navigation.canBack;
 $('forward').disabled=!navigation.canForward;
}
function renderShortcuts(){
 $('shortcuts').replaceChildren(...shortcuts.map(x=>{
  const button=document.createElement('button');button.type='button';button.className='shortcut';
  const icon=document.createElement('span');icon.className='symbol';icon.textContent=x.icon;icon.setAttribute('aria-hidden','true');
  const label=document.createElement('span');label.textContent=x[language]+' ↗';button.append(icon,label);
  button.onclick=()=>launch(fromShortcut(x,location.href));return button;
 }));
}
function list(name,items){
 let container=$(name);let nodes=[];
 for(const raw of privateMode?[]:items){
  const destination=fromStored(raw,location.href);if(!destination)continue;
  const row=document.createElement('div');row.className='row';
  const open=document.createElement('button');open.type='button';open.className='destination';open.textContent=labelFor(destination)+' ↗';open.onclick=()=>launch(destination);
  const remove=document.createElement('button');remove.type='button';remove.className='remove';remove.textContent='×';remove.setAttribute('aria-label',translate('remove')+': '+labelFor(destination));remove.onclick=()=>{
   if(name==='history'){history=history.filter(x=>x!==raw);save('history',history)}
   else {bookmarks=bookmarks.filter(x=>x!==raw);save('bookmarks',bookmarks)}
   renderLists()
  };
  row.append(open,remove);nodes.push(row);
 }
 if(!nodes.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=translate('empty');nodes=[empty]}
 container.replaceChildren(...nodes);
}
function renderLists(){
 list('history',history);list('bookmarks',bookmarks);
 $('historyEnabled').checked=historyEnabled;
 $('historyEnabled').disabled=privateMode;
 $('clearHistory').disabled=privateMode||!history.length;
 $('clearBookmarks').disabled=privateMode||!bookmarks.length;
}
function render(){
 document.documentElement.lang=language;
 for(const node of document.querySelectorAll('[data-t]'))node.textContent=translate(node.dataset.t);
 $('address').placeholder=translate('address');
 $('lang').textContent=language==='ru'?'EN':'RU';
 $('privacy').textContent=translate(privateMode?'privateOn':'privateOff');
 $('privacy').setAttribute('aria-pressed',String(privateMode));
 for (const id of ['back','forward','home']){$(id).setAttribute('aria-label',translate(id));$(id).title=translate(id)}
 $('engine').value=engine;
 $('status').textContent=message?translate(message):'';
 $('status').dataset.error=String(error);
 renderCurrent(); renderShortcuts(); renderLists();
}
$('searchform').onsubmit=e=>{e.preventDefault();launch(parseAddress($('address').value,engine));};
$('reopen').onclick=()=>launch(navigation.current,false);
$('back').onclick=()=>{select(navigation.move(-1),false);status('selected')};
$('forward').onclick=()=>{select(navigation.move(1),false);status('selected')};
$('home').onclick=()=>{navigation.clear();$('address').value='';renderCurrent();$('address').focus();message='';error=false;$('status').textContent='';$('status').dataset.error='false'};
$('bookmark').onclick=()=>{
 const current=navigation.current;
 if(privateMode||!current?.stored){status('cannotSave',true);return}
 bookmarks=addRecent(bookmarks,current);if(save('bookmarks',bookmarks))status('saved');renderLists();
};
$('privacy').onclick=()=>{privateMode=!privateMode;navigation.clear();$('address').value='';status(privateMode?'privateStarted':'privateEnded');render();};
$('lang').onclick=()=>{language=language==='ru'?'en':'ru';if(!privateMode)save('language',language);render()};
$('engine').onchange=()=>{engine=$('engine').value;if(!privateMode)save('engine',engine)};
$('historyEnabled').onchange=()=>{historyEnabled=$('historyEnabled').checked;save('historyEnabled',historyEnabled);renderLists()};
for(const name of ['history','bookmarks']){
 $(name==='history'?'clearHistory':'clearBookmarks').onclick=()=>{
  if(privateMode||!window.confirm(translate('confirmClear')))return;
  if(name==='history')history=[];else bookmarks=[];
  if(save(name,[]))status('cleared');renderLists();
 };
}
render();
