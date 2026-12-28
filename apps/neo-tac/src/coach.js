const Coach = ((rules) => {
  const { other, core, moves, play } = rules;
  const exact = mode => !['ultimate', 'powerups', 'big', 'infinity', 'gomoku', 'misere'].includes(mode);
  const randomItem = items => items[Math.floor(Math.random() * items.length)];

  function actions(g) {
    const powers = g.mode === 'powerups' ? ['', ...rules.powers] : [''];
    return powers.flatMap(power => moves(g, power).map(i => ({ i, power })));
  }

  // Open lines measure both our attacking chances and the opponent's threats.
  function pressure(board, player) {
    const lines = rules.linesFor(board);
    let score = 0;
    for (const line of lines) {
      let count = 0;
      for (const i of line) {
        if (board[i] === player) count++;
        else if (board[i]) { count = 0; break; }
      }
      if (count) score += 5 ** (count - 1);
    }
    return score;
  }

  function localBoard(g, i) {
    const from = Math.floor(i / 9) * 9;
    return g.mode === 'ultimate' ? g.board.slice(from, from + 9) : g.board;
  }

  function analyse(g, personality = 'balanced') {
    const us = g.turn;
    const them = other(us);
    const cache = new Map();
    const precise = exact(g.mode);
    const threat = actions({ ...g, turn: them }).some(a => play({ ...g, turn: them }, a).winner === them);
    return actions(g).map(action => {
      const next = play(g, action);
      const local = localBoard(next, action.i);
      const capture = g.mode === 'ultimate' && next.zones[Math.floor(action.i / 9)] === us;
      const attack = pressure(local, us) + (capture ? 80 : 0);
      const defense = pressure(local, them);
      const aggressive = personality === 'attack';
      const cautious = personality === 'defense';
      const bias = g.mode === 'misere' ? defense - attack : attack * (aggressive ? 3 : 1) - defense * (cautious ? 3 : 1);
      const win = next.winner === us;
      const danger = !precise && !next.winner && actions(next).some(a => play(next, a).winner === next.turn);
      // Exact outcomes for regular 3x3. Variants use a bounded tactical search.
      let value;
      if (precise) value = core.minimax(next.board, them, us, them, [], cache).score;
      else if (win) value = 10;
      else if (next.winner === them) value = -10;
      else if (danger) value = next.turn === us ? 8 : -10;
      else if (capture) value = 5;
      else value = 0;
      const saves = threat && value >= 0;
      const reason = win ? 'winNow' : saves ? 'defend' : capture ? 'zone' :
        value > 0 ? 'force' : value < 0 ? 'resist' : 'space';
      return { ...action, value, reason, bias: bias + (win ? 500 : 0) - (action.power ? 2 : 0) };
    }).sort((a, b) => b.value - a.value || b.bias - a.bias);
  }

  // Mix increasingly accurate replies without turning a winning streak into endless perfect draws.
  function survivalDifficulty(wins, roll = Math.random()) {
    if (!wins || roll < 0.55 / (wins + 1)) return 'rookie';
    if (roll < Math.min(0.92, 0.2 * wins)) return 'master';
    return 'balanced';
  }

  function choose(g, difficulty, personality = 'balanced', scores = { X: 0, O: 0 }) {
    const level = difficulty === 'adaptive' ? core.adaptiveDifficulty(scores.X, scores.O) : difficulty;
    if (level === 'rookie') return randomItem(actions(g));
    const ranked = analyse(g, personality);
    const best = ranked[0];
    if (!best) return null;
    if (best.reason === 'winNow') return best;
    if (level === 'master') {
      return personality === 'chaos' ? randomItem(ranked.filter(a => a.value === best.value)) : best;
    }
    if (personality === 'chaos') return randomItem(ranked.slice(0, 3));
    if (best.reason === 'defend' || !exact(g.mode)) return best;
    // Balanced bots play for open lines. Defensive bots also check for forced losses.
    if (personality === 'defense') return best;
    return ranked.sort((a, b) => b.bias - a.bias)[0];
  }

  function review(record) {
    let g = record.initial;
    let evaluated = 0;
    const mistakes = [];
    for (const [step, action] of record.moves.entries()) {
      if (g.turn === record.player) {
        const ranked = analyse(g);
        const played = ranked.find(a => a.i === action.i && a.power === (action.power || ''));
        evaluated++;
        if (played && played.value < ranked[0].value) mistakes.push({ step, played, better: ranked[0] });
      }
      g = play(g, action);
    }
    return { mistakes, accuracy: evaluated ? Math.round((1 - mistakes.length / evaluated) * 100) : null };
  }

  return { choose, analyse, review, exact, survivalDifficulty };
})(typeof module === 'object' ? require('./rules') : Rules);
if (typeof module === 'object') module.exports = Coach;
