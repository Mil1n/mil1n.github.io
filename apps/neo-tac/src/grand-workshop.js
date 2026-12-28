/* NeoTac Grand Arena: classic puzzle construction and perfect-play solving. */
(function (factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./rules') : Rules,
    typeof module === 'object' && module.exports ? require('./coach') : Coach);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else (window.GrandFeatures ||= {}).workshop = api;
})(function (rules, coach) {
  'use strict';
  const MAX_LIBRARY = 24, MAX_HASH = 120, PREFIX = '#grand-puzzle=';
  const DEFAULT = ['X','X','','O','O','','','',''];
  // In standard classic play X starts. A nonterminal board with legal piece
  // counts is reachable: every earlier subset is also nonterminal.
  function validateBoard(board) {
    if (!Array.isArray(board) || board.length !== 9 || Array.from(board).some(v => !['', 'X', 'O'].includes(v))) throw Error('board');
    const x = board.filter(v => v === 'X').length, o = board.filter(v => v === 'O').length;
    if (x !== o && x !== o + 1) throw Error('count');
    if (rules.winLine(board, 'X') || rules.winLine(board, 'O') || board.every(Boolean)) throw Error('terminal');
    return { ...rules.start('classic'), board: board.slice(), turn: x === o ? 'X' : 'O', ply: x + o };
  }
  function rank(game) { return coach.analyse(game).sort((a,b) => b.value-a.value || b.bias-a.bias || a.i-b.i); }
  function describe(board) {
    const initial = validateBoard(board);
    const ranked = rank(initial), best = ranked[0]?.value;
    const goal = best > 0 ? 'w' : best === 0 ? 'd' : null;
    return {initial, goal, bestMoves: ranked.filter(a => a.value === best).map(a => a.i)};
  }
  function encodePuzzle(board) {
    const {goal} = describe(board);
    if (!goal) throw Error('loss');
    return 'g1.'+board.map(v => v.toLowerCase() || '_').join('')+'.'+goal;
  }
  function parsePuzzle(input) {
    if (typeof input !== 'string' || input.length > MAX_HASH) throw Error('code');
    let raw = input.trim();
    if (raw.startsWith(PREFIX)) {
      try { raw = decodeURIComponent(raw.slice(PREFIX.length)); } catch (_) { throw Error('code'); }
    }
    const match = /^g1\.([xo_]{9})\.([wd])$/.exec(raw);
    if (!match) throw Error('code');
    const board = [...match[1]].map(v => v === '_' ? '' : v.toUpperCase());
    const data = describe(board);
    if (!data.goal || data.goal !== match[2]) throw Error('goal');
    return {board, turn:data.initial.turn, goal:data.goal, code:raw};
  }
  function startSolve(puzzle) {
    const fresh = typeof puzzle === 'string' ? parsePuzzle(puzzle) : parsePuzzle(encodePuzzle(puzzle.board));
    const game = validateBoard(fresh.board);
    return {puzzle:fresh, game, player:game.turn, moves:[], mistakes:0, hints:0, lastBot:-1};
  }
  function solveMove(session, i) {
    const g = session.game;
    if (g.winner || g.turn !== session.player || !rules.canPlay(g,i)) return null;
    const rated = rank(g), actual = rated.find(a => a.i === i), mistake = actual.value < rated[0].value;
    let next = rules.play(g,{i}), moves = [...session.moves,{i}], lastBot = -1;
    if (!next.winner) {
      // Coach's exact minimax solves standard 3x3; fixed tie-breaking is deterministic.
      const bot = rank(next)[0];
      next = rules.play(next, {i:bot.i}); lastBot = bot.i; moves.push({i:bot.i});
    }
    return {...session,game:next,moves,mistakes:session.mistakes+(mistake?1:0),lastBot,mistake};
  }
  function solved(session) {
    return !!session.game.winner && (session.game.winner === session.player || (session.puzzle.goal === 'd' && session.game.winner === 'draw'));
  }
  function cleanLibrary(input) {
    if (!Array.isArray(input)) return [];
    const seen = new Set(), result = [];
    for (const raw of input.slice(0,MAX_LIBRARY)) {
      try { const p = parsePuzzle(raw); if (!seen.has(p.code)) {seen.add(p.code);result.push(p.code);} } catch (_) { /* invalid local data ignored */ }
    }
    return result;
  }
  function mount(ctx) {
    const {root, tr} = ctx, d = root.ownerDocument, w = d.defaultView;
    const t = (ru,en) => tr ? tr(ru,en) : (ctx.lang === 'en' ? en : ru);
    let board = DEFAULT.slice(), session = null, hint = [], message = '', importText = '', library = [];
    try { library = cleanLibrary(ctx.load('workshop-library',[])); } catch (_) {}
    if (w.location.hash.startsWith(PREFIX)) {
      try {board=parsePuzzle(w.location.hash).board;message=t('Общая головоломка загружена.','Shared puzzle loaded.');}
      catch (_) {message=t('Не удалось прочитать код головоломки.','Invalid shared puzzle code.');}
    }
    const el = (tag,text='',cls='') => {const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
    const button = (text,fn,cls='ga-btn') => {const e=el('button',text,cls);e.type='button';e.addEventListener('click',fn);return e;};
    const group = (...nodes) => {const e=el('div','','ga-row');e.append(...nodes);return e;};
    function note(ru,en){message=t(ru,en);}
    function persist(next) {library=cleanLibrary(next);try{const result=ctx.save('workshop-library',library);if(result===false)note('Сохранить в браузере не удалось.','Browser storage unavailable.');}catch(_){note('Сохранить в браузере не удалось.','Browser storage unavailable.');}}
    function resetSolve() {session=null;hint=[];message='';}
    function load(code){try {board=parsePuzzle(code).board;resetSolve();note('Головоломка загружена.','Puzzle loaded.');} catch (_) {note('Некорректный код или недостижимая цель.','Invalid code or unreachable objective.');}render();}
    function cells(values, edit){
      const grid=el('div','','ga-workshop-grid');grid.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;max-width:330px;width:100%;margin-inline:auto';
      values.forEach((value,i)=>{const label=`${t('Клетка','Cell')} ${i+1}: ${value || t('пусто','empty')}`;const c=button(value||'·',()=>{
        if(edit){board[i]=board[i]===''?'X':board[i]==='X'?'O':'';message='';render();}
        else {const next=solveMove(session,i);if(!next)return;session=next;hint=[];if(session.game.winner){if(solved(session))note('Задача решена!','Puzzle solved!');else note('Не удалось сохранить цель. Попробуйте ещё раз.','Objective missed. Try again.');}else if(session.mistake)note('Ход ухудшил оценку; соперник ответил оптимально.','This move worsened the position; the opponent answered optimally.');else note('Оптимальный ход. Соперник ответил.','Optimal move. Opponent replied.');render();}
      },'ga-cell ga-workshop-cell');c.setAttribute('aria-label',label);c.style.cssText='aspect-ratio:1;min-width:0;min-height:44px;font-size:clamp(1.35rem,6vw,2.4rem);font-weight:800;border:1px solid currentColor;border-radius:12px;background:rgba(127,127,127,.08);color:inherit';
      if(!edit){c.disabled=!!value||!!session.game.winner;if(hint.includes(i)){c.style.outline='3px solid #65d9ad';c.setAttribute('aria-label',label+' · '+t('подсказка','hint'));}if(i===session.lastBot)c.style.border='3px solid #f6a064';}
      grid.append(c);});return grid;
    }
    function render(){
      root.replaceChildren(el('h2',t('Мастерская головоломок','Puzzle Workshop')),el('p',t('Создавайте классические позиции, проверяйте цель и решайте против непобедимого бота.','Create classic positions, verify the objective and solve against a perfect bot.')));
      const status=el('p',message,'ga-status');status.setAttribute('role','status');root.append(status);
      if(session){
        root.append(el('h3',`${t('Вы играете за','You play as')} ${session.player} · ${session.puzzle.goal==='w'?t('Гарантированная победа','Forced win'):t('Гарантированная ничья','Forced draw')}`),cells(session.game.board,false));
        if(session.lastBot>=0)root.append(el('p',`${t('Последний ответ соперника','Last opponent move')}: ${session.lastBot+1}`));
        root.append(el('p',`${t('Ошибки','Mistakes')}: ${session.mistakes} · ${t('Подсказки','Hints')}: ${session.hints}${session.game.winner?' · '+t('Итог','Result')+': '+(session.game.winner==='draw'?t('Ничья','Draw'):session.game.winner):''}`));
        const help=button(t('Подсказка','Hint'),()=>{const moves=rank(session.game);hint=moves.filter(a=>a.value===moves[0]?.value).map(a=>a.i);session={...session,hints:session.hints+1};note('Подсвечены оптимальные клетки.','Optimal cells highlighted.');render();});help.disabled=!!session.game.winner;
        root.append(group(help,button(t('Повторить','Retry'),()=>{session=startSolve(session.puzzle.code);hint=[];message='';render();}),button(t('К редактору','Edit puzzle'),()=>{resetSolve();render();})));return;
      }
      root.append(el('h3',t('Редактор 3×3','3×3 editor')),el('p',t('Нажмите клетку: пусто → X → O. Первым всегда ходит X.','Tap a cell: empty → X → O. X always starts.')),cells(board,true));
      root.append(group(button(t('Очистить поле','Clear board'),()=>{board=Array(9).fill('');message='';render();}),button(t('Пример','Example'),()=>{board=DEFAULT.slice();message='';render();})));
      let puzzle=null, summary;
      try {const data=describe(board);summary=`${t('Ходит','To move')}: ${data.initial.turn} · `+(data.goal==='w'?t('Можно гарантировать победу.','A win is guaranteed with optimal play.'):data.goal==='d'?t('Можно гарантировать ничью.','A draw is guaranteed with optimal play.'):t('Форсированное поражение; выберите другую позицию.','Forced loss; choose another position.'));if(data.goal)puzzle=encodePuzzle(board);}
      catch (err) {summary=err.message==='terminal'?t('Позиция уже завершена.','This position is already terminal.'):t('Неверное количество X и O.','Invalid X/O counts.');}
      root.append(el('p',summary,'ga-status'));
      const controls=group();
      const play=button(t('Решать','Solve'),()=>{session=startSolve(puzzle);message='';render();});play.disabled=!puzzle;
      const save=button(t('В мою библиотеку','Save to library'),()=>{if(library.includes(puzzle)){note('Уже в библиотеке.','Already saved.');}else if(library.length>=MAX_LIBRARY){note('Библиотека заполнена. Удалите ненужную головоломку.','Library full. Remove an unwanted puzzle.');}else{note('Головоломка сохранена в браузере.','Puzzle saved in this browser.');persist([...library,puzzle]);}render();});save.disabled=!puzzle;controls.append(play,save);root.append(controls);
      if(puzzle){
        const code=el('input');code.type='text';code.value=puzzle;code.readOnly=true;code.setAttribute('aria-label',t('Код головоломки','Puzzle code'));code.style.width='100%';
        const url=new URL(w.location.href);url.search='';url.hash='grand-puzzle='+encodeURIComponent(puzzle);
        const link=el('input');link.type='text';link.readOnly=true;link.value=url.href;link.setAttribute('aria-label',t('Ссылка на головоломку','Puzzle link'));link.style.width='100%';
        const copy=button(t('Копировать ссылку','Copy link'),async()=>{try{await w.navigator.clipboard.writeText(link.value);note('Ссылка скопирована.','Link copied.');status.textContent=message;}catch(_){link.focus();link.select();note('Скопируйте выделенную ссылку.','Copy the selected link.');status.textContent=message;}});root.append(el('p',t('Код и ссылка для друга','Code and link to share')),code,link,copy);
      }
      const input=el('input');input.type='text';input.maxLength=1024;input.value=importText;input.setAttribute('aria-label',t('Код или ссылка','Code or link'));input.placeholder=t('Код или ссылка','Code or link');input.style.width='100%';input.oninput=()=>{importText=input.value;};
      root.append(el('h3',t('Импорт','Import')),input,button(t('Загрузить','Load'),()=>{let raw=importText.trim();if(raw.length>MAX_HASH&&!raw.startsWith('http')){note('Код слишком длинный.','Code too long.');render();return;}if(/^https?:\/\//i.test(raw)){try{if(raw.length>1024)throw Error();raw=new URL(raw).hash;}catch(_){raw='';}}load(raw);}));
      root.append(el('h3',`${t('Моя библиотека','My library')} (${library.length}/${MAX_LIBRARY})`));
      if(!library.length)root.append(el('p',t('Здесь будут ваши сохранённые позиции.','Your saved positions will appear here.')));
      library.forEach(code=>{const p=parsePuzzle(code);root.append(group(el('span',`${code} · ${p.turn}`),button(t('Открыть','Open'),()=>load(code)),button(t('Удалить','Remove'),()=>{if(w.confirm(t('Удалить эту головоломку?','Remove this puzzle?'))){persist(library.filter(v=>v!==code));render();}})));});
    }
    render();
  }
  return {mount,validateBoard,describe,encodePuzzle,parsePuzzle,startSolve,solveMove,solved,cleanLibrary,rank};
});
