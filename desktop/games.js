'use strict';
// Read only the published games' documented local progress fields. Never transmit
// player names, account keys, cloud secrets, game saves, or individual moves.
window.Mil1nGames=(()=>{
 const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.floor(x):0;
 const length=x=>Array.isArray(x)?x.length:0;
 const validNumber=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const date=x=>{if(typeof x!=='string'&&typeof x!=='number')return null;const t=new Date(x).getTime();return Number.isFinite(t)&&t>=0&&t<=Date.now()+86400000?t:null};
 // Time and history are deliberately never inferred from launch counts or unfinished runs.
 function history(rows,convert){return (Array.isArray(rows)?rows:[]).slice(0,100).filter(record).map(convert).filter(Boolean).slice(0,20)}

 async function vectorProfile(){
  const local=read('vector-null:save:primary');
  if(!('indexedDB' in window))return local;
  try{
   if(typeof indexedDB.databases==='function'){const dbs=await indexedDB.databases();if(!dbs.some(x=>x.name==='vector-null'))return local}
   return await new Promise(resolve=>{let settled=false,db=null;let timer=setTimeout(()=>done(local),700);function done(v){if(settled)return;settled=true;clearTimeout(timer);db?.close();resolve(v??local)}
    const req=indexedDB.open('vector-null');req.onupgradeneeded=()=>{req.transaction?.abort();done(local)};req.onerror=()=>done(local);req.onblocked=()=>done(local);req.onsuccess=()=>{db=req.result;if(settled){db.close();return}if(!db.objectStoreNames.contains('profiles'))return done(local);
     try{const tx=db.transaction('profiles','readonly'),get=tx.objectStore('profiles').get('primary');get.onsuccess=()=>done(get.result);get.onerror=()=>done(local)}catch{done(local)}
    }
   })
  }catch{return local}
 }
 async function collect(){
  const snake=read('neon2'),neo=read('neotac-v2'),guess=read('guess-number-profile-v2'),check=read('coach-v1'),chess=read('prime.guest.progress'),chessGames=read('prime.guest.games',[]),maison=read('maison-royale-v1'),vector=await vectorProfile(),echo=read('echo-arena-paradox-v1'),echoClassic=read('echo-arena-progress-v1');
  const activeMaison=Array.isArray(maison?.profiles)?maison.profiles.find(p=>p?.id===maison.activeId)?.save:null;
  const savedRounds=activeMaison?['rounds','arcade','baccarat','videopoker','dice','slots','plinko','safe','treasure','holdem','blackjack'].reduce((sum,k)=>sum+length(k==='rounds'?activeMaison.rounds:activeMaison[k]?.rounds),0):0;
  let rows=[
   {repo:'Snake-Game',title:'Neon Snake',data:Boolean(snake),played:number(snake?.games),badges:length(snake?.badges),metrics:[['Рекорд',number(snake?.best)],['Игр',number(snake?.games)],['Достижений',length(snake?.badges)]]},
   {repo:'Tic-Tac-Toe-Game',title:'NeoTac',data:Boolean(neo),played:number(neo?.stats?.wins)+number(neo?.stats?.losses)+number(neo?.stats?.draws),wins:number(neo?.stats?.wins),badges:length(neo?.achievements),metrics:[['Побед',number(neo?.stats?.wins)],['Поражений',number(neo?.stats?.losses)],['Ничьих',number(neo?.stats?.draws)],['Достижений',length(neo?.achievements)]]},
   {repo:'Guess-The-Number-Game',title:'Guess the Number',data:Boolean(guess),played:number(guess?.stats?.games),wins:number(guess?.stats?.wins),badges:length(guess?.unlocked),metrics:[['Раундов',number(guess?.stats?.games)],['Побед',number(guess?.stats?.wins)],['Лучшая серия',number(guess?.stats?.bestStreak)],['Достижений',length(guess?.unlocked)]]},
   {repo:'Checkers',title:'Grandmaster',data:Boolean(check),played:number(check?.moves)>0?1:0,badges:0,metrics:[['Ходов разобрано',number(check?.moves)],['Лучших ходов',number(check?.best)],['Исправлено ошибок',number(check?.solved)]]},
   {repo:'Chess',title:'Chess Prime',data:Boolean(chess)||length(chessGames)>0,played:length(chessGames)+length(chess?.solved),badges:0,metrics:[['Сохранённые партии',length(chessGames)],['Решено задач',length(chess?.solved)],['Побед в дуэлях',number(chess?.duelWins)]]},
   {repo:'3D-Game-Vector',title:'VECTOR//NULL',data:Boolean(vector),played:number(vector?.stats?.runs),wins:number(vector?.stats?.wins),badges:length(vector?.achievements),metrics:[['Забегов',number(vector?.stats?.runs)],['Побед',number(vector?.stats?.wins)],['Рекорд очков',number(vector?.bestScore??vector?.stats?.bestScore)],['Достижений',length(vector?.achievements)]]},
   {repo:'Echo-Arena-Survival',title:'Echo Arena: Paradox',data:Boolean(echo||echoClassic),played:Math.max(number(echo?.attempts),number(echoClassic?.attempts))+Number(echo?.puzzleWon===true),wins:number(echo?.wins),badges:length(echo?.achievements),metrics:[['Забегов',Math.max(number(echo?.attempts),number(echoClassic?.attempts))],['Побед',number(echo?.wins)],['Уровень опыта',number(echo?.xp)],['Побед над боссами',number(echo?.bossKills)],['Рекорд очков',Math.max(number(echoClassic?.best),...Object.values(echo?.bestByMode&&typeof echo.bestByMode==='object'?echo.bestByMode:{}).map(number))],['Достижений',length(echo?.achievements)]]},
   {repo:'MAISON-ROYALE',title:'Maison Royale',data:Boolean(activeMaison),played:savedRounds,badges:length(activeMaison?.club?.earned),metrics:[['Сохранённые раунды',savedRounds],['Мини-игр',length(activeMaison?.club?.played)],['Достижений',length(activeMaison?.club?.earned)]]}
  ];
   // Snake engine accumulates milliseconds for completed rounds. VECTOR's profile
  // accumulates seconds on committed results; NeoTac only retains recent records.
  const snakeRow=rows.find(r=>r.repo==='Snake-Game');
  if(validNumber(snake?.time))snakeRow.recordedSeconds=Math.floor(snake.time/1000);
  snakeRow.history=(Array.isArray(snake?.history)?snake.history:[]).slice(-20).reverse().filter(validNumber).map(score=>({score:number(score),date:null}));
  const neoRow=rows.find(r=>r.repo==='Tic-Tac-Toe-Game');
  neoRow.history=history(neo?.history,m=>{
    const d=date(m.at??m.when),duration=validNumber(m.duration)?number(m.duration):null;
    const outcome=m.winner==='draw'?'draw':(m.winner==='X'||m.winner==='O')&&(m.player==='X'||m.player==='O')?m.winner===m.player?'win':'loss':null;
    return outcome||duration!==null||d!==null?{date:d,duration,outcome}:null;
  });
  const guessRow=rows.find(r=>r.repo==='Guess-The-Number-Game');
  guessRow.history=record(guess?.daily)?Object.entries(guess.daily).filter(([k,v])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&['won','lost'].includes(v?.result)).sort(([a],[b])=>b.localeCompare(a)).slice(0,20).map(([k,v])=>({day:k,outcome:v.result==='won'?'win':'loss',daily:true})):[];
  const vectorRow=rows.find(r=>r.repo==='3D-Game-Vector');
  const recorded=vector?.stats?.playTimeSeconds??vector?.stats?.totalPlayTime;
  if(validNumber(recorded))vectorRow.recordedSeconds=number(recorded);
  vectorRow.history=history(vector?.progression?.runHistory??vector?.runHistory,m=>{
    const d=date(m.at??m.completedAt),duration=validNumber(m.duration)?number(m.duration):null,score=validNumber(m.score)?number(m.score):null,outcome=typeof m.victory==='boolean'?m.victory?'win':'loss':null;
    return d!==null||duration!==null||score!==null||outcome?{date:d,duration,score,outcome}:null;
  });
  // Existing cross-game achievement rules remain intact. “Progress” includes
  // analysis / puzzles, not just finished matches, and is not reported as matches.
  const stats={played:rows.filter(r=>r.played>0).length,badges:rows.reduce((s,r)=>s+r.badges,0)};
  return {rows,stats,achievements:[
   {title:'Первый шаг',text:'Заверши первую локальную игру',earned:stats.played>=1,icon:'✦'},
   {title:'Исследователь',text:'Сыграй в три разных игры',earned:stats.played>=3,icon:'◈'},
   {title:'Победитель',text:'Одержи победу в NeoTac, Guess, VECTOR или Echo Arena',earned:rows.some(r=>r.wins>0),icon:'★'},
   {title:'Сотня',text:'Набери 100 очков в Neon Snake',earned:number(snake?.best)>=100,icon:'100'},
   {title:'Тактик',text:'Сделай 10 лучших ходов в шашках',earned:number(check?.best)>=10,icon:'◆'},
   {title:'Гроссмейстер',text:'Реши пять задач в Chess Prime',earned:length(chess?.solved)>=5,icon:'♞'},
   {title:'Коллекционер',text:'Открой 10 игровых достижений',earned:stats.badges>=10,icon:'✧'},
   {title:'Вся коллекция',text:'Сыграй во все семь игр',earned:rows.filter(r=>r.repo!=='Echo-Arena-Survival'&&r.played>0).length>=7,icon:'✓'}
  ]}
 }
 return {collect}
})();
