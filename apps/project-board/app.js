import {blank,normalize,completion} from './model.mjs';
const $=id=>document.getElementById(id);
const key='mil1n-project-board-v1';
let state=blank();
try {state=normalize(JSON.parse(localStorage.getItem(key)));}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(state));$('status').textContent='Сохранено локально.';}catch{$('status').textContent='Не удалось сохранить. Скачайте JSON.';}}
function render(){
  const stats=completion(state.tasks);$('percent').textContent=stats.percent+'%';$('counts').textContent=stats.done+' из '+stats.total+' задач';$('progress').max=Math.max(1,stats.total);$('progress').value=stats.done;
  $('tasks').replaceChildren();$('empty').hidden=!!state.tasks.length;
  for(const task of state.tasks){const li=document.createElement('li');li.dataset.done=String(task.done);const check=document.createElement('input');check.type='checkbox';check.checked=task.done;check.setAttribute('aria-label','Выполнена: '+task.text);check.onchange=()=>{task.done=check.checked;save();render();};const label=document.createElement('span');label.textContent=task.text;const del=document.createElement('button');del.type='button';del.textContent='Убрать';del.onclick=()=>{if(confirm('Убрать задачу?')){state.tasks=state.tasks.filter(x=>x!==task);save();render();}};li.append(check,label,del);$('tasks').append(li);}
}
$('name').value=state.name;$('notes').value=state.notes;
for(const field of ['name','notes'])$(field).oninput=()=>{state[field]=$(field).value;save();};
$('add').onsubmit=e=>{e.preventDefault();const text=$('task').value.trim();if(!text||state.tasks.length>=200)return;state.tasks.push({id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random(),text,done:false});$('task').value='';save();render();};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mil1n-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
render();
