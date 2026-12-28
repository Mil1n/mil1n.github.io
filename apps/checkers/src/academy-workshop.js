/* One-turn custom puzzles. All accepted solutions come from the same
   checkers engine used in the real game; no position is claimed to be a
   globally best move or reachable from a full historical game. */
(function(global){
  'use strict';
  const FORMAT='grandmaster-workshop',VERSION=1,MAX_BYTES=4096,MAX_PIECES=12;
  const GOALS=['capture','promotion','author'];
  const defaultEngine=typeof module==='object'&&module.exports?require('./checkers.js'):null;
  const fail=message=>{throw new RangeError(message);};
  const text=(value,max)=>{
    if(typeof value!=='string')fail('Введите текст.');
    const clean=value.trim().normalize('NFC');
    if(!clean||Array.from(clean).length>max||/[\p{Cc}\p{Cf}]/u.test(clean))fail('Название должно содержать 1–80 символов без управляющих символов.');
    return clean;
  };
  function strictFen(fen,engine=defaultEngine){
    if(!engine||typeof fen!=='string'||fen.length>150||!/^([wb]):(?:[wb][KM][a-h][1-8](?:,[wb][KM][a-h][1-8])*)?$/.test(fen))fail('Некорректный формат FEN.');
    const tokens=fen.slice(2).split(',').filter(Boolean);
    if(tokens.length>MAX_PIECES)fail('В мастерской не более '+MAX_PIECES+' фигур.');
    const board=engine.createEmptyBoard(),seen=new Set(),counts={w:0,b:0};
    for(const token of tokens){
      const color=token[0],king=token[1]==='K',square=token.slice(2);
      const position=engine.parseSquare(square);
      if(!position||!engine.isPlayable(...position)||seen.has(square))fail('Повтор или недопустимое поле в FEN.');
      const [row,col]=position;
      if(!king&&row===(color==='w'?0:7))fail('На последней горизонтали простая шашка должна быть дамкой.');
      seen.add(square);counts[color]++;board[row][col]={color,king};
    }
    if(!counts.w||!counts.b)fail('На доске должна быть хотя бы одна фигура каждого цвета.');
    const turn=fen[0];
    return {board,turn,fen:engine.boardToFen(board,turn)};
  }
  function isPromotion(board,move,engine){
    const piece=board[move.from[0]][move.from[1]];
    if(!piece||piece.king)return false;
    return engine.applyMove(board,move)[move.to[0]][move.to[1]]?.king===true;
  }
  function legalPuzzleMoves(fen,goal,engine=defaultEngine){
    const initial=strictFen(fen,engine);
    if(!GOALS.includes(goal))fail('Выберите цель задачи.');
    const moves=engine.legalMoves(initial.board,initial.turn);
    if(!moves.length)fail('У выбранной стороны нет легальных ходов.');
    if(goal==='capture'){
      const max=moves.reduce((best,move)=>Math.max(best,move.captures.length),0);
      if(!max)fail('В позиции нет взятия. Для цели «максимальное взятие» нужен хотя бы один захват.');
      return {...initial,moves,solutions:moves.filter(move=>move.captures.length===max),maxCapture:max};
    }
    if(goal==='promotion'){
      const solutions=moves.filter(move=>isPromotion(initial.board,move,engine));
      if(!solutions.length)fail('Ни один легальный ход не превращает простую шашку в дамку.');
      return {...initial,moves,solutions};
    }
    return {...initial,moves,solutions:moves};
  }
  function verifyPuzzle(raw,engine=defaultEngine){
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(key=>!['format','version','title','fen','goal','solution'].includes(key))||raw.format!==FORMAT||raw.version!==VERSION)fail('Нужна задача мастерской Grandmaster версии 1.');
    if(new TextEncoder().encode(JSON.stringify(raw)).length>MAX_BYTES)fail('Задача превышает допустимый размер.');
    const title=text(raw.title,80);
    const prepared=legalPuzzleMoves(raw.fen,raw.goal,engine);
    let solutions=prepared.solutions;
    if(raw.goal==='author'){
      if(typeof raw.solution!=='string'||raw.solution.length>100)fail('Выберите авторский маршрут из легальных ходов.');
      solutions=solutions.filter(move=>engine.notation(move)===raw.solution);
      if(!solutions.length)fail('Авторский маршрут не является легальным полным ходом.');
    }else if(raw.solution!==undefined)fail('Для вычисляемой цели не нужно задавать авторский ответ.');
    const puzzle={format:FORMAT,version:VERSION,title,fen:prepared.fen,goal:raw.goal,...(raw.goal==='author'?{solution:raw.solution}:{})};
    return {puzzle,board:prepared.board,turn:prepared.turn,moves:prepared.moves,solutions,maxCapture:prepared.maxCapture};
  }
  function createPuzzle(input,engine=defaultEngine){
    return verifyPuzzle({format:FORMAT,version:VERSION,title:input.title,fen:input.fen,goal:input.goal,...(input.goal==='author'?{solution:input.solution}:{})},engine).puzzle;
  }
  function matchesMove(a,b,engine){
    // Compare the entire route (including repeated landing positions), not
    // merely the destination. Mandatory captures and promotion are engine rules.
    if(!a||!b)return false;
    try{
      return engine.notation(a)===engine.notation(b)&&
        JSON.stringify(a.from)===JSON.stringify(b.from)&&
        JSON.stringify(a.to)===JSON.stringify(b.to)&&
        JSON.stringify(a.captures)===JSON.stringify(b.captures);
    }catch{return false;}
  }
  function solvePuzzle(raw,move,engine=defaultEngine){
    const checked=verifyPuzzle(raw,engine);
    const legal=checked.moves.find(candidate=>matchesMove(candidate,move,engine));
    if(!legal)return {legal:false,solved:false};
    const solved=checked.solutions.some(candidate=>matchesMove(candidate,legal,engine));
    return {legal:true,solved,board:engine.applyMove(checked.board,legal),turn:engine.opponent(checked.turn),notation:engine.notation(legal)};
  }
  function puzzleId(puzzle){
    let hash=0xcbf29ce484222325n;
    for(const byte of new TextEncoder().encode(puzzle.fen+'|'+puzzle.goal+'|'+(puzzle.solution||''))){
      hash=(hash^BigInt(byte))*0x100000001b3n & 0xffffffffffffffffn;
    }
    return 'workshop-'+hash.toString(16).padStart(16,'0');
  }
  function encodePuzzle(raw,engine=defaultEngine){
    const {puzzle}=verifyPuzzle(raw,engine);
    const bytes=new TextEncoder().encode(JSON.stringify(puzzle));
    if(bytes.length>MAX_BYTES)fail('Задача слишком большая.');
    let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
    const base=typeof btoa==='function'?btoa(binary):Buffer.from(bytes).toString('base64');
    return base.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function decodePuzzle(code,engine=defaultEngine){
    if(typeof code!=='string'||code.length>Math.ceil(MAX_BYTES*4/3)||!/^[A-Za-z0-9_-]+$/.test(code)||code.length%4===1)fail('Некорректная ссылка задачи.');
    try{
      const normalized=code.replace(/-/g,'+').replace(/_/g,'/');
      const padded=normalized+'='.repeat((4-normalized.length%4)%4);
      const binary=typeof atob==='function'?atob(padded):Buffer.from(padded,'base64').toString('binary');
      const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));
      if(bytes.length>MAX_BYTES)fail('Задача слишком большая.');
      const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
      return verifyPuzzle(parsed,engine).puzzle;
    }catch(error){fail('Не удалось проверить задачу из ссылки: '+error.message);}
  }
  function parsePuzzleFile(raw,engine=defaultEngine){
    if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES)fail('Файл задачи больше 4 КиБ.');
    let data;try{data=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{fail('Некорректный JSON задачи.');}
    return verifyPuzzle(data,engine).puzzle;
  }

  function mount(root,ctx){
    const engine=ctx.engine;
    const el=(tag,cls='',caption='')=>ctx.el?ctx.el(tag,cls,caption):Object.assign(document.createElement(tag),{className:cls,textContent:caption});
    const button=(caption,handler,cls='ac-button')=>ctx.button?ctx.button(caption,handler,cls):Object.assign(document.createElement('button'),{type:'button',textContent:caption,onclick:handler,className:cls});
    const field=(caption,control)=>{const label=el('label','ac-field');label.append(el('span','',caption),control);return label;};
    const goalNames={capture:'Максимум взятий за один ход',promotion:'Превращение в дамку за один ход',author:'Авторский легальный ход (не доказан лучший)'};
    let board=engine.createEmptyBoard(),turn='w',tool='wM',validated=null,solving=false,solved=false,pending=null;
    let authorMoves=[],authorSelection='',revision=0,active=true;
    root.replaceChildren();
    root.append(el('h2','','Мастерская задач'),el('p','','Соберите позицию до 12 фигур. Выберите цель на один полный ход, затем проверьте её движком. Это проверка достижимости цели в заданной позиции, не доказательство лучшего хода или достижимости позиции из начальной расстановки.'));
    const main=el('div','ac-grid'),edit=el('section','ac-card'),preview=el('section','ac-card'),setup=el('div','ac-actions');
    const title=el('input');title.type='text';title.value='Моя задача';title.maxLength=80;
    const side=el('select');for(const [value,name] of [['w','Белые'],['b','Чёрные']]){const opt=el('option','',name);opt.value=value;side.append(opt);}
    const palette=el('select');for(const [value,name] of [['wM','Белая простая'],['wK','Белая дамка'],['bM','Чёрная простая'],['bK','Чёрная дамка'],['remove','Убрать фигуру']]){const opt=el('option','',name);opt.value=value;palette.append(opt);}
    const goal=el('select');for(const value of GOALS){const opt=el('option','',goalNames[value]);opt.value=value;goal.append(opt);}
    const author=el('select');author.disabled=true;
    const authorField=field('Авторский маршрут',author);authorField.hidden=true;
    const editorBoard=el('div','ac-board-wrap'),fen=el('input');fen.type='text';fen.placeholder='w:wMb2,bMc3,bMe5';fen.maxLength=150;fen.spellcheck=false;fen.value=engine.boardToFen(board,turn);
    const status=el('p','ac-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const actions=el('div','ac-actions');
    const fixtureButton=button('Позиция-пример',()=>{
      if(board.flat().some(Boolean)&&!confirm('Заменить текущую расстановку примером?'))return;
      assignPosition(strictFen('w:wMb2,bMc3,bMe5',engine));goal.value='capture';invalidate();drawEditor();
    });
    const clearButton=button('Очистить доску',()=>{
      if(board.flat().some(Boolean)&&!confirm('Очистить текущую расстановку?'))return;
      board=engine.createEmptyBoard();invalidate();drawEditor();
    });
    const importFenButton=button('Загрузить FEN',()=>{
      try{
        const position=strictFen(fen.value.trim(),engine);
        if(board.flat().some(Boolean)&&!confirm('Заменить расстановку введённым FEN?'))return;
        if(typeof ctx.parseFen==='function'&&!ctx.parseFen(position.fen))fail('FEN не прошёл проверку Академии.');
        assignPosition(position);invalidate();drawEditor();
      }catch(error){status.textContent=error.message;}
    });
    const verifyButton=button('Проверить задачу',()=>check(),'ac-button ac-primary');
    const testButton=button('Тестировать задачу',()=>startSolve());testButton.disabled=true;
    const exportButton=button('Скачать JSON',()=>download());exportButton.disabled=true;
    const shareButton=button('Сформировать ссылку',()=>share());shareButton.disabled=true;
    const shareBox=el('textarea');shareBox.rows=3;shareBox.readOnly=true;shareBox.style.width='100%';
    const shareField=field('Ссылка на задачу (содержит авторский ответ, если он задан)',shareBox);shareField.hidden=true;
    const file=el('input');file.type='file';file.accept='.json,application/json';
    const sharedMsg=el('p','ac-status'),openPending=button('Открыть задачу',()=>openImported());
    const cancelPending=button('Отклонить',()=>{pending=null;pendingBox.hidden=true;sharedMsg.textContent='';});
    const pendingBox=el('div','ac-card');pendingBox.hidden=true;pendingBox.append(sharedMsg,openPending,cancelPending);
    const solutionBoard=el('div','ac-board-wrap'),solutionStatus=el('p','ac-status');solutionStatus.setAttribute('role','status');
    const retry=button('Повторить попытку',()=>startSolve());retry.hidden=true;
    setup.append(field('Название',title),field('Ход',side),field('Инструмент',palette),field('Цель',goal),authorField);
    edit.append(el('h3','','Редактирование'),setup,editorBoard,field('FEN позиции',fen),actions,status);
    actions.append(fixtureButton,clearButton,importFenButton,verifyButton);
    preview.append(el('h3','','Проверка и решение'),el('p','','После проверки можно тестировать задачу. Для авторской цели выберите легальный маршрут; проверка не объявляет его оптимальным.'),testButton,solutionBoard,solutionStatus,retry,
      el('h3','','Обмен'),exportButton,shareButton,shareField,field('Импорт JSON (до 4 КиБ)',file),pendingBox);
    main.append(edit,preview);root.append(main);
    function assignPosition(position){board=engine.cloneBoard(position.board);turn=position.turn;side.value=turn;fen.value=engine.boardToFen(board,turn);}
    function invalidate({keepAuthor=false}={}){
      validated=null;solving=false;solved=false;
      revision++;testButton.disabled=exportButton.disabled=shareButton.disabled=true;
      shareField.hidden=true;shareBox.value='';solutionBoard.replaceChildren();solutionStatus.textContent='';retry.hidden=true;status.textContent='';
      if(!keepAuthor){authorMoves=[];authorSelection='';author.replaceChildren();author.disabled=true;}
    }
    function drawEditor(){
      fen.value=engine.boardToFen(board,turn);
      ctx.board(editorBoard,{board,turn,onSquare(row,col){
        if(!engine.isPlayable(row,col))return;
        if(tool==='remove'){board[row][col]=null;}
        else{
          if(!board[row][col]&&board.flat().filter(Boolean).length>=MAX_PIECES){status.textContent='В мастерской не более '+MAX_PIECES+' фигур.';return;}
          if(tool[1]==='M'&&row===(tool[0]==='w'?0:7)){status.textContent='На последней горизонтали выберите дамку.';return;}
          board[row][col]={color:tool[0],king:tool[1]==='K'};
        }
        invalidate();drawEditor();
      },onMove:()=>{}});
    }
    function showVerified(puzzle){
      validated=verifyPuzzle(puzzle,engine);
      testButton.disabled=exportButton.disabled=shareButton.disabled=false;
      status.textContent='Задача проверена: '+validated.moves.length+' легальных ходов, допустимых решений '+validated.solutions.length+'.'+
        (puzzle.goal==='capture'?' Максимум взятий: '+validated.maxCapture+'.':'');
      shareField.hidden=true;solutionStatus.textContent='';solutionBoard.replaceChildren();retry.hidden=true;
    }
    function check(){
      try{
        invalidate({keepAuthor:goal.value==='author'});
        const position=engine.boardToFen(board,turn);
        if(fen.value.trim()!==position)fail('Сначала нажмите «Загрузить FEN», чтобы применить введённый текст.');
        if(typeof ctx.parseFen==='function'&&!ctx.parseFen(strictFen(position,engine).fen))fail('FEN не прошёл проверку Академии.');
        if(goal.value==='author'){
          const prepared=legalPuzzleMoves(position,'author',engine);
          const notations=[...new Set(prepared.moves.map(move=>engine.notation(move)))];
          authorMoves=notations;
          author.replaceChildren();
          const placeholder=el('option','','Выберите легальный маршрут');placeholder.value='';author.append(placeholder);
          for(const notation of notations){const opt=el('option','',notation);opt.value=notation;author.append(opt);}
          author.disabled=false;authorField.hidden=false;
          if(authorSelection&&notations.includes(authorSelection))author.value=authorSelection;
          if(!author.value){status.textContent='Выберите авторский маршрут, затем подтвердите проверку.';return;}
        }
        const puzzle=createPuzzle({title:title.value,fen:position,goal:goal.value,solution:author.value},engine);
        showVerified(puzzle);
      }catch(error){status.textContent=error.message;}
    }
    side.onchange=()=>{turn=side.value;invalidate();drawEditor();};
    palette.onchange=()=>{tool=palette.value;};
    goal.onchange=()=>{authorField.hidden=goal.value!=='author';invalidate();};
    title.oninput=()=>invalidate({keepAuthor:true});
    fen.oninput=()=>{invalidate();status.textContent='Нажмите «Загрузить FEN», чтобы применить введённый текст.';};
    author.onchange=()=>{authorSelection=author.value;invalidate({keepAuthor:true});if(authorSelection)check();};
    function startSolve(){
      if(!validated)return;
      solving=true;solved=false;retry.hidden=false;
      const puzzle=validated.puzzle,initial=validated;
      solutionStatus.textContent='Цель: '+goalNames[puzzle.goal]+'. Сделайте ход за '+(initial.turn==='w'?'белых.':'чёрных.');
      ctx.board(solutionBoard,{board:initial.board,turn:initial.turn,onMove(move){
        if(!solving||solved||!validated)return;
        try{
          const answer=solvePuzzle(puzzle,move,engine);
          if(!answer.legal){startSolve();solutionStatus.textContent='Такой полный ход недоступен.';return;}
          if(!answer.solved){startSolve();solutionStatus.textContent='Легальный ход '+answer.notation+', но цель не выполнена. Попробуйте снова.';
            return;}
          solved=true;solving=false;solutionStatus.textContent='Решено: '+answer.notation+'. Цель выполнена!';
          ctx.board(solutionBoard,{board:answer.board,turn:answer.turn,disabled:true,onMove:()=>{}});
          if(typeof ctx.record==='function'){const result=ctx.record({kind:'workshop',id:puzzleId(puzzle)});if(result?.ok===false)solutionStatus.textContent+=' Не удалось сохранить запись профиля.';}
        }catch(error){solutionStatus.textContent=error.message;}
      }});
    }
    function download(){
      if(!validated)return;
      const blob=new Blob([JSON.stringify(validated.puzzle,null,2)+'\n'],{type:'application/json;charset=utf-8'});
      const url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='grandmaster-workshop.json';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }
    function share(){
      if(!validated)return;
      const url=new URL(location.href);url.search='';url.hash='workshop?data='+encodePuzzle(validated.puzzle,engine);
      shareBox.value=url.href;shareField.hidden=false;shareBox.focus();shareBox.select();
      status.textContent='Ссылка содержит только позицию, название, цель и авторский ответ, если он выбран. Скопируйте её вручную.';
    }
    function offer(puzzle,source){
      pending=puzzle;pendingBox.hidden=false;
      sharedMsg.textContent=source+': «'+puzzle.title+'» · '+goalNames[puzzle.goal]+'. Открыть в мастерской? Текущая игра не изменится.';
    }
    function openImported(){
      if(!pending)return;
      if(board.flat().some(Boolean)&&!confirm('Заменить текущую расстановку импортированной задачей?'))return;
      try{
        const data=verifyPuzzle(pending,engine);assignPosition(data);title.value=data.puzzle.title;goal.value=data.puzzle.goal;
        invalidate();authorField.hidden=goal.value!=='author';
        if(goal.value==='author'){
          authorMoves=[...new Set(data.moves.map(move=>engine.notation(move)))];
          for(const notation of authorMoves){const opt=el('option','',notation);opt.value=notation;author.append(opt);}
          author.disabled=false;authorSelection=data.puzzle.solution;author.value=authorSelection;
        }
        showVerified(data.puzzle);drawEditor();pending=null;pendingBox.hidden=true;
      }catch(error){sharedMsg.textContent=error.message;}
    }
    file.onchange=async()=>{
      const selected=file.files?.[0];file.value='';if(!selected)return;
      const current=++revision;pending=null;pendingBox.hidden=true;sharedMsg.textContent='';
      try{
        if(selected.size>MAX_BYTES)fail('Файл задачи больше 4 КиБ.');
        const raw=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
        if(!active||current!==revision)return;
        offer(parsePuzzleFile(raw,engine),'Проверенный файл');
      }catch(error){if(active&&current===revision)status.textContent=error.message;}
    };
    drawEditor();
    const prefix='#workshop?data=';
    if(location.hash.startsWith(prefix)){
      try{offer(decodePuzzle(location.hash.slice(prefix.length),engine),'Проверенная ссылка');}
      catch(error){status.textContent=error.message;}
    }
    return ()=>{active=false;revision++;};
  }
  const api={FORMAT,VERSION,MAX_BYTES,MAX_PIECES,strictFen,legalPuzzleMoves,createPuzzle,verifyPuzzle,solvePuzzle,puzzleId,encodePuzzle,decodePuzzle,parsePuzzleFile,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else global.GMWorkshop=api;
})(typeof window==='object'?window:globalThis);
