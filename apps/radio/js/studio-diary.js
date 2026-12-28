/* Radio Studio: opt-in, local track metadata diary. No audio or external requests. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  const registry=typeof RadioStudio!=='undefined'?RadioStudio:root.RadioStudio;
  if(registry?.register)registry.register(api.createModule(root));
})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  const KEY='radio-studio-diary-v1',MAX_ENTRIES=400,MAX_BOOKMARKS=100,MAX_RAW=240000;
  const blank=()=>({version:1,enabled:false,entries:[]});
  // Treat station-supplied strings strictly as metadata, never markup or links.
  const urlLike=/(?:\b(?:https?|ftp|file|data|blob|javascript|mailto|magnet):|\bwww\.|(?:^|\s)\/\/[\w.-]+|(?:^|[\s(])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[:/?#]|\b)|(?:^|[\s(])(?:\d{1,3}\.){3}\d{1,3}\b)/i;
  function metadataText(value,max){
    if(typeof value!=='string'||value.length>2048||urlLike.test(value))return '';
    const cleaned=value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/gu,' ').trim().normalize('NFC');
    return cleaned.length<=max&&!urlLike.test(cleaned)?cleaned:'';
  }
  function cleanTrack(track){
    if(!track||typeof track!=='object')return null;
    const title=metadataText(track.title,180),artist=metadataText(track.artist,120);
    return title?{title,artist}:null;
  }
  const signature=track=>JSON.stringify([track.title.toLocaleLowerCase(),track.artist.toLocaleLowerCase()]);
  function audibleTrack(player){
    const audio=player?.audio;
    if(player?.state!=='playing'||!audio||audio.paused!==false||audio.ended===true||!(Number.isFinite(audio.readyState)&&audio.readyState>=2)||audio.muted!==false||!(Number.isFinite(audio.volume)&&audio.volume>0)||player.muted===true||(typeof player.volume==='number'&&player.volume<=0))return null;
    return cleanTrack(player.track);
  }
  function normalizeDiary(raw){
    if(!raw||Object.keys(raw).sort().join(',')!=='enabled,entries,version'||raw.version!==1||typeof raw.enabled!=='boolean'||!Array.isArray(raw.entries)||raw.entries.length>MAX_ENTRIES)return null;
    const entries=[],ids=new Set();let bookmarks=0;
    for(const entry of raw.entries){
      if(!entry||typeof entry!=='object'||Object.keys(entry).sort().join(',')!=='artist,at,bookmarked,id,title'||typeof entry.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(entry.id)||ids.has(entry.id)||!Number.isSafeInteger(entry.at)||entry.at<0||entry.at>8640000000000000||typeof entry.bookmarked!=='boolean')return null;
      const track=cleanTrack(entry);if(!track)return null;if(entry.bookmarked&&++bookmarks>MAX_BOOKMARKS)return null;
      ids.add(entry.id);entries.push({id:entry.id,at:entry.at,...track,bookmarked:entry.bookmarked});
    }
    return {version:1,enabled:raw.enabled,entries};
  }
  function createDiary(storage,clock=()=>Date.now(),makeId=()=>globalThis.crypto?.randomUUID?.()||'track-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)){
    let state=blank(),lastSeen='',revision=0,error='';
    try{if(!storage)throw Error();const raw=storage.getItem(KEY);if(raw!==null){if(typeof raw!=='string'||raw.length>MAX_RAW)throw Error();const parsed=normalizeDiary(JSON.parse(raw));if(!parsed)throw Error();state=parsed;}}catch{error='Локальный дневник недоступен или повреждён. Новые записи не включены; существующее хранилище не изменено.';}
    function persist(next){
      const validated=normalizeDiary(next);if(!validated)return false;state=validated;revision++;
      try{const json=JSON.stringify(state);if(json.length>MAX_RAW||!storage)throw Error();storage.setItem(KEY,json);error='';}catch{error='Не удалось сохранить дневник. Изменения действуют только до перезагрузки.';}
      return true;
    }
    return {
      get version(){return revision;},get error(){return error;},get enabled(){return state.enabled;},
      snapshot:()=>({version:1,enabled:state.enabled,entries:state.entries.map(entry=>({...entry}))}),
      enable(value){if(typeof value!=='boolean')return false;if(value===state.enabled)return true;if(value)lastSeen='';return persist({...state,enabled:value});},
      observe(player){
        if(!state.enabled)return false;
        const track=audibleTrack(player);if(!track)return false;
        const key=signature(track);if(key===lastSeen)return false;
        const at=clock();if(!Number.isSafeInteger(at)||at<0||at>8640000000000000)return false;
        let id=makeId();if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||state.entries.some(e=>e.id===id))return false;
        const entries=[{id,at,...track,bookmarked:false},...state.entries];
        while(entries.length>MAX_ENTRIES){const index=entries.findLastIndex(e=>!e.bookmarked);if(index<0)return false;entries.splice(index,1);}
        const changed=persist({...state,entries});if(changed)lastSeen=key;return changed;
      },
      bookmark(id,value){
        const entry=state.entries.find(e=>e.id===id);if(!entry||typeof value!=='boolean')return false;if(entry.bookmarked===value)return true;
        if(value&&state.entries.filter(e=>e.bookmarked).length>=MAX_BOOKMARKS)return false;
        return persist({...state,entries:state.entries.map(e=>e.id===id?{...e,bookmarked:value}:e)});
      },
      clear(confirmed=false){if(confirmed!==true)return false;return persist({...state,entries:[]});},
      export(){return {version:1,entries:state.entries.map(({at,title,artist,bookmarked})=>({at:new Date(at).toISOString(),title,artist,bookmarked}))};}
    };
  }
  function createModule(w){
    let storage;try{storage=w.localStorage;}catch{}
    const diary=createDiary(storage),mounted=new WeakMap();
    function render(panel,ctx,ui){
      const d=panel.ownerDocument,entries=diary.snapshot().entries;
      panel.replaceChildren();ui.revision=diary.version;
      const el=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
      const button=(label,fn)=>{const b=el('button',label,'radio-diary-button');b.type='button';b.onclick=fn;return b;};
      const root=el('section','','radio-diary');panel.append(root);
      root.append(el('h3','Музыкальный дневник'),el('p','Записывает только названия и исполнителей, уже полученные плеером во время слышимого воспроизведения. Эфир, обложки, ссылки и тексты песен не сохраняются. Дополнительных запросов нет.'));
      const consent=el('label','','radio-diary-consent'),check=el('input');check.type='checkbox';check.checked=diary.enabled;check.setAttribute('aria-label','Включить локальный музыкальный дневник');check.onchange=()=>{diary.enable(check.checked);ui.message=check.checked?'Дневник включён.':'Дневник выключен. Сохранённые записи остаются до очистки.';render(panel,ctx,ui);};consent.append(check,el('span','Включить локальный музыкальный дневник'));root.append(consent,el('small','По умолчанию выключено. При выключении новые записи не добавляются. История хранится только в этом браузере, максимум '+MAX_ENTRIES+' записей и '+MAX_BOOKMARKS+' закладок.'));
      const status=el('p',ui.message||(!diary.enabled?'Новые записи выключены.':'Ожидание метаданных слышимого эфира.'),'radio-diary-status');status.setAttribute('role','status');root.append(status);
      if(diary.error){const warning=el('p',diary.error,'radio-diary-warning');warning.setAttribute('role','alert');root.append(warning);}
      const actions=el('div','','radio-diary-actions'),all=button('Все записи ('+entries.length+')',()=>{ui.bookmarksOnly=false;render(panel,ctx,ui);}),saved=button('Закладки ('+entries.filter(e=>e.bookmarked).length+')',()=>{ui.bookmarksOnly=true;render(panel,ctx,ui);});all.setAttribute('aria-pressed',String(!ui.bookmarksOnly));saved.setAttribute('aria-pressed',String(ui.bookmarksOnly));actions.append(all,saved);
      function download(kind){const safe=diary.export();const content=kind==='json'?JSON.stringify(safe,null,2)+'\n':safe.entries.map(e=>`${e.at} | ${e.artist?e.artist+' — ':''}${e.title}${e.bookmarked?' | закладка':''}`).join('\n')+'\n';try{const url=w.URL.createObjectURL(new Blob([content],{type:kind==='json'?'application/json':'text/plain;charset=utf-8'}));const a=el('a');a.href=url;a.download='radio-diary.'+kind;d.body.append(a);a.click();a.remove();w.setTimeout(()=>w.URL.revokeObjectURL(url),2000);ui.message='Экспорт содержит только метаданные записей.';render(panel,ctx,ui);}catch{ui.message='Не удалось создать файл.';render(panel,ctx,ui);}}
      const json=button('Экспорт JSON',()=>download('json')),txt=button('Экспорт TXT',()=>download('txt')),clear=button('Очистить дневник',()=>{if(w.confirm('Удалить все записи и закладки музыкального дневника?')){diary.clear(true);ui.message='Дневник очищен.';render(panel,ctx,ui);}});json.disabled=txt.disabled=clear.disabled=entries.length===0;actions.append(json,txt,clear);root.append(actions);
      const shown=ui.bookmarksOnly?entries.filter(e=>e.bookmarked):entries;
      const list=el('ul','','radio-diary-list');if(!shown.length)root.append(el('p',ui.bookmarksOnly?'Закладок пока нет.':'Записей пока нет. Включите дневник и слушайте эфир с доступными метаданными.','radio-diary-empty'));
      for(const entry of shown){const row=el('li','','radio-diary-entry'),details=el('div');details.append(el('strong',entry.title));if(entry.artist)details.append(el('span',entry.artist));const time=el('time',new Date(entry.at).toLocaleString('ru-RU'));time.dateTime=new Date(entry.at).toISOString();details.append(time);const bookmark=button(entry.bookmarked?'Убрать закладку':'В закладки',()=>{const ok=diary.bookmark(entry.id,!entry.bookmarked);ui.message=ok?(entry.bookmarked?'Закладка удалена.':'Закладка сохранена.'):'Достигнут лимит закладок.';render(panel,ctx,ui);});bookmark.setAttribute('aria-pressed',String(entry.bookmarked));bookmark.setAttribute('aria-label',(entry.bookmarked?'Убрать закладку: ':'В закладки: ')+entry.title);row.append(details,bookmark);list.append(row);}root.append(list);
      root.append(el('small','Метаданные могут отсутствовать, запаздывать или быть неточными. Дневник не подтверждает личность исполнителя, фактическое прослушивание всей композиции или право на запись эфира.'));
    }
    return {id:'diary',title:'Музыкальный дневник',icon:'🎵',mount(panel,ctx){const ui={revision:-1,bookmarksOnly:false,message:''};mounted.set(panel,ui);render(panel,ctx,ui);},update(panel,ctx){const ui=mounted.get(panel);if(ui&&ui.revision!==diary.version){ui.message='';render(panel,ctx,ui);}},tick(ctx){diary.observe(ctx?.player);},observe(ctx){diary.observe(ctx?.player);}};
  }
  return {KEY,MAX_ENTRIES,MAX_BOOKMARKS,cleanTrack,audibleTrack,normalizeDiary,createDiary,createModule};
});
