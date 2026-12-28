/* Neon Snake Adventure replay data. This module never touches the classic profile. */
export const REPLAY_STORAGE_KEY = 'mil1n.neon-snake.adventure.replays.v1';
export const REPLAY_LIMITS = Object.freeze({ frames: 1200, replayChars: 340000, archiveChars: 1250000, runs: 6 });
const VERSION = 1;
let serial = 0;
const nextId = () => 'run-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + (++serial).toString(36));
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const bounded = (value, min, max, fallback = min) => integer(value, min, max) ? value : fallback;
const obj = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const clean = (value, max, fallback = '') => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max) : fallback;
const seedOf = seed => typeof seed === 'number' && Number.isFinite(seed) ? String(seed) : clean(seed, 100);
const modeOf = mode => clean(mode, 40, 'adventure') || 'adventure';
const stageOf = stage => bounded(stage, 0, 1000000, 0);
const tickOf = tick => bounded(tick, 0, 1000000000, 0);
const scoreOf = score => bounded(score, 0, Number.MAX_SAFE_INTEGER, 0);
function assert(condition, message) { if (!condition) throw new RangeError(message); }
const sameRun = (a,b) => a.mode === modeOf(b.mode) && a.seed === seedOf(b.seed)
  && a.width === b.width && a.height === b.height;

function cell(point, width, height) {
  if (!obj(point) || !integer(point.x, 0, width-1) || !integer(point.y, 0, height-1)) return null;
  return point.y*width + point.x;
}
function cells(points,width,height) {
  return Array.isArray(points) ? points.slice(0,width*height).map(p=>cell(p,width,height)).filter(p=>p!==null) : [];
}
const point = (index,width) => ({x:index%width,y:Math.floor(index/width)});
function frame(run,width,height) {
  const bossCell=cell(run.boss,width,height);
  const maxHp=bounded(run.boss?.maxHp,1,1000000,1);
  return {
    tick:tickOf(run.tick), stage:stageOf(run.stage), score:scoreOf(run.score),
    body:cells(run.body,width,height), walls:cells(run.walls,width,height),
    food:cell(run.food,width,height), hazards:cells(run.hazards,width,height), warnings:cells(run.warnings,width,height),
    boss:bossCell===null ? null : {cell:bossCell,hp:bounded(run.boss?.hp,0,maxHp,0),maxHp,name:clean(run.boss?.name,60)},
    phase:clean(run.phase,32), biome:clean(run.biome?.name??run.biome,48), reason:clean(run.reason,100),
    dir:obj(run.dir) ? clean((run.dir.x??0)+','+(run.dir.y??0),12) : typeof run.dir==='number' ? clean(String(run.dir),12) : clean(run.dir,12),
    collected:bounded(run.collected,0,1000000000,0), goal:bounded(run.goal,0,1000000000,0)
  };
}

export function createRecorder(run) {
  const width=bounded(run?.width,4,40,20),height=bounded(run?.height,4,40,20);
  const rec={version:VERSION,id:nextId(),mode:modeOf(run?.mode),seed:seedOf(run?.seed),width,height,
    createdAt:new Date().toISOString(),frames:[],truncated:false,frameChars:0};
  if(run)capture(rec,run);
  return rec;
}

// Each capture snapshots only bounded gameplay values, never stores mutable run object references.
// Repeated capture of the same stage/tick replaces the previous snapshot (pause, upgrade or food state).
export function capture(rec,run) {
  if(!rec || !run || rec.truncated || !sameRun(rec,run))return false;
  const next=frame(run,rec.width,rec.height);
  const prev=rec.frames.at(-1),replace=prev&&prev.tick===next.tick&&prev.stage===next.stage;
  if(prev && !replace && (next.stage<prev.stage || (next.stage===prev.stage&&next.tick<prev.tick))) return false;
  const size=JSON.stringify(next).length+1;
  const chars=rec.frameChars+size-(replace?JSON.stringify(prev).length+1:0);
  if((!replace&&rec.frames.length>=REPLAY_LIMITS.frames)||chars>REPLAY_LIMITS.replayChars-2000){rec.truncated=true;return false;}
  if(replace)rec.frames[rec.frames.length-1]=next;else rec.frames.push(next);
  rec.frameChars=chars;return true;
}

export function finish(rec,run) {
  assert(rec&&run&&sameRun(rec,run),'Повтор относится к другой игре.');
  capture(rec,run);
  return validateReplay({
    version:VERSION,id:rec.id,mode:rec.mode,seed:rec.seed,width:rec.width,height:rec.height,
    score:scoreOf(run.score),stage:stageOf(run.stage),tick:tickOf(run.tick),reason:clean(run.reason,100),
    createdAt:rec.createdAt,truncated:Boolean(rec.truncated),frames:rec.frames
  });
}

function checkedText(value,max,message) {
  assert(typeof value==='string' && value.length<=max && clean(value,max)===value,message);
  return value;
}
function checkedCell(value,total,optional=false) {
  if(optional && value===null)return null;
  assert(integer(value,0,total-1),'Некорректная координата повтора.');
  return value;
}
function checkedCells(value,total) {
  assert(Array.isArray(value)&&value.length<=total,'Некорректный список клеток повтора.');
  return value.map(v=>checkedCell(v,total));
}
function checkedFrame(value,total) {
  assert(obj(value)&&integer(value.tick,0,1000000000)&&integer(value.stage,0,1000000)
    &&integer(value.score,0,Number.MAX_SAFE_INTEGER),'Некорректные данные кадра.');
  let boss=null;
  if(value.boss!==null){
    const b=value.boss;
    assert(obj(b)&&integer(b.maxHp,1,1000000)&&integer(b.hp,0,b.maxHp),'Некорректные данные босса.');
    boss={cell:checkedCell(b.cell,total),hp:b.hp,maxHp:b.maxHp,name:checkedText(b.name,60,'Некорректное имя босса.')};
  }
  assert(integer(value.goal,0,1000000000)&&integer(value.collected,0,1000000000),'Некорректная цель повтора.');
  return {tick:value.tick,stage:value.stage,score:value.score,body:checkedCells(value.body,total),
    walls:checkedCells(value.walls,total),food:checkedCell(value.food,total,true),hazards:checkedCells(value.hazards,total),warnings:checkedCells(value.warnings??[],total),boss,
    phase:checkedText(value.phase,32,'Некорректное состояние кадра.'),
    biome:checkedText(value.biome,48,'Некорректная зона кадра.'),
    reason:checkedText(value.reason,100,'Некорректная причина.'),
    dir:checkedText(value.dir,12,'Некорректное направление.'),
    collected:value.collected,goal:value.goal};
}

export function validateReplay(source) {
  const raw=typeof source==='string'?(assert(source.length<=REPLAY_LIMITS.replayChars,'Файл повтора слишком большой.'),JSON.parse(source)):source;
  assert(obj(raw)&&raw.version===VERSION&&typeof raw.id==='string'&&/^run-[A-Za-z0-9_-]{1,80}$/.test(raw.id),'Неизвестный формат повтора Neon Snake.');
  assert(integer(raw.width,4,40)&&integer(raw.height,4,40),'Некорректный размер поля.');
  const mode=checkedText(raw.mode,40,'Некорректный режим.');
  const seed=checkedText(raw.seed,100,'Некорректное зерно.');
  assert(mode.length>0&&integer(raw.score,0,Number.MAX_SAFE_INTEGER)&&integer(raw.stage,0,1000000)&&integer(raw.tick,0,1000000000),'Некорректный итог повтора.');
  assert(typeof raw.truncated==='boolean'&&typeof raw.createdAt==='string'&&raw.createdAt.length<=35&&Number.isFinite(Date.parse(raw.createdAt)),'Некорректная дата повтора.');
  assert(Array.isArray(raw.frames)&&raw.frames.length>0&&raw.frames.length<=REPLAY_LIMITS.frames,'Некорректное количество кадров.');
  const frames=raw.frames.map(v=>checkedFrame(v,raw.width*raw.height));
  for(let i=1;i<frames.length;i++){
    const a=frames[i-1],b=frames[i];
    assert(b.stage>a.stage||(b.stage===a.stage&&b.tick>a.tick),'Кадры повтора расположены не по порядку.');
  }
  const last=frames.at(-1);
  assert(raw.stage>last.stage || raw.stage===last.stage&&raw.tick>=last.tick,'Итог повтора предшествует кадрам.');
  assert(raw.score>=last.score&&(!raw.truncated?raw.score===last.score&&raw.stage===last.stage&&raw.tick===last.tick:true),'Итог повтора не соответствует последнему кадру.');
  const result={version:VERSION,id:raw.id,mode,seed,width:raw.width,height:raw.height,score:raw.score,stage:raw.stage,
    tick:raw.tick,reason:checkedText(raw.reason,100,'Некорректная причина.'),createdAt:new Date(raw.createdAt).toISOString(),
    truncated:raw.truncated,frames};
  assert(JSON.stringify(result).length<=REPLAY_LIMITS.replayChars,'Файл повтора слишком большой.');
  return result;
}
function defaultStorage() {try{return globalThis.localStorage;}catch{return null;}}
function keyOf(replay){return JSON.stringify([replay.mode,replay.seed]);}
const better=(a,b)=>a.score>b.score || a.score===b.score&&a.stage>b.stage ||
  a.score===b.score&&a.stage===b.stage&&a.tick>b.tick;
export function mergeArchive(archive,replay) {
  const incoming=validateReplay(replay), map=new Map();
  for(const entry of [...archive,incoming]){
    const previous=map.get(keyOf(entry));
    if(!previous||better(entry,previous))map.set(keyOf(entry),entry);
  }
  const result=[...map.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.score-a.score).slice(0,REPLAY_LIMITS.runs);
  while(result.length>1&&JSON.stringify(result).length>REPLAY_LIMITS.archiveChars)result.pop();
  return result;
}
export function loadArchive(storage=defaultStorage()) {
  try {
    const raw=storage?.getItem(REPLAY_STORAGE_KEY);if(!raw||raw.length>REPLAY_LIMITS.archiveChars)return [];
    const items=JSON.parse(raw);if(!Array.isArray(items)||items.length>REPLAY_LIMITS.runs)return [];
    let records=[];
    for(const entry of items){try{records=mergeArchive(records,entry);}catch{/* Skip a damaged individual replay. */}}
    return records;
  }catch{return [];}
}
// A storage denial never breaks the live game. The returned array remains usable in memory.
export function saveArchive(replay,storage=defaultStorage()) {
  const result=mergeArchive(loadArchive(storage),replay);
  try{if(!storage)throw Error('storage');storage.setItem(REPLAY_STORAGE_KEY,JSON.stringify(result));}
  catch{Object.defineProperty(result,'storageFailed',{value:true});}
  return result;
}
export function bestReplay(archive,run) {
  return Array.isArray(archive)? archive.filter(r=>sameRun(r,run)).reduce((best,r)=>!best||better(r,best)?r:best,null):null;
}
export function ghostAt(replay,run) {
  if(!replay||!run||!sameRun(replay,run))return [];
  const target=replay.frames.findLast(f=>f.stage===stageOf(run.stage)&&f.tick===tickOf(run.tick));
  return target?target.body.map(index=>point(index,replay.width)):[];
}

const STYLE=`
.neon-replays{display:grid;gap:12px;min-width:0;max-width:100%;margin-top:16px;padding:14px;border:1px solid #5960a055;border-radius:16px}
.neon-replays h2,.neon-replays p{margin:0}.neon-replays .replay-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:end}
.neon-replays label{display:grid;gap:4px;min-width:0}.neon-replays select,.neon-replays button{max-width:100%;min-height:40px;padding:7px 10px}
.neon-replays select{background:#12192c;color:#f3f5ff;border:1px solid #7882a65e;border-radius:8px}.neon-replays .replay-select{flex:1 1 220px}
.neon-replays .replay-board{display:block;width:min(100%,400px);height:auto;max-height:400px;margin:auto;background:#091022;border:1px solid #566387;border-radius:12px}
.neon-replays input[type=range]{width:100%;accent-color:#51f3d9}
.neon-replays .replay-meta{font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.neon-replays .replay-status{min-height:1.2em;overflow-wrap:anywhere}.neon-replays :focus-visible{outline:2px solid #73e5ff;outline-offset:3px}
`;

export function mountReplay(container,ctx={}) {
  if(!container)throw TypeError('Не найден контейнер повтора.');
  const doc=container.ownerDocument||document,storage=Object.hasOwn(ctx,'storage')?ctx.storage:defaultStorage();
  const el=(tag,text='',cls='')=>{const n=doc.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
  const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n;};
  const label=(title,node,cls='')=>{const n=el('label','',cls);node.setAttribute('aria-label',title);n.append(el('span',title),node);return n;};
  let archive=loadArchive(storage),selected=null,index=0,playing=false,timer,disposed=false,speed=1;
  const status=el('p','','replay-status');status.setAttribute('role','status');
  const picker=el('select'),play=button('Воспроизвести',()=>{if(!selected)return;playing?pause():start();});
  const backward=button('← Кадр',()=>{pause();seek(index-1);});
  const forward=button('Кадр →',()=>{pause();seek(index+1);});
  const speedInput=el('select');
  for(const value of [0.5,1,2,4]){const opt=el('option',value+'×');opt.value=String(value);speedInput.append(opt);}
  speedInput.value='1';speedInput.onchange=()=>{speed=Number(speedInput.value)||1;if(playing)schedule();};
  const range=el('input');range.type='range';range.min='0';range.max='0';range.value='0';range.step='1';range.oninput=()=>{pause();seek(Number(range.value));};
  const board=el('canvas','','replay-board');board.width=400;board.height=400;board.setAttribute('role','img');board.setAttribute('aria-label','Поле повтора Neon Snake');
  const meta=el('p','','replay-meta');
  const ghost=button('Выбрать как призрак',()=>{if(selected){ctx.onSelect?.(selected);status.textContent='Призрак выбран. Он появится только в том же режиме и с тем же зерном.';}});
  const retry=button('Повторить seed',()=>{if(selected){if(typeof ctx.onRetry==='function')ctx.onRetry(selected);else ctx.onSelect?.(selected);status.textContent='Режим и зерно подготовлены. Начните игру своей кнопкой старта.';}});
  const clearGhost=button('Без призрака',()=>{ctx.onSelect?.(null);status.textContent='Призрак выключен.';});
  const exportBtn=button('Скачать JSON',()=>{
    if(!selected)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(selected)],{type:'application/json;charset=utf-8'}));
    const a=el('a');a.href=url;a.download='neon-snake-replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);
  });
  const file=el('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
  const importBtn=button('Импорт JSON',()=>file.click());
  file.onchange=async()=>{
    const chosen=file.files?.[0];if(!chosen)return;
    try{
      assert(chosen.size<=REPLAY_LIMITS.replayChars*3,'Файл повтора слишком большой.');
      const incoming=validateReplay(await chosen.text());
      const merged=mergeArchive(archive,incoming);
      try{if(!storage)throw Error('storage');storage.setItem(REPLAY_STORAGE_KEY,JSON.stringify(merged));status.textContent='Повтор проверен и добавлен, если он улучшает результат.';}
      catch{status.textContent='Повтор проверен, но хранится только до закрытия страницы.';}
      archive=merged;refresh(archive);
    }catch(error){status.textContent=error.message||'Не удалось импортировать повтор.';}
    finally{file.value='';}
  };
  const top=el('div','','replay-controls');top.append(label('Лучшие повторы',picker,'replay-select'),retry,ghost,clearGhost);
  const controls=el('div','','replay-controls');controls.append(play,backward,forward,label('Скорость',speedInput),exportBtn,importBtn,file);
  container.classList.add('neon-replays');container.replaceChildren(el('style',STYLE),el('h2','Повторы и призрак'),el('p','Локальные записи лучших результатов Adventure. Призрак сравнивается только в совпадающем режиме и с совпадающим зерном.'),top,board,meta,label('Кадр',range),controls,status);
  picker.onchange=()=>{pause();selected=archive.find(r=>r.id===picker.value)||null;index=0;update();};
  function pause(){playing=false;clearTimeout(timer);play.textContent='Воспроизвести';}
  function schedule(){clearTimeout(timer);if(!playing||disposed||!selected)return;timer=setTimeout(()=>{
    if(index>=selected.frames.length-1){pause();return;}
    seek(index+1);if(index>=selected.frames.length-1)pause();else schedule();
  },Math.max(35,135/speed));}
  function start(){if(index>=selected.frames.length-1)seek(0);playing=true;play.textContent='Пауза';schedule();}
  function seek(value){if(!selected)return;index=Math.max(0,Math.min(selected.frames.length-1,value));range.value=String(index);draw();backward.disabled=index===0;forward.disabled=index===selected.frames.length-1;}
  function draw(){
    const c=board.getContext('2d');if(!c)return;
    c.fillStyle='#091022';c.fillRect(0,0,400,400);
    if(!selected){meta.textContent='Пока нет сохранённых повторов.';return;}
    const f=selected.frames[index],dx=400/selected.width,dy=400/selected.height;
    const fill=(cell,color,margin=1)=>{
      if(cell===null)return;const p=point(cell,selected.width);c.fillStyle=color;c.fillRect(p.x*dx+margin,p.y*dy+margin,Math.max(1,dx-2*margin),Math.max(1,dy-2*margin));
    };
    c.strokeStyle='#27324c';c.lineWidth=.5;
    for(let x=0;x<=selected.width;x++){c.beginPath();c.moveTo(x*dx,0);c.lineTo(x*dx,400);c.stroke();}
    for(let y=0;y<=selected.height;y++){c.beginPath();c.moveTo(0,y*dy);c.lineTo(400,y*dy);c.stroke();}
    for(const wall of f.walls)fill(wall,'#697597');
    for(const warning of f.warnings)fill(warning,'#51442f',3);
    for(const hazard of f.hazards)fill(hazard,'#d58b39',2);
    fill(f.food,'#f65a85',3);
    if(f.boss)fill(f.boss.cell,'#ffb742',2);
    f.body.forEach((v,i)=>fill(v,i===0?'#abffe1':'#39c9b9',1));
    meta.textContent='Кадр '+(index+1)+'/'+selected.frames.length+' · этап '+f.stage+' · ход '+f.tick+' · счёт '+f.score+
      (f.biome?' · '+f.biome:'')+(f.boss?' · '+(f.boss.name||'Босс')+' '+f.boss.hp+'/'+f.boss.maxHp:'')+(selected.truncated?' · запись ограничена по размеру':'');
    board.setAttribute('aria-label','Поле: этап '+f.stage+', ход '+f.tick+', счёт '+f.score);
  }
  function update(){
    range.disabled=play.disabled=exportBtn.disabled=ghost.disabled=retry.disabled=!selected;
    range.max=selected?String(selected.frames.length-1):'0';range.value=String(index);
    backward.disabled=!selected||index===0;forward.disabled=!selected||index>=selected.frames.length-1;draw();
  }
  function refresh(records){
    pause();
    const previous=selected?.id||picker.value;
    if(Array.isArray(records)){let safe=[];for(const r of records){try{safe=mergeArchive(safe,r);}catch{}}archive=safe;}
    else archive=loadArchive(storage);
    if(records?.storageFailed)status.textContent='Хранилище недоступно; последние повторы доступны до закрытия страницы.';
    picker.replaceChildren(...archive.map(r=>{const o=el('option',r.mode+' · '+(r.seed||'—')+' · '+r.score+' очков'+(r.truncated?' · неполная запись':''));o.value=r.id;return o;}));
    if(!archive.length){const empty=el('option','Нет повторов');empty.value='';picker.append(empty);}
    picker.disabled=!archive.length;
    selected=archive.find(r=>r.id===previous)||archive[0]||null;picker.value=selected?.id||'';index=0;update();
  }
  refresh(archive);
  return {refresh,dispose(){disposed=true;pause();}};
}
