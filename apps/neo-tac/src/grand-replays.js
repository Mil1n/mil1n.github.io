/* Canonical, private-by-default replay storage. Existing profile/history is read-only. */
(function () {
  'use strict';
  const rules = typeof module === 'object' ? require('./rules') : Rules;
  const KEY = 'replay-library-v1', MAX_ARCHIVE = 60, MAX_MOVES = 100, MAX_JSON = 384 * 1024;
  const SCHEMA = 'neotac-replay-library-v1';
  const validModes = new Set([...rules.modes, 'daily']);
  const plain = o => !!o && typeof o === 'object' && !Array.isArray(o) &&
    (Object.getPrototypeOf(o) === Object.prototype || Object.getPrototypeOf(o) === null);
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const fail = code => { throw new Error(code); };
  const names = {
    classic:['Классика','Classic'], infinity:['Бесконечность','Infinity'], blitz:['Блиц','Blitz'],
    ultimate:['Ультимейт','Ultimate'], powerups:['Суперсилы','Power-Ups'], timed:['На время','Timed'],
    survival:['Выживание','Survival'], big:['Поле 5×5','Big Board'], gomoku:['Гомоку 7×7','Gomoku 7×7'],
    misere:['Анти-крестики','Reverse rule'], daily:['Задача дня','Daily puzzle'], online:['Онлайн','Online']
  };
  function validDay(day) {
    return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      day >= '1970-01-01' && day <= '9999-12-31' &&
      Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day;
  }
  function same(a,b) {
    if (typeof b !== 'object' || b === null) return a === b;
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every((v,i)=>same(a[i],v));
    return plain(a) && Object.keys(a).length === Object.keys(b).length &&
      Object.keys(b).every(k=>own(a,k)&&same(a[k],b[k]));
  }
  function canonical(mode,first,day,seconds) {
    if (!validModes.has(mode) || !['X','O'].includes(first)) fail('invalid');
    if (mode === 'daily' && (!validDay(day) || first !== 'X')) fail('invalid');
    if (mode === 'timed' && ![30,60,90].includes(seconds)) fail('invalid');
    return rules.start(mode,{first,...(mode==='daily'?{day}:{}),...(mode==='timed'?{seconds}:{})});
  }
  function reconstruct(raw, history = false) {
    if (!plain(raw)) fail('invalid');
    if (['timeout','forfeit','left','disconnect','resign'].includes(raw.reason)) fail('externalResult');
    let mode,first,day,seconds,initial;
    if (history) {
      if (!plain(raw.initial)) fail('unsupported');
      mode=raw.initial.mode;first=raw.initial.turn;day=mode==='daily'?raw.day:undefined;
      seconds=mode==='timed'?raw.initial.clocks?.X/1000:undefined;
      initial=canonical(mode,first,day,seconds);
      if (!same(raw.initial,initial)) fail('nonCanonical');
    } else {
      mode=raw.mode;first=raw.first;day=mode==='daily'?raw.day:undefined;seconds=mode==='timed'?raw.seconds:undefined;
      const allowed=new Set(['mode','first','moves','winner','reason',...(mode==='daily'?['day']:[]),...(mode==='timed'?['seconds']:[])]);
      if (Object.keys(raw).some(k=>!allowed.has(k))) fail('invalid');
      initial=canonical(mode,first,day,seconds);
    }
    if (!Array.isArray(raw.moves) || !raw.moves.length || raw.moves.length>MAX_MOVES) fail('invalid');
    let g=initial;
    const positions=[g], moves=[];
    const clocked=['blitz','timed'].includes(mode);
    for(const action of raw.moves){
      if(!plain(action)||!Number.isInteger(action.i)||(own(action,'power')&&typeof action.power!=='string'))fail('invalid');
      if(!history&&Object.keys(action).some(k=>!['i','power','elapsed'].includes(k)))fail('invalid');
      if(own(action,'player')&&action.player!==g.turn)fail('illegal');
      const power=action.power??'';
      if(power!==''&&!rules.powers.includes(power))fail('illegal');
      if(clocked&&(!Number.isInteger(action.elapsed)||action.elapsed<0||action.elapsed>90000))fail('invalid');
      if(!clocked&&own(action,'elapsed')&&(!Number.isFinite(action.elapsed)||action.elapsed<0))fail('invalid');
      const clean={i:action.i,...(power?{power}:{}),...(clocked?{elapsed:action.elapsed}:{})};
      const next=rules.play(g,clean);
      if(!next||next.reason==='timeout')fail('illegal');
      moves.push(clean);g=next;positions.push(g);
    }
    if(!['X','O','draw'].includes(g.winner))fail('externalResult');
    if(raw.winner!==g.winner||(!history&&raw.reason!==g.reason)||(history&&raw.reason!==undefined&&raw.reason!==g.reason))fail('result');
    const record={mode,first,...(mode==='daily'?{day}:{}),...(mode==='timed'?{seconds}:{}),moves,winner:g.winner,reason:g.reason};
    return {record,positions};
  }
  const normalizeHistory = raw => reconstruct(raw,true).record;
  const validateReplay = raw => reconstruct(raw,false).record;
  const playback = raw => reconstruct(raw,false).positions;
  const fingerprint = record => JSON.stringify(record);
  function checkedArchive(raw) {
    if (!Array.isArray(raw)||raw.length>MAX_ARCHIVE)fail('storage');
    const out=[],seen=new Set();
    for(const item of raw){
      const record=validateReplay(item), key=fingerprint(record);
      if(seen.has(key))fail('storage');
      seen.add(key);out.push(record);
    }
    return out;
  }
  function mergeArchive(current,incoming) {
    const old=checkedArchive(current);
    if(!Array.isArray(incoming)||incoming.length>MAX_ARCHIVE)fail('invalid');
    const seen=new Set(old.map(fingerprint)),records=old.slice(),added=[];
    let duplicates=0,full=0;
    for(const raw of incoming){
      const record=validateReplay(raw),key=fingerprint(record);
      if(seen.has(key)){duplicates++;continue;}
      seen.add(key);
      if(records.length>=MAX_ARCHIVE){full++;continue;}
      records.push(record);added.push(record);
    }
    return {records,added,duplicates,full};
  }
  function encodeArchive(records) {
    return JSON.stringify({schema:SCHEMA,records:checkedArchive(records)},null,2)+'\n';
  }
  function parseArchive(text) {
    if(typeof text!=='string'||text.length>MAX_JSON||new TextEncoder().encode(text).length>MAX_JSON)fail('tooLarge');
    let parsed;
    try{parsed=JSON.parse(text);}catch{fail('invalid');}
    if(!plain(parsed)||Object.keys(parsed).length!==2||parsed.schema!==SCHEMA||!Array.isArray(parsed.records)||!parsed.records.length||parsed.records.length>MAX_ARCHIVE)fail('invalid');
    return parsed.records.map(validateReplay);
  }
  function archive(ctx){return checkedArchive(ctx.load(KEY,[]));}
  function saved(ctx,records){return ctx.save(KEY,records)!==false;}
  function add(ctx,entry){
    try{
      const normalized=normalizeHistory(entry);
      const merged=mergeArchive(archive(ctx),[normalized]);
      return merged.added.length===1&&saved(ctx,merged.records);
    }catch{return false;}
  }

  function mount(ctx){
    const tr=ctx.tr||((ru,en)=>ctx.lang==='en'?en:ru), root=ctx.root;
    const text=(ru,en)=>tr(ru,en);
    const modeName=mode=>names[mode]?text(...names[mode]):text('Партия','Game');
    const outcome=winner=>winner==='draw'?text('Ничья','Draw'):text('Победитель: ','Winner: ')+winner;
    const messages={
      unsupported:['Нет полного повтора','No complete replay'],
      externalResult:['Результат не подтверждается ходами (время или выход)','Result cannot be verified from moves (timeout or forfeit)'],
      nonCanonical:['Нестандартная начальная позиция','Non-canonical starting position'],
      illegal:['Недопустимый ход','Illegal move'], result:['Результат не совпадает с ходами','Result does not match moves'],
      invalid:['Некорректный формат или ход','Invalid replay format or move'],
      tooLarge:['Файл слишком большой','File is too large'], storage:['Архив повреждён; ничего не перезаписано','Archive is damaged; nothing was overwritten']
    };
    const errorText=e=>text(...(messages[e?.message]||messages.invalid));
    const make=(tag,label,cls)=>{const el=document.createElement(tag);if(label!==undefined)el.textContent=label;if(cls)el.className=cls;return el;};
    const button=(label,fn)=>{const b=make('button',label,'ga-btn');b.type='button';b.addEventListener('click',fn);return b;};
    const card=()=>make('section',undefined,'ga-card');
    const row=()=>{const el=make('div',undefined,'ga-row');el.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';return el;};
    const heading=make('h2',text('Библиотека повторов','Replay Library'));
    const intro=make('p',text('Закрепите любимые партии из последних 20. Архив независим от профиля; максимум 60 повторов. Экспорт содержит только ходы, правила и проверенный результат.','Pin favorite games from the last 20. The separate archive keeps up to 60 replays. Exports contain only moves, rules and verified results.'));
    const status=make('p');status.setAttribute('role','status');
    const library=card(),viewer=card(),recent=card(),transfer=card();
    const list=make('div'),recentList=make('div'),preview=make('div');
    let records=[], storageOK=true, current=null, positions=[],step=0,timer=null,disposed=false, pending=null, importEpoch=0;
    const notice=msg=>{status.textContent=msg;};
    const stop=()=>{if(timer!==null){clearInterval(timer);timer=null;}};
    ctx.onCleanup?.(()=>{stop();disposed=true;pending=null;});
    function read(){try{records=archive(ctx);storageOK=true;}catch(e){records=[];storageOK=false;notice(errorText(e));}}
    const titleFor=r=>modeName(r.mode)+' · '+outcome(r.winner)+' · '+r.moves.length+' '+text('ходов','moves');
    function open(record){stop();current=record;positions=playback(record);step=0;renderViewer();}
    function setStep(n){step=Math.max(0,Math.min(positions.length-1,n));if(step===positions.length-1)stop();renderViewer();}
    function renderViewer(){
      viewer.replaceChildren(make('h3',text('Просмотр','Playback')));
      if(!current){viewer.append(make('p',text('Выберите партию из архива или истории.','Choose a replay from the archive or history.')));return;}
      const g=positions[step], ultimate=g.mode==='ultimate';
      viewer.append(make('strong',titleFor(current)));
      const info=make('p',text('Ход ','Move ')+step+'/'+(positions.length-1)+' · '+(g.winner?outcome(g.winner):text('Следующий: ','Next: ')+g.turn));
      info.setAttribute('aria-live','polite');viewer.append(info);
      const grid=(values,start,cols,zone)=>{
        const board=make('div');board.style.cssText='display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:3px;min-width:0';
        if(zone!==undefined){
          board.style.outline=zone===g.target?'2px solid #6be4fd':'1px solid #8296b355';
          board.style.borderRadius='5px';board.style.padding='3px';
        }
        values.forEach((value,k)=>{
          const index=start+k,cell=make('span',value||'·');
          cell.style.cssText='display:grid;place-items:center;aspect-ratio:1;border-radius:4px;background:rgba(120,147,179,.16);font-size:clamp(.65rem,3vw,1.3rem);font-weight:750;color:'+(value==='X'?'#6be4fd':value==='O'?'#f5a8ff':'inherit')+';';
          if(index===g.last)cell.style.outline='2px solid currentColor';
          if(g.line.includes(ultimate?Math.floor(index/9):index))cell.style.background='rgba(55,210,165,.35)';
          cell.setAttribute('aria-label',text('Клетка ','Cell ')+(index+1)+': '+(value||text('пусто','empty')));
          board.append(cell);
        });return board;
      };
      const board=make('div');board.style.cssText='max-width:380px;margin:12px auto;width:100%;';
      if(ultimate){
        board.style.display='grid';board.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';board.style.gap='6px';
        for(let z=0;z<9;z++){const zone=grid(g.board.slice(z*9,z*9+9),z*9,3,z);zone.setAttribute('aria-label',text('Мини-поле ','Zone ')+(z+1)+(g.zones[z]?' · '+g.zones[z]:''));if(g.zones[z])zone.style.opacity='.62';board.append(zone);}
      }else board.append(grid(g.board,0,Math.sqrt(g.board.length)));
      viewer.append(board);
      if(step>0){
        const move=current.moves[step-1];
        const powers={swap:text('Замена','Swap'),block:text('Блок','Block'),double:text('Дубль','Double')};
        viewer.append(make('p',text('Клетка ','Cell ')+(move.i+1)+(move.power?' · '+powers[move.power]:'')));
      }
      const controls=row();
      const back=button(text('← Назад','← Back'),()=>{stop();setStep(step-1);});back.disabled=step===0;
      const play=button(timer!==null?text('Пауза','Pause'):text('▶ Играть','▶ Play'),()=>{
        if(timer!==null){stop();renderViewer();return;}
        if(step===positions.length-1)step=0;
        timer=setInterval(()=>{if(!disposed)setStep(step+1);else stop();},650);renderViewer();
      });
      const next=button(text('Вперёд →','Next →'),()=>{stop();setStep(step+1);});next.disabled=step===positions.length-1;
      const slider=make('input');slider.type='range';slider.min='0';slider.max=String(positions.length-1);slider.value=String(step);slider.setAttribute('aria-label',text('Шаг повтора','Replay step'));slider.style.maxWidth='100%';
      slider.addEventListener('change',()=>{stop();setStep(Number(slider.value));});
      controls.append(back,play,next);viewer.append(controls,slider);
    }
    function download(items){
      const data=encodeArchive(items), blob=new Blob([data],{type:'application/json'});
      const url=URL.createObjectURL(blob), a=make('a');a.href=url;a.download='neotac-replays.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function renderLists(){
      list.replaceChildren();recentList.replaceChildren();
      list.append(make('p',text('Закреплено: ','Pinned: ')+records.length+'/'+MAX_ARCHIVE));
      if(!records.length)list.append(make('p',text('Пока нет сохранённых партий.','No saved replays yet.')));
      for(const record of records){
        const controls=row(),label=make('span',titleFor(record));label.style.flex='1 1 165px';
        controls.append(label,button(text('Смотреть','Watch'),()=>open(record)),button(text('JSON','JSON'),()=>download([record])));
        const remove=button(text('Убрать','Unpin'),()=>{
          if(!confirm(text('Убрать повтор из архива? История профиля не изменится.','Unpin this replay? Profile history remains unchanged.')))return;
          try{
            const next=archive(ctx).filter(r=>fingerprint(r)!==fingerprint(record));
            if(!saved(ctx,next))fail('storage');read();renderLists();notice(text('Повтор убран из архива.','Replay unpinned.'));
          }catch(e){notice(errorText(e));}
        });controls.append(remove);list.append(controls);
      }
      const seen=new Set(records.map(fingerprint));
      const history=Array.isArray(ctx.profile?.history)?ctx.profile.history.slice(0,20):[];
      if(!history.length)recentList.append(make('p',text('Нет недавних партий.','No recent games.')));
      for(const entry of history){
        const controls=row();
        let r;
        try{r=normalizeHistory(entry);}catch(e){
          controls.append(make('span',modeName(entry?.mode)+' · '+errorText(e)));recentList.append(controls);continue;
        }
        const label=make('span',titleFor(r));label.style.flex='1 1 165px';
        const pinned=seen.has(fingerprint(r));
        const pin=button(pinned?text('★ Закреплено','★ Pinned'):text('☆ Закрепить','☆ Pin'),()=>{
          if(add(ctx,entry)){read();renderLists();notice(text('Повтор сохранён.','Replay pinned.'));}
          else notice(text('Не удалось сохранить: архив заполнен или недоступен.','Could not save: archive full or unavailable.'));
        });pin.disabled=pinned||records.length>=MAX_ARCHIVE||!storageOK;
        controls.append(label,button(text('Смотреть','Watch'),()=>open(r)),pin);recentList.append(controls);
      }
      exportAll.disabled=!records.length||!storageOK;
    }
    function showPreview(incoming){
      pending=incoming;preview.replaceChildren();
      const result=mergeArchive(archive(ctx),incoming);
      preview.append(make('p',text('Проверено: ','Validated: ')+incoming.length+' · '+text('Новые: ','New: ')+result.added.length+' · '+text('Дубликаты: ','Duplicates: ')+result.duplicates+' · '+text('Нет места: ','No space: ')+result.full));
      for(const r of result.added.slice(0,6))preview.append(make('p',titleFor(r)));
      if(result.added.length>6)preview.append(make('p','+'+(result.added.length-6)));
      const controls=row(),confirmImport=button(text('Подтвердить импорт','Confirm import'),()=>{
        if(!pending)return;
        try{
          const checked=mergeArchive(archive(ctx),pending);
          if(!checked.added.length){pending=null;preview.replaceChildren();return;}
          if(!saved(ctx,checked.records))fail('storage');
          pending=null;preview.replaceChildren();read();renderLists();
          notice(text('Добавлено повторов: ','Imported replays: ')+checked.added.length);
        }catch(e){notice(errorText(e));}
      });confirmImport.disabled=!result.added.length;
      controls.append(confirmImport,button(text('Отмена','Cancel'),()=>{pending=null;preview.replaceChildren();}));preview.append(controls);
    }
    const exportAll=button(text('Экспорт всего архива','Export entire archive'),()=>download(records));
    const importLabel=make('label',text('Импорт JSON (предпросмотр перед сохранением)','Import JSON (preview before saving)'));
    const file=make('input');file.type='file';file.accept='.json,application/json';file.style.maxWidth='100%';
    file.addEventListener('change',async()=>{
      const selected=file.files?.[0], epoch=++importEpoch;file.value='';pending=null;preview.replaceChildren();if(!selected)return;
      try{
        if(selected.size>MAX_JSON)fail('tooLarge');
        const incoming=parseArchive(await selected.text());if(disposed||epoch!==importEpoch)return;showPreview(incoming);
      }catch(e){if(!disposed&&epoch===importEpoch)notice(errorText(e));}
    });
    importLabel.append(file);
    transfer.append(make('h3',text('Перенос между устройствами','Transfer between devices')),exportAll,importLabel,preview);
    library.append(make('h3',text('Избранное','Favorites')),list);
    recent.append(make('h3',text('Последние партии','Recent games')),recentList);
    root.replaceChildren(heading,intro,status,library,viewer,recent,transfer);
    read();renderLists();renderViewer();
  }
  const api={mount,add,normalizeHistory,validateReplay,playback,mergeArchive,parseArchive,encodeArchive,checkedArchive,KEY,MAX_ARCHIVE,MAX_JSON};
  if(typeof module==='object')module.exports=api;
  else (window.GrandFeatures ||= {}).replays=api;
})();
