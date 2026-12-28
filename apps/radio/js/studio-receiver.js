/* Radio Studio — a virtual retro receiver, wired only to the existing player. */
(function(global){
  'use strict';
  const KEY='radio-online:studio-receiver-presets-v1', SLOTS=6, POOL_LIMIT=1000;
  const empty=()=>Array(SLOTS).fill(null);
  const clipped=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  function validUrl(value){
    if(typeof value!=='string'||value.length>2000)return '';
    try{
      const url=new URL(value);
      if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return '';
      return url.href;
    }catch{return '';}
  }
  function stationSnapshot(value){
    const url_resolved=validUrl(value?.url_resolved||value?.url),name=clipped(value?.name,120);
    if(!url_resolved||!name||/[\x00-\x1f\x7f]/u.test(name))return null;
    const stationuuid=clipped(value?.stationuuid,120);
    const code=clipped(value?.countrycode,2).toUpperCase();
    return {
      stationuuid,name,url_resolved,countrycode:/^[A-Z]{2}$/.test(code)?code:'',
      country:clipped(value?.country,80),tags:clipped(value?.tags,240),language:clipped(value?.language,100),
      bitrate:Number.isFinite(value?.bitrate)&&value.bitrate>=0?Math.min(value.bitrate,10000):0,
      votes:0,lastcheckok:false,favicon:'',geo_lat:null,geo_long:null
    };
  }
  function keyOf(station){
    const valid=stationSnapshot(station);
    return valid?(valid.stationuuid?'id:'+valid.stationuuid:'url:'+valid.url_resolved):'';
  }
  function uniquePool(items,current){
    if(!Array.isArray(items))items=[];
    const result=[],keys=new Set(),urls=new Set();
    function add(item){
      const valid=stationSnapshot(item);if(!valid)return;
      const key=keyOf(valid);
      if(keys.has(key)||urls.has(valid.url_resolved)||result.length>=POOL_LIMIT)return;
      keys.add(key);urls.add(valid.url_resolved);result.push(item);
    }
    // Preserve the provided pool ordering; the current station is always
    // representable, even if a just-opened shared stream is not in the pool.
    for(const item of items.slice(0,POOL_LIMIT*2))add(item);
    if(current&&!result.some(item=>keyOf(item)===keyOf(current)||validUrl(item?.url_resolved)===validUrl(current.url_resolved))){
      if(result.length>=POOL_LIMIT)result.pop();
      add(current);
    }
    return result;
  }
  function normalizePresets(value){
    if(!Array.isArray(value)||value.length!==SLOTS)return empty();
    return value.map(item=>item===null?null:stationSnapshot(item));
  }
  function storeFor(provided){
    if(provided!==undefined)return provided;
    try{return global.localStorage||null;}catch{return null;}
  }
  function loadPresets(provided){
    const store=storeFor(provided);
    if(!store)return {slots:empty(),available:false};
    try{
      const raw=store.getItem(KEY);
      if(raw===null)return {slots:empty(),available:true};
      if(typeof raw!=='string'||raw.length>32000)return {slots:empty(),available:true,invalid:true};
      let parsed;
      try{parsed=JSON.parse(raw);}catch{return {slots:empty(),available:true,invalid:true};}
      const slots=normalizePresets(parsed);
      return {slots,available:true,invalid:!Array.isArray(parsed)||parsed.length!==SLOTS||parsed.some((item,i)=>item!==null&&!slots[i])};
    }catch{return {slots:empty(),available:false};}
  }
  function writePresets(slots,provided){
    const store=storeFor(provided);
    if(!store||!Array.isArray(slots)||slots.length!==SLOTS)return false;
    const normalized=normalizePresets(slots);
    if(slots.some((item,i)=>item!==null&&!normalized[i]))return false;
    try{store.setItem(KEY,JSON.stringify(normalized));return true;}catch{return false;}
  }
  function choosePreset(snapshot,pool){
    const valid=stationSnapshot(snapshot);if(!valid)return null;
    return pool.find(item=>keyOf(item)===keyOf(valid))||
      pool.find(item=>validUrl(item?.url_resolved||item?.url)===valid.url_resolved)||valid;
  }
  function findIndex(pool,station){
    if(!station)return -1;
    const key=keyOf(station),url=validUrl(station.url_resolved||station.url);
    return pool.findIndex(item=>(key&&keyOf(item)===key)||(url&&validUrl(item.url_resolved||item.url)===url));
  }
  function selectPreview(pool,{previewKey='',dirty=false,current=null}={}){
    const selected=pool.findIndex(station=>keyOf(station)===previewKey);
    if(dirty&&selected>=0)return {index:selected,key:previewKey,dirty:true};
    const active=findIndex(pool,current);
    const index=active>=0?active:pool.length?0:-1;
    return {index,key:index>=0?keyOf(pool[index]):'',dirty:false};
  }
  const stateText={
    idle:'Ожидание',playing:'В эфире',connecting:'Подключение',
    reconnecting:'Переподключение',offline:'Нет сети',paused:'Пауза',
    error:'Ошибка подключения',failed:'Ошибка подключения'
  };
  const controllers=new WeakMap();
  function mount(panel,ctx){
    const doc=panel.ownerDocument||global.document;
    const el=(tag,cls='',text)=>{
      const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
    };
    const btn=(caption,handler,cls='rs-receiver-button')=>{
      const node=el('button',cls,caption);node.type='button';node.addEventListener('click',handler);return node;
    };
    const loaded=loadPresets();
    let slots=loaded.slots,pool=[],previewKey='',dirty=false,index=-1;
    const root=el('section','rs-receiver');
    const header=el('div','rs-receiver-header');
    header.append(el('div','rs-receiver-kicker','MILIN / RADIO STUDIO'),el('h2','', 'Ретро-приёмник'),
      el('p','rs-receiver-note','Виртуальная шкала перебирает станции вашего списка, а не реальные FM-частоты. Перемещение указателя — только предпросмотр.'));
    const receiver=el('div','rs-receiver-body');
    const brand=el('div','rs-receiver-brand');brand.append(el('span','','MIL1N'),el('span','','WEB RADIO'));
    const display=el('div','rs-receiver-display');
    const status=el('div','rs-receiver-state');status.setAttribute('role','status');
    const current=el('strong','rs-receiver-current','—');
    const currentLabel=el('small','', 'Сейчас в плеере');
    const preview=el('strong','rs-receiver-preview','—');
    const previewLabel=el('small','','Выбрано на шкале');
    const counter=el('span','rs-receiver-counter','— / —');
    display.append(status,currentLabel,current,previewLabel,preview,counter);
    const scale=el('div','rs-receiver-scale');
    const needle=el('span','rs-receiver-needle');needle.setAttribute('aria-hidden','true');
    const tickbar=el('div','rs-receiver-ticks');tickbar.setAttribute('aria-hidden','true');
    for(let i=0;i<25;i++)tickbar.append(el('i',''));
    const scaleLabels=el('div','rs-receiver-scale-labels');scaleLabels.setAttribute('aria-hidden','true');
    scale.append(tickbar,needle,scaleLabels);
    const slider=el('input','rs-receiver-range');slider.type='range';slider.min='0';slider.max='0';slider.step='1';
    slider.setAttribute('aria-label','Виртуальный индекс станции');
    const tune=btn('Настроиться',()=>tunePreview(),'rs-receiver-button rs-receiver-tune');
    const tuning=el('div','rs-receiver-tuning');tuning.append(scale,slider,tune);
    const transport=el('div','rs-receiver-transport');
    const back=btn('⏮ Предыдущая',()=>ctx.previous?.());
    const toggle=btn('▶ Воспроизвести',()=>ctx.toggle?.(),'rs-receiver-button rs-receiver-play');
    const next=btn('Следующая ⏭',()=>ctx.next?.());
    transport.append(back,toggle,next);
    const volume=el('input','rs-receiver-range rs-receiver-volume-range');volume.type='range';volume.min='0';volume.max='100';volume.step='1';
    volume.setAttribute('aria-label','Громкость приёмника');
    const volumeText=el('span','rs-receiver-volume-value','—');
    const volumeLabel=el('label','rs-receiver-volume');
    volumeLabel.append(el('span','','Громкость'),volume,volumeText);
    volume.addEventListener('input',()=>{
      const player=ctx.player, value=Number(volume.value);
      if(!player||typeof player.setVolume!=='function'||!Number.isFinite(value)||value<0||value>100)return;
      // Use the existing player and preserve its mute state. No preview tuning.
      player.setVolume(value/100,Boolean(player.muted));
      refresh();
    });
    const speaker=el('div','rs-receiver-grille');speaker.setAttribute('aria-hidden','true');
    const controls=el('div','rs-receiver-controls');controls.append(tuning,transport,volumeLabel);
    receiver.append(brand,display,controls,speaker);
    const presets=el('div','rs-receiver-presets');
    const presetCards=[];
    for(let i=0;i<SLOTS;i++){
      const card=el('article','rs-receiver-preset');
      const number=el('small','rs-receiver-slot','P'+(i+1));
      const recall=btn('Пусто',()=>recallSlot(i),'rs-receiver-button rs-receiver-recall');
      const remember=btn('Запомнить',()=>rememberSlot(i));
      const erase=btn('Очистить',()=>clearSlot(i));
      remember.setAttribute('aria-label','Запомнить выбранную станцию в P'+(i+1));
      erase.setAttribute('aria-label','Очистить P'+(i+1));
      const actions=el('div','rs-receiver-preset-actions');actions.append(remember,erase);
      card.append(number,recall,actions);presets.append(card);presetCards.push({card,recall,remember,erase});
    }
    const localStatus=el('p','rs-receiver-note');localStatus.setAttribute('role','status');
    if(!loaded.available)localStatus.textContent='Локальное хранилище недоступно; память приёмника может не сохраниться.';
    else if(loaded.invalid)localStatus.textContent='Некоторые сохранённые кнопки повреждены и не используются.';
    root.append(header,receiver,el('h3','','Память приёмника · 6 кнопок'),
      el('p','rs-receiver-note','«Запомнить» сохраняет выбранную на шкале станцию (название и адрес потока) на этом устройстве. Кнопка P включает её только по вашему нажатию.'),
      presets,localStatus);
    panel.replaceChildren(root);
    const say=message=>{localStatus.textContent=message;ctx.notify?.(message);};
    function tunePreview(){
      if(index<0||!pool[index])return;
      dirty=false;ctx.tune?.(pool[index]);refresh();
    }
    function recallSlot(slot){
      const station=choosePreset(slots[slot],pool);if(!station)return;
      previewKey=keyOf(station);dirty=false;ctx.tune?.(station);refresh();
    }
    function rememberSlot(slot){
      const station=index>=0?stationSnapshot(pool[index]):null;
      if(!station)return;
      if(slots[slot]&&keyOf(slots[slot])!==keyOf(station)&&!global.confirm('Заменить станцию в P'+(slot+1)+'?'))return;
      const next=slots.slice();next[slot]=station;
      if(!writePresets(next)){say('Не удалось сохранить память. Существующие кнопки не изменены.');return;}
      slots=next;say('Станция сохранена в P'+(slot+1)+'.');refresh();
    }
    function clearSlot(slot){
      if(!slots[slot]||!global.confirm('Очистить P'+(slot+1)+'?'))return;
      const next=slots.slice();next[slot]=null;
      if(!writePresets(next)){say('Не удалось очистить кнопку.');return;}
      slots=next;say('P'+(slot+1)+' очищена.');refresh();
    }
    function renderPreview(){
      const selected=index>=0?pool[index]:null;
      preview.textContent=selected?clipped(selected.name,120):'Нет доступных станций';
      counter.textContent=selected?String(index+1).padStart(2,'0')+' / '+String(pool.length).padStart(2,'0'):'— / —';
      slider.value=String(Math.max(0,index));
      slider.setAttribute('aria-valuetext',selected?(index+1)+' из '+pool.length+': '+clipped(selected.name,120):'Нет станций');
      needle.style.left=(pool.length>1?index/(pool.length-1)*100:0)+'%';
      tune.disabled=!selected;
      for(const row of presetCards)row.remember.disabled=!selected;
    }
    slider.addEventListener('input',()=>{
      const value=Number(slider.value);
      if(!Number.isInteger(value)||value<0||value>=pool.length)return;
      index=value;previewKey=keyOf(pool[index]);dirty=true;renderPreview();
    });
    function refresh(){
      const player=ctx.player||{};
      pool=uniquePool(ctx.stations?.()||[],player.current);
      const chosen=selectPreview(pool,{previewKey,dirty,current:player.current});
      index=chosen.index;previewKey=chosen.key;dirty=chosen.dirty;
      slider.max=String(Math.max(0,pool.length-1));slider.disabled=pool.length<2;
      const labels=pool.length?Array.from(new Set([1,Math.ceil(pool.length/4),Math.ceil(pool.length/2),Math.ceil(pool.length*3/4),pool.length])):[];
      scaleLabels.replaceChildren(...labels.map(n=>el('span','',String(n))));
      current.textContent=clipped(player.current?.name,120)||'Станция не выбрана';
      status.textContent=stateText[player.state]||'Состояние неизвестно';status.dataset.state=String(player.state||'idle');
      toggle.textContent=player.active?'⏸ Пауза':'▶ Воспроизвести';toggle.disabled=!player.current&&!pool.length;
      back.disabled=next.disabled=!pool.length;
      const percent=Number.isFinite(player.volume)?Math.round(Math.min(1,Math.max(0,player.volume))*100):0;
      volume.value=String(percent);
      volume.disabled=typeof player.setVolume!=='function';
      volumeText.textContent=percent+'%'+(player.muted?' · без звука':'');
      volume.setAttribute('aria-valuetext',volumeText.textContent);
      renderPreview();
      for(const [i,row] of presetCards.entries()){
        const saved=slots[i],active=saved&&findIndex([saved],player.current)>=0;
        row.recall.textContent=saved?saved.name:'Пусто';
        row.recall.disabled=!saved;
        row.recall.setAttribute('aria-label',saved?'P'+(i+1)+': включить '+saved.name:'P'+(i+1)+': пустая кнопка');
        row.erase.disabled=!saved;
        row.remember.textContent=saved?'Заменить':'Запомнить';
        row.card.dataset.active=String(Boolean(active));
      }
    }
    controllers.set(panel,{refresh});
    refresh();
  }
  const api={KEY,SLOTS,stationSnapshot,keyOf,uniquePool,normalizePresets,loadPresets,writePresets,choosePreset,selectPreview,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;
  const studio=typeof RadioStudio!=='undefined'?RadioStudio:global.RadioStudio;
  if(studio?.register)studio.register({
    id:'receiver',title:'Ретро-приёмник',icon:'📻',mount,
    update(panel){controllers.get(panel)?.refresh();},unmount(panel){controllers.delete(panel);}
  });
})(typeof window==='object'?window:globalThis);
