(function attachCore(root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  root.NeoTacCore = core;
})(typeof globalThis !== 'undefined' ? globalThis : window, () => {
  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function toBlockedSet(blockedCells = []) {
    return blockedCells instanceof Set ? blockedCells : new Set(blockedCells);
  }

  function findWin(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[b] === board[c]) return { winner: board[a], line };
    }
    return null;
  }

  function availableMoves(board, blockedCells = []) {
    const blocked = toBlockedSet(blockedCells);
    return board.map((value, index) => (!value && !blocked.has(index) ? index : -1)).filter((index) => index !== -1);
  }

  function findTacticalMove(board, player, blockedCells = []) {
    for (const index of availableMoves(board, blockedCells)) {
      const test = [...board];
      test[index] = player;
      if (findWin(test)) return index;
    }
    return null;
  }

  function chooseStrategicMove(board, blockedCells = []) {
    const available = availableMoves(board, blockedCells);
    if (!available.length) return -1;
    if (available.includes(4)) return 4;
    return available.find((index) => [0, 2, 6, 8].includes(index)) ?? available[0];
  }

  function minimax(board, currentTurn, aiPlayer = 'O', humanPlayer = 'X', blockedCells = [], cache = new Map()) {
    const result = findWin(board);
    if (result?.winner === aiPlayer) return { score: 10 };
    if (result?.winner === humanPlayer) return { score: -10 };

    const available = availableMoves(board, blockedCells);
    if (!available.length) return { score: 0 };

    // One cache per search, with a fixed pair of players and blocked cells.
    const key = currentTurn + board.map(cell => cell || '-').join('');
    if (cache.has(key)) return cache.get(key);
    const moves = available.map((index) => {
      board[index] = currentTurn;
      const nextTurn = currentTurn === aiPlayer ? humanPlayer : aiPlayer;
      const score = minimax(board, nextTurn, aiPlayer, humanPlayer, blockedCells, cache).score;
      board[index] = '';
      return { index, score };
    });

    const best = currentTurn === aiPlayer
      ? moves.reduce((best, move) => (move.score > best.score ? move : best), { score: -Infinity })
      : moves.reduce((best, move) => (move.score < best.score ? move : best), { score: Infinity });
    cache.set(key, best);
    return best;
  }

  function adaptiveDifficulty(xScore, oScore) {
    const delta = xScore - oScore;
    if (delta >= 2) return 'master';
    if (delta <= -2) return 'rookie';
    return 'balanced';
  }

  function chooseAiMove({ board, blockedCells = [], difficulty = 'adaptive', scores = { X: 0, O: 0 }, aiPlayer = 'O', humanPlayer = 'X' }) {
    const available = availableMoves(board, blockedCells);
    if (!available.length) return -1;

    const resolvedDifficulty = difficulty === 'adaptive' ? adaptiveDifficulty(scores.X, scores.O) : difficulty;
    if (resolvedDifficulty === 'rookie') return available[Math.floor(Math.random() * available.length)];
    if (resolvedDifficulty === 'master') return minimax([...board], aiPlayer, aiPlayer, humanPlayer, blockedCells).index ?? available[0];

    const tactical = findTacticalMove(board, aiPlayer, blockedCells) ?? findTacticalMove(board, humanPlayer, blockedCells);
    return tactical ?? chooseStrategicMove(board, blockedCells);
  }

  return { WIN_LINES, adaptiveDifficulty, availableMoves, chooseAiMove, chooseStrategicMove, findTacticalMove, findWin, minimax };
});
