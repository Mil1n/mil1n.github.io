// The same pure transitions drive local games, online games and replays.
const Rules = (() => {
  const core = typeof module === 'object' ? require('../game-core') : window.NeoTacCore;
  const modes = ['classic', 'infinity', 'blitz', 'ultimate', 'powerups', 'timed', 'survival', 'big', 'gomoku', 'misere'];
  const powers = ['swap', 'block', 'double'];
  const other = player => player === 'X' ? 'O' : 'X';
  const dateKey = (date = new Date()) => date.toISOString().slice(0, 10);

  function makeLines(size, length) {
    const lines = [];
    for (let i = 0; i < size * size; i++) {
      for (const [dy, dx] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const col = i % size + dx * (length - 1);
        const row = Math.floor(i / size) + dy * (length - 1);
        if (row < size && col >= 0 && col < size) {
          lines.push(Array.from({ length }, (_, n) => i + n * (dy * size + dx)));
        }
      }
    }
    return lines;
  }
  const bigLines = makeLines(5, 4);
  const gomokuLines = makeLines(7, 5);
  const linesFor = board => board.length === 49 ? gomokuLines : board.length === 25 ? bigLines : core.WIN_LINES;
  const winLine = (board, player) => linesFor(board)
    .find(line => line.every(i => board[i] === player));

  // The same legal X-to-move puzzle for all players on a given UTC day.
  function puzzle(day) {
    const positions = [
      '_____XOXO', '___O_XXO_', '__X_O_X_O', '__XOX_O__', '__O__XOX_',
      '_X___XOO_', '_X__OXO__', '_X_O__XO_', '_XO__X__O', '_O__OX_X_',
      '_OXX___O_', 'X_____OXO', 'X__O___XO', 'X_O__O_X_', 'XO___X_O_',
      'O_____XXO', 'O__X__X_O', 'O_X__O__X', 'OX___O__X', 'OXO___X__',
    ];
    const seed = Math.floor(Date.parse(day) / 86400000);
    let board = positions[seed % positions.length].split('').map(v => v === '_' ? '' : v);
    const variant = Math.floor(seed / positions.length);
    if (variant % 2) board = [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => board[i]);
    for (let n = 0; n < Math.floor(variant / 2) % 4; n++) {
      board = [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => board[i]);
    }
    return board;
  }

  function start(mode = 'classic', { seconds = 60, day = dateKey(), first = 'X' } = {}) {
    const size = mode === 'ultimate' ? 81 : mode === 'big' ? 25 : mode === 'gomoku' ? 49 : 9;
    const ms = mode === 'blitz' ? 5000 : mode === 'timed' ? seconds * 1000 : 0;
    return {
      mode, board: mode === 'daily' ? puzzle(day) : Array(size).fill(''),
      turn: first, ply: 0, winner: '', line: [], reason: '', last: -1,
      queues: { X: [], O: [] }, used: { X: [], O: [] }, bonus: false,
      zones: Array(9).fill(''), target: -1, clocks: { X: ms, O: ms },
    };
  }

  function canPlay(g, i, power = '') {
    if (g.winner || !Number.isInteger(i) || i < 0 || i >= g.board.length) return false;
    if (power && (g.mode !== 'powerups' || !powers.includes(power) || g.bonus || g.used[g.turn].includes(power))) return false;
    if (g.mode === 'ultimate') {
      const area = Math.floor(i / 9);
      if (g.zones[area] || (g.target !== -1 && area !== g.target)) return false;
    }
    return power === 'swap' ? g.board[i] === other(g.turn) : !g.board[i];
  }

  function moves(g, power = '') {
    return g.board.flatMap((_, i) => canPlay(g, i, power) ? [i] : []);
  }

  function expired(g, elapsed) {
    return !g.winner && g.clocks[g.turn] > 0 && elapsed >= g.clocks[g.turn];
  }

  function finish(g, winner, reason) {
    return { ...g, winner, reason, clocks: reason === 'timeout' ? { ...g.clocks, [g.turn]: 0 } : g.clocks };
  }

  function play(g, { i, power = '', elapsed = 0 }) {
    if (!canPlay(g, i, power) || !Number.isFinite(elapsed) || elapsed < 0) return null;
    const p = g.turn;
    if (expired(g, elapsed)) return finish(g, other(p), 'timeout');
    const next = {
      ...g, ply: g.ply + 1, last: i, board: g.board.slice(),
      turn: power === 'double' ? p : other(p), bonus: power === 'double',
    };
    if (g.mode === 'timed') next.clocks = { ...g.clocks, [p]: g.clocks[p] - elapsed };
    if (power) next.used = { ...g.used, [p]: [...g.used[p], power] };
    if (g.mode === 'infinity') {
      const queue = [...g.queues[p], i];
      if (queue.length > 3) next.board[queue.shift()] = '';
      next.queues = { ...g.queues, [p]: queue };
    }
    next.board[i] = power === 'block' ? '#' : p;
    if (g.mode === 'ultimate') {
      const area = Math.floor(i / 9);
      const local = next.board.slice(area * 9, area * 9 + 9);
      next.zones = g.zones.slice();
      next.zones[area] = winLine(local, p) ? p : local.every(Boolean) ? '-' : '';
      next.target = next.zones[i % 9] ? -1 : i % 9;
    }
    const grid = g.mode === 'ultimate' ? next.zones : next.board;
    const line = winLine(grid, p);
    if (line) return finish({ ...next, line }, g.mode === 'misere' ? other(p) : p, 'line');
    if (grid.every(Boolean) || (g.mode === 'infinity' && next.ply >= 60)) return finish(next, 'draw', 'draw');
    return next;
  }

  function position(record, step) {
    let g = record.initial;
    for (const action of record.moves.slice(0, step)) {
      g = play(g, action);
      if (!g) throw new Error('Invalid move in replay');
    }
    return g;
  }

  return { modes, powers, core, other, dateKey, bigLines, gomokuLines, linesFor, start, play, expired, finish, canPlay, moves, position, winLine };
})();
if (typeof module === 'object') module.exports = Rules;
