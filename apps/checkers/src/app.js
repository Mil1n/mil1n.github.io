const state = {
  board: initialBoard(),
  turn: WHITE,
  selected: null,
  history: [],
  flipped: false,
  editor: false,
  roomId: null,
};

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const analysisEl = document.getElementById('analysis');
const blunderGuardEl = document.getElementById('blunderGuard');
const playerProfileEl = document.getElementById('playerProfile');
const pdnEl = document.getElementById('pdn');
const featureOutputEl = document.getElementById('featureOutput');
let pendingMove = null;
let worker;

function getWorker() {
  if (!window.Worker) return null;
  worker ??= new Worker('src/engine.worker.js');
  return worker;
}

function drawCoordinates() {
  for (const axis of document.querySelectorAll('.files, .ranks')) {
    const labels = axis.classList.contains('files') ? 'abcdefgh' : '87654321';
    for (const label of labels) {
      const mark = document.createElement('span');
      mark.textContent = label;
      axis.append(mark);
    }
  }
}

function render() {
  boardEl.innerHTML = '';
  boardEl.parentElement.classList.toggle('flipped', state.flipped);
  const rows = [...Array(SIZE).keys()];
  const cols = [...Array(SIZE).keys()];
  if (state.flipped) {
    rows.reverse();
    cols.reverse();
  }

  const legalTargets = choices();
  const targets = new Map(legalTargets.map(move => [squareName(...destination(move, legalTargets)), move]));
  const shown = preview || state.board;
  const last = preview ? previewMove : state.history.at(-1)?.move;
  const counts = { [WHITE]: 0, [BLACK]: 0 };
  for (const row of rows) {
    for (const col of cols) {
      const name = squareName(row, col);
      const square = [row, col];
      const cell = document.createElement('button');
      cell.className = `cell ${isPlayable(row, col) ? 'dark' : 'light'}`;
      cell.dataset.row = row;
      cell.dataset.col = col;

      cell.setAttribute('aria-label', name);
      const target = targets.get(name);
      if (target) {
        cell.classList.add('target');
        if (target.captures.length) cell.classList.add('capture');
        cell.setAttribute('aria-description', target.captures.length ? 'Взятие' : 'Возможный ход');
      }
      if (state.selected && sameSquare(state.selected, square)) cell.classList.add('selected');
      if (route.some(p => sameSquare(p, square))) cell.classList.add('waypoint');
      if (last && [last.from, last.to].some(p => sameSquare(p, square))) cell.classList.add('last');
      const piece = shown[row][col];
      if (piece) {
        counts[piece.color]++;
        const color = piece.color === WHITE ? 'Белая' : 'Чёрная';
        cell.setAttribute('aria-description', color + (piece.king ? ' дамка' : ' шашка'));
        cell.append(renderPiece(piece));
      }
      cell.addEventListener('click', () => handleCellClick(row, col));
      boardEl.append(cell);
    }
  }

  for (const [id, color, label] of [['whiteCount', WHITE, 'Белые'], ['blackCount', BLACK, 'Чёрные']]) {
    $(id).textContent = counts[color];
    $(id).setAttribute('aria-label', label + ' — ' + counts[color]);
  }

  const moves = legalMoves(state.board, state.turn);
  statusEl.textContent = preview ? 'Просмотр партии' : state.editor ? 'Редактор · нажмите на клетку для замены фигуры' :
    match?.result ? $('clock').textContent :
    moves.length ? 'Ход ' + (state.turn === WHITE ? 'белых' : 'чёрных') + (moves[0].captures.length ? ' · взятие обязательно' : '') :
    'Победа ' + (state.turn === WHITE ? 'чёрных' : 'белых');
  playerProfileEl.textContent = classifyPlayer(state.history);
}

function renderPiece(piece) {
  const element = document.createElement('span');
  element.className = `piece ${piece.color === WHITE ? 'white' : 'black'} ${piece.king ? 'king' : ''}`;
  element.setAttribute('aria-hidden', 'true');
  if (piece.king) {
    element.innerHTML = '<svg class="crown" viewBox="0 0 48 40"><use href="#crown"/></svg>';
  }
  return element;
}

function handleCellClick(row, col) {
  if (preview || !isPlayable(row,col)) return;
  if (state.editor) return cycleEditorPiece(row,col);
  if (state.turn !== (match?.side || WHITE) || (match && (!match.ready || match.result))) return;
  const square = [row,col];
  const available = choices();
  const options = available.filter(m => sameSquare(destination(m, available), square));
  if (options.length > 1) {
    route.push(square);
    blunderGuardEl.textContent = 'Продолжите бой с ' + squareName(...square);
  } else if (options.length) {
    const move = options[0];
    const warning = match || exercise || academy ? null : dangerReport(state.board,WHITE,move);
    if (warning && (!pendingMove || notation(pendingMove) !== notation(move))) {
      pendingMove = move;
      blunderGuardEl.textContent = warning + ' Повторите нажатие для подтверждения.';
      return;
    }
    clearSelection();
    if (match) sendRoom('move',notation(move));
    else if (academy) solveAcademy(move);
    else if (exercise) solve(move);
    else playMove(move,true);
    return;
  } else {
    clearSelection();
    if (state.board[row][col]?.color === state.turn) {
      state.selected = square;
      blunderGuardEl.textContent = choices().length ? 'Выберите подсвеченное поле.' : 'У этой шашки нет хода.';
    }
  }
  render();
}

function cycleEditorPiece(row, col) {
  const piece = state.board[row][col];
  if (!piece) state.board[row][col] = { color: WHITE, king: false };
  else if (piece.color === WHITE && !piece.king) state.board[row][col] = { color: WHITE, king: true };
  else if (piece.color === WHITE) state.board[row][col] = { color: BLACK, king: false };
  else if (!piece.king) state.board[row][col] = { color: BLACK, king: true };
  else state.board[row][col] = null;
  pdnEl.value = boardToFen(state.board, state.turn);
  render();
}

function playMove(move, botAfter) {
  clearSelection();
  const entry = {board:state.board, turn:state.turn, move, color:state.turn};
  state.history.push(entry);
  state.board = applyMove(state.board,move);
  state.turn = opponent(state.turn);
  if (!match && entry.color === WHITE) record(entry);
  if (!match) explainMove(entry);
  exportPdn();
  render();
  animateMove(move);
  if (botAfter && state.turn === BLACK) botTimer = setTimeout(botMove,350);
}

function botMove() {
  const agent = getWorker();
  const depth = Number($('depth').value);
  const style = $('style').value;
  if (!agent) {
    const best = bestMoves(state.board,BLACK,depth,style,3,3000)[0];
    if (best) playMove(best,false);
    return;
  }
  agent.onmessage = ({data}) => {
    if (worker === agent && data.moves.length) playMove(data.moves[0],false);
  };
  agent.postMessage({ board:state.board, color:BLACK, depth, style });
}

function explainMove(entry) {
  const review = assess(entry);
  analysisEl.textContent = describe(entry,review);
}

function showHint() {
  if (preview) closeFilm();
  const candidates = bestMoves(state.board, state.turn, 4);
  analysisEl.innerHTML = `
    <p>📍 <b>Оценка:</b> ${formatScore(evaluate(state.board, WHITE))} для белых</p>
    <p>🏆 <b>Лучший ход:</b> ${candidates[0] ? notation(candidates[0]) : 'нет ходов'}</p>
    <p>📖 <b>Почему:</b> поиск учитывает материал, дамок, продвижение, центр, обязательные взятия и контрудары.</p>
    <p>♟ <b>Топ-3:</b></p>
    <ol>${candidates.map((move) => `<li>${notation(move)} — ${formatScore(move.score)}</li>`).join('') || '<li>Нет кандидатов</li>'}</ol>
  `;
}

function exportPdn() {
  const moves = state.history.map((entry, index) => moveToPdn(entry.move, Math.floor(index / 2) + 1, entry.color));
  pdnEl.value = `${moves.join(' ')}\n\nFEN ${boardToFen(state.board, state.turn)}`.trim();
}

function importFen() {
  const fenLine = pdnEl.value.split('\n').find((line) => line.trim().startsWith('FEN')) || pdnEl.value;
  const fen = fenLine.replace(/^FEN\s*/i, '').trim();
  if (!/^[wb]:(?:[wb][KM][a-h][1-8](?:,[wb][KM][a-h][1-8])*)?$/.test(fen)) {
    analysisEl.textContent = 'Проверьте формат позиции.';
    return;
  }
  loadPosition(fenToBoard(fen));
}

function startTraining() {
  const position = trainingPosition();
  loadPosition(position);
  analysisEl.textContent = position.goal;
}

function showCoachReport() {
  const report = coachReport(state.history, state.board, WHITE);
  featureOutputEl.innerHTML = `<b>${report.title}</b><p>${report.summary}</p><p>✨ Ключевой момент: ${report.bestMoment}</p><p>🎯 Совет: ${report.advice}</p>`;
}

function showOpeningBook() {
  featureOutputEl.innerHTML = `<b>📚 Дебютный навигатор</b><p>${openingHint(state.history)}</p>`;
}

function showGeneratedPuzzle() {
  const puzzle = generatePuzzle(state.board, state.turn);
  featureOutputEl.innerHTML = `<b>🧩 Персональная задача</b><p>${puzzle.prompt}</p><p>Ответ тренера: ${puzzle.answer || 'нет'} ${puzzle.score !== undefined ? `(${formatScore(puzzle.score)})` : ''}</p>`;
}

function saveCurrentPosition() {
  const saved = readPositionLibrary(localStorage.getItem('checkers-lab'));
  saved.push({ createdAt: new Date().toISOString(), fen: boardToFen(state.board, state.turn) });
  localStorage.setItem('checkers-lab', JSON.stringify(saved.slice(-12)));
  showPositionLibrary();
}

function showPositionLibrary() {
  const saved = readPositionLibrary(localStorage.getItem('checkers-lab'));
  featureOutputEl.replaceChildren();
  const heading = document.createElement('b');
  heading.textContent = '🧪 Библиотека позиций · ' + saved.length + '/12';
  featureOutputEl.append(heading);
  if (!saved.length) {
    featureOutputEl.append(document.createTextNode(' Сохраните интересную позицию.'));
    return;
  }
  for (const entry of [...saved].reverse()) {
    const row = document.createElement('div');
    row.className = 'toolbar compact';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = new Date(entry.createdAt).toLocaleString('ru-RU');
    button.disabled = Boolean(match);
    button.onclick = () => {
      if (match || !confirm('Загрузить сохранённую позицию? Текущая партия будет заменена.')) return;
      loadPosition(fenToBoard(entry.fen));
      showPositionLibrary();
    };
    const exportButton = document.createElement('button');
    exportButton.type = 'button';
    exportButton.textContent = 'FEN';
    exportButton.onclick = () => { pdnEl.value = entry.fen; pdnEl.closest('details').open = true; pdnEl.focus(); pdnEl.select(); };
    row.append(button, exportButton);
    featureOutputEl.append(row);
  }
}

function showSeasonChallenge() {
  const challenges = [
    'Не сделай ни одного зевка 10 ходов подряд.',
    'Найди 3 позиции, где лучший ход — взятие.',
    'Выиграй тренировочную позицию без потери шашки.',
    'Проведи шашку в дамки и сохрани её 5 ходов.',
  ];
  const challenge = challenges[state.history.length % challenges.length];
  featureOutputEl.innerHTML = `<b>🏆 Сезонный челлендж</b><p>${challenge}</p>`;
}

function sameSquare(left, right) {
  return left[0] === right[0] && left[1] === right[1];
}

function formatScore(score) {
  return `${score > 0 ? '+' : ''}${score}`;
}

document.getElementById('hint').addEventListener('click', showHint);
$('undo').onclick = () => {
  const i = state.history.findLastIndex(e => e.color === WHITE);
  if (i >= 0) loadPosition(state.history[i],state.history.slice(0,i));
};
document.getElementById('flip').addEventListener('click', () => {
  state.flipped = !state.flipped;
  render();
});
$('editor').onclick = () => loadPosition(state,[],!state.editor);
$('newBot').onclick = () => {
  if (match || location.hash.startsWith('#room-')) return location.assign(location.pathname + '?solo=' + Date.now());
  loadPosition({board:initialBoard(),turn:WHITE});
};
$('training').onclick = startTraining;
$('academy').onclick=beginAcademy;
$('academyNext').onclick=nextAcademy;
try{const last=JSON.parse(localStorage.getItem('checkers-academy-v1')||'null');if(last&&Number.isInteger(last.errors))$('academyStatus').textContent='Последний курс · ошибок '+last.errors;}catch{}
document.getElementById('exportPdn').addEventListener('click', exportPdn);
document.getElementById('importFen').addEventListener('click', importFen);
$('photoInput').onchange = readPhoto;
document.getElementById('coachReport').addEventListener('click', showCoachReport);
document.getElementById('openingBook').addEventListener('click', showOpeningBook);
document.getElementById('makePuzzle').addEventListener('click', showGeneratedPuzzle);
document.getElementById('savePosition').addEventListener('click', saveCurrentPosition);
$('showLibrary').addEventListener('click', showPositionLibrary);
document.getElementById('replay').addEventListener('click', showReplay);
document.getElementById('season').addEventListener('click', showSeasonChallenge);

drawCoordinates();
render();
exportPdn();

setupStudio();

// Pass a copy of the current game to the independent Academy. No edits to the live board/room.
$('analyzeAcademy')?.addEventListener('click',event=>{
  const history=state.history.length<500&&!state.editor?state.history:[];
  const start=history[0]||state;
  const fen=boardToFen(start.board,start.turn);
  const moves=history.map(entry=>notation(entry.move)).join(' ');
  const params=new URLSearchParams({fen,moves});
  event.currentTarget.href='./academy.html#analysis?'+params.toString();
});
