(function exposeProfile(global) {
  'use strict';
  const Game = global.GameCore || require('./game-core');
  const Quest = global.QuestCore || require('./quest-core');
  const storageKey = 'guess-number-profile-v2';
  const level = xp => 1 + Math.floor(xp / 100);
  const themes = {
    neon: { name: 'Neon', level: 1 },
    light: { name: 'Light', level: 1 },
    midnight: { name: 'Midnight', level: 2 },
    cyberpunk: { name: 'Cyberpunk', level: 3 },
  };

  function dailyStreak(daily, date = new Date()) {
    const cursor = new Date(date);
    // An unfinished day keeps yesterday's streak alive until midnight UTC.
    if (!daily[Game.dayKey(cursor)]?.result) cursor.setUTCDate(cursor.getUTCDate() - 1);
    let count = 0;
    while (daily[Game.dayKey(cursor)]?.result === 'won') {
      count++;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return count;
  }

  const achievements = [
    { id: 'lucky', name: 'Счастливчик', text: 'Угадай с первой попытки', icon: 'spark',
      earned: p => Object.values(p.records).includes(1) },
    { id: 'strategy', name: 'Стратег', text: 'Угадай в диапазоне 1–1000 за 10 ходов или быстрее', icon: 'target',
      earned: p => Object.entries(p.records).some(([key, n]) => key.startsWith('1:1000:') && n <= 10) },
    { id: 'streak', name: 'Непобедимый', text: 'Выиграй 10 раундов подряд', icon: 'flame',
      earned: p => p.stats.bestStreak >= 10 },
    { id: 'legend', name: 'Легенда', text: 'Выиграй 100 раундов', icon: 'trophy',
      earned: p => p.stats.wins >= 100 },
    { id: 'daily', name: 'Постоянство', text: 'Реши «Число дня» 7 дней подряд', icon: 'calendar',
      earned: p => dailyStreak(p.daily) >= 7 },
  ];

  function read(key) {
    try { return JSON.parse(global.localStorage.getItem(key)); }
    catch { return null; }
  }

  function load() {
    const saved = read(storageKey);
    const stats = { ...Game.createEmptyStats(), ...(saved?.stats || read('guess-number-stats')) };
    const legacy = Number(read('guess-number-best-record'));
    const records = saved?.records || read('guess-number-best-records') ||
      (legacy > 0 ? { '1:100:normal': legacy } : {});
    let quest;
    try { quest = Quest.normalizedProgress(saved?.quest); } catch { quest = Quest.newProgress(); }
    const profile = {
      quest, stats, records, daily: saved?.daily || {}, unlocked: saved?.unlocked || [],
      xp: saved?.xp ?? stats.wins * 25, theme: saved?.theme || 'neon', sound: saved?.sound ?? true,
    };
    unlock(profile);
    return profile;
  }

  function save(profile) {
    try {
      global.localStorage.setItem(storageKey, JSON.stringify(profile));
      return true;
    } catch {
      return false;
    }
  }

  function unlock(profile) {
    const rewards = [];
    for (const badge of achievements) {
      if (!profile.unlocked.includes(badge.id) && badge.earned(profile)) {
        profile.unlocked.push(badge.id);
        rewards.push(badge.name);
      }
    }
    return rewards;
  }

  // Save the daily move list as well as the result, so leaving never grants a retry.
  function record(profile, round) {
    const moveCount = round.history.length;
    const won = round.result === 'won';
    if (round.mode === 'daily') {
      if (profile.daily[round.day]?.result) return;
      profile.daily[round.day] = { guesses: round.history.map(move => move.value), result: round.result };
    }
    if (!round.result || !Game.isSolo(round.mode)) return;
    profile.stats = Game.recordGameResult(profile.stats, won, moveCount);
    const key = Game.getRecordKey(round.min, round.max, round.mode);
    const best = won && (!profile.records[key] || profile.records[key] > moveCount);
    if (best) profile.records[key] = moveCount;
    const xp = won ? (round.mode === 'daily' ? 50 : 25) : 0;
    const oldLevel = level(profile.xp);
    profile.xp += xp;
    const rewards = unlock(profile);
    for (const theme of Object.values(themes)) {
      if (oldLevel < theme.level && level(profile.xp) >= theme.level) rewards.push('Тема ' + theme.name);
    }
    return { xp, best, rewards };
  }

  function shareText(round, streak) {
    const squares = ['🟦', '🟪', '🟨', '🟧', '🟥', '🟩'];
    const score = round.result === 'won' ? round.history.length : '×';
    return [
      `Guess The Number · Число дня · ${round.day}`,
      `${score}/${round.limit}  ${round.history.map(move => squares[move.heat]).join('')}`,
      `🔥 Серия побед: ${streak}`,
    ].join('\n');
  }

  const api = { storageKey, load, save, record, level, dailyStreak, achievements, themes, shareText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.Profile = api;
})(globalThis);
