'use strict';
// Local Project Manager. Only explicit clicks change state, open an app or enter a workspace.
const AtlasProjects=(()=>{
 const L=(ru,en)=>uiLanguage==='en'?en:ru;
 const module=()=>import('/desktop/atlas-projects-core.mjs');
 const el=(tag,cls,text)=>rawNode(tag,cls,text);
 const action=(ru,en,cb,primary=false)=>{const b=el('button',primary?'btn-primary':'btn-secondary',L(ru,en));b.type='button';b.onclick=cb;return b};
 const caption=(parent,ru,en)=>{const label=el('span','atlas-projects-caption',L(ru,en));parent.append(label);return label};
 const field=(parent,ru,en,id,value,max=160,type='text')=>{const label=el('label','atlas-projects-field');caption(label,ru,en);const input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;if(type==='textarea')input.rows=4;input.id=id;input.value=value;if(max)input.maxLength=max;label.append(input);parent.append(label);return input};
 const select=(parent,ru,en,id,values,value)=>{const wrap=el('label','atlas-projects-field');caption(wrap,ru,en);const input=el('select','');input.id=id;for(const [v,r,e] of values){const o=el('option','',L(r,e));o.value=v;input.append(o)}input.value=value;wrap.append(input);parent.append(wrap);return input};
 const taskStates=[['todo','В планах','To do'],['doing','В работе','In progress'],['done','Готово','Done']];
 const projectStates=[['active','Активный','Active'],['paused','Пауза','Paused'],['done','Завершён','Completed']];
 const statusText=(states,value)=>{const x=states.find(x=>x[0]===value);return x?L(x[1],x[2]):value};
 const timeline={created:['Проект создан','Project created'],edited:['Проект изменён','Project edited'],'task-added':['Добавлена задача','Task added'],'task-edited':['Задача изменена','Task edited'],'task-removed':['Задача удалена','Task removed'],linked:['Файл связан','File linked'],unlinked:['Связь удалена','Reference removed'],'apps-changed':['Набор приложений изменён','App preferences changed'],'workspace-linked':['Пространство связано','Workspace linked']};
 const currentDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 function download(data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=el('a','');a.href=url;a.download='mil1n-projects.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 async function render(state){
  const p=state.panel,token=Symbol();state.atlasProjectsToken=token;
  panelHeading(p,L('Project Manager','Project Manager'),L('Локальные проекты, задачи и связи с твоим рабочим пространством.','Local projects, tasks and links to your workspace.'));
  const model=await module();if(state.atlasProjectsToken!==token||!p.isConnected)return;
  let raw=null,data=model.empty(),blocked=false;
  try{raw=localStorage.getItem(model.KEY);if(raw!==null)data=model.normalize(JSON.parse(raw))}catch{blocked=true}
  let selected=state.atlasProjectId||data.projects[0]?.id||null,tab=state.atlasProjectTab||'overview',editingTask=null;
  const root=el('section','atlas-projects');p.append(root);const hero=el('div','atlas-projects-hero');hero.append(el('span','eyebrow','ATLAS / LOCAL PROJECTS'),el('h3','',L('От идеи до результата.','From idea to delivery.')),el('p','muted',L('Файлы остаются в Drive PRO. Приложения запускаются только по твоей команде.','Files stay in Drive PRO. Apps launch only on your command.')));root.append(hero);
  const notice=el('p','atlas-projects-status',blocked?L('Хранилище недоступно или повреждено. Исходные данные не изменены.','Storage is unavailable or damaged. Original data is preserved.'):'');notice.id='atlas-project-status';notice.setAttribute('role','status');root.append(notice);
  const report=(ru,en,error=false)=>{notice.textContent=L(ru,en);notice.classList.toggle('error',error)};
  const stale=()=>{if(blocked){report('Хранилище повреждено. Данные не изменены.','Storage damaged. Data unchanged.',true);return true}try{if(localStorage.getItem(model.KEY)!==raw){report('Данные изменились в другой вкладке или окне. Обнови Project Manager.','Data changed in another tab or window. Refresh Project Manager.',true);return true}}catch{report('Хранилище недоступно.','Storage unavailable.',true);return true}return false};
  function save(next){if(stale())return false;try{const n=model.normalize(next),r=JSON.stringify(n);localStorage.setItem(model.KEY,r);data=n;raw=r;report('Сохранено локально.','Saved locally.');return true}catch{report('Не удалось сохранить: проверь поля, уникальность названия и лимиты. Данные не изменены.','Could not save: check fields, unique name and limits. Data unchanged.',true);return false}}
  const project=()=>data.projects.find(x=>x.id===selected);
  function mutate(patch,kind,label){const projectNow=project();if(!projectNow)return false;try{const next=model.withActivity(projectNow,patch,kind,label);if(save({...data,projects:data.projects.map(p=>p.id===next.id?next:p)})){paint();return true}}catch{report('Неверные данные или превышен лимит.','Invalid data or limit reached.',true)}return false}
  const split=el('div','atlas-projects-split'),side=el('aside','atlas-projects-side'),detail=el('article','atlas-projects-detail');split.append(side,detail);root.append(split);
  const transfer=el('div','atlas-projects-transfer');const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.id='atlas-project-import';input.hidden=true;
  transfer.append(el('small','muted',L('До 30 проектов · JSON включает только метаданные связей, без содержимого файлов. Если импорт архива Drive создал новые ID, свяжи файлы заново.','Up to 30 projects · JSON contains link metadata only, not file contents. Relink files if a Drive archive import assigned new IDs.')), action('↓ JSON','↓ JSON',()=>download(model.backup(data))),action('↑ Импорт','↑ Import',()=>input.click()), action('↻ Обновить','↻ Refresh',()=>render(state)),input);root.append(transfer);
  input.onchange=async()=>{const file=input.files[0];input.value='';if(!file)return;try{if(file.size>model.MAX_BYTES)throw Error();const candidate=JSON.parse(await file.text());if(state.atlasProjectsToken!==token)return;if(save(model.merge(data,candidate))){selected=selected||data.projects[0]?.id;paint();report('JSON объединён, существующие проекты сохранены.','JSON merged, existing projects preserved.')}}catch{report('Импорт отклонён: неверная схема, конфликт или превышен лимит. Данные не изменены.','Import rejected: invalid schema, conflict or limit. Data unchanged.',true)}};
  let revision=0;
  function paint(){
   const generation=++revision;state.atlasProjectId=selected;state.atlasProjectTab=tab;
   side.replaceChildren(el('h3','',L('Мои проекты','My projects')));
   const create=el('form','atlas-projects-create'),name=field(create,'Название (до 24 символов)','Name (up to 24 characters)','atlas-project-new','',24);name.required=true;
   const add=el('button','btn-primary',L('＋ Создать','＋ Create'));add.type='submit';create.append(add);create.onsubmit=e=>{e.preventDefault();try{const p=model.createProject(name.value.trim());if(save({...data,projects:[...data.projects,p]})){selected=p.id;tab='overview';paint()}}catch{report('Введи непустое уникальное название.','Enter a nonempty unique name.',true)}};side.append(create);
   for(const p of data.projects){const x=action(p.name,p.name,()=>{selected=p.id;tab='overview';editingTask=null;paint()});x.className='atlas-project-card'+(p.id===selected?' selected':'');x.dataset.projectId=p.id;const m=model.summarize(p,currentDate());x.append(el('small','muted',statusText(projectStates,p.status)+' · '+m.done+'/'+m.tasks));side.append(x)}
   const p=project();detail.replaceChildren();if(!p){detail.append(el('p','atlas-project-empty',L('Создай первый проект.','Create your first project.')));return}
   const head=el('div','atlas-projects-head');head.append(el('h3','',p.name),el('span','atlas-project-badge',statusText(projectStates,p.status)));detail.append(head);
   const m=model.summarize(p,currentDate()),stats=el('div','atlas-projects-metrics');for(const [value,ru,en] of [[m.done+'/'+m.tasks,'Задачи','Tasks'],[m.overdue,'Просрочено','Overdue'],[m.files,'Файлы','Files']]){const card=el('div','');card.append(el('strong','',String(value)),el('small','muted',L(ru,en)));stats.append(card)}detail.append(stats);
   const tabs=el('nav','atlas-projects-tabs');for(const [key,ru,en] of [['overview','Обзор','Overview'],['tasks','Задачи','Tasks'],['files','Файлы','Files'],['apps','Приложения','Apps'],['activity','История','Activity']]){const b=action(ru,en,()=>{tab=key;editingTask=null;paint()},tab===key);b.dataset.atlasTab=key;b.setAttribute('aria-pressed',String(tab===key));tabs.append(b)}detail.append(tabs);
   const body=el('div','atlas-projects-content');detail.append(body);
   if(tab==='overview'){
    const form=el('form','atlas-projects-form'),name=field(form,'Название','Name','atlas-project-name',p.name,24),status=select(form,'Статус','Status','atlas-project-state',projectStates,p.status),deadline=field(form,'Срок','Deadline','atlas-project-deadline',p.deadline,0,'date'),notes=field(form,'Заметки','Notes','atlas-project-notes',p.notes,8000,'textarea');name.required=true;
    const saveButton=el('button','btn-primary',L('Сохранить','Save'));saveButton.type='submit';form.append(saveButton);form.onsubmit=e=>{e.preventDefault();mutate({name:name.value.trim(),status:status.value,deadline:deadline.value,notes:notes.value},'edited',name.value.trim())};body.append(form);
    const space=workspaceList.find(w=>w.id===p.workspaceId)||workspaceList.find(w=>w.name.toLowerCase()===p.name.toLowerCase());
    const spaceRow=el('div','atlas-projects-box');spaceRow.append(el('h4','',L('Рабочее пространство','Workspace')),el('p','muted',space?L('Связано: ','Linked: ')+space.name:L('Будет создано только по нажатию. Настройки приложений станут ярлыками. Рабочий набор запускается только после подтверждения.','Created only on click. App preferences become shortcuts. The work set launches only after confirmation.')));
    const enterSpace=()=>{if(stale())return null;try{
      const latest=project();let target=workspaceList.find(w=>w.id===latest.workspaceId)||workspaceList.find(w=>w.name.toLowerCase()===latest.name.toLowerCase());
      if(!target){if(workspaceList.length>=10)throw Error(L('Лимит рабочих пространств.','Workspace limit reached.'));const ids=latest.apps.filter(id=>map.get(id)?.slug);target=normalizeWorkspace({id:'custom-'+crypto.randomUUID().slice(0,12),name:latest.name,wallpaper:'violet',shortcuts:ids,pins:ids.slice(0,6),sessions:[]});const next=model.withActivity(latest,{workspaceId:target.id},'workspace-linked',target.name);if(!save({...data,projects:data.projects.map(p=>p.id===next.id?next:p)}))return null;workspaceList.push(target)}
      else if(latest.workspaceId!==target.id){const next=model.withActivity(latest,{workspaceId:target.id},'workspace-linked',target.name);if(!save({...data,projects:data.projects.map(p=>p.id===next.id?next:p)}))return null}
      switchSpace(target.id);paint();return currentSpaceId===target.id?target:null
    }catch(e){report(e.message,e.message,true);return null}};
    const openSpace=action('Открыть пространство ↗','Open workspace ↗',()=>enterSpace(),true);
    const openSet=action('Запустить рабочий набор','Launch work set',()=>{
      if(stale())return;const latest=project(),chosen=latest.apps.map(id=>map.get(id)).filter(a=>a?.slug);
      if(!chosen.length){report('Сначала сохрани приложения проекта.','Save project apps first.',true);return}
      if(!confirm(L('Открыть пространство и следующие приложения? Уже открытые в других пространствах окна останутся на месте. Лимиты окон сохраняются. ','Open the workspace and these applications? Windows in other spaces stay where they are. Window limits still apply. ')+chosen.map(a=>a.title).join(', ')))return;
      const target=enterSpace();if(!target)return;let opened=0,skipped=0;
      for(const a of chosen){
       const elsewhere=[...runtimeSpaces.entries()].some(([id,m])=>id!==target.id&&m.has(a.repo));
       if(elsewhere){skipped++;continue}
       open(a);if(win.has(a.repo))opened++;else skipped++;
      }
      toast(L('Рабочий набор: открыто ','Work set: opened ')+opened+L(' · пропущено ',' · skipped ')+skipped);
    });
    openSet.disabled=!p.apps.some(id=>map.get(id)?.slug);
    spaceRow.append(openSpace,openSet);body.append(spaceRow);
    body.append(action('Удалить проект','Delete project',()=>{if(!confirm(L('Удалить только метаданные проекта и его задачи? Файлы, приложения и пространство останутся.','Delete only project metadata and tasks? Files, apps and workspace remain.')))return;if(save({...data,projects:data.projects.filter(x=>x.id!==p.id)})){selected=data.projects[0]?.id||null;paint()}}));
   }else if(tab==='tasks'){
    const form=el('form','atlas-projects-form'),current=p.tasks.find(t=>t.id===editingTask),title=field(form,'Задача','Task','atlas-project-task-title',current?.title||'',160),status=select(form,'Статус','Status','atlas-project-task-state',taskStates,current?.status||'todo'),deadline=field(form,'Срок','Deadline','atlas-project-task-deadline',current?.deadline||'',0,'date'),notes=field(form,'Заметки задачи','Task notes','atlas-project-task-notes',current?.notes||'',1000,'textarea');title.required=true;
    const b=el('button','btn-primary',current?L('Сохранить задачу','Save task'):L('＋ Добавить задачу','＋ Add task'));b.type='submit';form.append(b);if(current)form.append(action('Отмена','Cancel',()=>{editingTask=null;paint()}));form.onsubmit=e=>{e.preventDefault();const t={id:current?.id||crypto.randomUUID(),title:title.value.trim(),status:status.value,deadline:deadline.value,notes:notes.value};if(mutate({tasks:current?p.tasks.map(x=>x.id===t.id?t:x):[...p.tasks,t]},current?'task-edited':'task-added',t.title)){editingTask=null;paint()}};body.append(form);
    for(const [key,ru,en] of taskStates){const column=el('section','atlas-project-task-group');column.append(el('h4','',L(ru,en)));for(const t of p.tasks.filter(x=>x.status===key)){const row=el('div','atlas-project-row');const desc=el('div','');desc.append(el('b','',t.title),el('small','muted',t.deadline||L('Без срока','No deadline')));if(t.notes)desc.append(el('p','muted',t.notes));const actions=el('div','atlas-project-actions');actions.append(action('Изменить','Edit',()=>{editingTask=t.id;paint()}));if(key!=='done')actions.append(action('✓','✓',()=>mutate({tasks:p.tasks.map(x=>x.id===t.id?{...x,status:'done'}:x)},'task-edited',t.title)));actions.append(action('×','×',()=>{if(confirm(L('Удалить эту задачу?','Delete this task?')))mutate({tasks:p.tasks.filter(x=>x.id!==t.id)},'task-removed',t.title)}));row.append(desc,actions);column.append(row)}body.append(column)}
   }else if(tab==='files'){
    body.append(el('p','muted',L('Связи хранят только ID и название. Файл не копируется и не изменяется.','References contain only ID and name. Files are not copied or changed.')));
    const area=el('div','atlas-project-file-area');area.append(el('p','muted',L('Загрузка метаданных…','Reading metadata…')));body.append(area);
    const load=async()=>{try{const rows=await window.Mil1nDriveV2.list();if(generation!==revision||state.atlasProjectsToken!==token)return;area.replaceChildren();const pick=el('select','');pick.id='atlas-project-file-picker';pick.setAttribute('aria-label',L('Выбрать файл Drive 2.0','Choose Drive 2.0 file'));const blank=el('option','',L('Выбери файл…','Choose file…'));blank.value='';pick.append(blank);
      for(const row of rows.filter(x=>!p.files.some(f=>f.id===x.id))){const o=el('option','',row.name);o.value=row.id;pick.append(o)}
      area.append(pick,action('＋ Связать файл','＋ Link file',async()=>{if(!pick.value)return;try{const latest=await window.Mil1nDriveV2.list();if(generation!==revision||stale())return;const f=latest.find(x=>x.id===pick.value);if(f)mutate({files:[...p.files,{id:f.id,name:f.name}]},'linked',f.name);else report('Файл недоступен. Обнови список.','File unavailable. Refresh the list.',true)}catch{report('Drive недоступен.','Drive unavailable.',true)}},true));
      for(const f of p.files){const live=rows.find(x=>x.id===f.id),row=el('div','atlas-project-row');const desc=el('div','');desc.append(el('b','',live?.name||f.name),el('small',live?'muted':'error',live?L('Drive 2.0 · v','Drive 2.0 · v')+live.rev:L('Недоступен или удалён','Missing or deleted')));const actions=el('div','atlas-project-actions');if(live)actions.append(action('Открыть ↗','Open ↗',async()=>{try{if(!(await window.Mil1nDriveV2.list()).some(x=>x.id===f.id)){paint();return}if(generation!==revision||state.atlasProjectsToken!==token||state.spaceId!==currentSpaceId)return;open(map.get('@drive'));const s=win.get('@drive');if(!s)return;if(s.driveMode==='v2')await s.driveOpenV2Item?.(f.id);else if(s.driveCanClose?.()!==false){s.disposeDrive?.();showDriveV2(s,()=>showDrive(s),f.id)}else report('Сохрани изменения Drive перед открытием.','Save Drive changes before opening.',true)}catch{report('Файл недоступен.','File unavailable.',true)}}));actions.append(action('Отвязать','Unlink',()=>mutate({files:p.files.filter(x=>x.id!==f.id)},'unlinked',f.name)));row.append(desc,actions);area.append(row)}
    }catch{if(generation!==revision)return;area.replaceChildren(el('p','error',L('Drive 2.0 недоступен. Существующие связи сохранены.','Drive 2.0 unavailable. Existing references preserved.')));for(const f of p.files)area.append(el('p','muted',f.name))}};load();
   }else if(tab==='apps'){
    body.append(el('p','muted',L('Избранные приложения проекта. Сохрани предпочтения; приложения запускаются по отдельности или подтверждённым рабочим набором из Обзора.','Preferred project apps. Save preferences; open apps individually or launch a confirmed work set from Overview.')));
    const list=el('div','atlas-project-apps'),checks=[];
    for(const a of apps.filter(a=>a.slug)){const row=el('label','atlas-project-app-row'),ck=el('input','');ck.type='checkbox';ck.value=a.repo;ck.checked=p.apps.includes(a.repo);checks.push(ck);row.append(ck,el('span','',T(a.title)));list.append(row)}
    body.append(list,action('Сохранить приложения','Save apps',()=>{const ids=[...checks.filter(x=>x.checked).map(x=>x.value),...p.apps.filter(x=>!map.get(x)?.slug)];mutate({apps:ids},'apps-changed',String(ids.length))},true));
    const launches=el('div','atlas-project-actions');for(const repo of p.apps){const a=map.get(repo);if(a?.slug)launches.append(action(T(a.title)+' ↗',T(a.title)+' ↗',()=>open(a)));else launches.append(el('span','muted',repo+' · '+L('Недоступно','Unavailable')))}body.append(launches);
   }else{
    for(const a of p.activity){const row=el('div','atlas-project-timeline');row.append(el('span','atlas-project-dot',''),el('div','',L(...timeline[a.kind])+(a.label?' · '+a.label:'')),el('small','muted',new Date(a.at).toLocaleString(locale)));body.append(row)}
   }
  }
  paint()
 }
 return {render};
})();
