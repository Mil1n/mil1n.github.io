// Neon Snake 3 — deterministic turn-based puzzle and isolated local workshop.
const DIRS = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const key=p=>p.join(',');
const copy=p=>p.slice();
const cloneMap=m=>JSON.parse(JSON.stringify(m));
const MAX_CUSTOM=16, STORAGE='neon-snake-3-puzzle-workshop-v1';
const inGrid=(m,p)=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&Number.isInteger(p[1])&&p[0]>=0&&p[0]<m.width&&p[1]>=0&&p[1]<m.height;

export function validateMap(raw) {
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.version!==1)throw Error('Неверная версия уровня.');
  const {width,height,limit}=raw;
  if(!Number.isInteger(width)||width<6||width>14||!Number.isInteger(height)||height<6||height>12)throw Error('Поле: 6–14 × 6–12.');
  if(!Number.isInteger(limit)||limit<3||limit>120)throw Error('Лимит: 3–120 ходов.');
  if(typeof raw.title!=='string'||!raw.title.trim()||raw.title.trim().length>60)throw Error('Нужно название до 60 символов.');
  const m={version:1,title:raw.title.trim(),width,height,limit,initialGateOpen:raw.initialGateOpen===true};
  if(raw.initialGateOpen!==undefined&&typeof raw.initialGateOpen!=='boolean')throw Error('Некорректное состояние ворот.');
  const used=new Set();
  const point=(p,label)=>{if(!inGrid(m,p))throw Error(label+': клетка вне поля.');const k=key(p);if(used.has(k))throw Error('Совпадающие объекты в клетке '+(p[0]+1)+':'+(p[1]+1)+'.');used.add(k);return copy(p);};
  m.start=point(raw.start,'Старт');m.exit=point(raw.exit,'Выход');
  const list=(name,min,max,label)=>{const a=raw[name]??[];if(!Array.isArray(a)||a.length<min||a.length>max)throw Error(label+': допустимо '+min+'–'+max+' клеток.');return a.map(p=>point(p,label));};
  m.food=list('food',1,12,'Еда');m.walls=list('walls',0,width*height-3,'Стены');m.switches=list('switches',0,8,'Переключатели');m.gates=list('gates',0,16,'Ворота');
  const portals=raw.portals??[];
  if(!Array.isArray(portals)||portals.length>3||portals.some(pair=>!Array.isArray(pair)||pair.length!==2))throw Error('Порталы должны образовывать пары (до 3).');
  m.portals=portals.map(pair=>pair.map(p=>point(p,'Портал')));
  m.patrol=list('patrol',0,16,'Патруль');
  if(m.patrol.length===1)throw Error('Патрулю нужно минимум две клетки.');
  for(let i=1;i<m.patrol.length;i++){const a=m.patrol[i-1],b=m.patrol[i];if(Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])!==1)throw Error('Путь патруля должен проходить через соседние клетки.');}
  if(m.gates.length&&!m.initialGateOpen&&!m.switches.length)throw Error('Для закрытых ворот нужен переключатель.');
  return m;
}
export function encodeMap(map) {return 'NSP1:'+JSON.stringify(validateMap(map));}
export function decodeMap(code) {
  if(typeof code!=='string'||code.length>16000||!code.trim().startsWith('NSP1:'))throw Error('Нужен код уровня NSP1.');
  let raw;try{raw=JSON.parse(code.trim().slice(5));}catch{throw Error('Код уровня повреждён.');}
  return validateMap(raw);
}
export function createState(map) {
  const m=validateMap(map);
  return {body:[copy(m.start)],steps:0,nextFood:0,gatesOpen:m.initialGateOpen,status:'playing',message:'Соберите еду по порядку, затем доберитесь до выхода.'};
}
export function patrolAt(map,step) {
  const n=map.patrol.length;if(n<2)return null;const period=2*(n-1),phase=step%period;return map.patrol[phase<n?phase:period-phase];
}
const contains=(list,p)=>list.some(cell=>same(cell,p));
export function movePuzzle(map,state,direction) {
  if(state.status!=='playing'||!Object.hasOwn(DIRS,direction))return state;
  const [dx,dy]=DIRS[direction],head=state.body[0],entry=[head[0]+dx,head[1]+dy];
  const steps=state.steps+1;
  const fail=message=>({...state,steps,status:'lost',message});
  if(!inGrid(map,entry)||contains(map.walls,entry))return fail('Столкновение со стеной.');
  if(!state.gatesOpen&&contains(map.gates,entry))return fail('Ворота закрыты. Найдите переключатель.');
  const currentPatrol=patrolAt(map,state.steps);
  if(currentPatrol&&same(currentPatrol,entry))return fail('На клетке патруль.');
  let dest=entry;
  for(const [a,b] of map.portals){if(same(entry,a)){dest=b;break;}if(same(entry,b)){dest=a;break;}}
  if(currentPatrol&&same(dest,currentPatrol))return fail('На выходе портала патруль.');
  if(contains(map.food.slice(state.nextFood+1),dest))return fail('Еда не по порядку. Сначала соберите №'+(state.nextFood+1)+'.');
  const eat=state.nextFood<map.food.length&&same(dest,map.food[state.nextFood]);
  const remaining=eat?state.body:state.body.slice(0,-1);
  if(contains(remaining,entry)||contains(remaining,dest))return fail('Столкновение с телом змейки.');
  const body=[copy(dest),...remaining.map(copy)];
  const next=state.nextFood+Number(eat),open=contains(map.switches,dest)?!state.gatesOpen:state.gatesOpen;
  const nextPatrol=patrolAt(map,steps);
  if(nextPatrol&&contains(body,nextPatrol))return {...state,body,steps,nextFood:next,gatesOpen:open,status:'lost',message:'Патруль переместился на змейку.'};
  const won=next===map.food.length&&same(dest,map.exit);
  const lost=!won&&steps>=map.limit;
  return {body,steps,nextFood:next,gatesOpen:open,status:won?'won':lost?'lost':'playing',message:won?'Уровень пройден!':lost?'Лимит ходов исчерпан.':contains(map.switches,dest)?(open?'Ворота открыты.':'Ворота закрыты.'):eat?'Собрана еда №'+next+'.':same(dest,map.exit)&&next<map.food.length?'Сначала соберите всю еду.':'Следующий ход?'};
}
const base=(title,width,height,limit,start,exit,food,extra={})=>validateMap({version:1,title,width,height,limit,start,exit,food,walls:[],switches:[],gates:[],portals:[],patrol:[],...extra});
export const BUILT_INS=[
 base('01 · Первый маршрут',7,7,10,[1,3],[5,5],[[3,3],[5,3]],{walls:[[2,1],[3,1],[4,1]]}),
 base('02 · Ворота',7,7,10,[1,1],[5,3],[[4,1]],{switches:[[2,1]],gates:[[3,1]],walls:[[3,0],[3,2],[3,3],[3,4],[3,5],[3,6]]}),
 base('03 · Портал',8,6,9,[1,1],[6,2],[[6,4]],{portals:[[[2,1],[5,4]]],walls:[[3,0],[3,1],[3,2],[3,3],[3,4],[3,5]]}),
 base('04 · Патруль',7,6,12,[1,3],[5,1],[[4,3]],{patrol:[[3,2],[3,3],[3,4]],walls:[[2,4],[2,5]]}),
 base('05 · Неоновый лабиринт',10,7,15,[1,1],[8,3],[[4,1],[7,4]],{switches:[[2,1]],gates:[[3,1]],portals:[[[5,1],[7,5]]],patrol:[[6,2],[6,3],[6,4]],walls:[[3,0],[3,2],[3,3],[3,4],[3,5],[3,6]]})
];
export function dailyPuzzle(date=new Date()) {
  const day=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())/86400000;
  return cloneMap(BUILT_INS[((day%BUILT_INS.length)+BUILT_INS.length)%BUILT_INS.length]);
}
function freshDraft() {return {version:1,title:'Мой уровень',width:8,height:8,limit:20,start:[1,1],exit:[6,6],food:[[3,3]],walls:[],switches:[],gates:[],portals:[],patrol:[],initialGateOpen:false};}
function readCustom() {
  try{const raw=JSON.parse(localStorage.getItem(STORAGE)||'[]');if(!Array.isArray(raw))return [];return raw.slice(0,MAX_CUSTOM).flatMap(m=>{try{return [validateMap(m)];}catch{return [];}});}catch{return [];}
}
function node(tag,text,cls) {const t=document.createElement(tag);if(text!==undefined&&text!==null)t.textContent=text;if(cls)t.className=cls;return t;}
function btn(text,fn,cls='') {const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
function label(text,input) {const l=node('label',null,'np-label');l.append(node('span',text),input);return l;}
function optionList(items) {const s=node('select');for(const [v,t] of items){const o=node('option',t);o.value=v;s.append(o);}return s;}
function num(min,max,value) {const n=node('input');n.type='number';n.min=min;n.max=max;n.step=1;n.value=value;return n;}
function tile(map,state,p,editing=false) {
  const food=map.food.findIndex(c=>same(c,p));
  if(state){const part=state.body.findIndex(c=>same(c,p));if(part>=0)return [part===0?'●':'•',part===0?'head':'body',part===0?'Голова':'Тело'];}
  if(contains(map.walls,p))return ['■','wall','Стена'];
  if(editing&&same(map.start||[-1,-1],p))return ['S','head','Старт'];
  if(same(map.exit||[-1,-1],p))return ['◇','exit','Выход'];
  if(food>=0&&(editing||food>=state.nextFood))return [String(food+1),'food','Еда №'+(food+1)];
  if(contains(map.switches,p))return ['↯','switch','Переключатель'];
  if(contains(map.gates,p))return [state?.gatesOpen||(!state&&map.initialGateOpen)?'╍':'▥',state?.gatesOpen||(!state&&map.initialGateOpen)?'gate-open':'gate','Ворота'];
  for(let i=0;i<map.portals.length;i++){const pair=map.portals[i];for(let j=0;j<pair.length;j++)if(pair[j]&&same(pair[j],p))return [String.fromCharCode(65+i),'portal','Портал '+String.fromCharCode(65+i)];}
  const patrolIndex=map.patrol.findIndex(c=>same(c,p));
  if(editing&&patrolIndex>=0)return [String(patrolIndex+1),'patrol','Маршрут патруля '+(patrolIndex+1)];
  const active=state&&patrolAt(map,state.steps);
  if(active&&same(active,p))return ['✦','patrol','Патруль'];
  if(state&&patrolIndex>=0)return ['·','trail','Маршрут патруля'];
  return ['','empty','Свободно'];
}
function renderGrid(grid,map,state,onCell) {
  grid.replaceChildren();
  grid.style.gridTemplateColumns='repeat('+map.width+',minmax(0,1fr))';
  grid.setAttribute('aria-label','Поле '+map.width+' на '+map.height);
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const [symbol,kind,desc]=tile(map,state,[x,y],!!onCell);
    const cell=node(onCell?'button':'span',symbol,'np-cell np-'+kind);
    if(onCell){cell.type='button';cell.addEventListener('click',()=>onCell([x,y]));}
    cell.setAttribute('aria-label','Строка '+(y+1)+', столбец '+(x+1)+': '+desc);
    grid.append(cell);
  }
}
function erase(draft,p) {
  if(draft.start&&same(draft.start,p))draft.start=null;
  if(draft.exit&&same(draft.exit,p))draft.exit=null;
  for(const k of ['food','walls','switches','gates','patrol'])draft[k]=draft[k].filter(c=>!same(c,p));
  draft.portals=draft.portals.map(pair=>pair.map(c=>c&&same(c,p)?null:c));
}
export function mountPuzzle(container,ctx={}) {
  const root=node('section',null,'np-root'),style=node('style');
  style.textContent='.np-root{display:grid;gap:14px;min-width:0;color:inherit}.np-root h2,.np-root h3,.np-root p{margin:0}.np-root .np-muted{opacity:.72;font-size:.86rem;line-height:1.55}.np-root .np-row{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.np-root .np-row>*{min-width:0}.np-root .np-label{display:grid;gap:5px;font-size:.86rem;flex:1;min-width:120px}.np-root button,.np-root input,.np-root select,.np-root textarea{font:inherit;color:inherit;padding:9px 11px;background:transparent;border:1px solid #6df9e05c;border-radius:8px;box-sizing:border-box;min-width:0}.np-root select option{background:#152229;color:#eafdff}.np-root button{cursor:pointer;touch-action:manipulation}.np-root button:disabled{opacity:.4;cursor:default}.np-root button.np-primary{color:#042326;background:#5ef0cf;font-weight:700;border-color:#5ef0cf}.np-root .np-card{border:1px solid #6df9e044;background:#071c2270;padding:14px;border-radius:14px;display:grid;gap:10px;min-width:0}.np-root .np-grid{display:grid;gap:3px;width:min(100%,520px);box-sizing:border-box;align-self:start;outline:none;margin:auto}.np-root .np-cell{display:grid;place-items:center;aspect-ratio:1;border:1px solid #50747c40;border-radius:5px;background:#153035;color:#bfd6d8;font-size:clamp(.65rem,2.4vw,1.05rem);font-weight:750;line-height:1;padding:0;min-width:0}.np-root .np-wall{background:#355059;color:#84969b}.np-root .np-head{background:#58f8d7;color:#063733;box-shadow:0 0 11px #4df6ce80}.np-root .np-body{background:#298f7a;color:#a6f4de}.np-root .np-food{background:#b24b8e;color:white}.np-root .np-exit{background:#7962b7;color:#fff}.np-root .np-switch{background:#9e751f;color:#fff}.np-root .np-gate{background:#a35048;color:#fff}.np-root .np-gate-open{background:#4b7771;color:#c5f9e9}.np-root .np-portal{background:#386bc4;color:#fff}.np-root .np-patrol{background:#c66c24;color:#fff}.np-root .np-trail{background:#4d3e2f;color:#edb879}.np-root .np-control-grid{display:grid;grid-template-columns:repeat(3,48px);gap:6px;justify-content:center}.np-root .np-control-grid button{font-size:1.25rem;padding:10px}.np-root .np-status{font-weight:650;min-height:1.3em}.np-root .np-status[data-status=won]{color:#5ef0cf}.np-root .np-status[data-status=lost],.np-root .np-error{color:#ff9979}.np-root textarea{width:100%;min-height:88px;font-family:monospace;resize:vertical;overflow-wrap:anywhere}.np-root input[type=number]{width:100%}.np-root [hidden]{display:none!important}.np-root .np-tabs button[aria-pressed=true]{background:#5ef0cf;color:#042326;font-weight:bold}.np-root .np-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(170px,.6fr);gap:14px;align-items:center}@media(max-width:650px){.np-root .np-layout{grid-template-columns:1fr}.np-root .np-card{padding:10px}.np-root .np-grid{gap:2px}.np-root .np-cell{border-radius:3px}}';
  root.append(style,node('h2','Головоломки • мастерская'),node('p','Пошаговая змейка: двигайтесь по одному ходу. Еда собирается по номерам, ворота меняются переключателем, порталы переносят голову, патруль движется по маршруту после каждого хода.','np-muted'));
  const tabs=node('div',null,'np-row np-tabs'),playTab=btn('Головоломки',()=>show('play')),workshopTab=btn('Мастерская',()=>show('edit'));tabs.append(playTab,workshopTab);root.append(tabs);
  const play=node('div',null,'np-card'),edit=node('div',null,'np-card');root.append(play,edit);
  let custom=readCustom(),map=cloneMap(BUILT_INS[0]),state=createState(map),history=[],reported=false,mode='play';
  const selector=optionList([]),stats=node('p',''),message=node('p','','np-status');message.setAttribute('role','status');
  const board=node('div',null,'np-grid');board.tabIndex=0;board.setAttribute('aria-label','Игровое поле; управление стрелками или WASD');
  const undo=btn('↶ Отменить',()=>{if(!history.length)return;state=history.pop();draw();board.focus();});
  const restart=btn('Заново',()=>{state=createState(map);history=[];reported=false;draw();board.focus();});
  const controls=node('div',null,'np-control-grid');
  for(const value of ['', 'up','', 'left','down','right'])controls.append(value?btn({up:'↑',down:'↓',left:'←',right:'→'}[value],()=>advance(value)):node('span'));
  const toolbar=node('div',null,'np-row');toolbar.append(label('Уровень',selector),btn('Играть',()=>loadSelected()),btn('Ежедневный UTC',()=>{loadMap(dailyPuzzle());message.textContent='Ежедневный маршрут · '+map.title;}));
  const buttons=node('div',null,'np-row');buttons.append(restart,undo,btn('Редактировать копию',()=>{draft=cloneMap(map);syncEdit();show('edit');}));
  const side=node('div',null,'np-card');side.append(stats,message,controls,buttons,node('p','Управление: стрелки / WASD или кнопки. Попытка входа в стену, закрытые ворота, тело или патруль завершает раунд. Отмена возвращает предыдущий шаг.','np-muted'));
  const layout=node('div',null,'np-layout');layout.append(board,side);play.append(toolbar,layout);
  function refreshOptions(){const old=selector.value;selector.replaceChildren();for(const [type,rows] of [['built',BUILT_INS],['custom',custom]])rows.forEach((m,i)=>{const o=node('option',(type==='custom'?'Мой: ':'')+m.title);o.value=type+':'+i;selector.append(o);});if([...selector.options].some(o=>o.value===old))selector.value=old;}
  function loadSelected(){const [type,index]=selector.value.split(':');const m=(type==='custom'?custom:BUILT_INS)[Number(index)];if(m)loadMap(m);}
  function loadMap(m){map=validateMap(m);state=createState(map);history=[];reported=false;show('play');draw();board.focus();}
  function draw(){renderGrid(board,map,state);stats.textContent='Ходы '+state.steps+' / '+map.limit+' · Еда '+state.nextFood+' / '+map.food.length+' · Ворота '+(state.gatesOpen?'открыты':'закрыты');message.textContent=state.message;message.dataset.status=state.status;undo.disabled=!history.length;}
  function advance(dir){if(state.status!=='playing')return;const next=movePuzzle(map,state,dir);if(next===state)return;history.push(state);state=next;draw();if(state.status==='won'&&!reported){reported=true;try{ctx?.onPuzzleWin?.({title:map.title,steps:state.steps,limit:map.limit});}catch{}}board.focus();}
  function keys(e){if(mode!=='play'||e.ctrlKey||e.altKey||e.metaKey||/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName))return;const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right',ц:'up',ф:'left',ы:'down',в:'right'}[e.key];if(dir){e.preventDefault();advance(dir);}else if(e.key==='z'||e.key==='я'){e.preventDefault();undo.click();}}
  root.addEventListener('keydown',keys);
  let draft=freshDraft();
  const title=node('input');title.maxLength=60;
  const width=num(6,14,8),height=num(6,12,8),limit=num(3,120,20);
  const initial=node('input');initial.type='checkbox';const initialLabel=node('label');initialLabel.append(initial,document.createTextNode(' Ворота открыты в начале'));
  const tool=optionList([['erase','Ластик'],['wall','Стена'],['start','Старт'],['exit','Выход'],['food','Еда + (по порядку)'],['switch','Переключатель'],['gate','Ворота'],['portal0a','Портал A · вход'],['portal0b','Портал A · пара'],['portal1a','Портал B · вход'],['portal1b','Портал B · пара'],['portal2a','Портал C · вход'],['portal2b','Портал C · пара'],['patrol','Патруль + (соседняя клетка)']]);
  const editBoard=node('div',null,'np-grid'),editNote=node('p','','np-status');editNote.setAttribute('role','status');
  const code=node('textarea');code.placeholder='NSP1:{…}';code.rows=4;
  const options=node('div',null,'np-row');options.append(label('Название',title),label('Лимит ходов',limit),initialLabel);
  const size=node('div',null,'np-row');size.append(label('Ширина',width),label('Высота',height),btn('Новое поле',()=>{const w=Number(width.value),h=Number(height.value);if(!Number.isInteger(w)||w<6||w>14||!Number.isInteger(h)||h<6||h>12){note('Размер поля вне диапазона.',true);return;}if(!confirm('Создать пустое поле? Несохранённые изменения будут заменены.'))return;draft={...freshDraft(),width:w,height:h,exit:[w-2,h-2]};syncEdit();}));
  const editorToolbar=node('div',null,'np-row');editorToolbar.append(label('Инструмент',tool),btn('Очистить стены/механику',()=>{if(!confirm('Очистить стены, переключатели, ворота, порталы и патруль?'))return;for(const k of ['walls','switches','gates','portals','patrol'])draft[k]=[];drawEdit();}));
  const saved=optionList([]);
  const savedRow=node('div',null,'np-row');savedRow.append(label('Сохранённые уровни',saved),btn('Открыть',()=>{if(custom[Number(saved.value)]){draft=cloneMap(custom[Number(saved.value)]);syncEdit();}}),btn('Удалить',()=>{const i=Number(saved.value);if(!custom[i]||!confirm('Удалить сохранённый уровень?'))return;const next=custom.filter((_,j)=>j!==i);if(writeCustom(next)){custom=next;refreshOptions();refreshSaved();note('Удалено.');}}));
  const editActions=node('div',null,'np-row');editActions.append(btn('Проверить и играть',()=>{try{loadMap(validDraft());}catch(e){note(e.message,true);}},'np-primary'),btn('Сохранить новый',()=>{try{const m=validDraft();if(custom.length>=MAX_CUSTOM)throw Error('До '+MAX_CUSTOM+' сохранённых уровней.');const next=[...custom,m];if(writeCustom(next)){custom=next;refreshOptions();refreshSaved(custom.length-1);note('Уровень сохранён локально.');}}catch(e){note(e.message,true);}}),btn('Код уровня',()=>{try{code.value=encodeMap(validDraft());code.select();note('Код готов. Скопируйте его.');}catch(e){note(e.message,true);}}),btn('Импорт кода',()=>{try{const m=decodeMap(code.value);draft=cloneMap(m);syncEdit();note('Импортировано в черновик. Проверьте и сохраните.');}catch(e){note(e.message,true);}}));
  edit.append(node('h3','Редактор уровня'),node('p','Нажимайте клетки выбранным инструментом. Номера еды определяют порядок. У порталов заполните обе клетки каждой пары. Добавляйте путь патруля соседними клетками, он идёт туда-обратно. «Проверить и играть» проверяет структуру, но не гарантирует решаемость.','np-muted'),options,size,editorToolbar,editBoard,editNote,editActions,label('Переносимый код NSP1',code),savedRow);
  function writeCustom(next){try{localStorage.setItem(STORAGE,JSON.stringify(next));return true;}catch{note('Не удалось сохранить в браузере. Скопируйте код уровня.',true);return false;}}
  function refreshSaved(index=0){saved.replaceChildren();if(!custom.length){const o=node('option','Нет сохранённых уровней');o.value='-1';saved.append(o);}else custom.forEach((m,i)=>{const o=node('option',m.title);o.value=i;saved.append(o);});if(custom[index])saved.value=String(index);}
  function note(text,error=false){editNote.textContent=text;editNote.classList.toggle('np-error',error);}
  function syncEdit(){title.value=draft.title;width.value=draft.width;height.value=draft.height;limit.value=draft.limit;initial.checked=draft.initialGateOpen;drawEdit();}
  function drawEdit(){renderGrid(editBoard,draft,null,paintCell);note('Еда: '+draft.food.length+' · Патруль: '+draft.patrol.length+' клеток');}
  function validDraft(){
    draft.title=title.value;draft.limit=Number(limit.value);draft.initialGateOpen=initial.checked;
    const candidate=cloneMap(draft);candidate.portals=candidate.portals.filter(pair=>pair.some(Boolean));
    return validateMap(candidate);
  }
  function paintCell(p){
    const t=tool.value;
    if(t==='patrol'){const last=draft.patrol.at(-1);if(last&&Math.abs(last[0]-p[0])+Math.abs(last[1]-p[1])!==1){note('Следующая клетка патруля должна быть соседней.',true);return;}}
    erase(draft,p);
    if(t==='start'||t==='exit')draft[t]=copy(p);
    else if(t.startsWith('portal')){const i=Number(t[6]),j=t[7]==='a'?0:1;while(draft.portals.length<=i)draft.portals.push([null,null]);draft.portals[i][j]=copy(p);}
    else if(t!=='erase')draft[{wall:'walls',food:'food',switch:'switches',gate:'gates',patrol:'patrol'}[t]].push(copy(p));
    drawEdit();
  }
  function show(next){mode=next;play.hidden=next!=='play';edit.hidden=next!=='edit';playTab.setAttribute('aria-pressed',String(next==='play'));workshopTab.setAttribute('aria-pressed',String(next==='edit'));}
  refreshOptions();refreshSaved();syncEdit();show('play');draw();container.replaceChildren(root);
  return ()=>{root.removeEventListener('keydown',keys);if(root.parentNode===container)root.remove();};
}
