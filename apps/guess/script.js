'use strict';

const Game = window.GameCore;
const $ = id => document.getElementById(id);
const modes = document.querySelectorAll('[data-mode]');
const isClassic = mode => Game.classicModes.includes(mode);
const fixedRange = mode => mode === 'daily' || Game.isSeries(mode);
let profile = Profile.load();
let round;
let rewards;
let timer;
let classic = 'normal';
let limits = { min: 1, max: 100 };

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function save() {
  $('storageWarning').hidden = Profile.save(profile);
}

function showDialog(id) {
  const opened = document.querySelector('dialog[open]');
  if (opened !== $(id)) opened?.close();
  $(id).showModal();
}

for (const dialog of document.querySelectorAll('dialog')) {
  const heading = dialog.querySelector('h2');
  heading.id ||= dialog.id + 'Title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = element('button', '', 'square close');
  close.setAttribute('aria-label', 'Закрыть');
  close.append(icon('close'));
  close.onclick = () => dialog.close();
  dialog.prepend(close);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

function updateHeader() {
  if (typeof refreshQuestEntry === 'function') refreshQuestEntry();
  document.documentElement.dataset.theme = profile.theme;
  $('sound').replaceChildren(icon(profile.sound ? 'volume' : 'muted'));
  $('sound').setAttribute('aria-pressed', profile.sound);
  $('sound').title = profile.sound ? 'Выключить звук' : 'Включить звук';
  $('audioOption').textContent = profile.sound ? 'Звук включён' : 'Звук выключен';
  $('level').textContent = 'Ур. ' + Profile.level(profile.xp);
  $('xp').style.width = profile.xp % 100 + '%';
  $('levelButton').title = `До следующего уровня: ${100 - profile.xp % 100} XP`;
  const daily = profile.daily[Game.dayKey(new Date())];
  $('dailyButton').querySelector('span').textContent = daily?.result ? 'Результат' : daily ? 'Продолжить' : 'Играть';
  const streak = Profile.dailyStreak(profile.daily);
  $('dailyNote').textContent = daily?.result
    ? (daily.result === 'won' ? 'Победа' : 'Завершено') + ' · Серия ' + streak
    : `1–100 · ${Game.formatAttempts(6 - (daily?.guesses.length || 0))}`;
}

function configureRound() {
  const { mode, min, max, stage } = round;
  const name = isClassic(mode) ? 'Классика' : Game.difficultyLabels[mode];
  const control = [...modes].find(btn => btn.dataset.mode === (isClassic(mode) ? 'classic' : mode));
  modes.forEach(btn => btn.setAttribute('aria-pressed', btn === control));
  $('modeLabel').textContent = name;
  $('modeButton').querySelector('i').replaceChildren(icon(control?.querySelector('i').dataset.icon || 'calendar'));
  $('configButton').hidden = fixedRange(mode);
  $('difficultyLabel').textContent = isClassic(mode) ? Game.difficultyLabels[mode] : 'Диапазон';
  $('rangeButton').title = fixedRange(mode) ? 'Настроить классику' : 'Диапазон и сложность';
  $('game-title').textContent = mode === 'reverse' ? 'Загадай число' : 'Угадай число';
  const intro = mode === 'reverse' ? 'Выбери в уме число' :
    Game.isSeries(mode) ? `Этап ${stage} · Число` :
    ['duel','logicDuel'].includes(mode) ? 'Одно число на двоих' : 'Я загадал число';
  $('intro').replaceChildren(intro + ' от ', element('strong', min), ' до ', element('strong', max));
  for (const input of [$('guessInput'), $('ruler')]) {
    input.min = min;
    input.max = max;
  }
  $('guessInput').inputMode = min < 0 ? 'text' : 'numeric';
  $('guessInput').value = '';
  $('ruler').value = Game.midpoint(round.range);
  $('historyList').replaceChildren();
  $('newGameButton').querySelector('span').textContent = mode === 'daily' ? 'В классику' : 'Заново';
  updateHeader();
}

function begin(next) {
  clearInterval(timer);
  document.querySelector('dialog[open]')?.close();
  round = next;
  rewards = null;
  configureRound();
  renderRound();
  if ($('game').getBoundingClientRect().top < 0) $('game').scrollIntoView({ block: 'start' });
  if (round.result) showResult();
}

function play(mode) {
  const date = new Date();
  begin(mode === 'daily' ? Game.resumeDaily(date, profile.daily[Game.dayKey(date)])
    : Game.createRound({ ...limits, mode }));
}

function restart() {
  play(round.mode === 'daily' ? classic : round.mode);
}

function renderStatus() {
  const { history, mode, min, max, limit, lives, deadline } = round;
  const count = history.length;
  $('attemptsLabel').textContent = count + ' / ' + (limit ?? '∞');
  const status = $('modeStatus');
  status.className = mode;
  if (mode === 'timed') {
    const secs = deadline ? Math.ceil(Math.max(0, deadline - Date.now()) / 1000) : 30;
    status.replaceChildren(icon('timer'), element('strong', secs + ' сек'));
    status.classList.toggle('urgent', secs <= 5);
  } else if (mode === 'survival') {
    status.replaceChildren(icon('heart'), 'Жизни ', element('strong', lives + ' / 3'));
  } else if (mode === 'logicDuel') {
    status.replaceChildren(icon('swords'),element('strong','Игрок '+round.duel.player+' · '+(round.duel.player===1?'направление':'тепло')));
  } else if (mode === 'duel') {
    const player = round.result === 'won' ? history.at(-1).player : 1 + count % 2;
    status.replaceChildren(icon('swords'), element('strong', 'Игрок ' + player));
  } else if (mode === 'reverse') {
    status.replaceChildren(icon('bot'), 'Вариантов ', element('strong', round.range.high - round.range.low + 1));
  } else {
    const record = profile.records[Game.getRecordKey(min, max, mode)];
    status.replaceChildren(icon('trophy'), 'Рекорд ', element('strong', record ?? '—'));
  }
}

function position(value) {
  return 100 * (value - round.min) / (round.max - round.min) + '%';
}

function renderMarker() {
  const value = $('guessInput').valueAsNumber;
  $('marker').hidden = !Number.isInteger(value) || value < round.min || value > round.max || !!round.result;
  if (!$('marker').hidden) {
    $('marker').style.left = position(value);
    $('ruler').value = value;
  }
}

function renderScale() {
  const { min, max, range: { low, high }, mode, result } = round;
  $('rangeLabel').textContent = `Диапазон поиска от ${low} до ${high}`;
  $('ruler').disabled = !!result || mode === 'reverse' || (mode === 'timed' && !round.deadline);
  $('selection').style.left = position(low);
  $('selection').style.right = 100 * (max - high) / (max - min) + '%';
  $('ticks').replaceChildren();
  const endpoints = low === high ? [low] : [low, high];
  const compact = (high - low) / (max - min) < 0.18 || String(high).length + String(low).length > 15;
  if (compact) {
    $('ticks').append(element('strong', endpoints.join(' – '), 'centered'));
  } else {
    for (const n of endpoints) {
      const label = element('strong', n);
      label.style.left = position(n);
      label.style.transform = `translateX(-${position(n)})`;
      $('ticks').append(label);
    }
    if (low === min && high === max && max - min >= 8 && String(max).length + String(min).length < 9) {
      for (let i = 1; i < 4; i++) {
        const label = element('span', min + Math.floor((max - min) * i / 4));
        label.style.left = i * 25 + '%';
        $('ticks').append(label);
      }
    }
  }
  renderMarker();
}

function directionText(move) {
  if (move.heat === 5 || move.direction === 0) return 'Угадано!';
  if (move.direction == null) return Game.temperatures[move.heat];
  return move.direction === 1 ? 'Больше' : 'Меньше';
}

function moveIcon(move) {
  if (move.heat === 5 || move.direction === 0) return 'check';
  if (move.direction == null) return 'temp';
  return move.direction === 1 ? 'higher' : 'lower';
}

function renderHistory() {
  const list = $('historyList');
  const history=Game.visibleHistory(round);
  if(round.mode==='logicDuel')list.replaceChildren();
  $('count').textContent=history.length;
  $('emptyHistory').hidden=!!history.length;
  for(let i=list.childElementCount;i<history.length;i++){
    const move=history[i];
    const item = element('li');
    item.dataset.heat = move.heat;
    const prefix = move.player ? 'Игрок ' + move.player : '#' + (i + 1);
    item.append(element('small', prefix), element('strong', move.value), icon(moveIcon(move)), directionText(move));
    if (move.shifted) item.append(element('span', 'Смена числа'));
    else if (move.direction && move.heat !== undefined) item.append(element('span', Game.temperatures[move.heat]));
    list.prepend(item);
  }
  list.scrollTop = 0;
}

const instructions = {
  normal: 'Сделай первый ход. Попытки не ограничены.',
  easy: 'У тебя есть запас попыток. Начинай!',
  hard: 'Лимит строгий. Начни с середины диапазона.',
  expert: 'Направление скрыто. Следи за температурой.',
  daily: 'Одно число для всех. Подсказка — только температура.',
  survival: 'Уложись в лимит, иначе потеряешь жизнь.',
  reverse: 'Твоё число меньше или больше моей догадки?',
  duel: 'Ходите по очереди. Побеждает тот, кто угадает первым.',
  logicDuel:'Игрок 1 получает только направление, игрок 2 — степень близости. После подсказки скрывайте экран и передавайте ход. Сыграйте следующий матч с обменом ролями.',
  endless: 'Каждая победа расширяет диапазон на 100.',
  chaos: 'После каждых трёх промахов число меняется.',
  timed: 'Угадай число за 30 секунд. Время пойдёт после старта.',
};

function message(text, symbol = 'bulb', heat) {
  $('hintIcon').replaceChildren(icon(symbol));
  $('message').textContent = text;
  $('heat').hidden = heat == null;
  $('game').dataset.heat = heat ?? '';
  [...$('heat').children].forEach((bar, i) => bar.classList.toggle('on', i <= heat));
}

function renderHint() {
  const { mode, history, result } = round;
  const last = Game.visibleHistory(round).at(-1);
  if(mode==='logicDuel'&&round.duel.phase==='handoff'){message('Передай устройство игроку '+round.duel.player+'. Подсказки скрыты.');return;}
  if (result) {
    message(outcomeTitle(), result === 'won' ? 'trophy' : 'flag');
  } else if (mode === 'timed' && round.deadline && !last) {
    message('Время пошло!', 'timer');
  } else if (!last || mode === 'reverse') {
    message(instructions[mode]);
  } else if (last.shifted) {
    message('Число изменилось! Все варианты снова доступны.', 'shuffle');
  } else {
    const heat = Game.temperatures[last.heat];
    const hint = last.direction
      ? [last.direction === 1 ? 'Нужно больше' : 'Нужно меньше', last.progress || heat]
      : [heat, last.progress];
    message(hint.filter(Boolean).join(' · '), moveIcon(last), last.heat);
  }
}

function renderRound() {
  const { mode, result, deadline } = round;
  const waiting = mode === 'timed' && !deadline;
  $('startTimer').hidden = !!result || !waiting;
  const privateDuel=mode==='logicDuel'&&!result,phase=privateDuel?round.duel.phase:'play';
  $('guessForm').hidden=!!result||mode==='reverse'||waiting||phase!=='play';
  $('duelPass').hidden=!privateDuel||phase==='play';
  $('duelPass').textContent=phase==='clue'?'Скрыть подсказку и передать ход':'Игрок '+(round.duel?.player||1)+': открыть свои подсказки';
  $('scale').hidden=phase==='handoff';
  $('reverse').hidden = !!result || mode !== 'reverse';
  if (mode === 'reverse') $('computerGuess').textContent = Game.midpoint(round.range);
  $('showResult').hidden = !result;
  $('giveUpButton').hidden = !!result || waiting;
  const coach = Game.strategy(round);
  $('coach').hidden = !coach;
  if (coach) {
    $('coachText').textContent = 'Тренер: осталось вариантов ' + coach.options + '. Середина — ' + coach.suggested + '; при делении пополам не более ' + coach.worstCase + ' попыток.';
  }
  renderStatus();
  renderScale();
  if(phase==='handoff')$('rangeLabel').textContent='Подсказки скрыты';
  renderHistory();
  renderHint();
}

function afterMove(error) {
  if (error) {
    message(error, 'bulb', round.history.at(-1)?.shifted ? undefined : round.history.at(-1)?.heat);
    if (!$('guessForm').hidden) $('guessInput').select();
    return;
  }
  if (round.result || round.mode === 'daily') {
    rewards = Profile.record(profile, round);
    save();
    updateHeader();
  }
  $('guessInput').value = '';
  renderRound();
  if (round.result) {
    clearInterval(timer);
    sound(round.result === 'won' ? 'win' : 'lose');
    showResult();
  } else {
    sound('move');
    if (!$('guessForm').hidden) $('guessInput').focus({ preventScroll: true });
  }
}

function freshDay() {
  if (round.mode !== 'daily' || round.day === Game.dayKey(new Date())) return true;
  play('daily');
  return false;
}

$('duelPass').onclick=()=>{Game.duelStep(round);$('guessInput').value='';renderRound();};
$('coachMove').onclick = () => {
  const hint = Game.strategy(round);
  if (!hint) return;
  $('guessInput').value = hint.suggested;
  renderMarker();
  $('guessInput').focus({ preventScroll: true });
};
$('guessForm').onsubmit = event => {
  event.preventDefault();
  if (round.result || !freshDay()) return;
  afterMove(Game.guess(round, $('guessInput').valueAsNumber));
};
$('ruler').oninput = () => {
  $('guessInput').value = $('ruler').value;
  renderMarker();
};
// Clicking the initial midpoint does not fire an input event in all browsers.
$('ruler').onclick = $('ruler').oninput;
$('guessInput').oninput = renderMarker;
$('startTimer').onclick = () => {
  round.deadline = Date.now() + 30000;
  renderRound();
  $('guessInput').focus({ preventScroll: true });
  timer = setInterval(() => {
    Game.checkTime(round);
    if (round.result) afterMove();
    else renderStatus();
  }, 200);
};
document.querySelectorAll('[data-answer]').forEach(button => {
  button.onclick = () => afterMove(Game.answerComputer(round, Number(button.dataset.answer)));
});
$('newGameButton').onclick = restart;
$('giveUpButton').onclick = () => {
  if (round.result || !freshDay()) return;
  if (round.mode === 'daily' && !confirm('Сдаться? Следующее задание откроется завтра.')) return;
  Game.checkTime(round);
  Game.finish(round, 'gaveUp');
  afterMove();
};
$('modeButton').onclick = () => {
  $('modes').scrollIntoView({ block: 'nearest' });
  (document.querySelector('[data-mode][aria-pressed="true"]') || modes[0]).focus({ preventScroll: true });
};
modes.forEach(button => {
  button.onclick = () => {
    const mode = button.dataset.mode === 'classic' ? classic : button.dataset.mode;
    if (mode !== round.mode) play(mode);
    else $('game').scrollIntoView({ block: 'nearest' });
  };
});
$('dailyButton').onclick = $('openDaily').onclick = () => play('daily');
document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key === 'Escape') {
    $('guessInput').value = '';
    renderMarker();
  }
  if (event.altKey && ['KeyN', 'KeyD'].includes(event.code)) {
    event.preventDefault();
    if (event.code === 'KeyN') restart();
    else play('daily');
  }
  if (event.target === $('ruler') && event.key === 'Enter' && !$('guessForm').hidden) {
    $('guessForm').requestSubmit();
  }
});

let audio;
function sound(event) {
  if (!profile.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const notes = { win: [523, 659, 784, 1047], lose: [294, 196], move: [440] };
    notes[event].forEach((frequency, index) => {
      const start = audio.currentTime + 0.09 * index;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.21);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    });
  } catch {
    // Audio can be blocked by browser permissions. Keep the game playable.
  }
}

$('sound').onclick = $('audioOption').onclick = () => {
  profile.sound = !profile.sound;
  sound('move');
  updateHeader();
  save();
};

window.addEventListener('storage', event => {
  if (event.key !== Profile.storageKey) return;
  const previous = profile.daily[round.day];
  profile = Profile.load();
  if (round.mode === 'daily' && JSON.stringify(previous) !== JSON.stringify(profile.daily[round.day])) {
    play('daily');
  } else updateHeader();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    updateHeader();
    freshDay();
  }
});

play(classic);
