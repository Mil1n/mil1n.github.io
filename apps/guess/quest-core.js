(function exposeQuest(global) {
  'use strict';
  const Game = global.GameCore || require('./game-core');
  const stages = Object.freeze([
    { title: 'Пробуждение', kind: 'number', max: 30, limit: 6, par: 5 },
    { title: 'Неоновый коридор', kind: 'number', max: 100, limit: 8, par: 7 },
    { title: 'Лабиринт', kind: 'number', max: 250, limit: 9, par: 8 },
    { title: 'Привратник', kind: 'safe', length: 3, limit: 12, par: 8, boss: true },
    { title: 'Сигнал в тумане', kind: 'number', max: 100, limit: 12, par: 8, thermal: true },
    { title: 'Башня чисел', kind: 'number', max: 1000, limit: 11, par: 10 },
    { title: 'Кристальный сейф', kind: 'safe', length: 4, limit: 14, par: 10, boss: true },
    { title: 'Гравитационная аномалия', kind: 'number', max: 10000, limit: 15, par: 14 },
    { title: 'Эхо ядра', kind: 'number', max: 200, limit: 16, par: 11, thermal: true },
    { title: 'Хранитель ядра', kind: 'safe', length: 5, limit: 18, par: 12, boss: true },
  ].map(Object.freeze));
  const int = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  function numberRound(max, limit, thermal = false, random = Math.random) {
    if (!int(max, 2, 100000) || !int(limit, 1, 200)) throw new Error('Недопустимые параметры.');
    return { kind:'number', max, limit, thermal, secret:Game.randomNumber(1,max,random), low:1, high:max, history:[], result:null };
  }
  function safeRound(length, limit, random = Math.random) {
    if (!int(length, 3, 5) || !int(limit, 1, 30)) throw new Error('Недопустимые параметры сейфа.');
    const secret = Array.from({length}, () => String(Game.randomNumber(0,9,random))).join('');
    return {kind:'safe', length, limit, secret, history:[], result:null};
  }
  function codeHint(secret, guess) {
    if (typeof secret !== 'string' || typeof guess !== 'string' || secret.length !== guess.length || !/^\d+$/.test(secret) || !/^\d+$/.test(guess)) throw new Error('Недопустимый код.');
    let exact = 0;
    const a=Array(10).fill(0), b=Array(10).fill(0);
    for(let i=0;i<secret.length;i++) {
      if(secret[i]===guess[i]) exact++;
      else {a[Number(secret[i])]++;b[Number(guess[i])]++;}
    }
    return {exact, misplaced:a.reduce((sum,n,i)=>sum+Math.min(n,b[i]),0)};
  }
  function submit(round, input) {
    if (round.result) return 'Раунд уже завершён.';
    const str = String(input).trim();
    let value, move, won;
    if(round.kind==='safe') {
      if(!new RegExp('^\\d{'+round.length+'}$').test(str)) return 'Введи ровно '+round.length+' цифр (нули допустимы).';
      value=str;
      if(round.history.some(m=>m.value===value)) return 'Этот код уже проверяли.';
      const hint=codeHint(round.secret,value);
      move={value,...hint}; won=hint.exact===round.length;
    } else {
      if(!/^\d+$/.test(str) || !int(Number(str),1,round.max)) return 'Введи целое число от 1 до '+round.max+'.';
      value=Number(str);
      if(round.history.some(m=>m.value===value)) return 'Это число уже проверяли.';
      won=value===round.secret;
      const direction=Math.sign(round.secret-value);
      move={value, direction:round.thermal?null:direction, heat:Game.temperatures[heat(Math.abs(round.secret-value),round.max)]};
      if(!round.thermal) {
        const updated=Game.updatePossibleRange({low:round.low,high:round.high},value,round.secret);
        round.low=updated.low;round.high=updated.high;
      }
    }
    round.history.push(move);
    if(won)round.result='won';
    else if(round.history.length>=round.limit)round.result='lost';
    return null;
  }
  function heat(distance,max) {
    if(!distance)return 5;
    const r=distance/max;
    return r<=.03?4:r<=.08?3:r<=.18?2:r>=.45?0:1;
  }
  function newProgress() {return { campaign:{}, safeBest:{}, challenges:{} };}
  function stageOpen(progress,index) {
    return int(index,0,stages.length-1) && stages.slice(0,index).every((_,i)=>own(progress.campaign,String(i)));
  }
  function campaignRound(progress,index,random=Math.random) {
    if(!stageOpen(progress,index))throw new Error('Сначала пройди предыдущие этапы.');
    const s=stages[index];
    const r=s.kind==='safe'?safeRound(s.length,s.limit,random):numberRound(s.max,s.limit,!!s.thermal,random);
    r.stage=index;
    return r;
  }
  function stars(stage, moves) {
    return moves<=stage.par?3:moves<stage.limit?2:1;
  }
  function recordCampaign(progress,round) {
    if(round.result!=='won' || !stageOpen(progress,round.stage))return;
    const moves=round.history.length,s=stages[round.stage],old=progress.campaign[round.stage];
    if(!old||moves<old.moves)progress.campaign[round.stage]={moves,stars:stars(s,moves)};
  }
  function recordSafe(progress,round) {
    if(round.result!=='won')return;
    const old=progress.safeBest[round.length];
    if(!old||round.history.length<old)progress.safeBest[round.length]=round.history.length;
  }
  const normalizeCode = code => String(code).trim().toUpperCase();
  function validCode(code) {return typeof code==='string' && /^[A-Z0-9]{6,12}$/.test(code);}
  function makeCode(random=Math.random) {
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from({length:8},()=>alphabet[Game.randomNumber(0,alphabet.length-1,random)]).join('');
  }
  function challengeRound(code) {
    code=normalizeCode(code);
    if(!validCode(code))throw new Error('Код: от 6 до 12 латинских букв или цифр.');
    let h=2166136261;
    for(const c of 'number-quest-v1:'+code)h=Math.imul(h^c.charCodeAt(0),16777619);
    const r=numberRound(1000,10,false,()=>((h>>>0)%1000)/1000);
    // Exact integer derivation, independent of floating point rounding.
    r.secret=(h>>>0)%1000+1;
    r.code=code;return r;
  }
  function recordChallenge(progress,round) {
    if(round.result!=='won'||!validCode(round.code))return;
    const old=progress.challenges[round.code];
    if(!old||round.history.length<old) {
      if(!old&&Object.keys(progress.challenges).length>=200)delete progress.challenges[Object.keys(progress.challenges)[0]];
      progress.challenges[round.code]=round.history.length;
    }
  }
  function challengeLink(url,code) {
    if(!validCode(code))throw new Error('Недопустимый код.');
    const u=new URL(url);
    if(!['http:','https:'].includes(u.protocol))throw new Error('Открой игру через HTTP или HTTPS.');
    u.search='';u.hash='';u.searchParams.set('quest',code);
    return u.href;
  }
  function tournament(players,rounds,random=Math.random) {
    if(!Array.isArray(players)||!int(players.length,2,4)||![3,4,5,6,7,8].includes(rounds))throw new Error('Нужно 2–4 игрока и 3–8 раундов.');
    const names=players.map((x,i)=>String(x).trim().slice(0,24)||'Игрок '+(i+1));
    return {players:names,rounds,scores:names.map(()=>0),index:0,turn:0,game:numberRound(100,30,false,random),results:[],done:false};
  }
  function tournamentGuess(t,value) {
    if(t.done||t.game.result)return 'Сначала начни следующий раунд.';
    const err=submit(t.game,value);
    if(err)return err;
    t.game.history.at(-1).player=t.turn;
    if(t.game.result) {
      const winner=t.game.result==='won'?t.turn:null;
      if(winner!==null)t.scores[winner]++;
      t.results.push({winner,moves:t.game.history.length});
      if(t.results.length===t.rounds)t.done=true;
    } else t.turn=(t.turn+1)%t.players.length;
    return null;
  }
  function nextTournament(t,random=Math.random) {
    if(t.done||!t.game.result)return false;
    t.index++;t.turn=t.index%t.players.length;t.game=numberRound(100,30,false,random);
    return true;
  }
  function leaders(t) {
    const best=Math.max(...t.scores);
    return t.players.map((name,index)=>({name,index,score:t.scores[index]})).filter(p=>p.score===best);
  }
  function analysis(round) {
    if(!round||!round.result||!Array.isArray(round.history))return null;
    const supported=['easy','normal','hard','survival','endless','timed'].includes(round.mode);
    const valid=supported||['expert','daily'].includes(round.mode);
    if(!valid||!Number.isSafeInteger(round.secret))return null;
    const rows=[];
    let low=round.min,high=round.max,optimal=0,eligible=0;
    for(const m of round.history) {
      if(!Number.isSafeInteger(m.value))continue;
      const before=high-low+1,mid=Game.midpoint({low,high});
      if(supported) {
        // Odd/even ranges admit either central candidate.
        eligible++;
        if(m.value===mid||(before%2===0&&m.value===mid+1))optimal++;
        const next=Game.updatePossibleRange({low,high},m.value,round.secret);
        low=next.low;high=next.high;
      }
      rows.push({value:m.value,distance:Math.abs(m.value-round.secret),remaining:supported?high-low+1:null});
    }
    return {rows,eligible,optimal,worstCase:supported?Math.floor(Math.log2(round.max-round.min+1))+1:null,won:round.result==='won'};
  }
  function normalizedProgress(p) {
    if(!obj(p)||!obj(p.campaign)||!obj(p.safeBest)||!obj(p.challenges))throw new Error('Неизвестный формат прогресса.');
    const clean=newProgress();
    const keys=Object.keys(p.campaign);
    if(keys.length>stages.length)throw new Error('Слишком много этапов.');
    for(let i=0;i<keys.length;i++){
      const row=p.campaign[i],s=stages[i];
      if(!obj(row)||!int(row.moves,1,s.limit)||row.stars!==stars(s,row.moves))throw new Error('Некорректный этап кампании.');
      clean.campaign[i]={moves:row.moves,stars:row.stars};
    }
    for(const [k,v] of Object.entries(p.safeBest)) {
      if(!['3','4','5'].includes(k)||!int(v,1,30))throw new Error('Некорректный рекорд сейфа.');
      clean.safeBest[k]=v;
    }
    if(Object.keys(p.challenges).length>200)throw new Error('Слишком много вызовов.');
    for(const [k,v] of Object.entries(p.challenges)) {
      if(!validCode(k)||!int(v,1,10))throw new Error('Некорректный рекорд вызова.');
      clean.challenges[k]=v;
    }
    return clean;
  }
  function normalizedProfile(p,achievements,themes) {
    if(!obj(p)||!obj(p.stats)||!obj(p.records)||!obj(p.daily)||!Array.isArray(p.unlocked))throw new Error('Повреждён профиль.');
    const stats={};
    for(const k of Object.keys(Game.createEmptyStats())){
      if(!int(p.stats[k],0,Number.MAX_SAFE_INTEGER))throw new Error('Некорректная статистика.');
      stats[k]=p.stats[k];
    }
    if(stats.wins>stats.games||stats.currentStreak>stats.bestStreak||stats.bestStreak>stats.wins||stats.totalWinningAttempts<stats.wins)throw new Error('Несогласованная статистика.');
    if(!int(p.xp,0,Number.MAX_SAFE_INTEGER-100)||typeof p.sound!=='boolean'||!own(themes,p.theme)||1+Math.floor(p.xp/100)<themes[p.theme].level)throw new Error('Некорректные настройки.');
    const ids=achievements.map(a=>a.id);
    if(p.unlocked.length>ids.length||p.unlocked.some(v=>!ids.includes(v))||new Set(p.unlocked).size!==p.unlocked.length)throw new Error('Некорректные достижения.');
    const records={}, daily={};
    if(Object.keys(p.records).length>5000||Object.keys(p.daily).length>10000)throw new Error('Слишком большой профиль.');
    for(const [k,v] of Object.entries(p.records)){
      const m=/^(-?\d+):(-?\d+):(easy|normal|hard|expert|daily|timed|survival|endless|chaos)$/.exec(k);
      if(!m||!Number.isSafeInteger(+m[1])||!Number.isSafeInteger(+m[2])||+m[1]>=+m[2]||!Number.isSafeInteger(+m[2]-+m[1]+1)||!int(v,1,Number.MAX_SAFE_INTEGER))throw new Error('Некорректный рекорд.');
      records[k]=v;
    }
    for(const [k,v] of Object.entries(p.daily)){
      const date=new Date(k+'T00:00:00Z');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||!Number.isFinite(date.getTime())||Game.dayKey(date)!==k||!obj(v)||!Array.isArray(v.guesses)||v.guesses.length>6||v.guesses.some(n=>!int(n,1,100))||new Set(v.guesses).size!==v.guesses.length||![null,'won','lost','gaveUp'].includes(v.result))throw new Error('Некорректное задание дня.');
      const r=Game.resumeDaily(date,v);
      if(r.result!==v.result||r.history.length!==v.guesses.length)throw new Error('Несогласованное задание дня.');
      daily[k]={guesses:[...v.guesses],result:v.result};
    }
    return {stats,records,daily,unlocked:[...p.unlocked],xp:p.xp,theme:p.theme,sound:p.sound};
  }
  function backup(profile,progress) {const {quest:ignored,...base}=profile;return {format:'mil1n-number-quest',version:1,profile:base,progress};}
  function parseBackup(text,achievements,themes) {
    if(typeof text!=='string'||text.length>2_000_000)throw new Error('Файл слишком большой.');
    let data;
    try{data=JSON.parse(text);}catch{throw new Error('Не удалось прочитать JSON.');}
    if(!obj(data)||data.format!=='mil1n-number-quest'||data.version!==1)throw new Error('Это не резервная копия Number Quest.');
    return {profile:normalizedProfile(data.profile,achievements,themes),progress:normalizedProgress(data.progress)};
  }
  const api={stages,numberRound,safeRound,codeHint,submit,newProgress,stageOpen,campaignRound,recordCampaign,recordSafe,makeCode,normalizeCode,validCode,challengeRound,recordChallenge,challengeLink,tournament,tournamentGuess,nextTournament,leaders,analysis,normalizedProgress,backup,parseBackup};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else global.QuestCore=api;
})(globalThis);
