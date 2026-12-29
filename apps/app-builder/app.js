import {tr,initLanguage} from './i18n.mjs';
import {KEY,MAX_PROJECTS,MAX_WIDGETS,uid,project,sample,html} from './core.mjs';
const $=id=>document.getElementById(id);const status=(s,e=false)=>{$('status').textContent=tr(s);$('status').classList.toggle('error',e)};
let state=null,delay=0,loadedRaw=null,blocked='';
try{loadedRaw=localStorage.getItem(KEY);const raw=JSON.parse(loadedRaw||'null');if(raw?.version===1&&Array.isArray(raw.projects)&&raw.projects.length&&raw.projects.length<=MAX_PROJECTS){state={version:1,projects:raw.projects.map(project),activeId:raw.activeId}}else if(loadedRaw!==null)blocked='Сохранение заблокировано: исходные данные повреждены. Экспортируйте новый проект в JSON.'}catch{blocked='Сохранение заблокировано: исходные данные повреждены. Экспортируйте новый проект в JSON.'}
if(!state){const p=sample();state={version:1,projects:[p],activeId:p.id}}
const requested=new URLSearchParams(location.hash.slice(1)).get('project');if(state.projects.some(p=>p.id===requested))state.activeId=requested;
function active(){return state.projects.find(p=>p.id===state.activeId)||state.projects[0]}
function save(){try{if(blocked){status(blocked,true);return false}if(localStorage.getItem(KEY)!==loadedRaw){blocked='Данные изменились в другом окне. Скачайте JSON текущего проекта и перезагрузите страницу.';status(blocked,true);return false}const raw=JSON.stringify(state);localStorage.setItem(KEY,raw);loadedRaw=raw;status('Проект сохранён в этом браузере.');return true}catch{status('Локальное сохранение недоступно. Экспортируйте JSON.',true);return false}}
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue!==loadedRaw&&!blocked){blocked='Данные изменились в другом окне. Скачайте JSON текущего проекта и перезагрузите страницу.';status(blocked,true)}});
function preview(){clearTimeout(delay);delay=setTimeout(()=>{$('preview').srcdoc=html(active())},130)}
function options(){const el=$('project');el.replaceChildren();for(const p of state.projects){const o=new Option(p.title,p.id);el.add(o)}el.value=active().id}
function refresh(){const p=active();state.activeId=p.id;history.replaceState(null,'','#project='+encodeURIComponent(p.id));options();$('title').value=p.title;$('theme').value=p.theme;$('widgets').replaceChildren();p.widgets.forEach((w,i)=>drawWidget(w,i));$('add').disabled=p.widgets.length>=MAX_WIDGETS;$('new').disabled=$('duplicate').disabled=state.projects.length>=MAX_PROJECTS;preview();return save()}
function element(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function btn(t,handler,dis=false){const b=element('button',t);b.disabled=dis;b.onclick=handler;return b}
function inputLabel(root,label,control){const l=element('label',tr(label));l.append(control);root.append(l)}
function drawWidget(w,i){
 const p=active(),root=element('div',undefined,'widget');const bar=element('div',undefined,'row');bar.append(element('h3',('0'+(i+1)).slice(-2)+' · '+tr(({text:'Текст',checklist:'Чек-лист',notes:'Заметка',form:'Форма',stats:'Показатели'}[w.kind]))));
 const act=element('span',undefined,'widget-actions');act.append(btn('↑',()=>{[p.widgets[i-1],p.widgets[i]]=[p.widgets[i],p.widgets[i-1]];refresh()},i===0),btn('↓',()=>{[p.widgets[i+1],p.widgets[i]]=[p.widgets[i],p.widgets[i+1]];refresh()},i===p.widgets.length-1),btn('×',()=>{if(confirm(tr('Удалить этот блок?'))){p.widgets.splice(i,1);refresh()}}));bar.append(act);root.append(bar);
 const title=element('input');title.maxLength=80;title.value=w.title;title.oninput=()=>{w.title=title.value;save();preview()};inputLabel(root,'Заголовок',title);
 const body=element('textarea');body.rows=3;
 if(w.kind==='text'||w.kind==='notes'){body.maxLength=1000;body.value=w.body;body.oninput=()=>{w.body=body.value;save();preview()};inputLabel(root,w.kind==='notes'?'Подсказка':'Содержимое',body)}
 else{body.maxLength=2400;body.value=w.items.join('\n');body.oninput=()=>{w.items=body.value.split('\n').slice(0,15).map(x=>x.slice(0,160));save();preview()};inputLabel(root,w.kind==='stats'?'Строки: название | значение (до 15)':'Один пункт на строку (до 15)',body)}
 $('widgets').append(root);
}
$('project').onchange=()=>{state.activeId=$('project').value;refresh()};$('title').oninput=()=>{active().title=$('title').value||tr('Без названия');options();save();preview()};$('theme').onchange=()=>{active().theme=$('theme').value;save();preview()};
$('new').onclick=()=>{if(state.projects.length>=MAX_PROJECTS)return;const p={id:uid(),title:tr('Новый проект'),theme:'midnight',widgets:[]};state.projects.push(p);state.activeId=p.id;refresh()};
$('duplicate').onclick=()=>{if(state.projects.length>=MAX_PROJECTS)return;const p=project(active());p.id=uid();p.title=(p.title+tr(' · копия')).slice(0,80);state.projects.push(p);state.activeId=p.id;refresh()};
$('delete').onclick=()=>{if(!confirm(tr('Удалить выбранный проект? Скачайте JSON, если хотите сохранить его.')))return;state.projects=state.projects.filter(p=>p.id!==active().id);if(!state.projects.length){state.projects.push(sample())}state.activeId=state.projects[0].id;refresh()};
$('add').onclick=()=>{const p=active(),kind=$('kind').value;if(p.widgets.length>=MAX_WIDGETS)return;const w={id:uid(),kind,title:tr('Новый блок'),body:'',items:kind==='stats'?[tr('Показатель | Значение')]:[tr('Пункт 1'),tr('Пункт 2')]};p.widgets.push(w);refresh()};
function download(data,type,ext){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download='mil1n-app.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('saveJson').onclick=()=>download(JSON.stringify({version:1,project:project(active())},null,2),'application/json','json');$('saveHtml').onclick=()=>download(html(active()),'text/html','html');
$('import').onchange=async()=>{const f=$('import').files[0];try{if(!f)return;if(f.size>200*1024||state.projects.length>=MAX_PROJECTS)throw Error('Файл превышает лимит или библиотека проектов заполнена.');const r=JSON.parse(await f.text());if(r.version!==1)throw Error('Неподдерживаемая версия');const p=project(r.project);p.id=uid();state.projects.push(p);state.activeId=p.id;if(refresh())status('Проект импортирован отдельной копией.')}catch(e){status(e.message||'Ошибка импорта',true)}finally{$('import').value=''}};
window.addEventListener('hashchange',()=>{const id=new URLSearchParams(location.hash.slice(1)).get('project');if(state.projects.some(p=>p.id===id)&&state.activeId!==id){state.activeId=id;refresh()}});
initLanguage(refresh);refresh();
