const Profile = ((rules) => {
  const key = 'neotac-v2';
  const legacy = 'neotac-2025-state-v1';
  const ranks = [[0, 'Bronze I'], [5, 'Silver III'], [12, 'Gold II'], [24, 'Platinum I'], [40, 'Neon Master']];
  const badges = ['first-win', 'three-move', 'master-slayer', 'power-user', 'speed-runner', 'streak', 'solver', 'survivor'];
  const unlocks = {
    skin: { neon: 0, fire: 4, ice: 8, lightning: 12, cosmos: 16 },
    avatar: { nova: 0, kitty: 2, pilot: 6, royal: 14 },
    frame: { ring: 0, hex: 3, gold: 10 },
  };
  const quests = { played: [3, 2], wins: [2, 3], puzzle: [1, 5] };
  const level = xp => 1 + Math.floor(xp / 5);
  const rank = xp => ranks.filter(([n]) => xp >= n).at(-1)[1];
  const nextRank = xp => ranks.find(([n]) => xp < n);

  function fresh() {
    return {
      lang: 'ru', name: '', theme: 'cosmic', symbols: ['X', 'O'], skin: 'neon', avatar: 'nova', frame: 'ring',
      sound: true, vibration: true, motion: true, opponent: 'ai', difficulty: 'adaptive',
      personality: 'balanced', timerLength: 60, mode: 'classic',
      scores: { X: 0, O: 0, draw: 0 }, xp: 0, rating: 1000,
      stats: { wins: 0, losses: 0, draws: 0, streak: 0, fastestWin: null, modes: {} },
      history: [], achievements: [], survival: 0, record: 0, daily: {},
    };
  }

  function migrateRecord(entry) {
    if (!entry.replay?.length) return entry;
    const initial = rules.start(entry.mode);
    const moves = [];
    let bonus = false;
    for (const move of entry.replay) {
      if (move.type === 'double') { bonus = true; continue; }
      moves.push({ i: move.index, power: bonus ? 'double' : move.type === 'mark' ? '' : move.type });
      bonus = false;
    }
    const record = { initial, moves, player: 'X', duration: entry.duration, when: entry.when, mode: entry.mode };
    try {
      const g = rules.position(record, moves.length);
      record.winner = g.winner || (entry.result === 'draw' ? 'draw' : entry.result.endsWith('loss') ? 'O' : 'X');
      return record;
    } catch { return entry; }
  }

  function load() {
    try {
      const data = localStorage.getItem(key);
      if (data) return { ...fresh(), ...JSON.parse(data) };
      const old = JSON.parse(localStorage.getItem(legacy));
      if (!old) return fresh();
      const p = fresh();
      for (const name of Object.keys(p)) if (name in old) p[name] = old[name];
      if (!rules.modes.includes(p.mode)) p.mode = 'classic';
      p.history = p.history.map(migrateRecord);
      return p;
    } catch { return fresh(); }
  }

  function save(p) {
    try { localStorage.setItem(key, JSON.stringify(p)); return true; }
    catch { return false; }
  }

  function today(p, day = rules.dateKey()) {
    if (p.daily.day !== day) p.daily = { day, played: 0, wins: 0, puzzle: 0 };
    return p.daily;
  }

  function resetMatch(p) {
    p.scores = { X: 0, O: 0, draw: 0 };
  }

  function record(p, entry, day = rules.dateKey()) {
    const { winner, player, mode, duration } = entry;
    const win = winner === player;
    const draw = winner === 'draw';
    const stats = p.stats;
    const previous = p.xp;
    const daily = today(p, day);
    const unlock = id => { if (!p.achievements.includes(id)) p.achievements.push(id); };
    const advance = quest => {
      const [goal, reward] = quests[quest];
      if (++daily[quest] === goal) p.xp += reward;
    };
    if (mode !== 'online') p.scores[winner]++;
    p.history.unshift(entry);
    p.history.length = Math.min(20, p.history.length);
    stats.modes[mode] = (stats.modes[mode] || 0) + 1;
    advance('played');
    if (win) {
      stats.wins++;
      stats.streak++;
      stats.fastestWin = Math.min(stats.fastestWin || Infinity, duration);
      advance('wins');
      if (mode === 'daily' && entry.day === day) { advance('puzzle'); unlock('solver'); }
      if (mode !== 'daily') p.xp += 2;
      if (stats.streak % 3 === 0) { p.xp += 3; unlock('streak'); }
      unlock('first-win');
      if (entry.moves.filter(m => m.player === player && m.power !== 'block').length === 3 && mode !== 'daily') unlock('three-move');
      if (entry.difficulty === 'master' && entry.opponent === 'ai' && mode !== 'daily') unlock('master-slayer');
      if (mode === 'powerups') unlock('power-user');
      if (mode === 'timed' && entry.remaining >= 20000) unlock('speed-runner');
    } else {
      stats.streak = 0;
      if (draw) { stats.draws++; p.xp++; }
      else stats.losses++;
    }
    if (mode === 'survival') {
      if (win) p.survival++;
      else if (!draw) p.survival = 0;
      p.record = Math.max(p.record, p.survival);
      if (p.record >= 3) unlock('survivor');
    }
    if (mode !== 'online' && mode !== 'daily' && entry.opponent === 'ai' && !draw) {
      p.rating = Math.max(800, p.rating + (win ? 18 : -8));
    }
    return p.xp - previous;
  }

  return { fresh, load, save, today, record, quests, resetMatch, badges, unlocks, rank, level, nextRank };
})(typeof module === 'object' ? require('./rules') : Rules);
if (typeof module === 'object') module.exports = Profile;
