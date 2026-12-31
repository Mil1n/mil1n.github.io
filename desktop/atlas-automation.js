'use strict';
// This is a local shell feature, not a programmable agent or background service.
window.AtlasAutomation=(()=>{
 let model,api,db,previous=null,ticking=false,ready=false,panels=new Set(),initError=false;
 const t=(ru,en)=>api?.translate?.(ru,en)??ru;
 const el=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a};
 const btn=(text,action,cls='btn-secondary')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',action);return b};
 const uid=()=>crypto.randomUUID?.()??'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const canSchedule=()=>typeof navigator.locks?.request==='function';
 const visible=()=>api?.isReady?.()===true&&document.visibilityState==='visible'&&document.hasFocus();
 const apps=()=>api.apps().filter(a=>Object.hasOwn(model.TARGETS,a.repo)&&a.slug===model.TARGETS[a.repo]&&!a.system);
 const spaces=()=>api.workspaces().filter(s=>s&&typeof s.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s.id)&&typeof s.name==='string');
 async function lock(fn){
  if(canSchedule())return navigator.locks.request('mil1n:atlas-automation-v1',fn);
  return fn();
 }
 const describe=a=>a.type==='open'?t('Открыть: ','Open: ')+(apps().find(x=>x.repo===a.target)?.title??a.target):a.type==='focus'?t('Пространство: ','Workspace: ')+(spaces().find(s=>s.id===a.target)?.name??a.target):t('Локальное напоминание: ','Local reminder: ')+a.text;
 const errors={stale:['Данные изменились. Обнови сценарий и повтори.','Data changed. Refresh the rule and try again.'],paused:['Все сценарии остановлены.','All scenarios are paused.'],missed:['Время слота прошло.','The slot has passed.'],damaged:['Хранилище повреждено. Изменения заблокированы; исходные данные сохранены.','Storage is damaged. Changes blocked; the original data is preserved.'],invalid:['Проверь поля и допустимые действия.','Check fields and allowed actions.'],unavailable:['Приложение или пространство недоступно.','App or workspace unavailable.']};
 const message=e=>t(...(errors[e?.message]??['Не удалось выполнить операцию.','Could not complete the operation.']));
 function refreshPanels(){for(const p of panels){if(!p.isConnected)panels.delete(p);else p.atlasRefresh?.()}}
 async function run(ruleId,ruleRev,source,slotKey=null){
  return lock(()=>{
   if(api.isReady?.()!==true)throw Error('unavailable');
   if(source==='scheduled'&&(!canSchedule()||!visible()||model.slotFor(new Date())!==slotKey))throw Error('missed');
   const now=Date.now(),state=db.read(),rule=state.rules.find(r=>r.id===ruleId);
   if(!rule||rule.rev!==ruleRev)throw Error('stale');
   if(!rule.actions.every(a=>model.available(a,apps(),spaces())))throw Error('unavailable');
   const jobId=uid();const claimed=db.change(state.rev,s=>model.claim(s,ruleId,ruleRev,{source,slotKey,now,jobId})).result;
   let count=0;
   for(let i=0;i<claimed.rule.actions.length;i++){
    const a=claimed.rule.actions[i];
    if(source==='scheduled'&&!visible())break;
    try{
     if(!model.available(a,apps(),spaces()))break;
     const ok=a.type==='open'?api.openApp(a.target):a.type==='focus'?api.focusSpace(a.target):api.notify('atlas:'+jobId+':'+i,claimed.rule.name,a.text);
     if(ok!==true)break;count++;
    }catch{break}
   }
   const final=db.read();db.change(final.rev,s=>model.complete(s,jobId,count));
   return count===claimed.rule.actions.length?'complete':'partial'
  });
 }
 async function tick(){
  if(!ready||!canSchedule()||ticking){previous=null;return}
  const now=Date.now(),isVisible=visible(),slotKey=model.observedSlot(previous,now,isVisible);
  previous=isVisible?now:null;if(!slotKey)return;
  ticking=true;
  try{
   const state=db.read();if(state.paused)return;
   for(const rule of state.rules.filter(r=>model.due(r,new Date(now),slotKey))){
    try{await run(rule.id,rule.rev,'scheduled',slotKey)}catch{}
   }
   refreshPanels();
  }catch{}finally{ticking=false}
 }
 function init(options){
  if(api)return;api=options;
  // No network access or remote schedule. The module is a bundled local asset.
  import('/desktop/atlas-automation-model.mjs').then(m=>{model=m;db=m.store(localStorage);ready=true;
   document.addEventListener('visibilitychange',()=>{previous=null});
   window.addEventListener('blur',()=>{previous=null});window.addEventListener('focus',()=>{previous=null});
   window.addEventListener('storage',e=>{if(e.key===m.KEY||e.key===null)refreshPanels()});
   setInterval(tick,4000);refreshPanels()
  }).catch(()=>{initError=true;refreshPanels()});
 }
 function render(state){
  const panel=state.panel;panels.add(panel);
  function paint(){
   panel.replaceChildren(el('h2','panel-title','Automation Studio'),el('p','panel-sub',t('Визуальные локальные сценарии: приложения, пространства и напоминания.','Visual local scenarios: apps, workspaces and reminders.')));
   if(!ready){panel.append(el('p','atlas-auto-status',initError?t('Модуль недоступен.','Module unavailable.'):t('Загрузка…','Loading…')));return}
   let snapshot;try{snapshot=db.read()}catch(e){panel.append(el('p','atlas-auto-error',message(e)));return}
   const status=el('p','atlas-auto-status');status.setAttribute('role','status');
   const banner=el('section','atlas-auto-banner');banner.append(el('b','',snapshot.paused?t('ВСЕ СЦЕНАРИИ НА ПАУЗЕ','ALL SCENARIOS PAUSED'):canSchedule()?t('ЛОКАЛЬНЫЙ ПЛАНИРОВЩИК','LOCAL SCHEDULER'):t('ТОЛЬКО РУЧНОЙ ЗАПУСК','MANUAL RUNS ONLY')),el('p','',t('Расписание выполняется только при открытой и активной ОС. Пропущенные запуски не догоняются. Сеть и внешние команды не используются.','Schedules run only while the OS is open and focused. Missed runs are not replayed. No network or external commands.')));
   if(!canSchedule())banner.append(el('p','atlas-auto-error',t('Этот браузер не поддерживает безопасную блокировку вкладок. Расписание отключено.','This browser lacks safe cross-tab locking. Schedules are disabled.')));
   const global=el('div','atlas-auto-actions');
   const pause=btn(snapshot.paused?t('Возобновить сценарии','Resume scenarios'):t('Пауза всех сценариев','Pause all scenarios'),async()=>{
    if(snapshot.paused&&!confirm(t('Возобновить будущие слоты ранее включённых расписаний?','Resume future slots of previously enabled schedules?')))return;
    try{await lock(()=>db.change(snapshot.rev,s=>{s.paused=!s.paused}));previous=null;paint()}catch(e){status.textContent=message(e)}
   });global.append(pause,btn(t('Обновить','Refresh'),paint));banner.append(global);panel.append(banner,status);
   const layout=el('div','atlas-auto-grid'),list=el('section','panel-card atlas-auto-list'),editor=el('section','panel-card atlas-auto-editor');
   list.append(el('h3','',t('Мои сценарии','My scenarios')),btn(t('＋ Создать сценарий','＋ New scenario'),()=>edit(null),'btn-primary'));
   editor.append(el('h3','',t('Конструктор сценария','Scenario builder')),el('p','muted',t('Выбери сценарий слева или создай новый.','Choose a rule on the left or create one.')));
   function edit(rule){
    editor.replaceChildren(el('h3','',rule?t('Редактировать сценарий','Edit scenario'):t('Новый сценарий','New scenario')));
    const name=el('input');name.maxLength=model.LIMITS.name;name.value=rule?.name??'';name.placeholder=t('Например: Утренний фокус','e.g. Morning focus');name.setAttribute('aria-label',t('Название сценария','Scenario name'));
    const draft=rule?rule.actions.map(a=>({...a})):[{type:'open',target:apps()[0]?.repo??'Calculator'}];
    const actionRows=el('div','atlas-auto-steps');const rowActions=el('div','atlas-auto-actions');
    const hint=el('p','muted',t('Только разрешённые локальные приложения. Напоминание — обычный текст, не вводи пароли или секреты.','Only allowed local apps. Reminders are plain text; do not enter passwords or secrets.'));
    function select(options,value,label){const s=el('select');s.setAttribute('aria-label',label);for(const [v,title] of options){const o=el('option','',title);o.value=v;s.append(o)}if(options.some(x=>x[0]===value))s.value=value;return s}
    function draw(){
     actionRows.replaceChildren(...draft.map((a,i)=>{
      const row=el('div','atlas-auto-step');const n=el('span','atlas-auto-number',String(i+1));
      const kind=select([['open',t('Открыть приложение','Open app')],['focus',t('Перейти в пространство','Focus workspace')],['remind',t('Напоминание','Reminder')]],a.type,t('Действие ','Action ')+(i+1));
      kind.onchange=()=>{draft[i]=kind.value==='remind'?{type:'remind',text:''}:kind.value==='focus'?{type:'focus',target:spaces()[0]?.id??''}:{type:'open',target:apps()[0]?.repo??''};draw()};
      let target;
      if(a.type==='remind'){target=el('input');target.maxLength=model.LIMITS.reminder;target.value=a.text;target.placeholder=t('Текст напоминания','Reminder text');target.setAttribute('aria-label',t('Текст напоминания','Reminder text'));target.oninput=()=>a.text=target.value}
      else{const entries=a.type==='open'?apps().map(x=>[x.repo,x.title]):spaces().map(x=>[x.id,x.name]);if(a.target&&!entries.some(x=>x[0]===a.target))entries.unshift([a.target,a.target+' ('+t('недоступно','unavailable')+')']);target=select(entries,a.target,t('Цель действия ','Action target ')+(i+1));target.onchange=()=>a.target=target.value}
      const controls=el('div','atlas-auto-actions');const up=btn('↑',()=>{[draft[i-1],draft[i]]=[draft[i],draft[i-1]];draw()}),down=btn('↓',()=>{[draft[i+1],draft[i]]=[draft[i],draft[i+1]];draw()}),remove=btn('×',()=>{draft.splice(i,1);draw()});
      up.disabled=i===0;down.disabled=i===draft.length-1;remove.disabled=draft.length===1;up.setAttribute('aria-label',t('Выше','Move up'));down.setAttribute('aria-label',t('Ниже','Move down'));remove.setAttribute('aria-label',t('Убрать действие из черновика','Remove draft action'));controls.append(up,down,remove);row.append(n,kind,target,controls);return row
     }));add.disabled=draft.length>=model.LIMITS.actions
    }
    const add=btn(t('＋ Добавить действие','＋ Add action'),()=>{draft.push({type:'remind',text:''});draw()});rowActions.append(add);
    const enabled=el('input');enabled.type='checkbox';enabled.checked=!!rule?.schedule.enabled&&canSchedule();enabled.disabled=!canSchedule();
    const scheduleLabel=el('label','atlas-auto-check');scheduleLabel.append(enabled,el('span','',t('Включить будущее расписание','Enable future schedule')));
    const clock=el('input');clock.type='time';clock.value=rule?.schedule.time??'09:00';clock.setAttribute('aria-label',t('Локальное время','Local time'));
    const weekdays=el('div','atlas-auto-week');const dayInputs=[];
    for(const [d,ru,en] of [[1,'Пн','Mon'],[2,'Вт','Tue'],[3,'Ср','Wed'],[4,'Чт','Thu'],[5,'Пт','Fri'],[6,'Сб','Sat'],[0,'Вс','Sun']]){const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=(rule?.schedule.days??[1,2,3,4,5]).includes(d);dayInputs.push([d,checkbox]);const label=el('label');label.append(checkbox,el('span','',t(ru,en)));weekdays.append(label)}
    const save=btn(t('Проверить и сохранить','Review and save'),async()=>{
     const r={id:rule?.id??uid(),name:name.value.trim(),actions:draft.map(x=>({...x})),schedule:{enabled:enabled.checked,time:clock.value,days:dayInputs.filter(x=>x[1].checked).map(x=>x[0])},lastSlot:rule?.lastSlot??null,rev:(rule?.rev??0)+1};
     if(!model.validRule(r)||!r.actions.every(a=>model.available(a,apps(),spaces()))){status.textContent=message(Error('invalid'));return}
     if(!confirm(r.name+'\n\n'+r.actions.map((a,i)=>(i+1)+'. '+describe(a)).join('\n')+'\n\n'+(r.schedule.enabled?t('Будущее расписание: ','Future schedule: ')+r.schedule.time+' · '+dayInputs.filter(x=>x[1].checked).map(x=>x[1].parentElement.innerText).join(', '):t('Только ручной запуск.','Manual runs only.'))))return;
     try{await lock(()=>db.change(snapshot.rev,s=>{if(rule){const i=s.rules.findIndex(x=>x.id===rule.id&&x.rev===rule.rev);if(i<0)throw Error('stale');s.rules[i]=r}else{if(s.rules.length>=model.LIMITS.rules)throw Error('invalid');s.rules.push(r)}}));paint()}catch(e){status.textContent=message(e)}
    },'btn-primary');
    editor.append(name,hint,actionRows,rowActions,el('h4','',t('Когда запускать','When to run')),scheduleLabel,clock,weekdays,save);draw()
   }
   for(const rule of snapshot.rules){
    const row=el('article','atlas-auto-rule');row.append(el('b','',rule.name),el('small','muted',rule.schedule.enabled?t('Расписание: ','Schedule: ')+rule.schedule.time+' · '+rule.schedule.days.map(d=>t(['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][d],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d])).join(', '):t('Только вручную','Manual only')),el('ol','atlas-auto-preview'));
    for(const a of rule.actions)row.lastChild.append(el('li','',describe(a)));
    const controls=el('div','atlas-auto-actions');
    const manual=btn(t('Проверить и запустить','Review and run'),async()=>{
     if(snapshot.paused)return;
     if(!confirm(t('Выполнить этот сценарий сейчас?','Run this scenario now?')+'\n\n'+rule.actions.map(describe).join('\n')))return;
     try{const result=await run(rule.id,rule.rev,'manual');paint();panel.querySelector('[role=status]').textContent=result==='complete'?t('Сценарий выполнен.','Scenario completed.'):t('Сценарий остановлен до завершения.','Scenario stopped before completion.')}catch(e){status.textContent=message(e)}
    });manual.disabled=snapshot.paused;
    const change=btn(t('Изменить','Edit'),()=>edit(rule));
    const pauseRule=btn(rule.schedule.enabled?t('Отключить расписание','Disable schedule'):t('Настроить расписание','Configure schedule'),async()=>{
     if(!rule.schedule.enabled){edit(rule);return}
     try{await lock(()=>db.change(snapshot.rev,s=>{const r=s.rules.find(x=>x.id===rule.id&&x.rev===rule.rev);if(!r)throw Error('stale');r.schedule.enabled=false;r.rev++}));paint()}catch(e){status.textContent=message(e)}
    });controls.append(manual,change,pauseRule);row.append(controls);list.append(row);
   }
   if(!snapshot.rules.length)list.append(el('p','muted',t('Пока нет сценариев.','No scenarios yet.')));
   layout.append(list,editor);panel.append(layout);
   const history=el('section','panel-card atlas-auto-history');history.append(el('h3','',t('История запусков','Run history')));
   const labels={complete:t('Выполнено','Complete'),partial:t('Частично','Partial'),blocked:t('Остановлено','Blocked'),running:t('Прервано / в процессе','Interrupted / in progress')};
   for(const h of snapshot.history.slice(0,20)){const entry=el('div','atlas-auto-history-row');entry.append(el('strong','',h.name),el('span','',labels[h.status]+' · '+h.completed+'/'+h.total),el('small','muted',new Date(h.at).toLocaleString(api.locale())+' · '+(h.source==='manual'?t('Вручную','Manual'):t('Расписание','Scheduled'))));history.append(entry)}
   if(!snapshot.history.length)history.append(el('p','muted',t('История появится после запуска.','History appears after a run.')));panel.append(history)
  }
  // Existing draft isn't silently overwritten by another tab or scheduler.
  panel.atlasRefresh=()=>{if(!panel.querySelector('.atlas-auto-editor input'))paint();else{const s=panel.querySelector('[role=status]');if(s)s.textContent=t('Данные могли измениться. Обнови перед сохранением.','Data may have changed. Refresh before saving.')}};
  paint()
 }
 return Object.freeze({init,render});
})();
