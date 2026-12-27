import { t, esc, title, button, options, dialog } from './ui.js';
import { themes } from './themes.js';
import { formatTime } from './time.js';

const number = (label, name, value, min, max) => `<label>${label}
  <input type="number" inputmode="numeric" name="${name}" id="${name}" min="${min}" max="${max}" required value="${value}"></label>`;
const check = (label, name, value) =>
  `<label class="check"><input type="checkbox" name="${name}" id="${name}" ${value ? 'checked' : ''}>${label}</label>`;
const nameField = (name = '', n = 60) =>
  `<label>${title('name')}<input maxlength="${n}" name="name" value="${esc(name)}" required autofocus></label>`;
const timeFields = (seconds) => `<div class="fields">
  ${number(title('minutes'), 'minutes', Math.floor(seconds / 60), 0, 1440)}
  ${number(title('seconds'), 'seconds', seconds % 60, 0, 59)}</div>`;
const error = '<div role="alert" class="error"></div>';

export function timerForm(timer) {
  const { config, mode } = timer;
  const auto = check(t('Автостарт следующего этапа', 'Auto-start next phase'), 'auto', config.auto);
  const fields =
    mode === 'interval'
      ? `<div class="fields two">
    ${['warmup', 'work', 'rest', 'cooldown'].map((key) => number(title(key) + t(', сек', ', sec'), key, config[key], key === 'work' ? 1 : 0, 3600)).join('')}
    ${number(t('Раунды', 'Rounds'), 'rounds', config.rounds, 1, 99)}</div>${auto}`
      : timeFields(config.seconds ?? config.focusSeconds) +
        (mode === 'pomodoro'
          ? `
      <div class="fields two">${number(title('short') + ', ' + title('min'), 'shortBreakMinutes', config.shortBreakMinutes, 1, 120)}
      ${number(title('long') + ', ' + title('min'), 'longBreakMinutes', config.longBreakMinutes, 1, 240)}</div>
      ${number(t('Сессий до длинного перерыва', 'Sessions until long break'), 'sessionsBeforeLongBreak', config.sessionsBeforeLongBreak, 1, 12)}
      ${auto}`
          : '');
  dialog(title(mode), fields + error, 'timer', t('Применить', 'Apply'));
}

export function readTimer(mode, values) {
  const seconds = +values.minutes * 60 + +values.seconds;
  if (mode === 'multi') return { seconds, name: values.name.trim() };
  if (mode === 'countdown') return { seconds };
  if (mode === 'pomodoro')
    return {
      focusSeconds: seconds,
      auto: !!values.auto,
      shortBreakMinutes: +values.shortBreakMinutes,
      longBreakMinutes: +values.longBreakMinutes,
      sessionsBeforeLongBreak: +values.sessionsBeforeLongBreak
    };
  return {
    warmup: +values.warmup,
    work: +values.work,
    rest: +values.rest,
    cooldown: +values.cooldown,
    rounds: +values.rounds,
    auto: !!values.auto
  };
}

export function multiForm() {
  dialog(t('Новый таймер', 'New timer'), nameField() + timeFields(300) + error, 'multi', title('add'));
}

export function presetForm(presets, index = -1) {
  const item = presets[index];
  const list = presets
    .map(
      (p, i) => `<div class="list-row" data-index="${i}">
    <button type="button" class="text-btn" data-action="preset" data-sec="${p.seconds}">${esc(p.name)} · ${formatTime(p.seconds)}</button>
    ${button('earlier', 'up', t('Выше', 'Move up'))}${button('later', 'down', t('Ниже', 'Move down'))}
    ${button('edit-preset', 'edit', title('edit'))}${button('delete-preset', 'trash', title('delete'))}</div>`
    )
    .join('');
  dialog(
    t('Свои пресеты', 'Custom presets'),
    `<div class="presets-list">${list}</div>
    <input type="hidden" name="index" value="${index}">${nameField(item?.name)}${timeFields(item?.seconds ?? 600)}${error}`,
    'presets',
    item ? title('save') : title('add')
  );
}

export function taskForm(task) {
  dialog(
    title('tasks'),
    `<input type="hidden" name="id" value="${task?.id || ''}">
    ${nameField(task?.name, 100)}<label>${title('category')}<input name="category" maxlength="40" value="${esc(task?.category)}"></label>
    ${task ? button('delete-task', 'trash', title('delete'), 'chip danger', `data-id="${task.id}"`, true) : ''}${error}`,
    'task'
  );
}

export function goalForm(settings) {
  dialog(
    title('goal'),
    `<label>${t('Показатель', 'Measure')}
    <select name="goalType">${options(['minutes', 'sessions'], settings.goalType, (k) => (k === 'minutes' ? t('Время фокуса', 'Focus time') : title(k)))}</select></label>
    <div class="fields">${number(title('minutes'), 'minutes', settings.minutes, 1, 1440)}
    ${number(title('sessions'), 'sessions', settings.sessions, 1, 999)}</div>`,
    'goal'
  );
}

export function preferences(s, melody) {
  const notification = 'Notification' in window ? Notification.permission : 'unsupported';
  dialog(
    title('settings'),
    `
    <label>${t('Язык', 'Language')}<select id="lang">${options(['ru', 'en'], s.lang, (k) => (k === 'ru' ? 'Русский' : 'English'))}</select></label>
    <fieldset><legend>${t('Оформление', 'Appearance')}</legend>
      <div class="swatches">${Object.keys(themes)
        .map(
          (
            key
          ) => `<button type="button" class="chip" data-action="palette" data-theme="${key}" aria-pressed="${key === s.theme}">
        <i style="background:${themes[key]}"></i>${key === 'amoled' ? 'AMOLED' : key[0].toUpperCase() + key.slice(1)}</button>`
        )
        .join('')}</div>
      <label class="row">${t('Цвет акцента', 'Accent colour')}<input type="color" id="accent" value="${s.accent || themes[s.theme]}"></label>
    </fieldset>
    <fieldset><legend>${t('Звук и поведение', 'Sound and behaviour')}</legend>
      ${check(t('Звук завершения', 'Play alarm'), 'sound', s.sound)}
      <label>${title('sound')}<select id="soundType">${options(['classic', 'soft', 'alert', ...(melody ? ['custom'] : [])], s.soundType)}</select></label>
      <label>${t('Своя мелодия · до 10 МБ', 'Custom melody · up to 10 MB')}<input id="melody" type="file" accept="audio/*"></label>
      ${melody ? button('forget', 'trash', t('Удалить мелодию', 'Remove melody'), 'text-btn', '', true) : ''}
      <label class="row">${t('Громкость', 'Volume')}<input type="range" min="0" max="1" step=".01" id="volume" value="${s.volume}"></label>
      ${button('test-sound', 'play', t('Проверить звук', 'Test sound'), 'chip', '', true)}
      ${check(t('Голосовые подсказки', 'Voice prompts'), 'voice', s.voice)}
      ${check(t('Не гасить экран', 'Keep screen awake'), 'wakeLock', s.wakeLock)}
      ${button(
        'notify',
        'bell',
        t('Уведомления', 'Notifications') +
          ' · ' +
          {
            granted: t('включены', 'on'),
            denied: t('заблокированы', 'blocked'),
            default: t('разрешить', 'allow'),
            unsupported: t('недоступны', 'unsupported')
          }[notification],
        'chip',
        notification !== 'default' ? 'disabled' : '',
        true
      )}
    </fieldset>
    <fieldset><legend>${t('Данные', 'Data')}</legend>
      <div class="row">${button('export', 'download', title('export'), 'chip', '', true)}
      ${button('import', 'upload', title('import'), 'chip', '', true)}</div>
      ${button('resetAll', 'trash', title('resetAll'), 'text-btn danger', '', true)}
    </fieldset>
    <div role="status" id="settingsMessage"></div>`,
    '',
    '',
    'drawer'
  );
}

export function shortcuts() {
  const keys = {
    Space: title('start') + ' / ' + title('paused'),
    R: title('reset'),
    L: title('lap'),
    T: t('Сменить тему', 'Switch theme'),
    F: title('focusBtn'),
    '1–4': t('Быстрые пресеты', 'Presets')
  };
  dialog(
    title('shortcuts'),
    Object.entries(keys)
      .map(([key, label]) => `<div class="list-row"><kbd>${key}</kbd>${label}</div>`)
      .join('')
  );
}
