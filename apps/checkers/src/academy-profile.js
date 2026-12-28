/* Grandmaster Academy — standalone browser-local records. Never touches old coach data. */
(function (global) {
  'use strict';
  const KEY = 'grandmaster-academy-v2';
  const SCHEMA = 'grandmaster-academy/2';
  const LIMITS = Object.freeze({ puzzles: 1000, daily: 1000, tournaments: 300, workshop: 1000, analyses: 1000 });
  const MAX_JSON = 1024 * 1024;
  const empty = () => ({ puzzles: {}, daily: {}, tournaments: {}, workshop: {}, analyses: {} });
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const object = value => Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(id) &&
    !['constructor','prototype','__proto__'].includes(id);
  function validDailyDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1970-01-01') return false;
    const parsed = new Date(date + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date;
  }
  function puzzleResult(value) {
    if (!object(value) || !integer(value.stars,0,3) || !integer(value.attempts,1,10000) || !integer(value.hints,0,10000)) return null;
    return { stars:value.stars, attempts:value.attempts, hints:value.hints };
  }
  function tournamentResult(value) {
    if (!object(value) || value.completed !== true || !integer(value.wins,0,1000) ||
        !integer(value.draws,0,1000) || !integer(value.losses,0,1000)) return null;
    const count=value.wins+value.draws+value.losses;
    if (!integer(count,1,1000)) return null;
    return { wins:value.wins, draws:value.draws, losses:value.losses, completed:true };
  }
  /** Reject invalid or oversized maps atomically rather than inventing partial statistics. */
  function validateState(input) {
    if (!object(input)) return null;
    const result = empty();
    for (const map of Object.keys(LIMITS)) {
      if (!object(input[map])) return null;
      const keys = Object.keys(input[map]);
      if (keys.length > LIMITS[map]) return null;
      for (const key of keys) {
        const value = input[map][key];
        if (map === 'daily') {
          if (!validDailyDate(key) || !object(value) || !validId(value.id)) return null;
          const normalized = puzzleResult(value);
          if (!normalized) return null;
          result.daily[key] = { id:value.id, ...normalized };
        } else {
          if (!validId(key)) return null;
          const normalized = map === 'puzzles' ? puzzleResult(value) :
            map === 'tournaments' ? tournamentResult(value) : value === true ? true : null;
          if (!normalized) return null;
          result[map][key] = normalized;
        }
      }
    }
    // Daily results must be represented by an equal or better puzzle record.
    // Backups cannot invent internally inconsistent history.
    for (const daily of Object.values(result.daily)) {
      if (!own(result.puzzles,daily.id) || bestResult(result.puzzles[daily.id],daily)!==result.puzzles[daily.id]) return null;
    }
    return result;
  }
  function storage(provided) {
    if (provided !== undefined) return provided;
    try { return global.localStorage || null; } catch { return null; }
  }
  function readResult(provided) {
    const store = storage(provided);
    if (!store) return { ok:false, error:'storage-unavailable', state:empty() };
    try {
      const raw = store.getItem(KEY);
      if (raw === null) return { ok:true,state:empty() };
      if (typeof raw !== 'string' || raw.length > MAX_JSON) return { ok:false,error:'storage-corrupt',state:empty() };
      let parsed;
      try { parsed = JSON.parse(raw); } catch { return { ok:false,error:'storage-corrupt',state:empty() }; }
      const state = validateState(parsed);
      return state ? {ok:true,state} : {ok:false,error:'storage-corrupt',state:empty()};
    } catch { return {ok:false,error:'storage-unavailable',state:empty()}; }
  }
  function read(provided) { return readResult(provided).state; }
  function saveState(state, provided) {
    const store=storage(provided);
    if (!store) return false;
    try {
      const serialized=JSON.stringify(state);
      if (serialized.length>MAX_JSON) return false;
      store.setItem(KEY,serialized); return true;
    } catch { return false; }
  }
  // Score = best result for this puzzle. On ties, keep the more efficient run.
  // Never sum repeated callbacks, attempts, or hints from overlapping sessions.
  function bestResult(a, b) {
    if (!a || b.stars > a.stars ||
      (b.stars === a.stars && (b.attempts < a.attempts || (b.attempts === a.attempts && b.hints < a.hints)))) return b;
    return a;
  }
  function add(map, id, entry, limit) {
    if (!own(map,id) && Object.keys(map).length >= limit) return false;
    map[id] = entry; return true;
  }
  function sameTournament(a,b) { return a.wins===b.wins && a.draws===b.draws && a.losses===b.losses && a.completed===b.completed; }
  function applyEvent(current, event) {
    const state=validateState(current);
    if (!state || !object(event) || !validId(event.id)) return {ok:false,error:'invalid-event'};
    switch(event.kind) {
      case 'puzzle': {
        const result=puzzleResult(event);
        if (!result || (event.dailyDate !== undefined && !validDailyDate(event.dailyDate))) return {ok:false,error:'invalid-event'};
        if (event.dailyDate !== undefined) {
          const prior=state.daily[event.dailyDate];
          if (prior && prior.id !== event.id) return {ok:false,error:'daily-conflict'};
          const best=bestResult(prior,result);
          if (!add(state.daily,event.dailyDate,{id:event.id,stars:best.stars,attempts:best.attempts,hints:best.hints},LIMITS.daily)) return {ok:false,error:'record-limit'};
        }
        if (!add(state.puzzles,event.id,bestResult(state.puzzles[event.id],result),LIMITS.puzzles)) return {ok:false,error:'record-limit'};
        break;
      }
      case 'tournament': {
        const result=tournamentResult(event);
        if (!result) return {ok:false,error:'invalid-event'};
        const existing=state.tournaments[event.id];
        if (existing && !sameTournament(existing,result)) return {ok:false,error:'tournament-conflict'};
        if (!add(state.tournaments,event.id,result,LIMITS.tournaments)) return {ok:false,error:'record-limit'};
        break;
      }
      case 'workshop':
        if (!add(state.workshop,event.id,true,LIMITS.workshop)) return {ok:false,error:'record-limit'};
        break;
      case 'analysis':
        if (!add(state.analyses,event.id,true,LIMITS.analyses)) return {ok:false,error:'record-limit'};
        break;
      default: return {ok:false,error:'invalid-event'};
    }
    return {ok:true,state};
  }
  function record(event, provided) {
    const current=readResult(provided);
    if (!current.ok) return current;
    const next=applyEvent(current.state,event);
    if (!next.ok) return {...next,state:current.state};
    if (!saveState(next.state,provided)) return {ok:false,error:'storage-write-failed',state:current.state};
    return next;
  }

  function mergeStates(current, incoming) {
    const base=validateState(current), extra=validateState(incoming);
    if (!base || !extra) return {ok:false,error:'invalid-backup'};
    for (const [id,result] of Object.entries(extra.puzzles)) {
      if (!add(base.puzzles,id,bestResult(base.puzzles[id],result),LIMITS.puzzles)) return {ok:false,error:'record-limit'};
    }
    for (const [date,result] of Object.entries(extra.daily)) {
      const existing=base.daily[date];
      if (existing && existing.id!==result.id) return {ok:false,error:'daily-conflict'};
      const best=bestResult(existing,result);
      if (!add(base.daily,date,{id:result.id,stars:best.stars,attempts:best.attempts,hints:best.hints},LIMITS.daily)) return {ok:false,error:'record-limit'};
    }
    for (const [id,result] of Object.entries(extra.tournaments)) {
      const existing=base.tournaments[id];
      if (existing && !sameTournament(existing,result)) return {ok:false,error:'tournament-conflict'};
      if (!add(base.tournaments,id,result,LIMITS.tournaments)) return {ok:false,error:'record-limit'};
    }
    for (const map of ['workshop','analyses']) for (const id of Object.keys(extra[map])) {
      if (!add(base[map],id,true,LIMITS[map])) return {ok:false,error:'record-limit'};
    }
    return {ok:true,state:base};
  }
  function exportBackup(state=read()) {
    const clean=validateState(state);
    if (!clean) return null;
    return JSON.stringify({schema:SCHEMA,state:clean},null,2);
  }
  function parseBackup(text) {
    if (typeof text!=='string' || text.length>MAX_JSON) return null;
    try {
      const payload=JSON.parse(text);
      if (!object(payload) || payload.schema!==SCHEMA) return null;
      return validateState(payload.state);
    } catch { return null; }
  }
  function importBackup(text, provided) {
    const current=readResult(provided);
    if (!current.ok) return current;
    const incoming=parseBackup(text);
    if (!incoming) return {ok:false,error:'invalid-backup',state:current.state};
    const merged=mergeStates(current.state,incoming);
    if (!merged.ok) return {...merged,state:current.state};
    if (!saveState(merged.state,provided)) return {ok:false,error:'storage-write-failed',state:current.state};
    return merged;
  }
  function totals(source) {
    const state=validateState(source) || empty();
    const results=Object.values(state.puzzles), daily=Object.values(state.daily), tournaments=Object.values(state.tournaments);
    const stars=results.reduce((n,r)=>n+r.stars,0), solved=results.filter(r=>r.stars>0).length;
    const perfect=results.filter(r=>r.stars===3).length;
    const attempts=results.reduce((n,r)=>n+r.attempts,0), hints=results.reduce((n,r)=>n+r.hints,0);
    const days=daily.filter(r=>r.stars>0).length;
    const wins=tournaments.reduce((n,t)=>n+t.wins,0), draws=tournaments.reduce((n,t)=>n+t.draws,0), losses=tournaments.reduce((n,t)=>n+t.losses,0);
    const workshop=Object.keys(state.workshop).length, analyses=Object.keys(state.analyses).length;
    // Local points, not online rating; formula uses only unique validated records.
    const xp=stars*20+days*10+tournaments.length*40+wins*10+draws*5+workshop*15+analyses*10;
    return { solved,stars,perfect,attempts,hints,days,tournaments:tournaments.length,wins,draws,losses,workshop,analyses,xp };
  }

  function mount(root,ctx={}) {
    const doc=root.ownerDocument||global.document;
    const el=ctx.el || ((tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;});
    const button=ctx.button || ((label,onClick,cls)=>{const node=el('button',cls,label);node.type='button';node.addEventListener('click',onClick);return node;});
    const status=el('p','ac-status');status.setAttribute('role','status');
    const cards=el('div','ac-grid'), achievements=el('div','ac-grid');
    const section=el('section','ac-card');
    section.append(el('h2','','Мой прогресс'),el('p','','Отдельные локальные записи Академии. Они не меняют статистику тренера и не синхронизируются между устройствами. Это не рейтинг Эло.'),cards,
      el('h3','','Достижения'),achievements,
      el('p','','XP: 20 за лучшую звезду, 10 за подтверждённый день, 40 за завершённый турнир, 10 за победу, 5 за ничью, 15 за запись мастерской и 10 за анализ. Повторные записи не умножают XP.'));
    const actions=el('div','ac-actions');
    const file=el('input'); file.type='file';file.accept='.json,application/json';file.hidden=true;file.setAttribute('aria-label','Выберите резервную копию Академии');
    let disposed=false;
    const errors={
      'storage-corrupt':'Локальное хранилище повреждено. Запись отключена, исходные данные не перезаписаны.',
      'storage-unavailable':'Локальное хранилище недоступно.',
      'storage-write-failed':'Не удалось сохранить. Исходные данные не изменены.',
      'invalid-backup':'Некорректный или слишком большой файл резервной копии.',
      'record-limit':'Превышен допустимый размер истории.',
      'daily-conflict':'В резервной копии конфликт записи за один и тот же день.',
      'tournament-conflict':'В резервной копии конфликт результата турнира.'
    };
    const download=button('Скачать JSON',()=>{
      const current=readResult();
      if(!current.ok){status.textContent=errors[current.error];return;}
      try{
        const blob=new Blob([exportBackup(current.state)],{type:'application/json;charset=utf-8'});
        const url=global.URL.createObjectURL(blob), a=doc.createElement('a');
        a.href=url;a.download='grandmaster-academy.json';a.click();global.setTimeout(()=>global.URL.revokeObjectURL(url),2000);
        status.textContent='Резервная копия подготовлена.';
      } catch {status.textContent='Не удалось создать файл.';}
    },'ac-primary');
    const upload=button('Объединить из JSON',()=>file.click());
    file.addEventListener('change',async()=>{
      const selected=file.files?.[0];file.value='';
      if(!selected)return;
      if(selected.size>MAX_JSON){status.textContent=errors['invalid-backup'];return;}
      try{
        const text=await selected.text();if(disposed)return;
        if(!parseBackup(text)){status.textContent=errors['invalid-backup'];return;}
        if(!global.confirm('Объединить импортированные локальные записи с текущим прогрессом? Существующие записи не удаляются.'))return;
        const result=importBackup(text);
        if(!result.ok){status.textContent=errors[result.error]||'Не удалось объединить резервную копию.';return;}
        render();status.textContent='Резервная копия объединена.';
        if(typeof global.CustomEvent==='function')doc.dispatchEvent(new global.CustomEvent('gmprofilechange'));
      }catch{if(!disposed)status.textContent=errors['invalid-backup'];}
    });
    actions.append(download,upload,file);section.append(actions,status);root.append(section);
    function render() {
      const result=readResult();
      cards.replaceChildren(); achievements.replaceChildren();
      download.disabled=!result.ok;upload.disabled=!result.ok;
      if(!result.ok){
        status.textContent=errors[result.error]||'Прогресс недоступен.';
        cards.append(el('p','ac-status','Нет доступных данных для подсчёта прогресса.'));
        return;
      }
      const p=totals(result.state);
      for(const [label,value] of [
        ['Локальный XP',p.xp],['Решено задач',p.solved],['Лучшие звёзды',p.stars],['Идеальные результаты',p.perfect],
        ['Попытки в лучших результатах',p.attempts],['Подсказки в лучших результатах',p.hints],
        ['Решено ежедневных задач',p.days],['Завершено турниров',p.tournaments],['Победы / ничьи / поражения',p.wins+' / '+p.draws+' / '+p.losses],
        ['Записи мастерской',p.workshop],['Анализы',p.analyses]
      ]){
        const card=el('div','ac-card');card.append(el('p','',label),el('strong','',String(value)));cards.append(card);
      }
      achievements.replaceChildren();
      for(const [title,description,earned] of [
        ['Первый шаг','Решить одну задачу',p.solved>0],
        ['Три звезды','Получить три звезды за одну задачу',p.perfect>0],
        ['Коллекционер звёзд','Набрать десять лучших звёзд',p.stars>=10],
        ['Ежедневный ритм','Решить ежедневные задачи за три разных дня',p.days>=3],
        ['На арене','Завершить один турнир',p.tournaments>0],
        ['Мастерская','Сохранить одну запись мастерской',p.workshop>0],
        ['Аналитик','Записать один анализ',p.analyses>0],
      ]){
        const card=el('article','ac-card');card.append(el('h4','',title),el('p','',description),el('strong','',earned?'✓ Получено':'Ещё не получено'));achievements.append(card);
      }
    }
    render();
    const cleanup=()=>{disposed=true;};
    if(typeof ctx.onCleanup==='function')ctx.onCleanup(cleanup);
    return cleanup;
  }
  const api={KEY,SCHEMA,LIMITS,empty,validDailyDate,validateState,readResult,read,applyEvent,record,mergeStates,exportBackup,parseBackup,importBackup,totals,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else global.GMProfile=api;
})(typeof window==='object'?window:globalThis);
