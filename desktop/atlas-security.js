'use strict';
// Cooperative native bridge policy; NOT a browser sandbox or a PC permission manager.
const AtlasSecurity=(()=>{
 const key='mil1n-desktop:atlas-security-v1';
 const definitions=Object.freeze({
  'MIL1N-Flow':Object.freeze({cap:'launch',name:'Flow',ru:'Запуск приложений по подтверждённому плану',en:'Launch apps from a confirmed plan'}),
  'MIL1N-Command-Center':Object.freeze({cap:'launch',name:'Command Center',ru:'Запуск приложений по подтверждённой команде',en:'Launch apps from a confirmed command'}),
  'MIL1N-Documents':Object.freeze({cap:'drive',name:'Documents',ru:'Сохранение выбранной копии Markdown или PDF в Drive',en:'Save a selected Markdown or PDF copy to Drive'}),
  'MIL1N-PDF-Studio':Object.freeze({cap:'drive',name:'PDF Studio',ru:'Открытие выбранного PDF и сохранение копии через Drive',en:'Open a selected PDF and save a copy through Drive'})
 });
 const ids=Object.keys(definitions);
 const defaultPolicy=()=>Object.fromEntries(ids.map(id=>[id,true]));
 const deniedPolicy=()=>Object.fromEntries(ids.map(id=>[id,false]));
 function read(){
  try{
   const stored=localStorage.getItem(key);if(stored===null)return {policy:defaultPolicy(),available:true};
   if(stored.length>2048)throw Error();
   const v=JSON.parse(stored);
   if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).length!==2||v.version!==1||!v.policy||Array.isArray(v.policy)||typeof v.policy!=='object'||Object.keys(v.policy).length!==ids.length||!ids.every(id=>Object.hasOwn(v.policy,id)&&typeof v.policy[id]==='boolean'))throw Error();
   return {policy:v.policy,available:true}
  }catch{return {policy:deniedPolicy(),available:false}}
 }
 function allows(id,cap){
  return typeof id==='string'&&Object.hasOwn(definitions,id)&&definitions[id].cap===cap&&read().policy[id]===true;
 }
 function write(id,value){
  if(!Object.hasOwn(definitions,id)||typeof value!=='boolean')return false;
  try{
   const {policy}=read();
   localStorage.setItem(key,JSON.stringify({version:1,policy:{...policy,[id]:value}}));
   return read().available&&allows(id,definitions[id].cap)===value;
  }catch{return false}
 }
 const publicCacheNames=['mil1n-os-shell-v4.5.0-nexus','mil1n-os-shell-v4.6.0-atlas','mil1n-os-offline-v1'];
 function render(state){
  panelHeading(state.panel,E('Центр безопасности','Security Center'),E('ATLAS / Возможности приложений, состояние браузера и контроль приватности. Без облака и доступа к личным данным.','ATLAS / App capabilities, browser status and privacy controls. No cloud or access to personal data.'));
  const root=node('div','atlas-security');state.panel.append(root);
  const hero=node('div','atlas-security-hero');hero.append(node('span','eyebrow','ATLAS / LOCAL PRIVACY'),node('h3','',E('Контролируй обмен между приложениями','Control communication between apps')),node('p','',E('Эти переключатели управляют только проверяемыми запросами через штатные мосты MIL1N OS. Приложения одного origin не изолированы друг от друга; это не песочница и не системные разрешения Windows.','These switches control only validated requests through MIL1N OS native bridges. Same-origin apps are not isolated from each other; this is not a sandbox or Windows permission control.')));root.append(hero);
  const policy=block(root,E('Возможности приложений','App capabilities'),E('Отключение блокирует новые запросы и повторные проверки при подтверждении передачи файла. Включение не отменяет проверку отправителя, маршрута и подтверждение пользователем.','Disabling blocks new requests and rechecks during file handoff confirmation. Enabling does not bypass sender, route, or user confirmation checks.'));
  const rows=node('div','atlas-security-capabilities'),status=node('p','atlas-security-status');status.setAttribute('role','status');
  const controls=[];
  const update=()=>{
   const snapshot=read();
   for(const [id,input,label] of controls){input.checked=snapshot.policy[id];label.textContent=input.checked?E('Разрешено','Allowed'):E('Заблокировано','Blocked')}
   if(!snapshot.available)status.textContent=E('Политика недоступна или повреждена: все мосты заблокированы. Включите только нужные возможности вручную.','Policy unavailable or corrupted: all bridges blocked. Re-enable only the capabilities you need manually.');
  };
  for(const id of ids){
   const def=definitions[id],row=node('label','atlas-security-capability'),meta=node('span','atlas-security-capability-info'),name=node('b','',def.name),desc=node('small','',E(def.ru,def.en)),switchArea=node('span','atlas-security-switch'),input=document.createElement('input'),label=node('span','');
   input.type='checkbox';input.dataset.app=id;input.setAttribute('aria-label',def.name+': '+E(def.ru,def.en));
   meta.append(name,desc);switchArea.append(input,label);row.append(meta,switchArea);rows.append(row);controls.push([id,input,label]);
   input.onchange=()=>{const desired=input.checked,ok=write(id,desired);status.textContent=ok?E('Политика сохранена.','Policy saved.'):E('Не удалось сохранить политику.','Could not save policy.');update()};
  }
  policy.append(rows,status);update();
  const onStorage=e=>{if(e.key===key||e.key===null)update()};
  window.addEventListener('storage',onStorage);
  // No storage enumeration. Only explicit, read-only browser metadata.
  const info=block(root,E('Состояние браузера','Browser status'),E('Проверка по кнопке. Не запрашивает доступ к устройствам, не считывает файлы, секреты, историю или содержимое кэша.','On-demand checks. No device access prompts, file, secret, history or cache-content reads.'));
  const grid=node('div','atlas-security-grid');info.append(grid);
  const metrics={};
  function cell(id,name){const card=node('div','atlas-security-metric'),value=node('strong','',E('Не проверено','Not checked'));card.dataset.metric=id;card.append(node('small','',name),value);grid.append(card);metrics[id]=value;}
  cell('geolocation',E('Геолокация','Location'));cell('notifications',E('Уведомления','Notifications'));cell('camera',E('Камера','Camera'));cell('microphone',E('Микрофон','Microphone'));cell('storage',E('Квота сайта (оценка)','Site quota (estimate)'));cell('cache',E('Известные публичные кэши MIL1N','Known public MIL1N caches'));
  const check=button(E('Проверить состояние','Check status'),E('Проверить состояние','Check status'),'btn-primary');info.append(check);
  const unknown=()=>E('Недоступно','Unavailable');
  const formatBytes=n=>n>=2**30?(n/2**30).toFixed(1)+' GiB':(n/2**20).toFixed(1)+' MiB';
  let request=0;
  check.onclick=async()=>{
   const stamp=++request;check.disabled=true;
   const set=(id,value)=>{if(root.isConnected&&stamp===request)metrics[id].textContent=value};
   for(const id of Object.keys(metrics))set(id,E('Проверка…','Checking…'));
   const labels={granted:E('Разрешено','Granted'),denied:E('Запрещено','Denied'),prompt:E('Требуется запрос','Prompt required')};
   const checks=['geolocation','notifications','camera','microphone'].map(async id=>{try{const p=await navigator.permissions?.query({name:id});set(id,Object.hasOwn(labels,p?.state)?labels[p.state]:unknown())}catch{set(id,unknown())}});
   checks.push((async()=>{try{const v=await navigator.storage?.estimate?.();set('storage',Number.isFinite(v?.quota)&&Number.isFinite(v?.usage)&&v.quota>0&&v.usage>=0?formatBytes(v.usage)+' / '+formatBytes(v.quota):unknown())}catch{set('storage',unknown())}})());
   checks.push((async()=>{try{if(!window.caches?.has)throw Error();const matched=await Promise.all(publicCacheNames.map(k=>caches.has(k)));set('cache',String(matched.filter(Boolean).length))}catch{set('cache',unknown())}})());
   await Promise.all(checks);if(root.isConnected&&stamp===request)check.disabled=false;
  };
  info.append(node('p','muted',E('Квота относится только к origin сайта, не к SSD. Счётчик кэшей проверяет наличие только известных публичных оболочек, без списка содержимого. Браузер может не поддерживать отдельные запросы.','Quota refers only to the site origin, not your SSD. Cache count checks only known public shell names, not contents. Browsers may not support individual permission queries.')));
  const links=block(root,E('Инструменты приватности','Privacy tools'),E('Переходы к существующим локальным инструментам. Центр сам ничего не удаляет и не раскрывает.','Open existing local tools. This center never deletes or discloses anything.'));
  const linkRow=node('div','plus-actions');
  for(const [id,ru,en] of [['@recovery','Восстановление','Recovery'],['@drive','Drive','Drive'],['MIL1N-Vault','Хранилище Vault','Vault'],['@settings','Настройки','Settings'],['@automation','Автоматизация','Automation'],['@workspace-studio','Пространства','Workspace Studio']]){
   if(!map.has(id))continue;const b=button(E(ru,en),E(ru,en),'btn-secondary');b.onclick=()=>{if(map.has(id))open(map.get(id))};linkRow.append(b);
  }links.append(linkRow);
  state.disposeEmbedded=()=>{request++;window.removeEventListener('storage',onStorage)};
 }
 return Object.freeze({allows,render});
})();
