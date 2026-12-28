'use strict';

// Range and difficulty
function configMode() {
  return fixedRange(round.mode) ? classic : round.mode;
}

function explainDifficulty() {
  const min = $('minInput').valueAsNumber;
  const max = $('maxInput').valueAsNumber;
  const valid = Number.isSafeInteger(min) && Number.isSafeInteger(max) &&
    min < max && Number.isSafeInteger(max - min + 1);
  const mode = isClassic(configMode()) ? $('difficultySelect').value : configMode();
  $('maxInput').setCustomValidity(valid ? '' : 'Нужны целые границы. Первая должна быть меньше второй.');
  const limit = Game.hasAttemptLimit(mode) && valid ? Game.formatAttempts(Game.calculateAttemptLimit(min, max, mode)) + '. ' : '';
  $('difficultyHint').textContent = limit + instructions[mode];
}

$('configButton').onclick = $('rangeButton').onclick = () => {
  $('difficultyField').hidden = !isClassic(configMode());
  $('config').querySelector('h2').textContent = isClassic(configMode()) ? 'Классика' : Game.difficultyLabels[round.mode];
  $('difficultySelect').value = classic;
  $('minInput').value = limits.min;
  $('maxInput').value = limits.max;
  explainDifficulty();
  showDialog('config');
};
$('rangeForm').oninput = explainDifficulty;
$('rangeForm').onsubmit = event => {
  event.preventDefault();
  limits = { min: $('minInput').valueAsNumber, max: $('maxInput').valueAsNumber };
  if (isClassic(configMode())) classic = $('difficultySelect').value;
  play(isClassic(configMode()) ? classic : round.mode);
};

// Result
function outcomeTitle() {
  if (round.result === 'timeout') return 'Время вышло';
  if (round.result === 'gaveUp') return 'Раунд завершён';
  if (round.result === 'lost') return round.mode === 'survival' && !round.lives ? 'Жизни закончились' : 'Попытки закончились';
  if (['duel','logicDuel'].includes(round.mode)) return `Игрок ${round.history.at(-1).player} победил!`;
  if (round.mode === 'reverse') return 'Я угадал!';
  return 'Победа!';
}

function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = $('confetti');
  $('result').append(layer);
  layer.replaceChildren();
  for (let i = 0; i < 38; i++) {
    const piece = element('i');
    piece.style.left = Math.random() * 100 + '%';
    piece.style.animationDelay = Math.random() * 0.4 + 's';
    layer.append(piece);
  }
  setTimeout(() => layer.replaceChildren(), 2200);
}

function showResult() {
  const { mode, secret, history, lives, result, stage } = round;
  const won = result === 'won';
  const canContinue = (mode === 'survival' && lives > 0) || (mode === 'endless' && won);
  $('result').classList.toggle('won', won);
  $('resultIcon').replaceChildren(icon(won ? 'trophy' : 'flag'));
  $('outcome').textContent = outcomeTitle();
  $('summary').replaceChildren();
  if (secret !== undefined) $('summary').append('Загаданное число ', element('strong', secret), ' · ');
  $('summary').append(Game.formatAttempts(history.length));
  if (Game.isSeries(mode)) $('summary').append(element('p', `Этап ${stage}` + (mode === 'survival' ? ` · Жизни: ${lives}/3` : '')));
  if (mode === 'daily') $('summary').append(element('p', round.day + ' · Серия побед: ' + Profile.dailyStreak(profile.daily)));
  $('rewards').replaceChildren();
  if (rewards?.xp) {
    const labels = ['+' + rewards.xp + ' XP', ...rewards.rewards];
    if (rewards.best) labels.push('Личный рекорд');
    for (const label of labels) $('rewards').append(element('span', label));
  }
  if (typeof renderQuestAnalysis === 'function') renderQuestAnalysis(round);
  $('share').hidden = mode !== 'daily';
  $('shareFallback').hidden = true;
  $('shareStatus').textContent = '';
  $('again').textContent = canContinue ? (won ? 'Следующий этап' : 'Повторить этап')
    : mode === 'daily' ? 'В классику' : 'Сыграть ещё';
  $('again').onclick = () => canContinue ? begin(Game.nextStage(round)) : restart();
  showDialog('result');
  if (won) celebrate();
}
$('showResult').onclick = showResult;
$('share').onclick = async () => {
  const text = Profile.shareText(round, Profile.dailyStreak(profile.daily));
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      $('shareStatus').textContent = 'Результат скопирован';
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    $('shareFallback').value = text;
    $('shareFallback').hidden = false;
    $('shareFallback').select();
    $('shareStatus').textContent = 'Скопируй выделенный текст';
  }
};

// Player profile
function drawThemes() {
  $('themes').replaceChildren();
  for (const [id, theme] of Object.entries(Profile.themes)) {
    const button = element('button', theme.name);
    button.dataset.theme = id;
    button.setAttribute('aria-pressed', id === profile.theme);
    button.disabled = Profile.level(profile.xp) < theme.level;
    if (button.disabled) button.append(icon('lock'), ' Ур. ' + theme.level);
    else if (id === profile.theme) button.append(icon('check'));
    button.onclick = () => {
      profile.theme = id;
      updateHeader();
      save();
      drawThemes();
      $('themes').querySelector('[aria-pressed="true"]').focus();
    };
    $('themes').append(button);
  }
}
$('settingsButton').onclick = () => {
  drawThemes();
  showDialog('settings');
};

$('badgesButton').onclick = $('levelButton').onclick = () => {
  const current = Profile.level(profile.xp);
  const upcoming = Object.values(Profile.themes).find(theme => theme.level > current);
  $('progress').replaceChildren(element('strong', `Уровень ${current} · ${profile.xp % 100} / 100 XP`));
  const bar = element('progress');
  bar.max = 100;
  bar.value = profile.xp % 100;
  bar.setAttribute('aria-label', 'Опыт');
  $('progress').append(bar, upcoming ? `Следующая награда — тема ${upcoming.name}` : 'Все темы открыты');
  $('awards').replaceChildren();
  for (const badge of Profile.achievements) {
    const item = element('div');
    const unlocked = profile.unlocked.includes(badge.id);
    const description = element('div');
    description.append(element('strong', badge.name), element('p', badge.text));
    item.classList.toggle('unlocked', unlocked);
    item.append(icon(badge.icon), description, icon(unlocked ? 'check' : 'lock'));
    item.setAttribute('aria-label', unlocked ? 'Получено' : 'Пока закрыто');
    $('awards').append(item);
  }
  showDialog('badges');
};

$('statsButton').onclick = () => {
  const s = profile.stats;
  const data = {
    'Игр': s.games, 'Побед': s.wins,
    'Доля побед': (s.games ? Math.round(100 * s.wins / s.games) : 0) + '%',
    'Серия': s.currentStreak, 'Лучшая серия': s.bestStreak,
    'Ходов до победы': s.wins ? (s.totalWinningAttempts / s.wins).toFixed(1) : '—',
  };
  $('numbers').replaceChildren();
  for (const [label, value] of Object.entries(data)) {
    const item = element('div');
    item.append(element('dt', label), element('dd', value));
    $('numbers').append(item);
  }
  $('recordsTableBody').replaceChildren();
  for (const [key, count] of Object.entries(profile.records)) {
    const [min, max, mode] = key.split(':');
    const row = element('tr');
    row.append(element('td', min + ' – ' + max), element('td', Game.difficultyLabels[mode]), element('td', count));
    $('recordsTableBody').append(row);
  }
  if (!$('recordsTableBody').childElementCount) {
    const cell = $('recordsTableBody').insertRow().insertCell();
    cell.colSpan = 3;
    cell.textContent = 'Пока нет рекордов';
  }
  showDialog('stats');
};

// UTC throughout: no changes in the middle of a day when switching time zones.
let month;
function drawMonth() {
  const today = Game.dayKey(new Date());
  $('month').textContent = month.toLocaleDateString('ru', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  $('next').disabled = Game.dayKey(month).slice(0, 7) === today.slice(0, 7);
  const days = $('days');
  days.replaceChildren();
  for (const name of ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']) days.append(element('small', name));
  const cursor = new Date(month);
  while (cursor.getUTCMonth() === month.getUTCMonth()) {
    const day = Game.dayKey(cursor);
    const entry = profile.daily[day];
    const cell = element('span', cursor.getUTCDate());
    if (cursor.getUTCDate() === 1) cell.style.gridColumnStart = (cursor.getUTCDay() + 6) % 7 + 1;
    if (day === today) cell.setAttribute('aria-current', 'date');
    if (entry) {
      cell.className = entry.result === 'won' ? 'victory' : entry.result ? 'defeat' : 'playing';
      cell.title = entry.result === 'won' ? 'Победа' : entry.result ? 'Поражение' : 'В игре';
      cell.setAttribute('aria-label', day + ' ' + cell.title);
    }
    days.append(cell);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  $('dailyStreak').textContent = 'Серия ежедневных побед: ' + Profile.dailyStreak(profile.daily);
  $('openDaily').textContent = profile.daily[today]?.result ? 'Результат дня' : 'К заданию';
}
$('calendarButton').onclick = () => {
  month = new Date();
  month.setUTCDate(1);
  drawMonth();
  showDialog('calendar');
};
$('prev').onclick = () => { month.setUTCMonth(month.getUTCMonth() - 1); drawMonth(); };
$('next').onclick = () => { month.setUTCMonth(month.getUTCMonth() + 1); drawMonth(); };

// Installation is optional. The same game also runs directly from index.html.
let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
  $('installHelp').hidden = true;
});
$('install').onclick = async () => {
  await installPrompt.prompt();
  $('install').hidden = true;
  $('installHelp').hidden = false;
  installPrompt = null;
};
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { $('offlineStatus').textContent = 'Доступно офлайн · 3.0'; })
    .catch(() => { $('offlineStatus').textContent = 'Офлайн-режим недоступен'; });
}
