const MAX_PROJECTS=30, MAX_MILESTONES=20, MAX_LINKS=500;
export function cleanName(value) {
  const name=typeof value==='string'?value.trim():'';
  if(!name || name.length>80) throw Error('Введите название от 1 до 80 символов.');
  return name;
}
export function linkedTasks(ids,tasks) {
  const wanted=new Set(Array.isArray(ids)?ids:[]);
  return tasks.filter(t=>wanted.has(t.id));
}
export function taskProgress(ids,tasks) {
  const links=linkedTasks(ids,tasks), done=links.filter(t=>t.completed===true).length;
  return {total:links.length,done,percent:links.length?Math.round(done/links.length*100):0};
}
export function milestoneProgress(project) {
  const list=project.milestones;
  return {total:list.length,done:list.filter(m=>m.done===true).length};
}
function projectOf(data,id) {
  const project=data.studio.projects.find(p=>p.id===id);
  if(!project) throw Error('Проект больше не существует.');
  return project;
}
function milestoneOf(project,id) {
  const item=project.milestones.find(m=>m.id===id);
  if(!item) throw Error('Этап больше не существует.');
  return item;
}
export function createProject(data,name,id=crypto.randomUUID()) {
  if(data.studio.projects.length>=MAX_PROJECTS) throw Error('Доступно до 30 проектов.');
  data.studio.projects.push({id,name:cleanName(name),taskIds:[],milestones:[]});
}
export function renameProject(data,id,name) { projectOf(data,id).name=cleanName(name); }
export function deleteProject(data,id) {
  projectOf(data,id);
  data.studio.projects=data.studio.projects.filter(p=>p.id!==id);
}
export function createMilestone(data,projectId,title,id=crypto.randomUUID()) {
  const project=projectOf(data,projectId);
  if(project.milestones.length>=MAX_MILESTONES) throw Error('Доступно до 20 этапов в проекте.');
  project.milestones.push({id,title:cleanName(title),done:false,taskIds:[]});
}
export function changeMilestone(data,projectId,id,patch) {
  const item=milestoneOf(projectOf(data,projectId),id);
  if(Object.hasOwn(patch,'title')) item.title=cleanName(patch.title);
  if(Object.hasOwn(patch,'done')) {
    if(typeof patch.done!=='boolean') throw Error('Неизвестный статус этапа.');
    item.done=patch.done;
  }
}
export function deleteMilestone(data,projectId,id) {
  const p=projectOf(data,projectId);
  milestoneOf(p,id);
  p.milestones=p.milestones.filter(m=>m.id!==id);
}
export function linkTask(data,projectId,taskId,milestoneId=null) {
  const p=projectOf(data,projectId);
  if(!data.tasks.some(t=>t.id===taskId)) throw Error('Задача больше не существует.');
  if(milestoneId&&!p.taskIds.includes(taskId)) throw Error('Сначала добавьте задачу в проект.');
  const item=milestoneId?milestoneOf(p,milestoneId):p;
  if(item.taskIds.includes(taskId)) return;
  if(item.taskIds.length>=MAX_LINKS) throw Error('Достигнут лимит в 500 связей.');
  item.taskIds.push(taskId);
}
export function unlinkTask(data,projectId,taskId,milestoneId=null) {
  const p=projectOf(data,projectId), item=milestoneId?milestoneOf(p,milestoneId):p;
  item.taskIds=item.taskIds.filter(id=>id!==taskId);
  if(!milestoneId) for(const m of p.milestones) m.taskIds=m.taskIds.filter(id=>id!==taskId);
}

export function mountProjects(root,ctx) {
  let selected=null, destroyed=false;
  root.classList.add('tsp-root');
  const el=(tag,cls='',text='')=>{
    const node=document.createElement(tag); if(cls) node.className=cls; if(text) node.textContent=text; return node;
  };
  const button=(text,action,cls='secondary')=>{
    const b=el('button',cls,text); b.type='button'; b.addEventListener('click',action); return b;
  };
  const commit=(label,fn)=>{if(ctx.change(label,fn)) update();};
  function form(label,value,submit,action) {
    const f=el('form','tsp-form'), input=el('input'); input.type='text';input.value=value;
    input.maxLength=80;input.required=true; input.setAttribute('aria-label',label);input.placeholder=label;
    const b=el('button','primary',submit); b.type='submit';f.append(input,b);
    f.addEventListener('submit',e=>{ e.preventDefault(); if(input.value.trim()) action(input.value); });
    return f;
  }
  function status(ids,tasks) {
    const p=taskProgress(ids,tasks), box=el('div','tsp-progress');
    const caption=el('small','',p.total?('Задачи: '+p.done+' из '+p.total+' · '+p.percent+'%'):'Нет связанных задач');
    const bar=el('progress');bar.max=100;bar.value=p.percent;bar.setAttribute('aria-label',caption.textContent);
    box.append(caption,bar);return box;
  }
  function picker(candidates,action,disabled=false) {
    const f=el('form','tsp-form'),select=el('select');
    select.setAttribute('aria-label','Выберите существующую задачу');
    const placeholder=el('option','','Выберите задачу');placeholder.value='';select.append(placeholder);
    for(const t of candidates) {
      const option=el('option','',(t.completed?'✓ ':'')+t.title+(t.category?' · '+t.category:''));
      option.value=t.id;select.append(option);
    }
    const b=el('button','secondary','Связать');b.type='submit';b.disabled=disabled||!candidates.length;
    select.disabled=b.disabled; f.append(select,b);
    f.addEventListener('submit',e=>{e.preventDefault();if(select.value) action(select.value);});
    return f;
  }
  function tasksList(tasks,remove) {
    const list=el('ul','tsp-tasks');
    for(const t of tasks) {
      const row=el('li','tsp-task'),txt=el('div','tsp-task-info');
      txt.append(el('span','tsp-task-title',(t.completed?'✓ ':'○ ')+t.title));
      txt.append(el('small','',[t.category,t.deadline?'Срок: '+t.deadline:'',t.completed?'Выполнена':'В работе'].filter(Boolean).join(' · ')));
      const actions=el('div','tsp-actions');
      actions.append(button('Открыть',()=>ctx.openTask(t.id),'secondary'),button('Отвязать',()=>remove(t.id),'text-btn'));
      row.append(txt,actions); list.append(row);
    }
    return list;
  }
  function update() {
    if(destroyed)return;
    const data=ctx.getData(),projects=data.studio?.projects||[],tasks=data.tasks||[];
    if(!projects.some(p=>p.id===selected))selected=projects[0]?.id||null;
    root.replaceChildren();
    const top=el('div','tsp-top');
    top.append(el('h2','','Проекты и этапы'),el('p','muted','Объединяйте уже существующие задачи в проекты, задавайте контрольные этапы и следите за прогрессом. Задачи не копируются и могут принадлежать нескольким проектам.'));
    const grid=el('div','tsp-layout'), sidebar=el('section','tsp-card tsp-sidebar');
    sidebar.append(el('h3','','Проекты · '+projects.length+'/30'));
    if(projects.length<MAX_PROJECTS) sidebar.append(form('Название проекта','','Создать',name=>{
      const id=crypto.randomUUID();selected=id;commit('Проект создан',draft=>createProject(draft,name,id));
    }));
    else sidebar.append(el('small','','Достигнут лимит проектов.'));
    const list=el('div','tsp-project-list');
    for(const p of projects) {
      const projectButton=button('',()=>{selected=p.id;update();},'tsp-choice');
      projectButton.setAttribute('aria-pressed',String(selected===p.id));
      projectButton.append(el('strong','',p.name),status(p.taskIds,tasks));list.append(projectButton);
    }
    sidebar.append(list);grid.append(sidebar);
    const detail=el('section','tsp-card tsp-detail'),p=projects.find(p=>p.id===selected);
    if(!p) detail.append(el('h3','','Начните с нового проекта'),el('p','muted','Создайте первый проект, а затем свяжите его с задачами.'));
    else {
      const heading=el('div','tsp-heading');heading.append(el('h3','',p.name),button('Удалить проект',()=>{
        if(window.confirm('Удалить проект и его этапы? Сами задачи останутся в общем списке.'))commit('Проект удалён',draft=>deleteProject(draft,p.id));
      },'danger'));
      detail.append(heading,form('Название проекта',p.name,'Переименовать',name=>commit('Проект переименован',draft=>renameProject(draft,p.id,name))),status(p.taskIds,tasks));
      const mp=milestoneProgress(p);
      detail.append(el('small','','Контрольные этапы: '+mp.done+' из '+mp.total+' отмечены вручную. Архивированные и удалённые задачи исчезают из текущих связей; отметки этапов сохраняются.'));
      const group=el('section','tsp-group');group.append(el('h3','','Связанные задачи'));
      group.append(picker(tasks.filter(t=>!p.taskIds.includes(t.id)),id=>commit('Задача связана',draft=>linkTask(draft,p.id,id)),p.taskIds.length>=MAX_LINKS));
      if(!tasks.length)group.append(el('small','','Сначала создайте задачу в общем списке.'));
      group.append(tasksList(linkedTasks(p.taskIds,tasks),id=>{
        const used=p.milestones.some(m=>m.taskIds.includes(id));
        if(!used||window.confirm('Отвязать задачу от проекта и его этапов? Сама задача останется.'))commit('Связь удалена',draft=>unlinkTask(draft,p.id,id));
      }));
      detail.append(group);
      const milestones=el('section','tsp-group');milestones.append(el('h3','','Контрольные этапы · '+p.milestones.length+'/20'));
      if(p.milestones.length<MAX_MILESTONES)milestones.append(form('Название этапа','','Добавить',title=>commit('Этап создан',draft=>createMilestone(draft,p.id,title))));
      for(const m of p.milestones) {
        const card=el('article','tsp-milestone'),head=el('div','tsp-heading'),label=el('label','tsp-check');
        const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=m.done;
        checkbox.addEventListener('change',()=>commit('Статус этапа обновлён',draft=>changeMilestone(draft,p.id,m.id,{done:checkbox.checked})));
        label.append(checkbox,el('strong','',m.title));
        head.append(label,button('Удалить этап',()=>{
          if(window.confirm('Удалить этап? Сами задачи и проект останутся.'))commit('Этап удалён',draft=>deleteMilestone(draft,p.id,m.id));
        },'danger'));
        card.append(head,form('Название этапа',m.title,'Переименовать',title=>commit('Этап переименован',draft=>changeMilestone(draft,p.id,m.id,{title}))),status(m.taskIds,tasks));
        card.append(picker(linkedTasks(p.taskIds,tasks).filter(t=>!m.taskIds.includes(t.id)),id=>commit('Задача связана с этапом',draft=>linkTask(draft,p.id,id,m.id)),m.taskIds.length>=MAX_LINKS));
        card.append(tasksList(linkedTasks(m.taskIds,tasks),id=>commit('Связь с этапом удалена',draft=>unlinkTask(draft,p.id,id,m.id))));
        milestones.append(card);
      }
      detail.append(milestones);
    }
    grid.append(detail);root.append(top,grid);
  }
  update();return {update,destroy(){destroyed=true;root.replaceChildren();root.classList.remove('tsp-root');}};
}
