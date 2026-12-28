'use strict';
// Read only the published games' documented local progress fields. Never transmit
// player names, account keys, cloud secrets, game saves, or individual moves.
window.Mil1nGames=(()=>{
 const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
 const number=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.floor(x):0;
 const length=x=>Array.isArray(x)?x.length:0;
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
  const activeMaison=maison?.profiles?.find?.(p=>p.id===maison.activeId)?.save;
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
