import { mountBoard } from './studio-board.js';
import { mountWeek } from './studio-week.js';
import { mountProjects } from './studio-projects.js';
import { mountTemplates } from './studio-templates.js';
import { mountReview } from './studio-review.js';

export function mountTaskStudio(root,ctx){
  const names=['board','week','projects','templates','review'];
  const labels=['Kanban','Неделя','Проекты','Шаблоны','Обзор'];
  const symbols=['▥','▦','◆','▧','◷'];
  const mounts=[mountBoard,mountWeek,mountProjects,mountTemplates,mountReview];
  const el=(tag,cls='',text='')=>{const node=document.createElement(tag);node.className=cls;node.textContent=text;return node;};
  const intro=el('div','studio-shell-intro');
  intro.append(el('small','studio-shell-kicker','MILIN / TASK STUDIO 3.0'),
    el('h2','','Один список. Пять способов планировать.'),
    el('p','','Все инструменты используют задачи этого рабочего пространства. Изменения можно отменить; синхронизация и экспорт JSON включают данные Studio.'));
  const tabs=el('div','studio-shell-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Разделы Task Studio');
  const content=el('div','studio-shell-content');
  const panels=names.map((name,i)=>{
    const panel=el('section','studio-shell-panel');panel.id='studio-panel-'+name;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','studio-tab-'+name);panel.hidden=i!==0;content.append(panel);return panel;
  });
  const controllers=Array(5).fill(null),buttons=[];
  let current=0,disposed=false;
  function select(index,focus=false){
    if(disposed)return;current=index;
    buttons.forEach((button,i)=>{button.setAttribute('aria-selected',String(index===i));button.tabIndex=i===index?0:-1;panels[i].hidden=i!==index;});
    if(!controllers[index]){
      try{controllers[index]=mounts[index](panels[index],ctx)||{};}
      catch{panels[index].textContent='Раздел не загрузился. Перезагрузите страницу.';}
    }else controllers[index]?.update?.();
    if(focus)buttons[index].focus();
  }
  names.forEach((name,index)=>{
    const button=el('button','studio-shell-tab');button.id='studio-tab-'+name;button.type='button';button.setAttribute('role','tab');button.setAttribute('aria-controls',panels[index].id);
    const symbol=el('span','studio-shell-symbol',symbols[index]);symbol.setAttribute('aria-hidden','true');
    button.append(symbol,el('span','',labels[index]));
    button.addEventListener('click',()=>select(index));
    button.addEventListener('keydown',event=>{
      const next={ArrowLeft:(index+4)%5,ArrowRight:(index+1)%5,Home:0,End:4};
      if(Object.hasOwn(next,event.key)){event.preventDefault();select(next[event.key],true);}
    });
    buttons.push(button);tabs.append(button);
  });
  root.replaceChildren(intro,tabs,content);select(0);
  return {update(){if(!disposed)select(current);},destroy(){disposed=true;for(const c of controllers){try{c?.destroy?.();}catch{}}root.replaceChildren();}};
}
