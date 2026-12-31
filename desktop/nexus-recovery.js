'use strict';
// Dedicated, explicitly selected local recovery points; browser files only.
const NexusRecovery=(()=>{
 const dbName='mil1n-nexus-recovery-v1',storeName='checkpoints',autoKey='nexus-recovery-daily';
 const L=(ru,en)=>uiLanguage==='en'?en:ru;
 const groupList=[
  {id:'workspace',ru:'Рабочие пространства и оформление',en:'Workspaces & appearance',keys:['mil1n-desktop:spaces-v1','mil1n-desktop:appearance-v1','mil1n-desktop:app-scale-v1','mil1n-desktop:atlas-shell-v1','mil1n-desktop:atlas-workspace-v1']},
  {id:'projects',ru:'Проекты ATLAS',en:'ATLAS projects',keys:['mil1n-desktop:atlas-projects-v1']},
  {id:'widgets',ru:'Виджеты и быстрые заметки',en:'Widgets and quick notes',keys:['mil1n-desktop:nexus-widgets-v1']},
  {id:'documents',ru:'Документы и презентации',en:'Documents & slides',keys:['mil1n-documents-v1','mil1n-slides-v1']},
  {id:'builder',ru:'Проекты App Builder',en:'App Builder projects',keys:['mil1n-builder-v1']},
  {id:'studio',ru:'Черновики MIL1N Studio',en:'MIL1N Studio drafts',keys:['mil1n-desktop:studio-v1']},
  {id:'tasks',ru:'Задачи To-Do',en:'To-Do tasks',keys:['todo.v4.local']},
  {id:'planner',ru:'События Planner (без разрешений источников)',en:'Planner events (without source permissions)',keys:['mil1n-planner-v1']},
  {id:'game',ru:'Прогресс «Угадай число»',en:'Guess the Number progress',keys:['guess-number-profile-v2']}
 ];
 const label=g=>L(g.ru,g.en);
 const keyLabel=k=>label(groupList.find(g=>g.keys.includes(k))||{ru:k,en:k})+' · '+k.replace(/^mil1n-desktop:/,'');
 const uid=()=>crypto.randomUUID();
 const btn=(text,fn,primary=false)=>{const e=rawNode('button',primary?'btn-primary':'btn-secondary',text);e.type='button';e.addEventListener('click',fn);return e};
 const msg=e=>({
  'invalid-snapshot':L('Неверный формат точки восстановления.','Invalid recovery point format.'),
  'unknown-data':L('Обнаружен неподдерживаемый тип данных.','Unsupported data type.'),
  'invalid-office-data':L('Неверные данные офисного приложения.','Invalid office app data.'),
  'invalid-builder-data':L('Неверные данные конструктора.','Invalid builder data.'),
  'empty-selection':L('Выбери хотя бы один набор данных.','Select at least one data set.'),
  'stale-data':L('Данные изменились во время операции. Ничего не применено; повтори после закрытия других окон.','Data changed during the operation. Retry with other windows closed.'),
  'rollback-needed':L('Не всё удалось откатить автоматически. Используй сохранённую точку «До восстановления».','Automatic rollback incomplete. Use the saved Before restore point.'),
  'recovery-capacity':L('Хранилище точек заполнено. Скачай нужные копии и удали ненужную точку вручную.','Recovery storage is full. Export needed points and manually remove an old point.'),
  'snapshot-too-large':L('Точка превышает лимит 12 МиБ. Выбери меньше разделов.','Point exceeds 12 MiB. Select fewer groups.')
 })[e?.message]||L('Операция не выполнена: ','Operation failed: ')+(e?.message||'error');
 const core=()=>import('/desktop/nexus-recovery-core.mjs');
 async function validators(){
  const {validateOffice}=await core(),m=new Map();
  for(const group of groupList)for(const key of group.keys)m.set(key,async value=>{if(key==='mil1n-desktop:atlas-shell-v1')return AtlasShell.validate(value);if(key==='mil1n-desktop:atlas-projects-v1'){const {normalize}=await import('/desktop/atlas-projects-core.mjs');return normalize(value)}if(key==='mil1n-desktop:atlas-workspace-v1'){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>30)throw Error('invalid-layout');const out={};for(const [id,prefs] of Object.entries(value)){if(!/^(personal|study|dev|gaming|custom-[a-z0-9-]+)$/.test(id))throw Error('invalid-layout');const normalized=AtlasWorkspace.normalizedSpace(prefs);if(JSON.stringify(normalized)!==JSON.stringify(prefs))throw Error('invalid-layout');out[id]=normalized}return out}if(key==='mil1n-desktop:nexus-widgets-v1'){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>30)throw Error('invalid-widgets');const out={};for(const [space,prefs] of Object.entries(value)){if(!/^(personal|study|dev|gaming|custom-[a-z0-9-]+)$/.test(space)||!prefs||typeof prefs!=='object'||!Array.isArray(prefs.rows)||![7,8].includes(prefs.rows.length)||typeof prefs.legacy!=='boolean'||typeof prefs.note!=='string'||prefs.note.length>2000)throw Error('invalid-widgets');const n=NexusWidgets.normalize(prefs);if(JSON.stringify(n.rows.slice(0,prefs.rows.length))!==JSON.stringify(prefs.rows)||(prefs.rows.length===7&&prefs.rows.some(row=>row.id==='market')))throw Error('invalid-widgets');out[space]=n}return out}if(key==='mil1n-planner-v1'){const {normalize}=await import('/apps/planner/model.mjs');const validated=normalize(value);return {...validated,sources:{todo:false,habits:false}}}return key==='mil1n-documents-v1'||key==='mil1n-slides-v1'||key==='mil1n-builder-v1'?validateOffice(key,value):validateBackup(key,value)});
  return m;
 }
 function db(){return new Promise((res,rej)=>{const request=indexedDB.open(dbName,1);request.onupgradeneeded=()=>request.result.createObjectStore(storeName,{keyPath:'id'});request.onerror=()=>rej(request.error);request.onblocked=()=>rej(Error('database blocked'));request.onsuccess=()=>{const d=request.result;d.onversionchange=()=>d.close();res(d)}})}
 async function transact(mode,fn){
  const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(storeName,mode);let value,error;const st=tx.objectStore(storeName),read=st.getAll();tx.oncomplete=()=>{d.close();res(value)};tx.onabort=()=>{d.close();rej(error||tx.error||Error('transaction aborted'))};tx.onerror=()=>{error=error||tx.error};read.onsuccess=()=>{try{value=fn(read.result||[],st)}catch(e){error=e;tx.abort()}}})
 }
 const list=()=>transact('readonly',a=>a.sort((x,y)=>y.at-x.at));
 async function save(s){const c=await core(),v=await validators(),valid=await c.validateSnapshot(s,v);return transact('readwrite',(a,st)=>{c.validateCapacity(a,valid);st.add(valid);return valid})}
 const remove=id=>transact('readwrite',(a,st)=>{if(!a.some(x=>x.id===id))throw Error('missing');st.delete(id)});
 const otherWindows=()=>[...runtimeSpaces.values()].flatMap(m=>[...m.values()]).filter(w=>w.p.repo!=='@recovery');
 async function take(keys,labelText,includeAbsent=false){saveWorkspace();const c=await core();return c.capture(keys,await validators(),localStorage,{label:labelText,id:uid(),includeAbsent})}
 async function autoCheckpoint(){
  const pref=storage.read(autoKey,{enabled:false,last:''});
  if(!pref.enabled||pref.last===dayKey()||!workspacesReady)return;
  try{const snap=await take(groupList[0].keys,L('Автоснимок рабочего стола','Automatic desktop point'));await save(snap);storage.write(autoKey,{enabled:true,last:dayKey()})}catch{/* do not destroy previous points or interrupt boot */}
 }
 async function render(state){
  const p=state.panel;panelHeading(p,L('Recovery Center','Recovery Center'),L('Локальные точки восстановления. Снимки содержат только явно выбранные сохранённые данные.','Local recovery points. Snapshots contain only explicitly selected saved data.'));
  const head=rawNode('div','nexus-recovery-hero');head.append(rawNode('span','eyebrow','NEXUS / LOCAL SAFETY'),rawNode('h3','',L('Сохрани состояние. Вернись к нему.','Save a state. Return to it.')),rawNode('p','muted',L('До 8 точек · 12 МиБ на точку · 36 МиБ всего. Не включаются Vault, пароли, ключи, сторонние аккаунты и содержимое Drive: история файлов доступна в самом Drive. Экспорт JSON не зашифрован.','Up to 8 points · 12 MiB each · 36 MiB total. Vault, passwords, keys, third-party accounts and Drive contents are excluded: file history is in Drive itself. Exported JSON is not encrypted.')));p.append(head);
  const c=block(p,L('Новая точка','New recovery point'),L('Сначала сохрани изменения в приложениях. Копии содержат только выбранные локальные данные.','Save your changes in apps first. Copies contain only selected local data.'));
  const options=rawNode('div','nexus-recovery-options'),checks=[];
  for(const g of groupList){const wrap=rawNode('label','nexus-recovery-option'),ck=document.createElement('input');ck.type='checkbox';ck.checked=g.id==='workspace';checks.push([g,ck]);wrap.append(ck,rawNode('span','',label(g)));options.append(wrap)}
  const name=document.createElement('input');name.id='nexus-recovery-name';name.maxLength=80;name.placeholder=L('Название точки (необязательно)','Point name (optional)');name.className='plus-search';name.setAttribute('aria-label',name.placeholder);
  const status=rawNode('p','muted','');status.id='nexus-recovery-status';status.setAttribute('role','status');
  const setStatus=(s,error=false)=>{status.textContent=s;status.className=error?'error':'muted'};
  let busy=false;
  const create=btn(L('＋ Создать точку','＋ Create point'),async()=>{if(busy)return;busy=true;create.disabled=true;try{const keys=checks.flatMap(([g,ck])=>ck.checked?g.keys:[]);if(!keys.length)throw Error('empty-selection');const snap=await take(keys,name.value.trim()||L('Точка восстановления','Recovery point'));await save(snap);name.value='';setStatus(L('Точка сохранена локально.','Point saved locally.'));await refresh()}catch(e){setStatus(msg(e),true)}finally{busy=false;create.disabled=false}},true);
  c.append(options,name,create,status);
  const pref=storage.read(autoKey,{enabled:false,last:''}),toggle=rawNode('label','plus-toggle'),auto=document.createElement('input');auto.type='checkbox';auto.checked=pref.enabled===true;
  toggle.append(auto,rawNode('span','',L('При первом открытии ОС за день сохранять только рабочий стол (если есть место)','Save desktop layout at first OS launch each day (if space is available)')));auto.onchange=()=>{storage.write(autoKey,{enabled:auto.checked,last:pref.last||''});if(auto.checked)autoCheckpoint().then(refresh)};c.append(toggle);
  const history=block(p,L('Точки и импорт','Recovery points and import'),L('Импорт проверяет формат и сохраняет отдельную точку; данные приложений не изменяются до явного восстановления.','Import validates the format and saves a separate point; app data is not changed until explicit restoration.'));
  const file=document.createElement('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label',L('Импорт точки восстановления','Import recovery point'));file.id='nexus-recovery-import';const rows=rawNode('div','nexus-recovery-list');history.append(file,rows);
  file.onchange=async()=>{try{const f=file.files[0];if(!f)return;const m=await core();if(f.size>m.MAX_BYTES)throw Error('snapshot-too-large');const candidate=await m.validateSnapshot(JSON.parse(await f.text()),await validators());if(!confirm(L('Сохранить проверенную копию отдельной точкой? Данные приложений не изменятся.','Save the validated copy as a separate point? Application data will not change.')))return;candidate.id=uid();await save(candidate);setStatus(L('Импортировано без замены данных.','Imported without replacing data.'));await refresh()}catch(e){setStatus(msg(e),true)}finally{file.value=''}};
  const restore=block(p,L('Восстановление','Restore'),L('Выбери точку и наборы данных. Перед заменой автоматически сохраняется отдельная точка «До восстановления». Закрой остальные окна и вкладки MIL1N.','Select a point and data sets. Before replacement, a separate Before restore point is saved automatically. Close other MIL1N windows and tabs.'));
  const detail=rawNode('div','nexus-recovery-detail');detail.id='nexus-recovery-detail';restore.append(detail);
  let picked=null;
  function showPoint(s){
   picked=s;detail.replaceChildren(rawNode('h4','',s.label),rawNode('p','muted',new Date(s.at).toLocaleString(locale)));
   const selected=[];for(const entry of s.entries){const line=rawNode('label','nexus-recovery-option'),ck=document.createElement('input');ck.type='checkbox';ck.checked=false;selected.push([entry,ck]);line.append(ck,rawNode('span','',keyLabel(entry.key)+(entry.present?'':L(' · удалить отсутствующий ранее набор',' · restore previously absent data'))));detail.append(line)}
   const note=rawNode('p','muted',L('Отметь только нужные наборы. Другие данные останутся неизменными.','Select only the needed sets. Other data will remain unchanged.'));
   const apply=btn(L('Восстановить выбранное','Restore selected'),async()=>{
    if(busy||picked?.id!==s.id)return;
    const keys=selected.filter(([_,ck])=>ck.checked).map(([entry])=>entry.key);
    if(!keys.length){note.textContent=msg(Error('empty-selection'));return}
    const remaining=otherWindows();if(remaining.length){note.textContent=L('Сначала закрой остальные окна ОС: ','Close other OS windows first: ')+remaining.map(x=>x.p.title).join(', ');return}
    if(!confirm(L('Закрой остальные вкладки MIL1N и убедись, что изменения сохранены. Заменить выбранные наборы данных, создать точку «До восстановления» и перезагрузить рабочий стол?','Close other MIL1N tabs and ensure changes are saved. Replace the selected data sets, create a Before restore point and reload the desktop?')))return;
    busy=true;apply.disabled=true;
    try{const m=await core();saveWorkspace();await m.restoreSnapshot(s,keys,await validators(),localStorage,save,{label:L('До восстановления','Before restore'),id:uid()});workspacesReady=false;location.reload()}
    catch(e){setStatus(msg(e),true);await refresh();busy=false;apply.disabled=false}
   },true);
   detail.append(note,apply);
  }
  async function refresh(){
   try{const m=await core(),all=await list();rows.replaceChildren();if(!all.length)rows.append(rawNode('p','muted',L('Пока нет точек. Создай первую перед крупными изменениями.','No points yet. Create one before major changes.')));
    for(const s of all){const row=rawNode('article','nexus-recovery-row'),meta=rawNode('div','');meta.append(rawNode('b','',s.label),rawNode('small','muted',new Date(s.at).toLocaleString(locale)+' · '+s.entries.length+' · '+Math.ceil(m.snapshotBytes(s)/1024)+' KiB'));const actions=rawNode('div','plus-actions');
     actions.append(btn(L('Выбрать','Select'),()=>showPoint(s),true),btn(L('Скачать','Export'),()=>downloadLocal(JSON.stringify(s,null,2),'mil1n-recovery-'+s.id+'.json','application/json')),btn(L('Удалить точку','Delete point'),async()=>{if(!confirm(L('Удалить только эту точку восстановления? Сами данные приложений останутся.','Delete only this recovery point? App data will remain.')))return;try{await remove(s.id);if(picked?.id===s.id){picked=null;detail.replaceChildren()}await refresh()}catch(e){setStatus(msg(e),true)}}));
     row.append(meta,actions);rows.append(row)}
    rows.append(rawNode('p','muted',L('Использовано ','Used ')+all.length+'/'+m.MAX_COUNT+' · '+Math.round(all.reduce((n,x)=>n+m.snapshotBytes(x),0)/1024)+' KiB'));
   }catch(e){setStatus(msg(e),true)}
  }
  await refresh();
 }
 return Object.freeze({render,autoCheckpoint});
})();
