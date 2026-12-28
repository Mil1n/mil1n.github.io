import {el,toast,download} from './dom.js';
const sections=[
 {id:'math',icon:'∑',title:'Математика',detail:'Уравнения, матрицы, комплексные числа и анализ',load:()=>import('./studio-math.js').then(m=>m.mountMath)},
 {id:'graph',icon:'ƒ(x)',title:'Графическая лаборатория',detail:'Несколько функций, параметры и особые точки',load:()=>import('./studio-graph.js').then(m=>m.mountGraph)},
 {id:'engineering',icon:'0x',title:'Программист и электроника',detail:'Системы счисления, биты, учебные цепи',load:()=>import('./studio-engineering.js').then(m=>m.mountEngineering)},
 {id:'stats',icon:'σ',title:'Статистика',detail:'Таблицы, показатели, корреляция и диаграммы',load:()=>import('./studio-stats.js').then(m=>m.mountStats)},
 {id:'workbooks',icon:'▤',title:'Рабочие тетради',detail:'Отдельные проекты с формулами и заметками',load:()=>import('./studio-workbooks.js').then(m=>m.mountWorkbooks)}
];
const recordKey='mil1n-math-studio-records-v1';
function records(){try{const data=JSON.parse(localStorage.getItem(recordKey)||'[]');return Array.isArray(data)?data.filter(r=>r&&typeof r.label==='string'&&typeof r.input==='string'&&typeof r.result==='string'&&Number.isFinite(r.at)).slice(0,30):[]}catch{return[]}}
export function setupStudio(ctx){
 const tabs=document.getElementById('studio-tabs'),content=document.getElementById('studio-content'),ledger=document.getElementById('studio-ledger'),title=document.getElementById('studio-active-title'),description=document.getElementById('studio-active-desc');
 const panels=new Map(),buttons=new Map();let selected=sections[0].id,refreshWorkbooks=null;
 function paintLedger(){ledger.replaceChildren();let items=records();if(!items.length){ledger.append(el('p','История результатов пока пуста.','hint'));return}
 for(const item of items){const row=el('div','','studio-ledger-item');const h=el('strong',item.label),time=el('small',new Date(item.at).toLocaleString('ru-RU'));row.append(h,time,el('p',item.input),el('output',item.result));ledger.append(row)}}
 const record=data=>{const label=data?.label??data?.title;if(typeof label!=='string')return;const format=x=>typeof x==='string'?x:typeof x==='object'&&x!==null?JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v):String(x??'');try{const item={label:label.slice(0,80),input:format(data.input).slice(0,640),result:format(data.result).slice(0,1200),at:Date.now()};localStorage.setItem(recordKey,JSON.stringify([item,...records()].slice(0,30)));paintLedger()}catch{toast('Не удалось сохранить историю Studio')}};
 const context={...ctx,record,download,toast};
 async function choose(id){const entry=sections.find(x=>x.id===id);if(!entry)return;selected=id;
 for(const [key,btn] of buttons){btn.setAttribute('aria-selected',String(key===id));btn.tabIndex=key===id?0:-1}
 for(const [key,panel] of panels)panel.hidden=key!==id;title.textContent=entry.title;description.textContent=entry.detail;
 let panel=panels.get(id);
 if(panel){panel.hidden=false;if(id==='workbooks')refreshWorkbooks?.();return}
 panel=el('div','','studio-section');panel.id='studio-panel-'+id;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','studio-tab-'+id);panels.set(id,panel);content.append(panel);panel.append(el('p','Загрузка инструмента…','hint'));
 try{const mount=await entry.load();if(typeof mount!=='function')throw Error('Инструмент не найден');panel.replaceChildren();const hook=await mount(panel,context);if(id==='workbooks'&&typeof hook==='function')refreshWorkbooks=hook}
 catch(error){panel.replaceChildren(el('p','Не удалось открыть инструмент: '+String(error.message||error),'error'));const retry=el('button','Повторить','primary');retry.onclick=()=>{panel.remove();panels.delete(id);choose(id)};panel.append(retry)}
 panel.hidden=selected!==id;
 }
 for(const s of sections){const b=el('button','','studio-tab');b.type='button';b.id='studio-tab-'+s.id;b.setAttribute('role','tab');b.setAttribute('aria-controls','studio-panel-'+s.id);b.append(el('span',s.icon,'studio-symbol'),el('span',s.title,'studio-tab-label'));b.onclick=()=>choose(s.id);b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const i=sections.indexOf(s),n=e.key==='Home'?0:e.key==='End'?sections.length-1:(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:sections.length-1))%sections.length;const next=sections[n];choose(next.id);buttons.get(next.id).focus()};tabs.append(b);buttons.set(s.id,b)}
 document.getElementById('studio-ledger-clear').onclick=()=>{if(confirm('Очистить только историю Math Studio? Тетради и расчёты останутся.')){try{localStorage.removeItem(recordKey);paintLedger()}catch{toast('Не удалось очистить историю')}}};
 document.getElementById('studio-ledger-export').onclick=()=>download('math-studio-history.json',JSON.stringify({format:'mil1n-math-studio-history-v1',records:records()},null,2),'application/json');
 paintLedger();choose(selected);return ()=>refreshWorkbooks?.();
}
