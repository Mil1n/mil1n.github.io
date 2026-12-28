(function exposeGameCore(global) {
  'use strict';

  const difficultyLabels = {
    easy: 'Лёгкий', normal: 'Обычный', hard: 'Сложный', expert: 'Эксперт',
    daily: 'Число дня', timed: 'На время', survival: 'Выживание',
    reverse: 'Наоборот', duel: 'Дуэль', logicDuel: 'Логическая дуэль', endless: 'Бесконечность', chaos: 'Хаос',
  };
  const classicModes = ['easy', 'normal', 'hard', 'expert'];
  const isSeries = mode => mode === 'survival' || mode === 'endless';
  const isSolo = mode => mode !== 'duel' && mode !== 'logicDuel' && mode !== 'reverse';
  const hidesDirection = mode => mode === 'expert' || mode === 'daily';
  const dayKey = date => date.toISOString().slice(0, 10);
  const midpoint = ({ low, high }) => low + Math.floor((high - low) / 2);

  // Only training-friendly classic modes expose strategy. Never inspect the secret.
  function strategy(round) {
    if (!round || round.result || !['easy', 'normal'].includes(round.mode)) return null;
    const { low, high } = round.range;
    const options = high - low + 1;
    return { low, high, options, suggested: midpoint(round.range), worstCase: Math.floor(Math.log2(options)) + 1 };
  }

  function randomNumber(from, to, random = Math.random) {
    return Math.floor(random() * (to - from + 1)) + from;
  }

  function calculateBaseLimit(from, to) {
    return Math.max(3, Math.ceil(Math.log2(to - from + 1)) + 1);
  }

  function calculateAttemptLimit(from, to, mode) {
    const base = calculateBaseLimit(from, to);
    if (mode === 'easy') return base + 4;
    if (mode === 'hard' || mode === 'survival') return Math.max(3, base - 1);
    if (hidesDirection(mode)) return Math.max(3, base - 2);
    return base;
  }

  function hasAttemptLimit(mode) {
    return ['easy', 'hard', 'expert', 'daily', 'survival'].includes(mode);
  }

  function getAttemptWord(count, accusative = false) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return accusative ? 'попытку' : 'попытка';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'попытки';
    return 'попыток';
  }

  function formatAttempts(count, accusative = false) {
    return `${count} ${getAttemptWord(count, accusative)}`;
  }

  function getRecordKey(from, to, mode) {
    return `${from}:${to}:${mode}`;
  }

  const temperatures = ['Ледяной промах', 'Холодно', 'Тепло', 'Очень тепло', 'Горячо', 'Точно!'];

  function heatLevel(distance, size) {
    const ratio = distance / size;
    if (distance === 0) return 5;
    if (ratio <= 0.03) return 4;
    if (ratio <= 0.08) return 3;
    if (ratio <= 0.18) return 2;
    return ratio >= 0.45 ? 0 : 1;
  }

  function getProgressText(distance, previous) {
    if (previous == null) return '';
    if (distance === previous) return 'Так же близко';
    return distance < previous ? 'Уже ближе' : 'Теперь дальше';
  }

  function updatePossibleRange(range, guess, secret) {
    if (guess < secret) return { low: Math.max(range.low, guess + 1), high: range.high };
    if (guess > secret) return { low: range.low, high: Math.min(range.high, guess - 1) };
    return { low: guess, high: guess };
  }

  function getDailySecret(date, from = 1, to = 100) {
    let hash = 2166136261;
    for (const character of dayKey(date)) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    return from + ((hash >>> 0) % (to - from + 1));
  }

  function createRound({ mode = 'normal', min = 1, max = 100, stage = 1, lives = 3,
    date = new Date(), random = Math.random } = {}) {
    if (mode === 'daily' || isSeries(mode)) {
      min = 1;
      max = mode === 'daily' ? 100 : 100 * stage;
    }
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) ||
        min >= max || !Number.isSafeInteger(max - min + 1)) {
      throw new RangeError('Нужны целые границы, левая меньше правой.');
    }
    const round = {
      mode, min, max, stage, lives, history: [], guesses: new Set(), range: { low: min, high: max },
      limit: hasAttemptLimit(mode) ? calculateAttemptLimit(min, max, mode) : null,
      result: null, previousDistance: null, deadline: null,
    };
    if (mode === 'daily') {
      round.day = dayKey(date);
      round.secret = getDailySecret(date);
    } else if (mode !== 'reverse') {
      round.secret = randomNumber(min, max, random);
    }
    if (mode === 'logicDuel') {
      round.duel = { player: 1, phase:'play', sides: [0,1].map(()=>({history:[], guesses:new Set(), range:{low:min,high:max},previousDistance:null})) };
    }
    return round;
  }

  function duelStep(round) {
    if(round.mode!=='logicDuel'||round.result)return;
    const d=round.duel;
    if(d.phase==='clue') { d.player=3-d.player;d.phase='handoff';round.range={low:round.min,high:round.max}; }
    else if(d.phase==='handoff') {d.phase='play';round.range={...d.sides[d.player-1].range};}
  }
  function visibleHistory(round) {
    return round.mode!=='logicDuel'?round.history:round.duel.phase==='handoff'?[]:round.duel.sides[round.duel.player-1].history;
  }
  function duelGuess(round,value) {
    const d=round.duel,p=d.player,side=d.sides[p-1],secret=round.secret;
    if(d.phase!=='play')return 'Сначала передай ход.';
    if(side.guesses.has(value))return 'Ты уже проверял это число.';
    const distance=Math.abs(value-secret);
    const move={value,player:p,direction:p===1?Math.sign(secret-value):null,
      heat:p===2?heatLevel(distance,round.max-round.min+1):distance===0?5:undefined,
      progress:p===2?getProgressText(distance,side.previousDistance):''};
    side.history.push(move);round.history.push(move);side.guesses.add(value);side.previousDistance=distance;
    if(p===1)side.range=updatePossibleRange(side.range,value,secret);
    round.range={...side.range};
    if(distance===0)finish(round,'won');else d.phase='clue';
  }

  function nextStage(round) {
    return createRound({
      mode: round.mode,
      stage: round.stage + (round.result === 'won' ? 1 : 0),
      lives: round.lives,
    });
  }

  function finish(round, result) {
    if (round.result) return;
    round.result = result;
    if (round.mode === 'survival' && result !== 'won') round.lives--;
  }

  function checkTime(round, now = Date.now()) {
    if (round.deadline !== null && now >= round.deadline) finish(round, 'timeout');
  }

  function guess(round, value, now = Date.now(), random = Math.random) {
    checkTime(round, now);
    if (round.result || round.mode === 'reverse') return;
    if (round.mode === 'timed' && round.deadline === null) return 'Сначала запусти таймер.';
    const { min, max, mode, secret } = round;
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      return `Введи целое число от ${min} до ${max}.`;
    }
    if (mode==='logicDuel')return duelGuess(round,value);
    if (round.guesses.has(value)) return 'Это число уже было. Попытка сохранена.';
    const distance = Math.abs(value - secret);
    const move = {
      value, heat: heatLevel(distance, max - min + 1),
      direction: hidesDirection(mode) ? null : Math.sign(secret - value),
      progress: getProgressText(distance, round.previousDistance),
      player: mode === 'duel' ? 1 + round.history.length % 2 : null,
    };
    round.history.push(move);
    round.guesses.add(value);
    round.previousDistance = distance;
    // Hidden modes never narrow the range, even internally or on the input slider.
    if (!hidesDirection(mode)) round.range = updatePossibleRange(round.range, value, secret);
    if (distance === 0) {
      finish(round, 'won');
    } else if (round.history.length === round.limit) {
      finish(round, 'lost');
    } else if (mode === 'chaos' && round.history.length % 3 === 0) {
      // Draw uniformly from the range excluding the previous answer.
      const candidate = randomNumber(min, max - 1, random);
      round.secret = candidate >= secret ? candidate + 1 : candidate;
      round.range = { low: min, high: max };
      round.guesses.clear();
      round.previousDistance = null;
      move.shifted = true;
    }
  }

  // The player thinks of a number. Only their answers guide the binary search.
  function answerComputer(round, direction) {
    if (round.result || round.mode !== 'reverse') return;
    const value = midpoint(round.range);
    const range = updatePossibleRange(round.range, value, value + direction);
    if (range.low > range.high) return 'Такого числа не осталось. Проверь ответ.';
    round.history.push({ value, direction });
    round.range = range;
    if (direction === 0) {
      round.secret = value;
      finish(round, 'won');
    }
  }

  function resumeDaily(date, saved) {
    const round = createRound({ mode: 'daily', date });
    for (const value of saved?.guesses || []) guess(round, value);
    if (saved?.result === 'gaveUp') finish(round, 'gaveUp');
    return round;
  }

  function createEmptyStats() {
    return { games: 0, wins: 0, currentStreak: 0, bestStreak: 0, totalWinningAttempts: 0 };
  }

  function recordGameResult(stats, didWin, attempts) {
    const next = { ...createEmptyStats(), ...stats };
    next.games++;
    if (didWin) {
      next.wins++;
      next.currentStreak++;
      next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
      next.totalWinningAttempts += attempts;
    } else {
      next.currentStreak = 0;
    }
    return next;
  }

  const api = {
    difficultyLabels, classicModes, isSeries, isSolo, hidesDirection, dayKey, midpoint, strategy,
    randomNumber, calculateBaseLimit, calculateAttemptLimit, hasAttemptLimit,
    formatAttempts, getRecordKey, temperatures, updatePossibleRange, getDailySecret,
    createRound, duelStep, visibleHistory, nextStage, guess, answerComputer, checkTime, finish, resumeDaily,
    createEmptyStats, recordGameResult,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.GameCore = api;
})(globalThis);
