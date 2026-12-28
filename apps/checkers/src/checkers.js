const SIZE = 8;
const WHITE = 'w';
const BLACK = 'b';
const DRAW = 'draw';
const DIRECTIONS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const MEN_DIRECTIONS = {
  [WHITE]: [[-1, 1], [-1, -1]],
  [BLACK]: [[1, 1], [1, -1]],
};

function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

function initialBoard() {
  const board = createEmptyBoard();
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (isPlayable(row, col)) board[row][col] = { color: BLACK, king: false };
    }
  }
  for (let row = 5; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (isPlayable(row, col)) board[row][col] = { color: WHITE, king: false };
    }
  }
  return board;
}

function cloneBoard(board) {
  return board.map((row) => row.map((piece) => (piece ? { ...piece } : null)));
}

function isPlayable(row, col) {
  return (row + col) % 2 === 1;
}

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function opponent(color) {
  return color === WHITE ? BLACK : WHITE;
}

function isEnemy(piece, target) {
  return Boolean(piece && target && piece.color !== target.color);
}

function squareName(row, col) {
  return `${String.fromCharCode(97 + col)}${8 - row}`;
}

function parseSquare(square) {
  const col = square.toLowerCase().charCodeAt(0) - 97;
  const row = 8 - Number(square[1]);
  return inside(row, col) ? [row, col] : null;
}

function simpleMoves(board, row, col) {
  const piece = board[row][col];
  if (!piece) return [];

  const moves = [];
  const directions = piece.king ? DIRECTIONS : MEN_DIRECTIONS[piece.color];
  for (const [rowStep, colStep] of directions) {
    let nextRow = row + rowStep;
    let nextCol = col + colStep;
    while (inside(nextRow, nextCol) && !board[nextRow][nextCol]) {
      moves.push({ from: [row, col], to: [nextRow, nextCol], captures: [] });
      if (!piece.king) break;
      nextRow += rowStep;
      nextCol += colStep;
    }
  }
  return moves;
}

function capturesFrom(board, row, col, path = [], captured = new Set(), origin = [row, col], route = []) {
  const piece = board[row][col];
  if (!piece) return [];

  const moves = [];
  for (const [rowStep, colStep] of DIRECTIONS) {
    let victimRow = row + rowStep;
    let victimCol = col + colStep;

    while (piece.king && inside(victimRow, victimCol) && !board[victimRow][victimCol]) {
      victimRow += rowStep;
      victimCol += colStep;
    }

    const victimKey = `${victimRow},${victimCol}`;
    if (!inside(victimRow, victimCol) || !isEnemy(piece, board[victimRow][victimCol]) || captured.has(victimKey)) {
      continue;
    }

    let landingRow = victimRow + rowStep;
    let landingCol = victimCol + colStep;
    while (inside(landingRow, landingCol) && !board[landingRow][landingCol]) {
      const nextBoard = cloneBoard(board);
      nextBoard[row][col] = null;
      // Captured pieces block the diagonal until the entire turn ends.
      const landings = [...route, [landingRow, landingCol]];
      nextBoard[landingRow][landingCol] = { ...piece, king: piece.king || landingRow === (piece.color === WHITE ? 0 : 7) };

      const nextPath = [...path, [victimRow, victimCol]];
      const nextCaptured = new Set([...captured, victimKey]);
      const continuations = capturesFrom(nextBoard, landingRow, landingCol, nextPath, nextCaptured, origin, landings);
      if (continuations.length) {
        moves.push(...continuations);
      } else {
        moves.push({ from: origin, to: [landingRow, landingCol], captures: nextPath, route: landings });
      }

      if (!piece.king) break;
      landingRow += rowStep;
      landingCol += colStep;
    }
  }
  return moves;
}

function legalMoves(board, color) {
  const captures = [];
  const quietMoves = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (board[row][col]?.color !== color) continue;
      captures.push(...capturesFrom(board, row, col));
      quietMoves.push(...simpleMoves(board, row, col));
    }
  }

  return captures.length ? captures : quietMoves;
}

function applyMove(board, move) {
  const nextBoard = cloneBoard(board);
  const piece = nextBoard[move.from[0]][move.from[1]];
  nextBoard[move.from[0]][move.from[1]] = null;
  for (const [row, col] of move.captures) nextBoard[row][col] = null;
  if (move.route?.some(([r]) => r === (piece.color === WHITE ? 0 : 7)) || (piece.color === WHITE && move.to[0] === 0) || (piece.color === BLACK && move.to[0] === 7)) {
    piece.king = true;
  }
  nextBoard[move.to[0]][move.to[1]] = piece;
  return nextBoard;
}

function evaluate(board, color) {
  let score = 0;
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const piece = board[row][col];
      if (!piece) continue;
      const advance = piece.color === WHITE ? 7 - row : row;
      const center = col > 1 && col < 6 && row > 1 && row < 6 ? 0.12 : 0;
      const value = (piece.king ? 5 : 1) + advance * 0.08 + center;
      score += piece.color === color ? value : -value;
    }
  }
  return Number(score.toFixed(2));
}

function bestMoves(board, color, depth = 4, style = '', limit = 3, budgetMs = Infinity) {
  const table = new Map();
  const deadline = Date.now() + budgetMs;
  const timeout = Symbol('timeout');
  let nodes = 0;
  function search(position, side, remaining, alpha, beta) {
    if (++nodes % 256 === 0 && Date.now() >= deadline && ranked[0]?.score !== undefined) throw timeout;
    const key = boardToFen(position, side);
    const cached = table.get(key);
    if (cached?.depth === remaining && cached.exact) return cached.value;
    const moves = legalMoves(position, side);
    if (!moves.length) return side === color ? -1000 : 1000;
    if (!remaining) return evaluate(position, color);

    if (cached) moves.sort((a,b) => Number(notation(b) === cached.best) - Number(notation(a) === cached.best));
    const maximizing = side === color;
    const low = alpha, high = beta;
    let value = maximizing ? -Infinity : Infinity;
    let best;
    for (const move of moves) {
      const score = search(applyMove(position, move), opponent(side), remaining - 1, alpha, beta);
      if (maximizing ? score > value : score < value) {
        value = score;
        best = notation(move);
      }
      if (maximizing) alpha = Math.max(alpha, value);
      else beta = Math.min(beta, value);
      if (beta <= alpha) break;
    }
    table.set(key, { depth: remaining, value, best, exact: value > low && value < high });
    return value;
  }

  let ranked = legalMoves(board, color);
  try {
    for (let d = 1; d <= depth; d++) {
      ranked = ranked.map(move => {
        const next = applyMove(board, move);
        let score = search(next, opponent(color), d - 1, -Infinity, Infinity);
        if (style && Math.abs(score) < 1000) {
          const replies = legalMoves(next, opponent(color));
          const [r,c] = move.to;
          if (style === 'attack') score += 0.15 * (color === WHITE ? 7-r : r);
          if (style === 'center') score -= 0.1 * (Math.abs(r-3.5) + Math.abs(c-3.5));
          if (style === 'safe') score -= 0.4 * Math.max(0, ...replies.map(m => m.captures.length));
          if (style === 'trap') score += 0.3 * replies.filter(m =>
            legalMoves(applyMove(next,m),color).some(x => x.captures.length > m.captures.length)
          ).length / replies.length;
        }
        return {...move, score: +score.toFixed(2)};
      }).sort((a,b) => b.score - a.score);
    }
  } catch (error) {
    // Keep only fully evaluated iterations.
    if (error !== timeout) throw error;
  }
  return ranked.slice(0,limit);
}

function notation(move) {
  if (move.route) return [move.from, ...move.route].map(square => squareName(...square)).join('x');
  return `${squareName(...move.from)}${move.captures.length ? 'x' : '-'}${squareName(...move.to)}`;
}

function moveToPdn(move, index, color) {
  const prefix = color === WHITE ? `${index}. ` : '';
  return `${prefix}${notation(move)}`;
}

function boardToFen(board, turn = WHITE) {
  const parts = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const piece = board[row][col];
      if (!piece) continue;
      parts.push(`${piece.color}${piece.king ? 'K' : 'M'}${squareName(row, col)}`);
    }
  }
  return `${turn}:${parts.join(',')}`;
}

function fenToBoard(fen) {
  const [turn = WHITE, pieces = ''] = fen.split(':');
  const board = createEmptyBoard();
  for (const token of pieces.split(',').filter(Boolean)) {
    const color = token[0];
    const king = token[1] === 'K';
    const square = parseSquare(token.slice(2));
    if (square) board[square[0]][square[1]] = { color, king };
  }
  return { board, turn: turn === BLACK ? BLACK : WHITE };
}

function readPositionLibrary(raw) {
  let records;
  try { records = JSON.parse(raw || '[]'); } catch { return []; }
  if (!Array.isArray(records)) return [];
  return records.filter(item => {
    if (!item || typeof item.fen !== 'string' || typeof item.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(item.createdAt)) || !/^[wb]:(?:[wb][KM][a-h][1-8](?:,[wb][KM][a-h][1-8])*)?$/.test(item.fen)) return false;
    const tokens = item.fen.slice(2).split(',').filter(Boolean);
    const squares = tokens.map(token => token.slice(2));
    return tokens.length <= 24 && new Set(squares).size === squares.length &&
      squares.every(square => isPlayable(...parseSquare(square)));
  }).slice(-12);
}

function classifyPlayer(history) {
  if (!history.length) return 'Новичок-исследователь';
  const captures = history.filter((entry) => entry.move.captures.length).length;
  const captureRate = captures / history.length;
  if (captureRate > 0.45) return 'Тактик: часто ищет форсированные размены и удары';
  if (history.length > 24) return 'Эндшпилист: уверенно доводит длинные партии';
  return 'Позиционщик: предпочитает темп, центр и безопасное развитие';
}

function dangerReport(board, color, candidateMove) {
  const afterMove = applyMove(board, candidateMove);
  const replies = bestMoves(afterMove, opponent(color), 3);
  const tacticalReply = replies.find((reply) => reply.captures.length > 0 || reply.score > 1.4);
  if (!tacticalReply) return null;
  return `Внимание: после ${notation(candidateMove)} соперник может ответить ${notation(tacticalReply)} с оценкой ${tacticalReply.score}.`;
}

const academyLessons = [
 {fen:'w:wMb2,bMc3,bMe5', title:'Двойное взятие', goal:'Возьмите две чёрные шашки за один ход.', need:'double', explain:'Цепочка взятий — один ход. После первого прыжка продолжайте бой, если есть возможность.'},
 {fen:'w:wMc7,wMf2,bMh8',title:'Превращение',goal:'Белая простая должна достичь последней горизонтали.',need:'king',explain:'Простая шашка становится дамкой на последней горизонтали.'},
 {fen:'w:wKb2,bMc3,bMe5',title:'Дальняя посадка дамки',goal:'Возьмите обе шашки и завершите ход на восьмой горизонтали.',need:'long',explain:'Дамка может приземлиться на свободное поле за взятой фигурой. Сравните доступные конечные клетки.'}
];
function academyAccept(lesson,move) {
 return lesson.need==='double'?move.captures.length>=2:lesson.need==='king'?move.to[0]===0:lesson.need==='long'?move.captures.length>=2&&move.to[0]===0:false;
}
function trainingPosition() {
  const board = createEmptyBoard();
  board[5][0] = { color: WHITE, king: false };
  board[5][2] = { color: WHITE, king: false };
  board[4][3] = { color: BLACK, king: false };
  board[2][5] = { color: BLACK, king: false };
  board[1][6] = { color: BLACK, king: true };
  return { board, turn: WHITE, goal: 'Спасти позицию: найди ход, который не отдаёт немедленную дамку и создаёт встречные угрозы.' };
}


function coachReport(history, board, color = WHITE) {
  const moves = history.map((entry) => entry.move);
  const captures = moves.filter((move) => move.captures.length).length;
  const bestMoment = moves.find((move) => move.captures.length) || moves[0] || null;
  const currentEval = evaluate(board, color);
  return {
    title: history.length ? 'Пост-партийный тренерский отчёт' : 'Отчёт появится после первого хода',
    summary: history.length
      ? `Сыграно ходов: ${history.length}. Взятия: ${captures}. Текущая оценка: ${currentEval > 0 ? '+' : ''}${currentEval}.`
      : 'Сделайте ход, чтобы тренер начал собирать ключевые моменты партии.',
    bestMoment: bestMoment ? notation(bestMoment) : 'пока нет ходов',
    advice: currentEval < -1 ? 'Ищи упрощения, вечные угрозы и ловушки.' : 'Продолжай ограничивать контригру и усиливать центр.',
  };
}

function openingHint(history) {
  const firstMoves = history.map((entry) => notation(entry.move)).slice(0, 4).join(' ');
  if (!history.length) return 'Дебютный план: займи центр, развивай оба фланга и не отдавай темп без причины.';
  if (firstMoves.includes('c3') || firstMoves.includes('f4')) return 'Похоже на центральную игру: держи опорные поля и готовь выгодный размен.';
  return `Линия: ${firstMoves}. План: развивай отсталые шашки и проверь тактические удары перед разменом.`;
}

function generatePuzzle(board, color = WHITE) {
  const [best] = bestMoves(board, color, 4);
  if (!best) return { prompt: 'В этой позиции нет легальных ходов.', answer: null };
  return {
    prompt: `Задача: найди лучший ход за ${color === WHITE ? 'белых' : 'чёрных'} и объясни угрозу соперника.`,
    answer: notation(best),
    score: best.score,
  };
}

function replayFrames(history) {
  return history.map((entry, index) => ({
    moveNumber: index + 1,
    notation: notation(entry.move),
    caption: entry.move.captures.length ? 'Тактический момент: взятие.' : 'Позиционный ход: улучшаем расстановку.',
  }));
}

if (typeof module !== 'undefined') {
  module.exports = {
    BLACK,
    DRAW,
    SIZE,
    WHITE,
    applyMove,
    academyLessons, academyAccept,
    bestMoves,
    boardToFen,
    coachReport,
    capturesFrom,
    classifyPlayer,
    cloneBoard,
    createEmptyBoard,
    dangerReport,
    evaluate,
    fenToBoard,
    generatePuzzle,
    initialBoard,
    isPlayable,
    legalMoves,
    moveToPdn,
    notation,
    openingHint,
    opponent,
    parseSquare,
    readPositionLibrary,
    replayFrames,
    squareName,
    trainingPosition,
  };
}
