(function(){
  'use strict';
  const MAX_ATTEMPTS=12, MAX_EVENTS=32;
  const STATES={idle:'Нет активного эфира',connecting:'Подключение',playing:'Воспроизведение',reconnecting:'Переподключение',offline:'Браузер сообщает: сеть недоступна',paused:'Пауза',error:'Ошибка воспроизведения'};
  const EVENTS={loadstart:'Начало загрузки',playing:'Событие playing',waiting:'Ожидание данных',stalled:'Событие stalled',error:'Ошибка элемента audio',ended:'Поток завершился',release:'Попытка завершена'};
  function bufferedSeconds(audio) {
    try {
      const current=audio.currentTime, ranges=audio.buffered;
      if(!Number.isFinite(current)||!ranges||!Number.isInteger(ranges.length))return null;
      if(ranges.length>10000)return null;
      for(let i=0;i<ranges.length;i++){
        const start=ranges.start(i), end=ranges.end(i);
        if(Number.isFinite(start)&&Number.isFinite(end)&&current>=start&&current<=end)
          return Math.max(0,end-current);
      }
      return 0;
    } catch {return null;}
  }
  function nominalBitrate(station) {
    const value=Number(station?.bitrate);
    return Number.isFinite(value)&&value>0&&value<=100000?value:null;
  }
  function createDiagnostics(clock=()=>performance.now()){
    let audio=null, current=null, seq=0, listeners=[], attempts=[];
    const time=()=>clock();
    const elapsed=(start,end)=>Math.max(0,end-start);
    function log(record,event,now){
      record.events.push({event,atMs:elapsed(record.start,now)});
      if(record.events.length>MAX_EVENTS)record.events.shift();
    }
    function closeWait(record,now) {
      if(record.waitStart!==null){record.waitMs+=elapsed(record.waitStart,now);record.waitStart=null;}
    }
    function release(target=audio) {
      if(!audio||target!==audio)return false;
      const now=time();
      closeWait(current,now);
      current.end=now;
      log(current,'release',now);
      for(const [name,handler] of listeners)audio.removeEventListener(name,handler);
      listeners=[];audio=null;current=null;return true;
    }
    function attempt(target,station){
      if(!target||target===audio||typeof target.addEventListener!=='function')return;
      release();
      audio=target; const record={id:++seq,start:time(),end:null,firstPlay:null,waitStart:null,waitMs:0,waitingCount:0,stalledCount:0,errorCode:null,ended:false,nominal:nominalBitrate(station),events:[]};
      current=record;attempts.push(record);if(attempts.length>MAX_ATTEMPTS)attempts.shift();
      for(const name of ['loadstart','playing','waiting','stalled','error','ended']){
        const handler=()=>{
          if(audio!==target||current!==record)return;
          const now=time();log(record,name,now);
          if(name==='playing'){
            if(record.firstPlay===null)record.firstPlay=now;
            closeWait(record,now);
          }else if(name==='waiting'&&record.firstPlay!==null&&record.waitStart===null){
            record.waitStart=now;record.waitingCount++;
          }else if(name==='stalled')record.stalledCount++;
          else if(name==='error'){
            const code=Number(target.error?.code);record.errorCode=[1,2,3,4].includes(code)?code:0;closeWait(record,now);
          }else if(name==='ended'){
            record.ended=true;closeWait(record,now);
          }
        };
        target.addEventListener(name,handler);listeners.push([name,handler]);
      }
    }
    function observe(player) {
      const target=player?.audio;
      if(target!==audio){
        release();
        if(target)attempt(target,player.current);
      }
    }
    function snapshot(player={}){
      const now=time();
      const records=attempts.map(r=>{
        const stop=r.end??now;
        return {id:r.id,active:r.end===null,elapsedMs:elapsed(r.start,stop),connectionMs:r.firstPlay===null?null:elapsed(r.start,r.firstPlay),
          waitingCount:r.waitingCount,waitingMs:r.waitMs+(r.waitStart===null?0:elapsed(r.waitStart,stop)),waiting:r.waitStart!==null,stalledCount:r.stalledCount,errorCode:r.errorCode,ended:r.ended,nominal:r.nominal,
          events:r.events.map(e=>({...e}))};
      });
      return {state:player.state||'idle',active:records.find(r=>r.active)||null,last:records.at(-1)||null,attempts:records,buffered:audio?bufferedSeconds(audio):null,readyState:audio&&[0,1,2,3,4].includes(audio.readyState)?audio.readyState:null,networkState:audio&&[0,1,2,3].includes(audio.networkState)?audio.networkState:null,muted:player.muted===true||player.volume===0};
    }
    return {attempt,release,observe,snapshot};
  }
  const state=createDiagnostics();
  const ERROR_TEXT={0:'Код ошибки не предоставлен',1:'Загрузка прервана',2:'Сетевая ошибка элемента audio',3:'Ошибка декодирования',4:'Источник или формат не поддерживается'};
  function diagnose(s) {
    if(s.state==='offline')return 'Браузер считает устройство отключённым от сети. Это не проверка доступности станции.';
    if(s.state==='error')return 'Плеер не смог продолжить эфир. Проверьте подключение и попробуйте другую станцию; точная причина может быть недоступна браузеру.';
    if(s.state==='paused'||s.state==='idle')return 'Для измерений включите обычное воспроизведение. Дополнительные подключения не создаются.';
    if(s.active?.waiting)return 'Получено событие waiting после начала воспроизведения. Плеер ожидает данные; источник задержки не определён.';
    if(s.state==='reconnecting')return 'Плеер переподключается или ожидает данные. Наблюдаемые события не определяют причину задержки.';
    if(s.state==='connecting')return 'Ожидается первое событие playing. До него время подключения не считается завершённым.';
    if(s.state==='playing'&&s.muted)return 'Плеер сообщает о воспроизведении, но звук выключен в настройках плеера.';
    if(s.state==='playing')return 'Плеер сообщает о воспроизведении. Это не измерение качества сигнала или скорости интернет-соединения.';
    return 'Доступны только наблюдения от текущего элемента audio.';
  }
  const duration=ms=>Number.isFinite(ms)?(ms/1000).toLocaleString('ru-RU',{maximumFractionDigits:1,minimumFractionDigits:1})+' с':'—';
  const element=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
  function render(panel,ctx) {
    const s=state.snapshot(ctx.player), r=s.active||s.last;
    const ui=panel.querySelector('.rsdiag')||panel;
    ui.querySelector('[data-diag-state]').textContent=STATES[s.state]||'Неизвестное состояние';
    ui.querySelector('[data-diag-message]').textContent=diagnose(s);
    const values={
      scope:r?(r.active?'Текущая попытка №'+r.id:'Последняя завершённая попытка №'+r.id):'Нет записей',
      connect:r?(r.connectionMs===null?(r.active?'Ожидание · '+duration(r.elapsedMs):'playing не наблюдалось'):duration(r.connectionMs)):'—',
      elapsed:r?duration(r.elapsedMs):'—',
      wait:r?r.waitingCount+' · '+duration(r.waitingMs):'—',
      stall:r?String(r.stalledCount):'—',
      buffer:s.buffered===null?'Неизвестно':duration(s.buffered*1000),
      nominal:r?.nominal?String(r.nominal)+' кбит/с':'Не указан',
      ready:s.readyState===null?'—':['Нет данных','Метаданные','Текущая позиция','Следующие данные','Достаточно данных'][s.readyState],
      network:s.networkState===null?'—':['Не начато','Не загружается','Загрузка','Источник недоступен'][s.networkState],
      error:r?.errorCode!==null&&r?.errorCode!==undefined?ERROR_TEXT[r.errorCode]:'—'
    };
    for(const [id,value] of Object.entries(values))ui.querySelector('[data-diag-'+id+']').textContent=value;
    const recent=ui.querySelector('[data-diag-recent]');recent.replaceChildren();
    for(const a of s.attempts.slice().reverse()){
      const outcome=a.active?'Текущая':a.errorCode!==null?'Ошибка элемента':a.ended?'Поток завершён':a.connectionMs===null?'Завершена до playing':'Завершена';
      recent.append(element('li','', '#'+a.id+' · '+outcome+' · подключение '+duration(a.connectionMs)+' · ожидания '+a.waitingCount+' / '+duration(a.waitingMs)));
    }
    if(!recent.children.length)recent.append(element('li','','Пока нет попыток.'));
    const events=ui.querySelector('[data-diag-events]');events.replaceChildren();
    for(const e of (r?.events||[]).slice().reverse())events.append(element('li','',duration(e.atMs)+' · '+EVENTS[e.event]));
    if(!events.children.length)events.append(element('li','','Пока нет событий.'));
  }
  function mount(panel,ctx){
    state.observe(ctx.player);
    const box=element('section','rsdiag');
    const headline=element('div','rsdiag-head');
    headline.append(element('h2','','Диагностика эфира'),element('span','rsdiag-label','Пассивное наблюдение'));
    const current=element('div','rsdiag-card');
    const title=element('strong','');title.dataset.diagState='';const msg=element('p','');msg.dataset.diagMessage='';
    current.append(title,msg);box.append(headline,element('p','rsdiag-note','Данные собираются только из уже выбранного эфира, в памяти вкладки. Дополнительных запросов, проверки станций или записи звука нет.'),current);
    const scope=element('h3','');scope.dataset.diagScope='';box.append(scope);
    const grid=element('dl','rsdiag-grid');
    for(const [id,label,description] of [
      ['connect','До первого playing','От создания audio до первого события playing.'],
      ['elapsed','Возраст попытки','С момента создания элемента до его освобождения.'],
      ['wait','Ожидания данных','Число эпизодов waiting после первого playing и их наблюдаемая длительность.'],
      ['stall','События stalled','Не равны остановкам воспроизведения.'],
      ['buffer','Буфер впереди','Данные TimeRanges после текущей позиции; не задержка эфира.'],
      ['nominal','Битрейт из каталога','Номинальное значение, не измеренная скорость.'],
      ['ready','Готовность audio','Показатель HTMLMediaElement.readyState.'],
      ['network','Состояние загрузки','Показатель HTMLMediaElement.networkState.'],
      ['error','Ошибка элемента','Код MediaError, если браузер его предоставил.']
    ]){
      const card=element('div','rsdiag-card');const value=element('dd','');value.setAttribute('data-diag-'+id,'');card.append(element('dt','',label),value,element('small','',description));grid.append(card);
    }
    box.append(grid,element('p','rsdiag-note','Время измеряется локальными монотонными часами. Фоновые вкладки могут получать события с задержкой. Мы не измеряем сетевой пинг, реальный битрейт, громкость сигнала или причину обрыва.'));
    const details=element('details','rsdiag-card'), recent=element('ol','rsdiag-list');recent.dataset.diagRecent='';
    details.append(element('summary','','Последние 12 попыток'),recent);
    const eventDetails=element('details','rsdiag-card'),events=element('ol','rsdiag-list');events.dataset.diagEvents='';
    eventDetails.append(element('summary','','Последние 32 события выбранной попытки'),events);
    box.append(details,eventDetails);panel.replaceChildren(box);render(panel,ctx);
  }
  if(typeof module==='object'&&module.exports)module.exports={createDiagnostics,bufferedSeconds,nominalBitrate,diagnose};
  if(typeof RadioStudio!=='undefined')RadioStudio.register({id:'diagnostics',title:'Диагностика',icon:'📡',mount,update:render,
    tick:ctx=>state.observe(ctx.player),observe:ctx=>state.observe(ctx.player),attempt:(ctx,audio)=>state.attempt(audio,ctx.player.current),release:(ctx,audio)=>state.release(audio)});
})();
