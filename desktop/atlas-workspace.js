/* ATLAS Workspace Studio — manipulates genuine shell windows only. */
(function(root){
'use strict';
const KEY='mil1n-desktop:atlas-workspace-v1',MODES=['tabs','columns','rows','grid','manual'],SELF='@workspace-studio';
const validId=id=>typeof id==='string'&&/^[a-z0-9@._-]{1,100}$/i.test(id)&&id!==SELF&&!['__proto__','prototype','constructor'].includes(id);
const validSpace=id=>typeof id==='string'&&/^[a-z0-9-]{1,60}$/.test(id)&&!['prototype','constructor'].includes(id);
function rect(g){return g&&['x','y','w','h'].every(k=>Number.isFinite(g[k])&&g[k]>=0&&g[k]<=20000)&&g.w>=280&&g.h>=200?{x:g.x,y:g.y,w:g.w,h:g.h}:null}
function normalizePreset(v){
 if(!v||typeof v.name!=='string'||!v.name.trim()||!MODES.includes(v.mode))return null;
 const repos=[...new Set((Array.isArray(v.repos)?v.repos:[]).filter(validId))].slice(0,4);
 if(repos.length<2||v.mode==='columns'&&repos.length!==2||v.mode==='rows'&&repos.length!==2)return null;
 const geometry={};for(const id of repos){const g=rect(v.geometry?.[id]);if(g)geometry[id]=g;}
 return {name:v.name.trim().slice(0,40),mode:v.mode,repos,geometry,viewport: v.viewport&&Number.isFinite(v.viewport.w)&&Number.isFinite(v.viewport.h)&&v.viewport.w>0&&v.viewport.h>0?{w:v.viewport.w,h:v.viewport.h}:null};
}
function normalizedSpace(v){
 const presets=[];for(const raw of Array.isArray(v?.presets)?v.presets:[]){const p=normalizePreset(raw);if(p&&!presets.some(q=>q.name.toLowerCase()===p.name.toLowerCase()))presets.push(p);if(presets.length>=12)break;}
 const group=[...new Set((Array.isArray(v?.group)?v.group:[]).filter(validId))].slice(0,4);
 return {presets,group:group.length>=2?group:[]};
}
function readAll(storage){try{const x=JSON.parse(storage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
function writeSpace(storage,id,value){
 if(!validSpace(id))return false;
 try{const all=readAll(storage),next={};for(const k of Object.keys(all).filter(validSpace).slice(0,30))if(k!==id)next[k]=normalizedSpace(all[k]);next[id]=normalizedSpace(value);storage.setItem(KEY,JSON.stringify(next));return true;}catch{return false;}
}
function tiles(mode,n,v){
 if(!v||v.w<750||v.h<390||n<2||n>4)return null;
 if(mode==='columns'&&n!==2||mode==='rows'&&n!==2||!['columns','rows','grid'].includes(mode))return null;
 const gap=8,cols=mode==='rows'?1:2,rows=mode==='columns'?1:Math.ceil(n/cols);
 const w=Math.floor((v.w-gap*(cols+1))/cols),h=Math.floor((v.h-gap*(rows+1))/rows);
 if(w<280||h<200)return null;
 return Array.from({length:n},(_,i)=>({x:gap+(i%cols)*(w+gap),y:gap+Math.floor(i/cols)*(h+gap),w:(mode==='grid'&&n===3&&i===2)?w*2+gap:w,h}));
}
function fit(g,old,v){
 const source=rect(g);if(!source||v.w<750||v.h<390)return null;
 const ratio=old?Math.min(1,v.w/old.w,v.h/old.h):1;
 const w=Math.min(v.w-8,Math.max(280,Math.floor(source.w*ratio))),h=Math.min(v.h-8,Math.max(200,Math.floor(source.h*ratio)));
 return {w,h,x:Math.max(0,Math.min(v.w-w,Math.floor(source.x*ratio))),y:Math.max(0,Math.min(v.h-h,Math.floor(source.y*ratio)))};
}
let env,strip,signature='',panelStates=new WeakMap(),busy=false,ephemeral=new Map();
const el=(tag,cls,text)=>{const d=document.createElement(tag);if(cls)d.className=cls;if(text!==undefined)d.textContent=text;return d;};
const tr=(ru,en)=>env.translate?.(ru,en)??ru;
const labels=()=>({tabs:tr('Вкладки','Tabs'),columns:tr('Лево / право','Left / right'),rows:tr('Верх / низ','Top / bottom'),grid:tr('Сетка 2–4','Grid 2–4'),manual:tr('Текущая раскладка','Current arrangement')});
const catalog=()=>env.catalog().filter(p=>validId(p.repo)&&(p.slug||['games','studio','widgets','drive','progress','assistant','workflow'].includes(p.system)));
const lookup=id=>catalog().find(p=>p.repo===id);
const live=()=>env.live();
const current=()=>ephemeral.get(env.spaceId())||normalizedSpace(readAll(localStorage)[env.spaceId()]);
function commit(value){
 if(!writeSpace(localStorage,env.spaceId(),value)){env.toast(tr('Не удалось сохранить раскладку','Could not save layout'));return false;}
 ephemeral.delete(env.spaceId());return true;
}
function button(text,action,cls='aw-btn'){const b=el('button',cls,text);b.type='button';b.onclick=action;return b;}
function switchTab(id){
 const group=current().group.filter(key=>live().has(key));if(!group.includes(id))return;
 const target=live().get(id);busy=true;try{for(const key of group){const s=live().get(key);if(key!==id&&!s.minimized)env.minimize(s);}env.focus(target);}finally{busy=false;refresh();}
}
function refresh(){
 if(!env||!strip||busy)return;
 const currentStudio=live().get(SELF);if(currentStudio&&!currentStudio.minimized)currentStudio.atlasRefresh?.();
 const ids=current().group.filter(id=>live().has(id));const active=env.active();
 const key=JSON.stringify([env.spaceId(),ids,active,ids.map(id=>live().get(id).minimized)]);
 if(signature===key)return;signature=key;strip.hidden=ids.length<2;strip.replaceChildren();
 if(ids.length<2)return;
 const select=el('select','aw-tab-select');select.setAttribute('aria-label',tr('Переключить вкладку группы','Switch grouped window'));const placeholder=el('option','',tr('Вкладки группы','Group tabs'));placeholder.value='';select.append(placeholder);
 for(const id of ids){const option=el('option','',lookup(id)?.title||id);option.value=id;select.append(option);}
 select.value=ids.includes(active)?active:'';select.onchange=()=>{if(select.value)switchTab(select.value);};
 strip.append(el('span','aw-tab-caption',tr('Группа','Group')),select,button('×',()=>{const p=current();p.group=[];if(commit(p))refresh();},'aw-group-end'));
 strip.lastChild.setAttribute('aria-label',tr('Разгруппировать окна без закрытия','Ungroup windows without closing'));
}
function setGeometry(s,g){
 if(!g)return;
 if(s.maximized){s.maximized=false;s.el.classList.remove('maximized');s.restore=null;}
 Object.assign(s.el.style,{left:g.x+'px',top:g.y+'px',width:g.w+'px',height:g.h+'px'});
}
function applyPreset(raw,studio){
 const preset=normalizePreset(raw);if(!preset)return {ok:false,reason:tr('Выбери от 2 до 4 приложений для раскладки.','Choose 2–4 apps for this layout.')};
 const v=env.viewport(),canTile=!!tiles(preset.mode,preset.repos.length,v),manual=preset.mode==='manual'&&v.w>=750&&v.h>=390,mode=preset.mode==='tabs'||!canTile&&!manual?'tabs':preset.mode;
 // Preflight rejects unknown apps and avoids silently moving another workspace's app.
 const unavailable=preset.repos.filter(id=>!lookup(id)||(!live().has(id)&&env.locate?.(id)));
 if(unavailable.length)return {ok:false,reason:tr('Приложение отсутствует или открыто в другом пространстве. Перенеси его вручную.','An app is unavailable or open in another workspace. Move it manually first.')};
 const missing=preset.repos.filter(id=>!live().has(id));if(live().size+missing.length>7||(env.total?.()??0)+missing.length>12)return {ok:false,reason:tr('Достигнут лимит окон. Ничего не закрыто.','Window limit reached. Nothing was closed.')};
 busy=true;
 try{
  for(const id of missing)env.open(id);
  const states=preset.repos.map(id=>live().get(id)).filter(Boolean);
  if(states.length!==preset.repos.length)return {ok:false,reason:tr('Не все окна удалось открыть; остальные оставлены без изменений.','Some windows could not open; others were left unchanged.')};
  const prefs=current();
  if(mode==='tabs'){
   prefs.group=preset.repos;
   for(const s of states.slice(1))if(!s.minimized)env.minimize(s);
   env.focus(states[0]);
  }else{
   prefs.group=[];
   const geometry=mode==='manual'?preset.repos.map(id=>fit(preset.geometry[id],preset.viewport,v)):tiles(mode,states.length,v);
   states.forEach((s,i)=>{env.focus(s);setGeometry(s,geometry[i]);env.saveGeom(s);});
   env.focus(states[0]);
  }
  // Focus the result rather than the studio window, without closing any app.
  if(studio&&!studio.minimized)env.minimize(studio);
  if(!commit(prefs))ephemeral.set(env.spaceId(),prefs);
  return {ok:true,mode};
 }finally{busy=false;refresh();}
}
function render(state){
 if(!env||!state?.panel)return;
 const parent=state.panel,space=env.spaceId();
 const view=panelStates.get(state)||{selected:[],mode:'tabs',name:''};panelStates.set(state,view);
 const section=el('section','aw-studio');parent.replaceChildren(section);
 const title=el('div','aw-heading');title.append(el('span','aw-kicker','ATLAS / WORKSPACE'),el('h2','', 'Workspace Studio'),el('p','',tr('Группы живых окон, готовые раскладки и сохранённые наборы. Другие окна не закрываются.','Live window groups, layouts and saved sessions. Other windows stay open.')));section.append(title);
 const status=el('p','aw-status');status.setAttribute('role','status');
 const card=el('div','aw-block');card.append(el('h3','',tr('1. Выбери приложения','1. Select apps')),el('p','aw-muted',tr('От двух до четырёх. Открытые приложения остаются теми же окнами; отсутствующие запускаются только при применении.','Two to four. Existing windows are reused; missing apps launch only when applied.')));
 const appList=el('div','aw-apps'),search=el('input','aw-input');search.type='search';search.placeholder=tr('Найти приложение…','Find an app…');search.setAttribute('aria-label',search.placeholder);
 const count=el('span','aw-count'),order=el('div','aw-order');order.setAttribute('aria-live','polite');
 function apps(){
  count.textContent=view.selected.length+'/4';order.replaceChildren(...view.selected.map((id,i)=>el('span','',String(i+1)+' · '+(lookup(id)?.title||id))));
  const q=search.value.toLowerCase();appList.replaceChildren(...catalog().filter(p=>String(p.title).toLowerCase().includes(q)||p.repo.toLowerCase().includes(q)).sort((a,b)=>Number(live().has(b.repo))-Number(live().has(a.repo))).map(p=>{
   const row=el('label','aw-app');const c=el('input');c.type='checkbox';c.checked=view.selected.includes(p.repo);const other=!live().has(p.repo)&&env.locate?.(p.repo);c.disabled=!!other||view.selected.length>=4&&!c.checked;c.onchange=()=>{if(c.checked&&!view.selected.includes(p.repo))view.selected.push(p.repo);else view.selected=view.selected.filter(x=>x!==p.repo);apps();const next=[...appList.querySelectorAll('input')].find(x=>x.dataset.repo===p.repo);next?.focus();};c.dataset.repo=p.repo;
   const text=el('span','aw-app-name',p.title);text.append(el('small','',other?tr('Другое пространство','Other workspace'):live().has(p.repo)?tr('Открыто','Live'):tr('Запустится','Will launch')));row.append(c,text);return row;
  }));
 }
 search.oninput=apps;card.append(search,count,order,appList);section.append(card);apps();
 const layout=el('div','aw-block');layout.append(el('h3','',tr('2. Раскладка','2. Layout')));
 const modes=el('div','aw-modes');
 for(const mode of MODES){const b=button('',()=>{view.mode=mode;for(const x of modes.children)x.setAttribute('aria-pressed',String(x.dataset.mode===mode));},'aw-mode');b.dataset.mode=mode;b.setAttribute('aria-pressed',String(view.mode===mode));const diagram=el('span','aw-diagram aw-'+mode);for(let i=0;i<(mode==='grid'?4:mode==='manual'?3:2);i++)diagram.append(el('i'));b.append(diagram,el('b','',labels()[mode]));modes.append(b);}
 layout.append(modes,el('p','aw-muted',tr('На маленьких экранах раскладки открываются вкладками. Текущая раскладка запоминает геометрию уже открытых окон.','Small screens use tabs instead of tiling. Current arrangement remembers the geometry of open windows.')));
 const name=el('input','aw-input');name.maxLength=40;name.value=view.name;name.placeholder=tr('Название набора','Layout name');name.setAttribute('aria-label',name.placeholder);name.oninput=()=>view.name=name.value;
 function candidate(forSave=false){
  const geometry={};for(const id of view.selected){const s=live().get(id);if(s){const r=s.maximized?s.restore||null:s.minimized?{x:parseFloat(s.el.style.left),y:parseFloat(s.el.style.top),w:parseFloat(s.el.style.width),h:parseFloat(s.el.style.height)}:{x:s.el.offsetLeft,y:s.el.offsetTop,w:s.el.offsetWidth,h:s.el.offsetHeight};if(rect(r))geometry[id]=r;}}
  if(view.mode==='manual'&&view.selected.some(id=>!geometry[id]))return null;
  return normalizePreset({name:name.value.trim()||(!forSave?'ATLAS':''),mode:view.mode,repos:view.selected,geometry,viewport:env.viewport()});
 }
 const actions=el('div','aw-actions');actions.append(button(tr('Применить','Apply'),()=>{if(env.spaceId()!==space)return;const d=candidate();if(!d){status.textContent=tr('Выбери 2–4 окна (для половин ровно два). Для ручной раскладки открой их сначала.','Select 2–4 windows (exactly two for halves). Open them first for manual geometry.');return;}const r=applyPreset(d,state);status.textContent=r.ok?tr('Раскладка применена.','Layout applied.'):r.reason;},'aw-btn aw-primary'),button(tr('Сохранить набор','Save layout'),()=>{if(env.spaceId()!==space)return;const d=candidate(true);if(!d){status.textContent=tr('Введи название и выбери подходящие окна.','Enter a name and select suitable windows.');return;}const prefs=current();if(prefs.presets.some(p=>p.name.toLowerCase()===d.name.toLowerCase())){status.textContent=tr('Это имя уже занято. Выбери другое.','This name is already in use. Choose another.');return;}if(prefs.presets.length>=12){status.textContent=tr('Максимум 12 наборов.','Up to 12 layouts.');return;}prefs.presets.push(d);if(commit(prefs)){refreshSaved();status.textContent=tr('Набор сохранён.','Layout saved.');}},'aw-btn'));
 layout.append(name,actions,status);section.append(layout);
 const saved=el('div','aw-block');saved.append(el('h3','',tr('3. Сохранённые наборы','3. Saved layouts')));const savedList=el('div','aw-saved');saved.append(savedList);section.append(saved);
 function refreshSaved(){
  const data=current().presets;savedList.replaceChildren();if(!data.length)savedList.append(el('p','aw-muted',tr('Пока нет сохранённых наборов.','No saved layouts yet.')));
  for(const p of data){const row=el('article','aw-saved-row');const info=el('div','');info.append(el('b','',p.name),el('small','',labels()[p.mode]+' · '+p.repos.map(id=>lookup(id)?.title||id).join(' / ')));const go=button(tr('Применить','Apply'),()=>{if(env.spaceId()!==space)return;const r=applyPreset(p,state);if(!r.ok)status.textContent=r.reason;});const remove=button('×',()=>{if(env.spaceId()!==space)return;const next=current();next.presets=next.presets.filter(x=>x.name!==p.name);if(commit(next))refreshSaved();});remove.setAttribute('aria-label',tr('Удалить набор ','Delete layout ')+p.name);row.append(info,go,remove);savedList.append(row);}
 }
 refreshSaved();
 const liveCard=el('div','aw-block');liveCard.append(el('h3','',tr('Управление живыми окнами','Live windows')));const liveList=el('div','aw-live');let oldSignature='';
 function liveRefresh(){const states=[...live().values()].filter(s=>s!==state),next=JSON.stringify(states.map(s=>[s.p.repo,s.minimized]));if(oldSignature===next)return;oldSignature=next;liveList.replaceChildren();for(const s of states){const row=el('div','aw-live-row');const name=el('span','',s.p.title);name.append(el('small','',s.minimized?tr('Свёрнуто','Minimized'):tr('Открыто','Open')));const show=button(tr('Показать','Show'),()=>{if(live().get(s.p.repo)===s)env.focus(s);}),min=button(tr('Свернуть','Minimize'),()=>{if(live().get(s.p.repo)===s)env.minimize(s);});min.disabled=s.minimized;row.append(name,show,min);liveList.append(row);}if(!states.length)liveList.append(el('p','aw-muted',tr('Нет других окон.','No other windows.')));}
 state.atlasRefresh=liveRefresh;liveRefresh();liveCard.append(liveList);section.append(liveCard);
}
function init(options){
 if(env)return;env=options;const caption=document.querySelector('.dock-caption');if(!caption)return;
 strip=el('div','aw-tabstrip');strip.setAttribute('role','group');strip.setAttribute('aria-label','Atlas window group');strip.hidden=true;caption.append(strip);refresh();
 window.addEventListener('storage',e=>{if(e.key===KEY){ephemeral.delete(env.spaceId());refresh();}});
}
const api={init,render,refresh,normalizePreset,normalizedSpace,tiles,fit,writeSpace};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AtlasWorkspace=api;
})(typeof window!=='undefined'?window:globalThis);
