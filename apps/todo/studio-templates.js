/* Task Studio template workshop. All persistence and undo belong to ctx.change. */
import {addTask,PRIORITIES} from './tasks.js';
import {validDay} from './planner.js';

export const TEMPLATE_LIMIT=20, ITEM_LIMIT=20, SUBTASK_LIMIT=20;
const idValid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(id);
function fail(message){throw new Error(message);}
function text(value,min,max,label){
  if(typeof value!=='string')fail(label);
  const clean=value.trim();
  if(clean.length<min||clean.length>max||/[\x00-\x1f\x7f]/u.test(clean))fail(label);
  return clean;
}
function itemValue(value){
  if(!value||typeof value!=='object'||Array.isArray(value))fail('Некорректная позиция шаблона.');
  const title=text(value.title,1,160,'Название задачи: от 1 до 160 символов.');
  const category=text(value.category,1,32,'Категория: от 1 до 32 символов.');
  if(!Object.hasOwn(PRIORITIES,value.priority))fail('Некорректный приоритет.');
  if(typeof value.notes!=='string'||value.notes.length>1000||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u.test(value.notes))fail('Заметка: не более 1000 символов.');
  if(!Array.isArray(value.subtasks)||value.subtasks.length>SUBTASK_LIMIT)fail('Не более 20 подзадач.');
  const subtasks=value.subtasks.map(value=>text(value,1,160,'Подзадача: от 1 до 160 символов.'));
  return {title,category,priority:value.priority,notes:value.notes.trim(),subtasks};
}
export function normalizeTemplate(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||!idValid(value.id))fail('Некорректный идентификатор шаблона.');
  const name=text(value.name,1,80,'Название шаблона: от 1 до 80 символов.');
  if(!Array.isArray(value.items)||!value.items.length||value.items.length>ITEM_LIMIT)fail('От 1 до 20 задач в шаблоне.');
  return {id:value.id,name,items:value.items.map(itemValue)};
}
export function normalizeTemplateList(value){
  if(!Array.isArray(value)||value.length>TEMPLATE_LIMIT)fail('Не более 20 пользовательских шаблонов.');
  const seen=new Set();
  return value.map(row=>{
    const normalized=normalizeTemplate(row);
    if(seen.has(normalized.id))fail('Повтор идентификатора шаблона.');
    seen.add(normalized.id);return normalized;
  });
}
const item=(title,category,priority='medium',notes='',subtasks=[])=>({title,category,priority,notes,subtasks});
export const BUILTIN_TEMPLATES=Object.freeze([
  {id:'builtin-study',name:'Учебный блок',items:[
    item('Разобрать учебную тему','Учёба','medium','Запиши свои вопросы и сложные моменты.', ['Прочитать материал','Составить краткий конспект']),
    item('Выполнить практическое задание','Учёба','high','',['Проверить требования','Выполнить решение','Проверить результат']),
    item('Повторить материал','Учёба','low','',['Ответить на вопросы без подсказок'])
  ]},
  {id:'builtin-work',name:'Рабочая неделя',items:[
    item('Собрать приоритеты недели','Работа','high','',['Сверить текущие задачи','Отметить срочные']),
    item('Подготовить рабочие материалы','Работа','medium','',['Уточнить исходные данные','Проверить готовность']),
    item('Подвести итоги недели','Работа','low','',['Записать завершённое','Перенести незавершённое'])
  ]},
  {id:'builtin-home',name:'Домашние дела',items:[
    item('Проверить список покупок','Покупки','medium','',['Проверить остатки','Составить список']),
    item('Навести порядок','Дом','low','',['Выбрать одну зону','Разложить вещи']),
    item('Запланировать бытовые дела','Дом','medium','',['Уточнить, что требует внимания'])
  ]},
  {id:'builtin-dev',name:'Разработка проекта',items:[
    item('Спланировать небольшое изменение','Работа','high','',['Описать цель','Определить критерии готовности']),
    item('Реализовать изменение','Работа','medium','',['Проверить исходный код','Внести изменения']),
    item('Проверить результат','Работа','high','',['Запустить тесты','Проверить ошибки','Обновить документацию'])
  ]},
].map(row=>Object.freeze({...row,items:Object.freeze(row.items.map(value=>Object.freeze({...value,subtasks:Object.freeze([...value.subtasks])})))})));

function categoriesOf(workspace){
  if(!Array.isArray(workspace?.categories))fail('Нет списка категорий.');
  return workspace.categories.filter(value=>typeof value==='string'&&value.trim()&&value.length<=32);
}
function matchCategory(names,value){
  if(typeof value!=='string')return null;
  return names.find(name=>name===value)||names.find(name=>name.toLowerCase()===value.toLowerCase())||null;
}
export function templateFromTasks(tasks,id,name){
  if(!Array.isArray(tasks)||!tasks.length||tasks.length>ITEM_LIMIT)fail('Выберите от 1 до 20 задач.');
  return normalizeTemplate({id,name,items:tasks.map(task=>({
    title:task.title,category:task.category,priority:task.priority,notes:task.notes??'',
    subtasks:Array.isArray(task.subtasks)?task.subtasks.map(step=>step.title):[]
  }))});
}
/** Preview resolves all missing categories against the CURRENT workspace. */
export function planTemplate(workspace,template,{category='',fallback='',deadline=''}={}){
  const clean=normalizeTemplate(template), names=categoriesOf(workspace);
  if(!Array.isArray(workspace.tasks))fail('Нет списка задач.');
  if(deadline!==''&&!validDay(deadline))fail('Некорректный срок.');
  const override=category?matchCategory(names,category):null;
  if(category&&!override)fail('Выбранная категория больше недоступна.');
  const fallbackName=fallback?matchCategory(names,fallback):null;
  if(fallback&&!fallbackName)fail('Запасная категория больше недоступна.');
  const resolved=clean.items.map(row=>{
    const selected=override||matchCategory(names,row.category)||fallbackName;
    if(!selected)fail('Выберите существующую категорию для отсутствующих категорий шаблона.');
    return {title:row.title,category:selected,priority:row.priority,notes:row.notes,
      subtasks:row.subtasks.map(title=>({title,completed:false})),deadline};
  });
  return resolved;
}
/** Pure task-array construction; caller commits it in one workspace transaction. */
export function applyTemplate(workspace,template,options={}){
  const resolved=planTemplate(workspace,template,options);
  let tasks=workspace.tasks;
  const existing=new Set(tasks.map(task=>task.id));
  const created=[];
  // addTask prepends; reverse iteration preserves the visible template order.
  for(const row of resolved.slice().reverse()){
    let id=crypto.randomUUID();
    for(let i=0;existing.has(id)&&i<10;i++)id=crypto.randomUUID();
    if(existing.has(id))fail('Не удалось создать уникальную задачу.');
    existing.add(id);
    tasks=addTask(tasks,{...row,id});
    created.unshift(id);
  }
  return {tasks,created};
}
const same=(a,b)=>JSON.stringify(normalizeTemplate(a))===JSON.stringify(normalizeTemplate(b));

export function mountTemplates(root,ctx){
  const doc=root.ownerDocument||document;
  const el=(tag,cls='',textValue)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(textValue!==undefined)node.textContent=textValue;return node;};
  const button=(caption,handler,cls='ts-template-button')=>{
    const node=el('button',cls,caption);node.type='button';node.addEventListener('click',handler);return node;
  };
  const label=(title,node)=>{const l=el('label','ts-template-field');l.append(el('span','',title),node);return l;};
  const input=(max,type='text')=>{const node=el('input');node.type=type;if(max)node.maxLength=max;return node;};
  const option=(value,caption)=>{const o=el('option','',caption);o.value=value;return o;};
  const panel=el('section','ts-template-panel');
  panel.append(el('h2','', 'Мастерская шаблонов'),
    el('p','ts-template-note','Подготовьте набор повторяющихся задач. Шаблон не создаёт задачи автоматически; при применении появятся новые отдельные задачи без сроков, пока вы не выберете дату.'));
  const status=el('p','ts-template-status');status.setAttribute('role','status');
  const builtinList=el('div','ts-template-grid'),userList=el('div','ts-template-grid');
  const editor=el('section','ts-template-card');editor.hidden=true;
  const sourceCard=el('details','ts-template-card');
  sourceCard.append(el('summary','','Создать шаблон из моих задач'),el('p','ts-template-note','Выберите до 20 существующих задач. Копируются только название, категория, приоритет, заметка и названия подзадач. Старые сроки, идентификаторы и отметки выполнения не переносятся.'));
  const search=input(160,'search');search.placeholder='Поиск по названию или категории';search.setAttribute('aria-label','Поиск задач для шаблона');
  const sourceList=el('div','ts-template-source-list'),sourceCount=el('p','ts-template-note');
  sourceCard.append(search,sourceCount,sourceList);
  const fromTasks=button('Подготовить шаблон из выбранных',()=>copySelected(),'ts-template-button ts-template-primary');
  sourceCard.append(fromTasks);
  const preview=el('section','ts-template-card ts-template-preview');preview.hidden=true;
  const previewTitle=el('h3'),previewItems=el('div','ts-template-stack');
  const allCategory=el('select');allCategory.setAttribute('aria-label','Категория всех новых задач');
  const fallback=el('select');fallback.setAttribute('aria-label','Категория для отсутствующих');
  const fallbackLabel=label('Категория для отсутствующих в текущем списке',fallback);
  const deadline=input(0,'date');deadline.setAttribute('aria-label','Срок новых задач');
  const applyNote=el('p','ts-template-note');
  const apply=button('Создать задачи',()=>applyPreview(),'ts-template-button ts-template-primary');
  const closePreview=button('Закрыть просмотр',()=>clearPreview());
  const previewActions=el('div','ts-template-actions');previewActions.append(apply,closePreview);
  preview.append(previewTitle,previewItems,label('Категория всех задач (необязательно)',allCategory),fallbackLabel,
    label('Срок для всех задач (необязательно)',deadline),applyNote,previewActions);
  const newBtn=button('Новый шаблон',()=>startEditor(null),'ts-template-button ts-template-primary');
  const tools=el('div','ts-template-actions');tools.append(newBtn);
  panel.append(tools,status,editor,sourceCard,el('h3','','Готовые примеры'),builtinList,el('h3','','Мои шаблоны'),userList,preview);
  root.append(panel);
  const selectedTasks=new Set();
  let editing=null,editingOriginal=null,editorItems=[],previewRecord=null,busy=false,disposed=false;
  const workspace=()=>ctx.getData();
  const userTemplates=()=>normalizeTemplateList(workspace().studio?.templates??[]);
  const notice=value=>{status.textContent=value;};
  function renderSource(){
    const data=workspace(),term=search.value.trim().toLowerCase();
    const available=new Set(data.tasks.map(task=>task.id));
    for(const id of selectedTasks)if(!available.has(id))selectedTasks.delete(id);
    const matches=data.tasks.filter(task=>[task.title,task.category].join(' ').toLowerCase().includes(term));
    sourceList.replaceChildren();
    for(const task of matches.slice(0,100)){
      const check=el('input');check.type='checkbox';check.checked=selectedTasks.has(task.id);
      const l=el('label','ts-template-checkbox');
      l.append(check,el('span','',task.title+' · '+task.category+(task.completed?' · выполнена':'')));
      check.addEventListener('change',()=>{
        if(check.checked&&selectedTasks.size>=ITEM_LIMIT){check.checked=false;notice('Можно выбрать не более 20 задач.');return;}
        if(check.checked)selectedTasks.add(task.id);else selectedTasks.delete(task.id);
        renderSourceCount(matches.length);
      });
      sourceList.append(l);
    }
    if(!matches.length)sourceList.append(el('p','ts-template-note','Нет подходящих задач.'));
    renderSourceCount(matches.length);
  }
  function renderSourceCount(total){
    sourceCount.textContent='Выбрано '+selectedTasks.size+'/20 · показано '+Math.min(total,100)+' из '+total;
    fromTasks.disabled=!selectedTasks.size||busy||userTemplates().length>=TEMPLATE_LIMIT;
  }
  search.addEventListener('input',renderSource);
  function confirmEditorReplacement(){
    return editor.hidden||globalThis.confirm('Заменить несохранённый черновик шаблона?');
  }
  function copySelected(){
    if(!confirmEditorReplacement())return;
    try{
      const data=workspace(),tasks=data.tasks.filter(task=>selectedTasks.has(task.id));
      const draft=templateFromTasks(tasks,crypto.randomUUID(),'Шаблон из задач');
      startEditor(draft,{asNew:true,confirmed:true});
    }catch(error){notice(error.message);}
  }
  function startEditor(template,{asNew=false,confirmed=false}={}){
    if(!confirmed&&!confirmEditorReplacement())return;
    const categories=categoriesOf(workspace());
    const draft=template?normalizeTemplate(template):{id:crypto.randomUUID(),name:'',items:[item('',categories[0]||'Личное')]};
    editing=template&&!asNew?draft.id:null;editingOriginal=editing?draft:null;
    editor.replaceChildren();editor.hidden=false;editorItems=[];
    const form=el('form','ts-template-stack'),name=input(80);name.value=draft.name;name.required=true;
    const rows=el('div','ts-template-stack');
    function addRow(value){
      if(editorItems.length>=ITEM_LIMIT){notice('Лимит: 20 задач.');return;}
      const card=el('div','ts-template-item-editor');
      const title=input(160);title.required=true;title.value=value.title;
      const category=input(32);category.required=true;category.value=value.category;category.placeholder='Например, Работа';
      const priority=el('select');
      for(const [key,caption] of [['low','Низкий'],['medium','Средний'],['high','Высокий']])priority.append(option(key,caption));
      priority.value=value.priority;
      const notes=el('textarea');notes.maxLength=1000;notes.rows=3;notes.value=value.notes;
      const steps=el('textarea');steps.rows=3;steps.maxLength=SUBTASK_LIMIT*161;steps.value=value.subtasks.join('\n');
      steps.placeholder='Одна подзадача на строку';
      const row={card,title,category,priority,notes,steps};editorItems.push(row);
      const remove=button('Убрать позицию',()=>{
        if(editorItems.length===1){notice('Оставьте хотя бы одну задачу.');return;}
        editorItems=editorItems.filter(item=>item!==row);card.remove();add.disabled=editorItems.length>=ITEM_LIMIT;
      });
      card.append(label('Название задачи',title),label('Категория',category),label('Приоритет',priority),label('Заметка',notes),label('Подзадачи (по одной на строку)',steps),remove);
      rows.append(card);add.disabled=editorItems.length>=ITEM_LIMIT;
    }
    const add=button('Добавить задачу',()=>addRow(item('',categories[0]||'Личное')));
    for(const value of draft.items)addRow(value);
    const save=el('button','ts-template-button ts-template-primary','Сохранить шаблон');save.type='submit';
    const cancel=button('Отменить редактирование',()=>{if(globalThis.confirm('Закрыть черновик без сохранения?'))closeEditor();});
    const editorActions=el('div','ts-template-actions');editorActions.append(add,save,cancel);
    form.append(el('h3','',editing?'Редактирование шаблона':'Новый шаблон'),label('Название шаблона',name),rows,editorActions);
    editor.append(form);
    form.addEventListener('submit',event=>{
      event.preventDefault();if(busy||disposed)return;
      try{
        const normalized=normalizeTemplate({id:editing||draft.id,name:name.value,items:editorItems.map(row=>({
          title:row.title.value,category:row.category.value,priority:row.priority.value,notes:row.notes.value,
          subtasks:row.steps.value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
        }))});
        const editingId=editing,original=editingOriginal;
        busy=true;
        const ok=ctx.change(editingId?'Шаблон изменён':'Шаблон создан',data=>{
          const list=normalizeTemplateList(data.studio.templates);
          if(editingId){
            const index=list.findIndex(row=>row.id===editingId);
            if(index<0||!same(list[index],original))fail('Шаблон изменился. Откройте его заново.');
            list[index]=normalized;
          }else{
            if(list.length>=TEMPLATE_LIMIT)fail('Лимит: 20 шаблонов.');
            if(list.some(row=>row.id===normalized.id))fail('Повтор идентификатора.');
            list.push(normalized);
          }
          data.studio.templates=list;
        });
        if(ok){closeEditor();notice(editingId?'Шаблон изменён.':'Шаблон сохранён.');}
        else notice('Не удалось сохранить шаблон.');
      }catch(error){notice(error.message);}
      finally{busy=false;update();}
    });
    name.focus();
  }
  function closeEditor(){editing=null;editingOriginal=null;editorItems=[];editor.hidden=true;editor.replaceChildren();}
  function removeTemplate(template){
    if(busy||!globalThis.confirm('Удалить шаблон «'+template.name+'»? Созданные из него задачи останутся.'))return;
    try{
      busy=true;
      const ok=ctx.change('Шаблон удалён',data=>{
        const list=normalizeTemplateList(data.studio.templates);
        const found=list.find(row=>row.id===template.id);
        if(!found||!same(found,template))fail('Шаблон изменился. Обновите список.');
        data.studio.templates=list.filter(row=>row.id!==template.id);
      });
      if(ok){if(editing===template.id)closeEditor();if(previewRecord?.type==='user'&&previewRecord.template.id===template.id)clearPreview();notice('Шаблон удалён.');}
      else notice('Не удалось удалить шаблон.');
    }catch(error){notice(error.message);}
    finally{busy=false;update();}
  }
  function templateCard(template,type){
    const card=el('article','ts-template-card');
    card.append(el('h4','',template.name),el('p','ts-template-note',template.items.length+' задач'));
    const actions=el('div','ts-template-actions');
    actions.append(button('Просмотр и применение',()=>openPreview(template,type),'ts-template-button ts-template-primary'));
    if(type==='user')actions.append(button('Изменить',()=>startEditor(template)),button('Удалить',()=>removeTemplate(template)));
    card.append(actions);return card;
  }
  function clearPreview(){previewRecord=null;preview.hidden=true;previewItems.replaceChildren();allCategory.value=fallback.value=deadline.value='';apply.disabled=true;}
  function openPreview(template,type){
    previewRecord={template:normalizeTemplate(template),type};
    allCategory.value=fallback.value=deadline.value='';
    preview.hidden=false;renderPreview();
  }
  function refreshSelect(select,names,placeholder){
    const previous=select.value;
    select.replaceChildren(option('',placeholder),...names.map(name=>option(name,name)));
    select.value=names.includes(previous)?previous:'';
  }
  function renderPreview(){
    if(!previewRecord||disposed)return;
    const data=workspace(),names=categoriesOf(data),template=previewRecord.template;
    if(previewRecord.type==='user'){
      const latest=normalizeTemplateList(data.studio?.templates??[]).find(row=>row.id===template.id);
      if(!latest||!same(latest,template)){clearPreview();notice('Шаблон изменился. Откройте его заново.');return;}
    }
    previewTitle.textContent=template.name+' · предварительный просмотр';
    refreshSelect(allCategory,names,'Оставить категории шаблона');
    refreshSelect(fallback,names,'Выберите категорию');
    const missing=template.items.filter(row=>!matchCategory(names,row.category));
    fallbackLabel.hidden=!missing.length||Boolean(allCategory.value);
    previewItems.replaceChildren();
    for(const [i,row] of template.items.entries()){
      const card=el('article','ts-template-preview-item');
      const effective=allCategory.value||matchCategory(names,row.category)||fallback.value;
      card.append(el('strong','',(i+1)+'. '+row.title),el('p','ts-template-note',(effective||row.category+' (отсутствует)')+' · '+({low:'низкий',medium:'средний',high:'высокий'}[row.priority])+' приоритет'));
      if(row.notes)card.append(el('p','ts-template-notes',row.notes));
      if(row.subtasks.length){const steps=el('ul','ts-template-steps');for(const step of row.subtasks)steps.append(el('li','',step));card.append(steps);}
      previewItems.append(card);
    }
    applyNote.textContent=missing.length&&!allCategory.value&&!fallback.value?'Выберите существующую категорию для отсутствующих.':'Будет создано '+template.items.length+' новых задач'+(deadline.value?' со сроком '+deadline.value:' без сроков')+'.';
    apply.disabled=busy||!names.length||Boolean(missing.length&&!allCategory.value&&!fallback.value)||Boolean(deadline.value&&!validDay(deadline.value));
  }
  for(const node of [allCategory,fallback,deadline])node.addEventListener('change',renderPreview);
  function applyPreview(){
    if(busy||disposed||!previewRecord||apply.disabled)return;
    const chosen=previewRecord, options={category:allCategory.value,fallback:fallback.value,deadline:deadline.value};
    busy=true;apply.disabled=true;
    try{
      const ok=ctx.change('Применён шаблон: '+chosen.template.name,data=>{
        if(chosen.type==='user'){
          const current=normalizeTemplateList(data.studio.templates).find(row=>row.id===chosen.template.id);
          if(!current||!same(current,chosen.template))fail('Шаблон изменился. Откройте его заново.');
        }
        const result=applyTemplate(data,chosen.template,options);
        data.tasks=result.tasks;
      });
      if(ok){clearPreview();notice('Создано задач: '+chosen.template.items.length+'.');}
      else notice('Не удалось применить шаблон.');
    }catch(error){notice(error.message);}
    finally{busy=false;update();}
  }
  function update(){
    if(disposed)return;
    try{
      const templates=userTemplates();
      builtinList.replaceChildren(...BUILTIN_TEMPLATES.map(template=>templateCard(template,'builtin')));
      userList.replaceChildren(...templates.map(template=>templateCard(template,'user')));
      if(!templates.length)userList.append(el('p','ts-template-note','Пока нет собственных шаблонов.'));
      newBtn.disabled=busy||templates.length>=TEMPLATE_LIMIT;
      renderSource();if(previewRecord)renderPreview();
    }catch(error){notice(error.message);}
  }
  update();
  return {update,destroy(){disposed=true;selectedTasks.clear();closeEditor();clearPreview();panel.remove();}};
}
