/* Local Academy tournament; only canonical engine moves are applied. */
(function (global) {
  'use strict';
  const fallbackEngine = typeof module === 'object' && module.exports ? require('./checkers') : null;
  const MAX_PLY = 160, REPEAT_DRAW = 3;
  const fail = code => { throw new Error(code); };
  const cleanName = name => {
    if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 32 || /[\p{Cc}\p{Cf}]/u.test(name)) fail('name');
    return name.trim();
  };

  function normalizePlayers(raw) {
    if (!Array.isArray(raw) || raw.length < 2 || raw.length > 6) fail('count');
    const seen = new Set();
    return raw.map((item,index)=>{
      if (!item || !['human','bot'].includes(item.type)) fail('type');
      const name = cleanName(item.name), key=name.normalize('NFC').toLowerCase();
      if(seen.has(key))fail('duplicate');
      seen.add(key);
      return {id:'p'+(index+1),name,type:item.type};
    });
  }
  function roundRobin(players) {
    if (!Array.isArray(players) || players.length < 2 || players.length > 6 || new Set(players.map(p=>p.id)).size!==players.length) fail('count');
    const ids=players.map(p=>p.id), n=ids.length;
    const ring=[...ids];
    if(ring.length%2)ring.push(null);
    const matches=[];
    for(let round=1;round<ring.length;round++){
      for(let i=0;i<ring.length/2;i++){
        const a=ring[i], b=ring[ring.length-1-i];
        if(a===null||b===null)continue;
        // Cyclic orientation: exact color balance for odd count, difference
        // at most one for even count. Scheduling itself uses circle method.
        const x=ids.indexOf(a),y=ids.indexOf(b),delta=(y-x+n)%n;
        const aWhite=delta<n/2||(delta===n/2&&x<y);
        matches.push({id:'m'+(matches.length+1),round,white:aWhite?a:b,black:aWhite?b:a,result:null,reason:null,plies:0});
      }
      ring.splice(1,0,ring.pop());
    }
    return matches;
  }
  const getEngine = supplied => supplied || fallbackEngine || fail('engine');
  function createGame(engine, initial, turn='w'){
    engine=getEngine(engine);
    const board=engine.cloneBoard(initial||engine.initialBoard());
    return {board,turn,plies:0,moves:[],positions:new Map([[engine.boardToFen(board,turn),1]]),result:null,reason:null};
  }
  function legalCandidate(board,turn,raw,engine) {
    engine=getEngine(engine);
    let code;
    try{code=typeof raw==='string'?raw:engine.notation(raw);}catch{return null;}
    if(typeof code!=='string'||code.length>160)return null;
    return engine.legalMoves(board,turn).find(move=>engine.notation(move)===code)||null;
  }
  function playGame(game,raw,engine){
    engine=getEngine(engine);
    if(game.result!==null)fail('finished');
    const move=legalCandidate(game.board,game.turn,raw,engine);
    if(!move)fail('illegal');
    const board=engine.applyMove(game.board,move),turn=engine.opponent(game.turn),plies=game.plies+1;
    const key=engine.boardToFen(board,turn),positions=new Map(game.positions);
    const occurrences=(positions.get(key)||0)+1;positions.set(key,occurrences);
    let result=null,reason=null;
    // Loss from having no legal move takes precedence over house draws.
    if(!engine.legalMoves(board,turn).length){result=game.turn;reason='no_moves';}
    else if(occurrences>=REPEAT_DRAW){result='draw';reason='repetition';}
    else if(plies>=MAX_PLY){result='draw';reason='limit';}
    return {board,turn,plies,moves:[...game.moves,engine.notation(move)],positions,result,reason};
  }
  function startTournament(raw,tracked=0,engine,id){
    engine=getEngine(engine);
    const players=normalizePlayers(raw);
    if(!Number.isInteger(tracked)||tracked<0||tracked>=players.length)fail('tracked');
    const token=id||('tournament-'+(global.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)));
    return {id:token,players,tracked:players[tracked].id,matches:roundRobin(players),index:0,game:createGame(engine),finished:false};
  }
  function tournamentMove(state,raw,engine){
    engine=getEngine(engine);
    if(state.finished||state.game.result!==null)fail('finished');
    const game=playGame(state.game,raw,engine);
    if(game.result===null)return {...state,game};
    const matches=state.matches.map((m,i)=>i===state.index?{...m,result:game.result,reason:game.reason,plies:game.plies}:m);
    return {...state,matches,game,finished:state.index===matches.length-1};
  }
  function nextMatch(state,engine){
    engine=getEngine(engine);
    if(state.finished||state.game.result===null||state.index>=state.matches.length-1)fail('unfinished');
    return {...state,index:state.index+1,game:createGame(engine)};
  }
  function standings(state){
    const rows=state.players.map(player=>({...player,played:0,wins:0,draws:0,losses:0,points:0}));
    const byId=new Map(rows.map(row=>[row.id,row]));
    for(const match of state.matches){
      if(!['w','b','draw'].includes(match.result))continue;
      const white=byId.get(match.white),black=byId.get(match.black);
      if(!white||!black)continue;
      white.played++;black.played++;
      if(match.result==='draw'){white.draws++;black.draws++;white.points+=.5;black.points+=.5;}
      else {const winner=match.result==='w'?white:black,loser=match.result==='w'?black:white;
        winner.wins++;winner.points++;loser.losses++;}
    }
    rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.name.localeCompare(b.name));
    let rank=0,prev;
    return rows.map((row,index)=>{
      if(!prev||prev.points!==row.points||prev.wins!==row.wins)rank=index+1;
      prev=row;return {...row,rank};
    });
  }
  function resultRecord(state){
    if(!state.finished)return null;
    const row=standings(state).find(item=>item.id===state.tracked);
    if(!row)return null;
    return {kind:'tournament',id:state.id,wins:row.wins,draws:row.draws,losses:row.losses,completed:true};
  }

  let savedTournament=null, recordedId=null;
  function mount(root,ctx){
    const engine=getEngine(ctx.engine), make=(tag,cls,text)=>ctx.el?ctx.el(tag,cls,text):(()=>{
      const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;
    })();
    const button=(label,fn,cls)=>ctx.button?ctx.button(label,fn,cls):(()=>{
      const e=make('button',cls,label);e.type='button';e.addEventListener('click',fn);return e;
    })();
    const card=()=>make('section','ac-card');
    const actions=()=>make('div','ac-actions');
    const label=(title,node)=>{const a=make('label','',title);node.setAttribute('aria-label',title);a.append(node);return a;};
    const title=make('h2','', 'Турнирная лига');
    const description=make('p','', 'Локальный круговой турнир: каждый играет с каждым один раз. Победа — 1 очко, ничья — ½, поражение — 0. Цвета распределяются автоматически.');
    const house=make('p','', 'Правило лиги: ничья при третьем повторении одной позиции с той же очередью хода или после 160 полуходов. Если соперник не имеет легального хода, это победа прежде любой ничьей.');
    const sessionNote=make('p','', 'Прогресс турнира хранится в памяти этой страницы. После перезагрузки незаконченная лига пропадёт; завершённый результат учитывается в отдельной статистике выбранного участника, без изменений рейтинга или сетевых комнат.');
    const status=make('p','ac-status','');status.setAttribute('role','status');
    const body=make('div','ac-grid');
    root.replaceChildren(title,description,house,sessionNote,status,body);
    let state=savedTournament,disposed=false,paused=false,botTimer=null,botToken=0,analysisCancel=null;
    let setupCount=2,setupNames=['Игрок 1','Игрок 2'],setupTypes=['human','bot'],tracked=0;
    const messages={count:'Нужно от двух до шести участников.',name:'Имена должны содержать от 1 до 32 символов.',duplicate:'Имена участников должны отличаться.',illegal:'Этот ход недоступен.',finished:'Партия завершена.',tracked:'Выберите участника для статистики.'};
    const showError=error=>{status.textContent=messages[error?.message]||'Не удалось выполнить действие.';};
    const player=id=>state.players.find(p=>p.id===id);
    const currentMatch=()=>state.matches[state.index];
    const currentPlayer=()=>player(state.game.turn==='w'?currentMatch().white:currentMatch().black);
    function cancelBot(){
      botToken++;
      if(botTimer!==null){clearTimeout(botTimer);botTimer=null;}
      if(analysisCancel!==null){const cancel=analysisCancel;analysisCancel=null;cancel();}
    }
    function release(){disposed=true;cancelBot();savedTournament=state;}
    function setState(next){state=next;savedTournament=next;}
    function complete(){
      const record=resultRecord(state);
      if(!record||recordedId===state.id)return;
      try{
        const reply=ctx.record?.(record);
        if(reply===false||reply?.ok===false){status.textContent='Не удалось сохранить отдельную статистику турнира.';return;}
        recordedId=state.id;
      }catch{status.textContent='Не удалось сохранить отдельную статистику турнира.';}
    }
    function apply(raw){
      if(disposed||state.finished||state.game.result!==null)return;
      try{
        setState(tournamentMove(state,raw,engine));
        if(state.finished)complete();
        renderGame();
      }catch(error){showError(error);}
    }
    async function botPlay(token,snapshot){
      if(disposed||paused||token!==botToken||state!==snapshot||currentPlayer().type!=='bot')return;
      let result, cancel=null;
      try{
        if(ctx.analyze){
          // A worker is preferred. Bound the wait and ignore late answers.
          const timeout=new Promise(resolve=>{
            const timer=setTimeout(()=>resolve([]),4000);
            cancel=()=>{clearTimeout(timer);resolve([]);};
            analysisCancel=cancel;
          });
          result=await Promise.race([Promise.resolve(ctx.analyze(snapshot.game.board,snapshot.game.turn,2,3)),timeout]);
        }
      }catch{result=[];}
      finally {
        if(cancel){cancel();if(analysisCancel===cancel)analysisCancel=null;}
      }
      if(disposed||paused||token!==botToken||state!==snapshot)return;
      const candidate=(Array.isArray(result)?result:result?.moves)?.[0];
      let move=legalCandidate(snapshot.game.board,snapshot.game.turn,candidate,engine);
      if(!move){
        // Bounded local fallback, not an unbounded minimax on the UI thread.
        move=engine.legalMoves(snapshot.game.board,snapshot.game.turn)[0];
      }
      if(move)apply(move);
      else status.textContent='У бота нет доступного хода.';
    }
    function scheduleBot(){
      cancelBot();
      if(disposed||paused||state.finished||state.game.result!==null||currentPlayer().type!=='bot')return;
      const token=botToken,snapshot=state;
      botTimer=setTimeout(()=>{botTimer=null;void botPlay(token,snapshot);},220);
    }
    function setup(){
      cancelBot();body.replaceChildren();
      const panel=card();panel.append(make('h3','','Участники'));
      const count=make('select');for(let i=2;i<=6;i++){const o=make('option','',String(i));o.value=String(i);count.append(o);}
      count.value=String(setupCount);
      count.addEventListener('change',()=>{
        setupCount=Number(count.value);
        setupNames=Array.from({length:setupCount},(_,i)=>setupNames[i]||'Игрок '+(i+1));
        setupTypes=Array.from({length:setupCount},(_,i)=>setupTypes[i]||'human');
        if(tracked>=setupCount)tracked=0;setup();
      });
      panel.append(label('Количество участников',count));
      for(let i=0;i<setupCount;i++){
        const row=actions();
        const name=make('input');name.type='text';name.maxLength=32;name.value=setupNames[i];
        name.addEventListener('input',()=>{setupNames[i]=name.value;});
        const kind=make('select');
        for(const [id,title] of [['human','Человек'],['bot','Бот']]){const o=make('option','',title);o.value=id;kind.append(o);}
        kind.value=setupTypes[i];
        kind.addEventListener('change',()=>{setupTypes[i]=kind.value;});
        row.append(label('Имя '+(i+1),name),label('Тип '+(i+1),kind));panel.append(row);
      }
      const account=make('select');
      for(let i=0;i<setupCount;i++){const o=make('option','','Участник '+(i+1));o.value=String(i);account.append(o);}
      account.value=String(tracked);account.addEventListener('change',()=>{tracked=Number(account.value);});
      panel.append(label('Чья статистика учитывается',account),make('p','','Выбранный участник будет учтён в статистике, даже если это бот.'));
      panel.append(button('Начать турнир',()=>{
        try{
          setState(startTournament(setupNames.slice(0,setupCount).map((name,i)=>({name,type:setupTypes[i]})),tracked,engine));
          status.textContent='';paused=false;renderGame();
        }catch(error){showError(error);}
      },'ac-primary'));
      body.append(panel);
    }
    function resultLabel(match){
      if(!match.result)return 'Ожидает';
      if(match.result==='draw')return 'Ничья';
      return player(match.result==='w'?match.white:match.black).name+' — победа';
    }
    function renderStandings(){
      const panel=card();panel.append(make('h3','','Таблица результатов'));
      panel.append(make('p','','Очки → количество побед; при равенстве — общее место.'));
      const wrap=make('div');wrap.style.cssText='max-width:100%;overflow-x:auto';
      const table=make('table'),head=make('thead'),r=make('tr');
      for(const field of ['#','Участник','П','В','Н','Пор.','Очки']){const th=make('th','',field);th.scope='col';r.append(th);}
      head.append(r);table.append(head);
      const tbody=make('tbody');
      for(const row of standings(state)){
        const tr=make('tr');
        for(const value of [row.rank,row.name+(row.type==='bot'?' · бот':''),row.played,row.wins,row.draws,row.losses,row.points])tr.append(make('td','',String(value)));
        tbody.append(tr);
      }
      table.append(tbody);wrap.append(table);panel.append(wrap);
      return panel;
    }
    function renderSchedule(){
      const panel=card();panel.append(make('h3','','Расписание'));
      for(let i=0;i<state.matches.length;i++){
        const match=state.matches[i],line=make('p','',('Раунд '+match.round+' · '+player(match.white).name+' — '+player(match.black).name+' · '+resultLabel(match)));
        if(i===state.index)line.style.fontWeight='700';
        panel.append(line);
      }return panel;
    }
    function renderGame(){
      cancelBot();body.replaceChildren();
      const match=currentMatch(),panel=card(),game=state.game;
      panel.append(make('h3','',state.finished?'Турнир завершён':'Партия '+(state.index+1)+' из '+state.matches.length+' · раунд '+match.round));
      panel.append(make('p','','Белые: '+player(match.white).name+' · Чёрные: '+player(match.black).name));
      panel.append(make('p','','Учитывается результат: '+player(state.tracked).name));
      const board=make('div','ac-board-wrap');
      const disabled=game.result!==null||currentPlayer().type==='bot';
      ctx.board(board,{board:game.board,turn:game.turn,disabled,onMove:move=>{
        if(!disposed&&!state.finished&&state.game.result===null&&currentPlayer().type==='human')apply(move);
      }});
      panel.append(board);
      if(game.result===null){
        const p=currentPlayer();
        panel.append(make('p','ac-status','Ход '+(game.turn==='w'?'белых':'чёрных')+': '+p.name+(p.type==='bot'?' (бот)':'')+' · '+game.plies+'/'+MAX_PLY));
        if(p.type==='bot'){
          panel.append(button(paused?'Продолжить бота':'Пауза бота',()=>{paused=!paused;renderGame();}));
          if(paused)panel.append(make('p','','Бот на паузе.'));
        }
      }else{
        const reasons={no_moves:'У проигравшего нет легальных ходов.',repetition:'Третье повторение позиции с той же очередью хода.',limit:'Достигнут предел 160 полуходов.'};
        panel.append(make('p','ac-status',resultLabel(match)+' · '+(reasons[game.reason]||'')));
        if(!state.finished)panel.append(button('Следующая партия',()=>{
          try{setState(nextMatch(state,engine));paused=false;status.textContent='';renderGame();}catch(error){showError(error);}
        },'ac-primary'));
      }
      if(state.finished){
        const leaders=standings(state).filter(row=>row.rank===1).map(row=>row.name);
        panel.append(make('h3','','Лидер'+(leaders.length>1?'ы':'')+': '+leaders.join(', ')));
        complete();
      }
      panel.append(button('Новый турнир',()=>{
        if(!state.finished&&!global.confirm('Завершить текущий турнир без сохранения результата?'))return;
        setState(null);recordedId=null;paused=false;status.textContent='';setup();
      }));
      body.append(panel,renderStandings(),renderSchedule());
      scheduleBot();
    }
    if(state)renderGame();else setup();
    return release;
  }
  const api={mount,normalizePlayers,roundRobin,createGame,legalCandidate,playGame,startTournament,tournamentMove,nextMatch,standings,resultRecord,MAX_PLY,REPEAT_DRAW};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else global.GMTournament=api;
})(typeof window==='object'?window:globalThis);
