'use strict';
// ATLAS welcomes users without opening apps automatically. Preferences are
// separate from wallpaper, layout, performance and workspace settings.
const AtlasShell=(()=>{
 const KEY='mil1n-desktop:atlas-shell-v1';
 const styles=['glass','solid','minimal'];
 const L=(ru,en)=>uiLanguage==='en'?en:ru;
 const defaults=()=>({version:1,dock:'glass',welcome:false});
 function validate(v){
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||v.version!==1||!styles.includes(v.dock)||typeof v.welcome!=='boolean')throw Error('invalid-atlas-appearance');
  return {version:1,dock:v.dock,welcome:v.welcome};
 }
 function read(){try{const raw=localStorage.getItem(KEY);return raw===null?defaults():validate(JSON.parse(raw))}catch{return defaults()}}
 function apply(){document.body.dataset.atlasDock=read().dock}
 function save(next){try{localStorage.setItem(KEY,JSON.stringify(validate(next)));apply();return true}catch{toast(L('Не удалось сохранить стиль Dock.','Could not save the Dock style.'));return false}}
 const el=(tag,cls,text)=>rawNode(tag,cls,text);
 const action=(ru,en,fn,primary=false)=>{const b=el('button',primary?'btn-primary':'btn-secondary',L(ru,en));b.type='button';b.onclick=fn;return b};
 const go=id=>{const p=map.get(id);if(p)open(p)};
 function routeCard(id,ru,en,detailRu,detailEn,tag){
  const card=el('button','atlas-hub-card');card.type='button';card.dataset.repo=id;
  const p=map.get(id);const mark=p?icon(p):el('span','atlas-card-glyph','◎');
  const copy=el('div','atlas-card-copy');copy.append(el('span','atlas-card-tag',tag),el('b','',L(ru,en)),el('small','',L(detailRu,detailEn)));
  card.append(mark,copy,el('span','atlas-card-arrow','↗'));card.onclick=()=>go(id);return card
 }
 function renderSettings(parent){
  const box=el('section','panel-card atlas-appearance'),head=el('div','atlas-appearance-head');head.append(el('h3','',L('ATLAS · оформление Dock','ATLAS · Dock appearance')),el('p','muted',L('Стиль панели не меняет обои, масштаб, ярлыки или игровые настройки.','The panel style does not change wallpapers, zoom, shortcuts or game settings.')));box.append(head);
  const variants=el('div','atlas-style-grid'),status=el('p','muted',L('Выбери стиль.','Choose a style.'));status.setAttribute('role','status');
  const names={glass:['Стекло','Glass'],solid:['Графит','Graphite'],minimal:['Минимализм','Minimal']};
  function draw(){variants.replaceChildren();const p=read();
   for(const style of styles){const b=el('button','atlas-style-card');b.type='button';b.dataset.style=style;b.setAttribute('aria-pressed',String(p.dock===style));
    const sw=el('span','atlas-style-preview atlas-style-'+style);for(let i=0;i<5;i++)sw.append(el('i',''));
    b.append(sw,el('b','',L(...names[style])));b.onclick=()=>{if(save({...read(),dock:style})){status.textContent=L('Стиль сохранён локально.','Style saved locally.');draw()}};variants.append(b)}
  }
  const startup=el('label','plus-toggle atlas-startup'),ck=document.createElement('input');ck.type='checkbox';ck.checked=read().welcome;ck.onchange=()=>{if(!save({...read(),welcome:ck.checked}))ck.checked=read().welcome;else status.textContent=L('Настройка сохранена.','Preference saved.')};
  startup.append(ck,el('span','',L('Открывать ATLAS Home при следующем запуске ОС','Open ATLAS Home on the next OS launch')));
  box.append(variants,startup,status);parent.append(box);draw();
 }
 function render(state){
  const p=state.panel;panelHeading(p,'ATLAS Home',L('Твоя персональная рабочая система. Всё остаётся на устройстве.','Your personal workspace. Everything stays on your device.'));
  const hero=el('section','atlas-home-hero'),copy=el('div','atlas-home-copy');copy.append(el('span','atlas-eyebrow','MIL1N OS / ATLAS · LOCAL FIRST'),el('h2','',L('Работай в своём ритме.','Work at your own pace.')),el('p','',L('Проекты, рабочие пространства, автоматизация, файлы и игры — начни с того, что важно сегодня.','Projects, workspaces, automation, files and games — start with what matters today.')));
  const controls=el('div','atlas-hero-actions');controls.append(action('Открыть проекты','Open projects',()=>go('@projects'),true),action('Настроить пространство','Arrange workspace',()=>go('@workspace-studio')));copy.append(controls);
  const orbit=el('div','atlas-home-orbit');orbit.setAttribute('aria-hidden','true');for(let i=0;i<3;i++)orbit.append(el('span','atlas-ring atlas-ring-'+i));orbit.append(el('span','atlas-core','A'),el('span','atlas-star star-1','✦'),el('span','atlas-star star-2','✦'),el('span','atlas-star star-3','✦'));
  hero.append(copy,orbit);p.append(hero);
  const metrics=el('section','atlas-home-metrics');metrics.id='atlas-home-metrics';p.append(metrics);
  function paintMetrics(){
   if(!metrics.isConnected)return;
   const data=[[apps.filter(x=>x.slug).length,L('Приложения','Apps')],[workspaceList.length,L('Пространства','Workspaces')],[totalWindowCount(),L('Окна','Windows')],[navigator.onLine?L('Онлайн','Online'):L('Офлайн','Offline'),L('Состояние сети','Network')]];
   const sig=JSON.stringify(data);if(metrics.dataset.sig===sig)return;metrics.dataset.sig=sig;metrics.replaceChildren(...data.map(([v,k])=>{const b=el('article','atlas-home-metric');b.append(el('strong','',String(v)),el('small','',k));return b}))
  }
  paintMetrics();state.atlasHomeRefresh=paintMetrics;
  const group=el('div','atlas-route-grid');
  for(const spec of [
   ['@projects','Проекты','Projects','Задачи, файлы, заметки и рабочие пространства','Tasks, files, notes and workspaces','01 / PROJECTS'],
   ['@workspace-studio','Пространства','Workspace Studio','Группы и раскладки живых окон','Live window groups and layouts','02 / WINDOWS'],
   ['@automation','Автоматизация','Automation','Сценарии, условия и локальные напоминания','Workflows, conditions and local reminders','03 / FLOW'],
   ['@drive','Drive Pro','Drive Pro','Файлы, папки, версии и защищённый перенос','Files, folders, versions and protected transfer','04 / STORAGE'],
   ['@store','App Store','App Store','Каталог, офлайн-сборки и управление версиями','Catalog, offline builds and version controls','05 / APPS'],
   ['@security','Безопасность','Security','Локальные возможности и приватность','Local capabilities and privacy','06 / SAFETY'],
   ['MIL1N-Planner','Planner','Planner','Расписание дня и дедлайны','Daily agenda and due dates','07 / TIME'],
   ['@games','Gaming Hub','Gaming Hub','Локальный прогресс и библиотека игр','Local progress and game library','08 / PLAY']
  ])group.append(routeCard(...spec));
  p.append(group);
  const local=el('section','atlas-local-card');local.append(el('div','atlas-local-symbol','◎'),el('div','',L('Локальный режим включён. Облако не настроено. Настройки и данные остаются в этом браузере.','Local mode is active. Cloud is not configured. Settings and data stay in this browser.')),action('Recovery Center','Recovery Center',()=>go('@recovery')));p.append(local);
  renderSettings(p);
 }
 function refresh(){apply();const state=win.get('@atlas-home');state?.atlasHomeRefresh?.()}
 function init(){apply();for(const id of ['atlas-home-button','dock-atlas']){const b=document.getElementById(id);if(b){b.onclick=()=>go('@atlas-home');b.setAttribute('aria-label',L('Открыть ATLAS Home','Open ATLAS Home'));b.title=L('Открыть ATLAS Home','Open ATLAS Home')}}
  window.addEventListener('storage',e=>{if(e.key===KEY)refresh()});window.addEventListener('online',refresh);window.addEventListener('offline',refresh)
 }
 function onBoot(){if(read().welcome&&workspacesReady&&!location.hash&&!win.has('@atlas-home'))go('@atlas-home')}
 return Object.freeze({validate,render,renderSettings,init,onBoot,refresh});
})();
