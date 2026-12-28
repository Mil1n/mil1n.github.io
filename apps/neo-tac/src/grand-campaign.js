/* NeoTac Grand Arena: independent, locally persisted campaign. */
(() => {
  'use strict';
  const R = typeof module === 'object' && module.exports ? require('./rules') : Rules;
  const LEVELS = [
    {id:1,mode:'classic',position:[0,3,1,4],goal:'win',max:1,par:1,title:['Первый сигнал','First Signal'],brief:['Завершите линию за один ход.','Complete a line in one move.']},
    {id:2,mode:'classic',position:[0,3,8,4],goal:'survive',max:3,par:3,title:['Щит станции','Station Shield'],brief:['Отразите угрозу и закончите партию без поражения.','Stop the threat and finish without losing.']},
    {id:3,mode:'classic',position:[0,1,4,8],goal:'win',max:2,par:2,title:['Двойная угроза','Double Threat'],brief:['Создайте вилку и победите максимум за два своих хода.','Create a fork and win in at most two of your moves.']},
    {id:4,mode:'classic',position:[],goal:'survive',max:5,par:5,boss:true,title:['Босс · Страж логики','Boss · Logic Sentinel'],brief:['Сыграйте полную партию против идеального соперника. Ничья — победа в испытании.','Play a full game against a perfect opponent. A draw clears the challenge.']},
    {id:5,mode:'powerups',position:[0,2,1,4],goal:'win',required:'swap',max:1,par:1,title:['Перехват','Override'],brief:['Активируйте «Замену» и заберите знак O, чтобы завершить линию.','Activate Swap and steal an O mark to complete a line.']},
    {id:6,mode:'big',position:[0,5,1,6,2,10],goal:'win',max:1,par:1,boss:true,title:['Босс · Матрица 5×5','Boss · 5×5 Matrix'],brief:['Найдите четвёртый знак в линии на расширенном поле. Один ход.','Find the fourth mark in a line on the larger board. One move.']},
    {id:7,mode:'misere',position:[0,4,8,1],goal:'survive',max:3,par:3,title:['Обратный код','Reverse Code'],brief:['Собственная линия из трёх знаков проигрывает. Завершите партию без поражения.','Making your own three-in-a-row loses. Finish without defeat.']},
    {id:8,mode:'gomoku',position:[0,7,1,8,2,9,3,14],goal:'win',max:1,par:1,title:['Пятый импульс','Fifth Pulse'],brief:['Соберите пять знаков на поле 7×7 за один ход.','Connect five on a 7×7 board in one move.']},
    {id:9,mode:'misere',position:[],goal:'survive',max:5,par:5,boss:true,title:['Босс · Антиматрица','Boss · Anti-Matrix'],brief:['Полная партия с обратным правилом. Идеальный соперник не прощает ошибок; ничья проходит уровень.','A full reverse-rule match. A perfect opponent punishes mistakes; a draw clears the level.']},
    {id:10,mode:'classic',position:[0,8],goal:'win',max:4,par:3,boss:true,title:['Финал · Неоновое ядро','Final · Neon Core'],brief:['Победите в классической позиции против идеальной защиты максимум за четыре своих хода.','Force a classic win against perfect defense in at most four of your moves.']}
  ];

  function initial(level) {
    let g=R.start(level.mode);
    for(const i of level.position) {
      g=R.play(g,{i});
      if(!g||g.winner) throw Error('Invalid campaign position: '+level.id);
    }
    if(g.turn!=='X')throw Error('Campaign starts on X');
    return g;
  }
  function actions(g,level) {
    const powers=level.required==='swap'&&g.turn==='X'?['','swap']:[''];
    return powers.flatMap(power=>R.moves(g,power).map(i=>({i,power})));
  }
  function success(g,level) {
    return Boolean(g.winner&&(g.winner==='X'||(g.winner==='draw'&&level.goal==='survive'))&&
      (!level.required||g.used.X.includes(level.required)));
  }
  function terminal(g,level,remaining) {
    if(g.winner)return success(g,level)?remaining+1:-1;
    // In normal variants an O move cannot win for X, so a spent move budget
    // can stop immediately for win-only challenges. Reverse-rule play must
    // still allow the opposing move, which might complete their own line.
    if(remaining<=0&&(g.turn==='X'||(level.goal==='win'&&g.mode!=='misere')))return -1;
    return null;
  }
  function evaluate(g,level,remaining,cache=new Map()) {
    const end=terminal(g,level,remaining);
    if(end!==null)return end;
    const k=JSON.stringify([g.board,g.turn,g.used.X,remaining]);
    if(cache.has(k))return cache.get(k);
    const results=actions(g,level).map(a=>evaluate(R.play(g,a),level,remaining-(g.turn==='X'?1:0),cache));
    const value=results.length?(g.turn==='X'?Math.max(...results):Math.min(...results)):-1;
    cache.set(k,value);return value;
  }
  function ranked(g,level,remaining) {
    const cache=new Map();
    return actions(g,level).map(action=>({action,score:evaluate(R.play(g,action),level,remaining-(g.turn==='X'?1:0),cache)}))
      .sort((a,b)=>(g.turn==='X'?b.score-a.score:a.score-b.score)||a.action.i-b.action.i||a.action.power.localeCompare(b.action.power));
  }
  function createRun(id) {
    const level=LEVELS.find(l=>l.id===id);
    if(!level)throw RangeError('Unknown campaign level');
    const g=initial(level);
    return {level,initial:g,g,moves:[],playerMoves:0,hints:0,phase:'playing'};
  }
  function refresh(run) {
    const v=terminal(run.g,run.level,run.level.max-run.playerMoves);
    if(v!==null)run.phase=v>0?'won':'lost';
  }
  function apply(run,action) {
    const g=R.play(run.g,action);
    if(!g)return false;
    run.moves.push({i:action.i,power:action.power||'',player:run.g.turn});
    if(run.g.turn==='X')run.playerMoves++;
    run.g=g;refresh(run);return true;
  }
  function play(run,action) {
    if(run.phase!=='playing'||run.g.turn!=='X'||!actions(run.g,run.level).some(a=>a.i===action.i&&a.power===(action.power||'')))return false;
    apply(run,action);
    while(run.phase==='playing'&&run.g.turn==='O'){
      const aim=ranked(run.g,run.level,run.level.max-run.playerMoves)[0];
      if(!aim){run.phase='lost';break;}
      apply(run,aim.action);
    }
    return true;
  }
  function hint(run) {
    if(run.phase!=='playing')return null;
    const best=ranked(run.g,run.level,run.level.max-run.playerMoves)[0];
    run.hints++;
    return best?{...best.action,possible:best.score>0}:null;
  }
  function stars(run) {
    if(run.phase!=='won')return 0;
    return run.hints===0&&run.playerMoves<=run.level.par?3:run.hints<=1?2:1;
  }
  function normalize(value) {
    const records={};
    const raw=value&&typeof value==='object'&&value.stars&&typeof value.stars==='object'?value.stars:{};
    for(const level of LEVELS){
      const n=raw[level.id];
      if(!Number.isInteger(n)||n<1||n>3)break;
      records[level.id]=n;
    }
    return {stars:records};
  }
  function unlocked(progress) {return Math.min(LEVELS.length,Object.keys(normalize(progress).stars).length+1);}
  function record(progress,run) {
    const p=normalize(progress);
    if(run.phase!=='won'||run.level.id>unlocked(p))return p;
    p.stars[run.level.id]=Math.max(p.stars[run.level.id]||0,stars(run));
    return p;
  }
  // The replay archive validates canonical initial positions. Include the
  // curated setup as its original legal opening so the whole game is portable.
  function replayEntry(run) {
    if(!run.g.winner)return null;
    return {mode:run.level.mode,initial:R.start(run.level.mode),
      moves:[...run.level.position.map((i,n)=>({i,power:'',player:n%2?'O':'X'})),...run.moves],
      player:'X',winner:run.g.winner,reason:run.g.reason,source:'campaign'};
  }
  const api={LEVELS,initial,actions,success,evaluate,ranked,createRun,play,hint,stars,normalize,unlocked,record,replayEntry};
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  function mount(ctx){
    const tr=ctx.tr||((ru,en)=>ctx.lang==='en'?en:ru);
    const translated=pair=>tr(pair[0],pair[1]);
    const root=ctx.root, node=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a;};
    const btn=(label,click,cls='ga-btn')=>{const b=node('button',label,cls);b.type='button';b.addEventListener('click',click);return b;};
    let progress=normalize(ctx.load('campaign',{stars:{}})), run=null, selectedPower='', suggested=null, started=0, verdictSaved=false;
    const section=node('section',null,'ga-campaign');
    root.replaceChildren(section);
    function saveResult(){
      if(verdictSaved||run.phase==='playing')return;
      verdictSaved=true;
      if(run.phase==='won'){
        progress=record(progress,run);
        ctx.save('campaign',progress);
      }
      if(run.g.winner&&typeof ctx.saveReplay==='function'){
        ctx.saveReplay({...replayEntry(run),title:translated(run.level.title),duration:Math.max(1,Math.round((Date.now()-started)/1000)),when:new Date().toISOString(),source:'campaign'});
      }
    }
    function start(id){if(id>unlocked(progress))return;run=createRun(id);selectedPower='';suggested=null;started=Date.now();verdictSaved=false;render();}
    const starText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
    function render(){
      const levelMap=node('div',null,'ga-grid ga-campaign-map');
      levelMap.style.display='grid';levelMap.style.gridTemplateColumns='repeat(auto-fit,minmax(min(150px,100%),1fr))';levelMap.style.gap='8px';
      for(const level of LEVELS){
        const n=progress.stars[level.id]||0,locked=level.id>unlocked(progress);
        const b=btn('',()=>start(level.id),'ga-card ga-campaign-level');
        b.disabled=locked;b.setAttribute('aria-pressed',String(run?.level.id===level.id));
        b.append(node('strong',String(level.id).padStart(2,'0')+' · '+translated(level.title)),
          node('small',locked?tr('Закрыто','Locked'):starText(n)+(level.boss?' · '+tr('Босс','Boss'):'')));
        b.style.textAlign='left';b.style.display='grid';b.style.gap='6px';levelMap.append(b);
      }
      const top=node('div',null,'ga-card');
      const total=Object.values(progress.stars).reduce((a,b)=>a+b,0);
      top.append(node('h3',tr('Кампания · Неоновое ядро','Campaign · Neon Core')),
        node('p',tr('10 тактических испытаний, 4 босса, независимый прогресс. За прохождение открывается следующий этап.','10 tactical challenges, 4 bosses, separate progression. Clear a level to unlock the next.')),
        node('strong',tr('Звёзды','Stars')+' '+total+' / 30 · '+tr('Пройдено','Cleared')+' '+Object.keys(progress.stars).length+' / 10'),
        node('small',tr('3★ — без подсказок и в пределах норматива; 2★ — одна подсказка или больше ходов; 1★ — больше одной подсказки. Обычный XP не меняется.','3★ — no hints and within par; 2★ — one hint or extra moves; 1★ — more than one hint. Regular XP is unchanged.')));
      section.replaceChildren(top,levelMap);
      if(!run){if(unlocked(progress)<=LEVELS.length)section.append(btn(tr('Продолжить кампанию','Continue campaign'),()=>start(unlocked(progress)),'ga-btn ga-primary'));return;}
      const card=node('div',null,'ga-card ga-campaign-active');
      card.append(node('h3',translated(run.level.title)),node('p',translated(run.level.brief)));
      const status=node('p',null,'ga-status');
      status.setAttribute('role','status');
      status.textContent=run.phase==='won'?tr('Испытание пройдено!','Challenge cleared!')+' '+starText(stars(run)):run.phase==='lost'?tr('Цель не достигнута. Попробуйте ещё раз.','Objective not reached. Try again.'):
        tr('Ваш ход (X)','Your turn (X)')+' · '+tr('Ходы','Moves')+' '+run.playerMoves+' / '+run.level.max+' · '+tr('Подсказки','Hints')+' '+run.hints;
      card.append(status);
      if(run.level.required==='swap'&&run.phase==='playing'){
        const swap=btn(tr('Замена','Swap'),()=>{selectedPower=selectedPower?'':'swap';suggested=null;render();});
        swap.setAttribute('aria-pressed',String(selectedPower==='swap'));card.append(swap);
      }
      const size=Math.sqrt(run.g.board.length), board=node('div',null,'ga-board ga-campaign-board');
      board.style.display='grid';board.style.gridTemplateColumns='repeat('+size+',minmax(0,1fr))';board.style.gap='4px';board.style.maxWidth='450px';board.style.width='100%';
      board.setAttribute('aria-label',tr('Поле кампании','Campaign board'));
      const legal=actions(run.g,run.level);
      run.g.board.forEach((value,i)=>{
        const cell=btn(value||'·',()=>{
          if(play(run,{i,power:selectedPower})){selectedPower='';suggested=null;saveResult();render();}
        },'ga-cell '+(value||'empty')+(run.g.line.includes(i)?' win':'')+(suggested?.i===i?' suggest':''));
        cell.style.aspectRatio='1';cell.style.minWidth='0';cell.style.padding='0';cell.style.fontWeight='700';
        cell.style.fontSize=size===7?'clamp(.8rem,3vw,1.3rem)':'clamp(1rem,5vw,2rem)';
        if(suggested?.i===i){cell.style.outline='3px solid #65efb5';cell.style.outlineOffset='-3px';}
        if(value==='X')cell.style.color='#37dbea';else if(value==='O')cell.style.color='#ff76b5';
        cell.disabled=run.phase!=='playing'||!legal.some(a=>a.i===i&&a.power===selectedPower);
        cell.setAttribute('aria-label',tr('Клетка','Cell')+' '+(Math.floor(i/size)+1)+', '+(i%size+1)+': '+(value||tr('пусто','empty')));
        if(run.g.last===i)cell.setAttribute('data-last','true');
        board.append(cell);
      });
      card.append(board);
      if(suggested)card.append(node('p',suggested.possible?tr('Подсвечен ход, сохраняющий достижимость цели.','Highlighted move keeps your objective achievable.'):tr('Из этой позиции цель уже не гарантирована. Можно начать заново.','The objective is no longer guaranteed from here. You can restart.')));
      const controls=node('div',null,'ga-actions');
      if(run.phase==='playing')controls.append(btn(tr('Подсказка','Hint'),()=>{suggested=hint(run);if(suggested)selectedPower=suggested.power;render();}));
      controls.append(btn(tr('Заново','Restart'),()=>start(run.level.id)));
      if(run.phase==='won'&&run.level.id<LEVELS.length)controls.append(btn(tr('Следующий этап','Next stage'),()=>start(run.level.id+1),'ga-btn ga-primary'));
      if(run.phase==='won'&&run.level.id===LEVELS.length)card.append(node('strong',tr('Неоновое ядро пройдено!','Neon Core cleared!')));
      card.append(controls);section.append(card);
    }
    render();
  }
  (window.GrandFeatures ||= {}).campaign={mount};
})();
