import {blank,normalize,completion,arrange,githubIssue} from './model.mjs';
const $=id=>document.getElementById(id);
const key='mil1n-project-board-v1';
let state=blank(), editing=null;
try {state=normalize(JSON.parse(localStorage.getItem(key)));}catch{}
const today=()=>new Date().toLocaleDateString('sv-SE');
function save(){try{localStorage.setItem(key,JSON.stringify(state));$('status').textContent='Сохранено локально.';}catch{$('status').textContent='Не удалось сохранить. Скачайте JSON.';}}
function node(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
function reset(){editing=null;$('task').value='';$('due').value='';$('priority').value='normal';$('issue').value='';$('submitTask').textContent='Добавить';$('cancelEdit').hidden=true;}
function render(){
  const stats=completion(state.tasks);$('percent').textContent=stats.percent+'%';$('counts').textContent=stats.done+' из '+stats.total+' задач';$('progress').max=Math.max(1,stats.total);$('progress').value=stats.done;
  const list=arrange(state.tasks,{query:$('query').value,filter:$('filter').value,sort:$('sort').value,today:today()});
  $('tasks').replaceChildren();$('empty').hidden=!!list.length;$('empty').textContent=state.tasks.length?'Нет подходящих задач.':'Добавьте первую задачу.';
  for(const task of list){const li=node('li');li.dataset.done=String(task.done);const check=node('input');check.type='checkbox';check.checked=task.done;check.setAttribute('aria-label','Выполнена: '+task.text);check.onchange=()=>{task.done=check.checked;save();render();};const body=node('div');body.className='task-body';body.append(node('span',task.text));const detail=node('small',({high:'Высокий',normal:'Обычный',low:'Низкий'}[task.priority])+(task.due?' · '+task.due:'')+(!task.done&&task.due&&task.due<today()?' · Просрочено':''));body.append(detail);if(task.issue){const a=node('a','GitHub issue ↗');a.href=task.issue;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}const edit=node('button','Изменить');edit.type='button';edit.onclick=()=>{editing=task.id;$('task').value=task.text;$('priority').value=task.priority;$('due').value=task.due;$('issue').value=task.issue;$('submitTask').textContent='Сохранить';$('cancelEdit').hidden=false;$('task').focus();};const del=node('button','Убрать');del.type='button';del.onclick=()=>{if(confirm('Убрать задачу?')){state.tasks=state.tasks.filter(x=>x!==task);if(editing===task.id)reset();save();render();}};li.append(check,body,edit,del);$('tasks').append(li);}
}
$('name').value=state.name;$('notes').value=state.notes;
for(const field of ['name','notes'])$(field).oninput=()=>{state[field]=$(field).value;save();};
for(const field of ['query','filter','sort'])$(field).oninput=render;
$('cancelEdit').onclick=reset;
$('add').onsubmit=e=>{e.preventDefault();const text=$('task').value.trim(),issue=githubIssue($('issue').value);if(!text||(!editing&&state.tasks.length>=200))return;if($('issue').value&&!issue){$('status').textContent='Введите HTTPS-адрес публичной GitHub issue без параметров.';return;}const fields={text,priority:$('priority').value,due:$('due').value,issue};if(editing){const task=state.tasks.find(t=>t.id===editing);if(task)Object.assign(task,fields);}else state.tasks.push({id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random(),done:false,...fields});reset();save();render();};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mil1n-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async()=>{const file=$('import').files[0];$('import').value='';if(!file||file.size>300000)return;try{const raw=JSON.parse(await file.text());if(!raw||typeof raw.name!=='string'||!Array.isArray(raw.tasks))throw Error();if(!confirm('Заменить текущую доску данными из JSON?'))return;state=normalize(raw);$('name').value=state.name;$('notes').value=state.notes;reset();save();render();}catch{$('status').textContent='Неверный формат JSON.';}};
render();

// Optional, explicit same-origin integration; standalone use remains unchanged.
try {
  if(window.parent!==window&&window.parent.location.origin===location.origin){
    $('mil1nWorkspace').hidden=false;
    $('mil1nWorkspace').onclick=()=>window.parent.postMessage({type:'MIL1N_PROJECT_WORKSPACE',name:state.name.slice(0,100)},location.origin);
  }
}catch{}
