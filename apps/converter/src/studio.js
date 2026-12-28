import { prefs, toast } from './ui.js';
export const STUDIO_KEY='mil1n.convert-studio.workspaces.v1';
export const TOOL_IDS=['batch','finance','clocks','developer','custom'];
const builtin=[
 {id:'all',names:['Все инструменты','All tools','Усі інструменти'],tools:TOOL_IDS},
 {id:'travel',names:['Путешествие','Travel','Подорож'],tools:['finance','clocks','batch']},
 {id:'dev',names:['Разработка','Development','Розробка'],tools:['developer','batch','clocks']},
 {id:'engineering',names:['Инженерия','Engineering','Інженерія'],tools:['batch','custom','developer']}
];
const sections=[
 {id:'batch',symbol:'⇄',names:['Пакетная конвертация','Batch conversion','Пакетне перетворення'],details:['Таблицы и CSV, несколько значений за раз','Tables and CSV, multiple values at once','Таблиці та CSV, багато значень за раз'],mount:()=>import('./studio-batch.js').then(m=>m.mountBatch)},
 {id:'finance',symbol:'¤',names:['Финансовая лаборатория','Finance lab','Фінансова лабораторія'],details:['Сравнение введённых курсов и комиссий, бюджет','Compare entered rates and fees, budget','Порівняння введених курсів і комісій, бюджет'],mount:()=>import('./studio-finance.js').then(m=>m.mountFinance)},
 {id:'clocks',symbol:'◷',names:['Мировые часы','World clocks','Світовий годинник'],details:['Города, часовые пояса, планирование встреч','Cities, time zones, meeting planner','Міста, часові пояси, планування зустрічей'],mount:()=>import('./studio-clocks.js').then(m=>m.mountClocks)},
 {id:'developer',symbol:'</>',names:['Developer Toolkit','Developer Toolkit','Developer Toolkit'],details:['Текст, данные, время и цвет','Text, data, time and color','Текст, дані, час і колір'],mount:()=>import('./studio-developer.js').then(m=>m.mountDeveloper)},
 {id:'custom',symbol:'ƒ',names:['Свои единицы','Custom units','Власні одиниці'],details:['Категории, масштаб, смещение и пары','Categories, scale, offset and pairs','Категорії, масштаб, зміщення та пари'],mount:()=>import('./studio-custom.js').then(m=>m.mountCustom)}
];
const text=(ru,en,uk)=>[ru,en,uk][['ru','en','uk'].indexOf(prefs.lang)]||ru;
const loc=row=>text(...row);
const el=(tag,val='',cls='')=>{let n=document.createElement(tag);if(val!==undefined)n.textContent=val;if(cls)n.className=cls;return n};
const btn=(val,fn,cls='')=>{let b=el('button',val,cls);b.type='button';b.onclick=fn;return b};
export function normalizeWorkspaces(raw){
 const clean=[],seen=new Set(builtin.map(x=>x.id));if(Array.isArray(raw?.custom))for(const item of raw.custom){if(clean.length>=8)break;const id=item?.id,name=typeof item?.name==='string'?item.name.trim().slice(0,40):'';const tools=Array.isArray(item?.tools)?[...new Set(item.tools.filter(x=>TOOL_IDS.includes(x)))]:[];
  if(typeof id!=='string'||!/^custom-[a-zA-Z0-9-]{1,60}$/.test(id)||seen.has(id)||!name||!tools.length)continue;
  seen.add(id);clean.push({id,name,tools});
 }
 const active=seen.has(raw?.active)?raw.active:'all';const workspace=[...builtin,...clean].find(x=>x.id===active);const selected=workspace.tools.includes(raw?.selected)?raw.selected:workspace.tools[0];return {active,selected,custom:clean}
}
function read(){try{return normalizeWorkspaces(JSON.parse(localStorage.getItem(STUDIO_KEY)||'null'))}catch{return normalizeWorkspaces(null)}}
function download(name,data,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),4000)}
export function setupStudio(){
 const root=document.getElementById('studio'),tabs=document.getElementById('cs-tabs'),content=document.getElementById('cs-content'),select=document.getElementById('cs-workspaces'),edit=document.getElementById('cs-manage'),title=document.getElementById('cs-active-title'),desc=document.getElementById('cs-active-desc'),status=document.getElementById('cs-status');
 let state=read(),panels=new Map(),hooks=new Map(),generation=0,editing=null,started=false;
 const list=()=>[...builtin,...state.custom],active=()=>list().find(x=>x.id===state.active)||builtin[0];
 function persist(){try{localStorage.setItem(STUDIO_KEY,JSON.stringify(state));return true}catch{status.textContent=text('Не удалось сохранить в браузере.','Could not save in this browser.','Не вдалося зберегти у браузері.');return false}}
 function paintHeader(){
  select.replaceChildren(...list().map(w=>{const o=el('option',w.names?loc(w.names):w.name);o.value=w.id;return o}));select.value=state.active;select.setAttribute('aria-label',text('Рабочее пространство','Workspace','Робочий простір'));const canEdit=state.active.startsWith('custom-');document.getElementById('cs-edit').hidden=!canEdit;document.getElementById('cs-delete').hidden=!canEdit;document.getElementById('cs-edit').textContent=text('Изменить','Edit','Змінити');document.getElementById('cs-delete').textContent=text('Удалить','Delete','Видалити');document.getElementById('cs-new').textContent=text('＋ Своё пространство','＋ Custom workspace','＋ Власний простір');status.textContent=text('Локальные наборы инструментов · данные не отправляются.','Local tool collections · no data sent.','Локальні набори інструментів · дані не передаються.');
  tabs.replaceChildren(...active().tools.map(id=>{const s=sections.find(v=>v.id===id);const b=btn('',()=>choose(id),'cs-tab');b.setAttribute('role','tab');b.id='cs-tab-'+id;b.setAttribute('aria-controls','cs-panel-'+id);b.append(el('span',s.symbol,'cs-symbol'),el('span',loc(s.names),'cs-tab-text'));b.onkeydown=e=>{if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const ids=active().tools,i=ids.indexOf(id);const next=e.key==='Home'?ids[0]:e.key==='End'?ids.at(-1):ids[(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:ids.length-1))%ids.length];choose(next);document.getElementById('cs-tab-'+next)?.focus()};return b}))
 }
 function workspace(which){state=normalizeWorkspaces({...state,active:which});persist();edit.hidden=true;editing=null;paintHeader();choose(state.selected)}
 async function choose(id){
  if(!active().tools.includes(id))id=active().tools[0];const tool=sections.find(s=>s.id===id);state.selected=id;persist();
  for(const b of tabs.children){const on=b.id==='cs-tab-'+id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1}
  for(const [key,p] of panels)p.hidden=key!==id;title.textContent=loc(tool.names);desc.textContent=loc(tool.details);
  if(panels.has(id)){panels.get(id).hidden=false;return}
  let localGen=generation;let panel=el('div','','cs-panel');panel.id='cs-panel-'+id;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','cs-tab-'+id);panels.set(id,panel);content.append(panel);panel.append(el('p',text('Загрузка…','Loading…','Завантаження…'),'subtle'));
  try{const mount=await tool.mount();if(localGen!==generation||!panel.isConnected)return;if(typeof mount!=='function')throw Error('Missing tool');panel.replaceChildren();let hook=await mount(panel,{lang:prefs.lang,getLanguage:()=>prefs.lang,toast,download});if(localGen!==generation){if(typeof hook==='function')hook();else hook?.dispose?.();return}hooks.set(id,hook);const firstHeading=panel.querySelector('h2,h3');if(firstHeading?.textContent.trim()===loc(tool.names))firstHeading.hidden=true}
  catch(e){if(localGen!==generation||!panel.isConnected)return;panel.replaceChildren(el('p',text('Не удалось открыть: ','Could not open: ','Не вдалося відкрити: ')+String(e.message||e),'warning'),btn(text('Повторить','Retry','Повторити'),()=>{panel.remove();panels.delete(id);choose(id)},'primary'))}
  panel.hidden=state.selected!==id;
 }
 function manage(which){editing=which;const current=which?state.custom.find(w=>w.id===which):null;edit.hidden=false;edit.replaceChildren(el('h3',which?text('Редактировать пространство','Edit workspace','Редагувати простір'):text('Новое пространство','New workspace','Новий простір')));
  const name=document.createElement('input');name.maxLength=40;name.value=current?.name||'';name.placeholder=text('Название','Name','Назва');name.setAttribute('aria-label',name.placeholder);edit.append(name);
  const fields=el('div','','cs-tool-checks'),checks=[];for(const s of sections){const label=el('label','','cs-check');const ck=document.createElement('input');ck.type='checkbox';ck.checked=(current?.tools||active().tools).includes(s.id);checks.push([s.id,ck]);label.append(ck,el('span',loc(s.names)));fields.append(label)}edit.append(fields);
  const controls=el('div','','cs-row'),msg=el('p','','subtle');controls.append(btn(text('Сохранить','Save','Зберегти'),()=>{
   const title=name.value.trim(),tools=checks.filter(([,ck])=>ck.checked).map(([id])=>id);if(!title||!tools.length){msg.textContent=text('Укажите название и хотя бы один инструмент.','Enter a name and at least one tool.','Вкажіть назву та хоча б один інструмент.');return}
   if(!which&&state.custom.length>=8){msg.textContent=text('Максимум 8 своих пространств.','Up to 8 custom workspaces.','Максимум 8 власних просторів.');return}
   if(list().some(w=>w.id!==which&&(w.name||loc(w.names)).toLocaleLowerCase(prefs.lang)===title.toLocaleLowerCase(prefs.lang))){msg.textContent=text('Такое название уже есть.','This name already exists.','Така назва вже є.');return}
   const id=which||('custom-'+crypto.randomUUID());state.custom=which?state.custom.map(w=>w.id===which?{id,name:title,tools}:w):[...state.custom,{id,name:title,tools}];workspace(id)
  },'primary'),btn(text('Отмена','Cancel','Скасувати'),()=>{editing=null;edit.hidden=true}));edit.append(controls,msg);name.focus()
 }
 select.onchange=()=>workspace(select.value);document.getElementById('cs-new').onclick=()=>manage(null);document.getElementById('cs-edit').onclick=()=>manage(state.active);document.getElementById('cs-delete').onclick=()=>{if(!state.active.startsWith('custom-')||!confirm(text('Удалить только набор инструментов? Сохранённые данные модулей останутся.','Delete this tool collection only? Saved module data will remain.','Видалити лише набір інструментів? Збережені дані модулів залишаться.')))return;state.custom=state.custom.filter(w=>w.id!==state.active);workspace('all')};
 function show(){if(!started){started=true;paintHeader();choose(state.selected)}}
 function languageChanged(){if(!started)return;generation++;for(const hook of hooks.values()){try{if(typeof hook==='function')hook();else hook?.dispose?.()}catch{}}hooks.clear();panels.clear();content.replaceChildren();edit.hidden=true;editing=null;paintHeader();choose(state.selected)}
 return {show,languageChanged,hasMounted:()=>started&&panels.size>0}
}
