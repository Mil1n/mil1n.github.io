const $ = id => document.getElementById(id);
let preview, previewMove, botTimer, exercise, match, audioContext, playback;
let route = [];
let academy=null;
const stats = JSON.parse(localStorage.getItem('coach-v1') || '{"moves":0,"errors":0,"best":0,"tasks":[],"solved":0}');

function clearSelection() {
  state.selected = pendingMove = null;
  route = [];
  blunderGuardEl.textContent = '';
}

function choices() {
  if (!state.selected) return [];
  return legalMoves(state.board,state.turn).filter(m => sameSquare(m.from,state.selected) &&
    route.every((p,i) => m.route?.[i] && sameSquare(p,m.route[i])));
}

function destination(move, options) {
  return options.length > 1 && move.route ? move.route[route.length] : move.to;
}

function stopBot() {
  clearTimeout(botTimer);
  worker?.terminate();
  worker = null;
}

function loadPosition({board,turn},history = [],editor = false) {
  stopBot();
  clearSelection();
  closeFilm();
  exercise = null; academy=null;
  if($("academyNext"))$("academyNext").hidden=true;
  Object.assign(state,{board:cloneBoard(board),turn,history,editor});
  analysisEl.textContent = editor ? 'Нажмите «Редактор» ещё раз, чтобы играть.' : 'Позиция готова.';
  render();
  exportPdn();
  if (!editor && turn === BLACK) botTimer = setTimeout(botMove,350);
}

function animateMove(move) {
  const [r,c] = move.to;
  const piece = boardEl.querySelector('[data-row="'+r+'"][data-col="'+c+'"] .piece');
  if (piece && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const sign = state.flipped ? -1 : 1;
    const size = boardEl.getBoundingClientRect().width / SIZE * sign;
    const path = [move.from, ...(move.route || [move.to])];
    const translate = (row, col) => `translate(${(col-c)*size}px, ${(row-r)*size}px)`;
    const frames = [];
    for (const [i, [y, x]] of path.entries()) {
      if (i && move.captures.length) {
        const [prevY, prevX] = path[i-1];
        frames.push({ transform: translate((y+prevY)/2, (x+prevX)/2) + ' scale(1.12)' });
      }
      frames.push({ transform: translate(y, x) });
    }
    piece.animate(frames, {duration:300, easing:'ease-in-out'});
  }
  if (audioContext?.state === 'running') {
    const tone = audioContext.createOscillator(), gain = audioContext.createGain();
    tone.frequency.value = move.captures.length ? 520 : 320;
    tone.connect(gain).connect(audioContext.destination);
    gain.gain.value = .1;
    gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.12);
    tone.start();
    tone.stop(audioContext.currentTime+.13);
  }
}

function assess(entry) {
  if (entry.review) return entry.review;
  const {board,color,move} = entry;
  const ranked = bestMoves(board,color,3,'',Infinity);
  const actual = ranked.find(m => notation(m) === notation(move));
  const reply = bestMoves(applyMove(board,move),opponent(color),2)[0];
  return entry.review = {best:ranked[0],reply,score:actual.score,loss:+(ranked[0].score-actual.score).toFixed(2)};
}

function describe(entry,{best,reply,score,loss}) {
  const label = best.score === 1000 && score < 1000 ? 'Упущенная победа' :
    loss >= .8 ? 'Ошибка' : loss ? 'Неточность' : 'Лучший ход';
  return notation(entry.move)+' · '+label+'. '+(loss ? 'Сильнее '+notation(best)+' ('+best.score+' вместо '+score+'). ' : '')+
    (reply ? 'Ответ '+notation(reply)+(reply.captures.length ? ', взято фигур: '+reply.captures.length : '')+'.' : 'Ходов нет.');
}

function progress() {
  localStorage.setItem('coach-v1',JSON.stringify(stats));
  $('progress').textContent = 'Ходов: '+stats.moves+' · лучших: '+stats.best+' · ошибок: '+stats.errors+' · исправлено: '+stats.solved;
  for (const [label,group] of Object.entries(stats.groups || {})) {
    $('progress').textContent += ' · '+label+' — '+Math.round(100*group.correct/group.total)+'% лучших';
  }
}

function record(entry) {
  const {loss} = assess(entry);
  const group = entry.move.captures.length ? 'Бой' : 'Тихие ходы';
  stats.groups ??= {};
  const sample = stats.groups[group] ??= {total:0,correct:0};
  sample.total++;
  if (!loss) sample.correct++;
  stats.moves++;
  if (!loss) stats.best++;
  if (loss >= .8) {
    stats.errors++;
    const fen = boardToFen(entry.board,entry.color);
    stats.tasks = [...new Set([...stats.tasks,fen])].slice(-30);
  }
  progress();
}

function practice() {
  closeFilm();
  if (!stats.tasks.length) {
    analysisEl.textContent = 'Нет нерешённых задач. Здесь появятся позиции с потерей оценки от 0,8.';
    return;
  }
  const fen = stats.tasks[0];
  loadPosition(fenToBoard(fen));
  exercise = fen;
  analysisEl.textContent = 'Найдите лучший ход за белых.';
}

function solve(move) {
  const entry = {board:state.board,color:WHITE,move};
  const review = assess(entry);
  if (review.loss) {
    analysisEl.textContent = 'Попробуйте ещё. '+(review.reply ? 'Возможен ответ '+notation(review.reply) : '');
    render();
    return;
  }
  stats.tasks.shift();
  stats.solved++;
  progress();
  exercise = null;
  playMove(move,false);
  analysisEl.textContent = 'Верно! Нажмите «Мои ошибки» для следующей задачи.';
  botTimer = setTimeout(botMove,900);
}

function beginAcademy() {
 if(match)return;
 const next={index:0,errors:0,done:false};
 openAcademyLesson(next);
}
function openAcademyLesson(next){
 const lesson=academyLessons[next.index];
 loadPosition(fenToBoard(lesson.fen));academy=next;
 analysisEl.textContent=(next.index+1)+'/'+academyLessons.length+' · '+lesson.title+' · '+lesson.goal;
 $('academyStatus').textContent='Ошибок: '+next.errors;
 $('academyNext').hidden=true;
}
function solveAcademy(move){
 if(!academy||academy.done)return;
 const lesson=academyLessons[academy.index];
 if(!academyAccept(lesson,move)){
   academy.errors++;analysisEl.textContent='Попробуйте снова. '+lesson.explain;
   $('academyStatus').textContent='Ошибок: '+academy.errors;render();return;
 }
 state.board=applyMove(state.board,move);state.turn=BLACK;academy.done=true;render();exportPdn();
 analysisEl.textContent='Верно! '+lesson.explain;
 $('academyNext').hidden=false;
 $('academyNext').textContent=academy.index+1===academyLessons.length?'Завершить курс':'Следующий урок';
}
function nextAcademy(){
 if(!academy?.done||match)return;
 if(academy.index+1<academyLessons.length){openAcademyLesson({...academy,index:academy.index+1,done:false});return;}
 try{localStorage.setItem('checkers-academy-v1',JSON.stringify({errors:academy.errors,finished:new Date().toISOString()}));}catch{}
 $('academyStatus').textContent='Академия пройдена · ошибок '+academy.errors;
 $('academyNext').hidden=true;academy=null;
 loadPosition({board:initialBoard(),turn:WHITE});
}
function closeFilm() {
  clearInterval(playback);
  playback = preview = previewMove = null;
  $('film').hidden = true;
  analysisEl.hidden = false;
  render();
}

function frameAt(index,why = false) {
  $('frame').value = index;
  const entry = state.history[index-1];
  preview = entry ? applyMove(entry.board,entry.move) : state.history[0].board;
  previewMove = entry?.move;
  $('caption').textContent = entry ? index+'. '+describe(entry,assess(entry)) : 'Исходная позиция';
  if (why && entry?.review.reply) {
    previewMove = entry.review.reply;
    preview = applyMove(preview,previewMove);
    $('caption').textContent += ' На доске показан ответ тренера.';
  }
  render();
  if (previewMove) animateMove(previewMove);
}

function showReplay() {
  if (!state.history.length) {
    analysisEl.textContent = 'Сначала сделайте ход.';
    return;
  }
  if (!match && state.turn === BLACK && legalMoves(state.board,BLACK).length) {
    analysisEl.textContent = 'Дождитесь ответа бота.';
    return;
  }
  closeFilm();
  clearSelection();
  $('film').hidden = false;
  analysisEl.hidden = true;
  $('frame').max = state.history.length;
  const ctx = $('chart').getContext('2d');
  ctx.clearRect(0,0,600,100);
  ctx.fillStyle = '#ffffff60';
  ctx.fillRect(0,49,600,2);
  const width = 600/state.history.length;
  const scale = Math.max(0.5,...state.history.map(entry => Math.min(5,Math.abs(assess(entry).score))));
  state.history.forEach((entry,i) => {
    const {score,loss} = assess(entry);
    const value = (entry.color === WHITE ? score : -score);
    ctx.fillStyle = loss >= .8 ? '#ff8866' : '#81ddbd';
    ctx.fillRect(i*width,50,width*.94,-Math.max(-49,Math.min(49,value*49/scale)) || 2);
  });
  frameAt(1);
}

function setupStudio() {
  progress();
  $('practice').onclick = practice;
  function setTheme(walnut) {
    document.body.classList.toggle('walnut', walnut);
    $('theme').textContent = walnut ? 'Орех' : 'Изумруд';
    $('theme').setAttribute('aria-label', 'Тема доски — ' + $('theme').textContent + '. Сменить тему');
  }
  setTheme(localStorage.getItem('board-theme') === 'walnut');
  $('theme').onclick = () => {
    const walnut = !document.body.classList.contains('walnut');
    setTheme(walnut);
    localStorage.setItem('board-theme', walnut ? 'walnut' : 'emerald');
  };
  $('sound').onclick = async () => {
    if (!audioContext) audioContext = new AudioContext();
    else if (audioContext.state === 'running') await audioContext.suspend();
    else await audioContext.resume();
    $('sound').textContent = audioContext.state === 'running' ? 'Звук вкл.' : 'Звук выкл.';
  };
  $('live').onclick = closeFilm;
  $('frame').oninput = () => frameAt(+$('frame').value);
  $('better').onclick = () => {
    const entry = state.history[+$('frame').value-1];
    if (!entry) return;
    previewMove = assess(entry).best;
    preview = applyMove(entry.board,previewMove);
    $('caption').textContent = 'Вариант тренера · '+notation(previewMove);
    render();
    animateMove(previewMove);
  };
  $('line').onclick = () => frameAt(+$('frame').value,true);
  $('play').onclick = () => {
    if (playback) {
      clearInterval(playback);
      playback = null;
      return;
    }
    if (+$('frame').value === state.history.length) frameAt(0);
    playback = setInterval(() => {
      frameAt(+$('frame').value+1);
      if (+$('frame').value === state.history.length) $('play').click();
    },1600);
  };
  $('copyRoom').onclick = () => sendRoom('create');
  $('share').onclick = () => {
    $('room').select();
    navigator.clipboard?.writeText($('room').value);
  };
  $('resign').onclick = () => sendRoom('resign');
  $('again').onclick = () => sendRoom('again');
  if (location.hash.startsWith('#room-')) sendRoom('join');
}

let polling, busy = false, queued;
async function sendRoom(type,move) {
  if (busy) {
    if (type !== 'poll') queued = {type, move, game:match?.game, ply:state.history.length};
    return;
  }
  busy = true;
  clearTimeout(polling);
  try {
    let token = localStorage.getItem('room-token');
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(18)),n => n.toString(16).padStart(2,'0')).join('');
      localStorage.setItem('room-token',token);
    }
    const response = await fetch('/room',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({type,token,id:match?.id || location.hash.slice(6),move,game:match?.game,ply:state.history.length}),
      signal:AbortSignal.timeout(6000)
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    const fresh = !match || match.game !== data.game;
    const changed = fresh || data.moves.length !== match.moves.length || data.result !== match.result;
    match = data;
    if (fresh) {
      loadPosition({board:initialBoard(),turn:WHITE});
      state.flipped = data.side === BLACK;
      history.replaceState(null,'','#room-'+data.id);
      $('room').value = location.href;
      $('online').hidden = false;
      $('settings').hidden = true;
      analysisEl.textContent = 'Разбор откроется после завершения партии.';
    }
    for (const id of ['copyRoom','editor','undo','training','photoInput','importFen','practice','makePuzzle','hint','replay','academy','academyNext']) {
      $(id).disabled = !data.result || !['hint','replay'].includes(id);
    }
    $('again').hidden = !data.result;
    $('resign').hidden = !data.ready || !!data.result;
    const time = ms => {
      const s = Math.max(0,Math.ceil(ms/1000));
      return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
    };
    const result = {w:'Победа белых',b:'Победа чёрных',draw:'Ничья'};
    $('clock').textContent = !data.ready ? 'Отправьте ссылку другу.' :
      'Вы играете за '+(data.side === WHITE ? 'белых' : 'чёрных')+
      ' · Белые '+time(data.clocks.w)+' ('+data.ratings[0]+') · Чёрные '+time(data.clocks.b)+' ('+data.ratings[1]+')'+
      (data.result ? ' · '+result[data.result]+' · Реванш '+data.votes+'/2' : '');
    if (changed) {
      const newMoves = data.moves.slice(state.history.length);
      for (const next of newMoves) playMove(next,false);
      if (data.result) analysisEl.textContent = result[data.result]+'. Откройте «Кино партии».';
      // playMove already rendered the board. Replacing it would cancel the jump.
      if (!newMoves.length) render();
    }
  } catch {
    const message = 'Комната недоступна. Проверьте соединение и запуск npm start.';
    if (match) $('clock').textContent = message;
    else analysisEl.textContent = message;
  } finally {
    busy = false;
    const next = queued;
    queued = null;
    if (next && next.game === match?.game && next.ply === state.history.length) {
      sendRoom(next.type,next.move);
    } else if (match) polling = setTimeout(()=>sendRoom('poll'),800);
  }
}

// Compare each playable square's inner disc with its own background.
async function readPhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,320,320);
    image.close();
    const board = createEmptyBoard();
    for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
      if (!isPlayable(r,c)) continue;
      const pixels = ctx.getImageData(c*40,r*40,40,40).data;
      const disc = [], corners = [];
      for (let y=0;y<40;y++) for (let x=0;x<40;x++) {
        const radius = Math.hypot(x-19.5,y-19.5);
        const i = (40*y+x)*4;
        const light = pixels[i]*.3 + pixels[i+1]*.59 + pixels[i+2]*.11;
        if (radius < 11) disc.push(light);
        if (radius > 21 && radius < 24) corners.push(light);
      }
      const median = list => list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
      const delta = median(disc)-median(corners);
      if (Math.abs(delta)>30) board[r][c] = {color:delta>0 ? WHITE : BLACK,king:false};
    }
    if (match) return;
    loadPosition({board,turn:WHITE},[],true);
    analysisEl.textContent = 'Найдено фигур: '+board.flat().filter(Boolean).length+'. Проверьте цвета и укажите дамки вручную.';
  } catch {
    analysisEl.textContent = 'Не удалось прочитать изображение.';
  }
  event.target.value = '';
}
