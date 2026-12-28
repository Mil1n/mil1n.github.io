import { $, $$, english, useLanguage, t, title, esc, dialog, toast } from './ui.js';
import {
  current,
  makeTimer,
  pause,
  start,
  reset,
  phase,
  advance,
  addTime,
  finishStopwatch
} from './timer.js';
import { dayKey, getModeFromHash, formatTime } from './time.js';
import { recordLap } from './stopwatch.js';
import { mountLandscape } from './landscape.js';
import { applyTheme } from './themes.js';
import { initialState, load, save, clearLegacy, download, parseBackup, uid } from './storage.js';
import { header, dashboard, quickTimes, drawTime, drawMulti } from './dashboard.js';
import { historyView, reports } from './reports.js';
import { historyCsv } from './statistics.js';
import { library, editor, readRoutine, changeSteps } from './library.js';
import { decodeScenario, encodeScenario, examples, inRange } from './scenarios.js';
import * as forms from './forms.js';
import * as audio from './audio.js';
import { notify, speak, keepAwake } from './notifications.js';
import { openFloating, supportsFloating, refreshFloating, tickFloating } from './floating.js';
import { registerWorker } from './pwa.js';
import { mountStudio } from './studio.js';

let state,
  readError = false;
try {
  state = load();
} catch {
  state = initialState();
  readError = true;
  toast('Не удалось прочитать данные. Автосохранение отключено. / Cannot read data. Autosave disabled.');
}
let page = 'timer',
  runner = false,
  period = 'week',
  filterDay = '',
  today = dayKey(Date.now());
const active = () => state.timers[runner ? 'scenario' : state.mode];
const selectedTask = () => state.tasks.find((item) => item.id === state.selectedTask);
const running = () => Object.values(state.timers).filter((timer) => timer.status === 'running');
const modal = $('#dialog');
let studio;

function persist() {
  if (readError) return;
  try {
    save(state);
  } catch {
    toast(t('Нет места для сохранения. Экспортируйте данные.', 'Could not save. Please export a backup.'));
  }
}

function syncUrl() {
  const hash = runner ? 'scenario' : page === 'timer' ? state.mode : page;
  if (location.hash !== '#' + hash) history.replaceState(null, '', '#' + hash);
}

function route() {
  const hash = location.hash.slice(1);
  runner = hash === 'scenario' && !!state.timers.scenario;
  const shared = hash.startsWith('scenario=');
  page = shared || runner ? 'scenarios' : ['stats', 'history', 'scenarios', 'studio'].includes(hash) ? hash : 'timer';
  if (page === 'timer') state.mode = getModeFromHash(location.hash, state.mode);
  render();
  if (shared) {
    try {
      editor(decodeScenario(hash.slice(9)));
    } catch {
      toast(t('Неверная ссылка на сценарий', 'Invalid routine link'));
    }
  }
}

function draw(now) {
  const timer = active();
  if (page === 'timer' || runner) {
    if (timer) drawTime(timer, now);
    else drawMulti(state, now);
  }
  tickFloating(state, now);
  const primary = timer?.status === 'running' ? timer : running()[0];
  const text = primary ? formatTime(current(primary, now)) + ' · Ultimate Timer' : 'Ultimate Timer';
  if (document.title !== text) document.title = text;
}

// Only the visible stopwatch displays hundredths of a second.
let frame;
function animateStopwatch() {
  const timer = active();
  if (page === 'timer' && timer?.mode === 'stopwatch' && timer.status === 'running') {
    drawTime(timer, Date.now());
    frame = requestAnimationFrame(animateStopwatch);
  }
}

function render() {
  useLanguage(state.settings.lang);
  applyTheme(state.settings);
  syncUrl();
  const focus = document.activeElement;
  const typed = $('#quickTask input')?.value || '';
  const position = $('.task-list')?.scrollTop || 0;
  $('#header').innerHTML = header(page, state.settings);
  if (page === 'studio' && !runner) {
    if (!studio || studio.lang !== state.settings.lang || !$('#studio-host')) {
      studio?.dispose();
      studio = mountStudio($('#app'), () => state);
    } else studio.refreshIfNeeded();
  } else {
    studio?.dispose();
    studio = null;
    $('#app').innerHTML =
      page === 'stats'
        ? reports(state.history, period)
        : page === 'history'
          ? historyView(state.history, filterDay)
          : page === 'scenarios' && !runner
            ? library(state)
            : dashboard(state, runner, supportsFloating);
  }
  mountLandscape($('.scene'));
  if (!$('.scene') && document.body.classList.contains('focus-mode')) {
    document.body.classList.remove('focus-mode');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  const calendar = $('.calendar-scroll');
  if (calendar) calendar.scrollLeft = calendar.scrollWidth;
  if ($('#quickTask input')) {
    $('#quickTask input').value = typed;
    if (focus?.form?.id === 'quickTask') $('#quickTask input').focus();
  }
  if ($('.task-list')) $('.task-list').scrollTop = position;
  if ($('.program .selected')) $('.track-list').scrollTop = $('.program .selected').offsetTop - 48;
  const busy = running().length > 0;
  if ($('#activeDot')) $('#activeDot').hidden = !busy;
  keepAwake(busy && state.settings.wakeLock);
  refreshFloating(state);
  draw(Date.now());
  cancelAnimationFrame(frame);
  animateStopwatch();
}

function commit() {
  persist();
  render();
}

function go(next, mode, playScenario = false) {
  if (mode) state.mode = mode;
  runner = playScenario;
  page = next;
  filterDay = '';
  commit();
  window.scrollTo(0, 0);
}

function catchUp(now, silent = false) {
  let changed = false;
  for (const timer of running()) {
    const events = advance(timer, now, selectedTask() || null);
    if (!events.length) continue;
    changed = true;
    for (const event of events) if (event.entry) state.history.unshift(event.entry);
    if (silent) continue;
    const { done, finished } = events.at(-1);
    const label = timer.config.name || title(timer.mode);
    const message = label + ' · ' + (done ? title('done') : phase(timer).name || title(phase(timer).kind));
    toast(message);
    audio.beep(state.settings, finished.sound, done ? 3 : 2);
    notify(message, state.settings);
  }
  if (changed) {
    state.history.sort((a, b) => b.at - a.at);
    persist();
  }
  return changed;
}

function tick() {
  const now = Date.now();
  if (catchUp(now) || dayKey(now) !== today) {
    today = dayKey(now);
    render();
  } else draw(now);
}

function replaceTimer(timer) {
  const old = state.timers[timer.id];
  if (
    old &&
    ['running', 'paused'].includes(old.status) &&
    !confirm(t('Сбросить текущую сессию этого режима?', 'Reset the current session in this mode?'))
  )
    return false;
  state.timers[timer.id] = timer;
  return true;
}

function control(action, id, seconds) {
  const now = Date.now();
  catchUp(now);
  const timer = state.timers[id] || active();
  if (!timer) return;
  if (action === 'toggle') {
    if (timer.status === 'running') pause(timer, now);
    else {
      audio.unlock();
      audio.ambient(state.settings);
      start(timer, now, selectedTask());
    }
  }
  if (action === 'reset') reset(timer);
  if (action === 'add-time') addTime(timer, seconds);
  if (action === 'lap') recordLap(timer, current(timer, now));
  if (action === 'finish') {
    const entry = finishStopwatch(timer, now);
    if (entry) state.history.unshift(entry);
  }
  commit();
}

async function share(scenario) {
  const url = new URL(location.pathname, location.href);
  url.hash = 'scenario=' + encodeScenario(scenario);
  try {
    await navigator.clipboard.writeText(url.href);
    toast(t('Ссылка скопирована', 'Link copied'));
  } catch {
    dialog(title('share'), `<input value="${esc(url.href)}" readonly autofocus>`);
    modal.querySelector('input').select();
  }
}

function theme(name) {
  state.settings.theme = name;
  state.settings.accent = '';
  commit();
  if (modal.open) forms.preferences(state.settings, audio.hasMelody());
}

function taskAction(action, id) {
  const task = state.tasks.find((task) => task.id === id);
  if (action === 'edit-task' || action === 'new-task') return forms.taskForm(task);
  if (action === 'select-task') state.selectedTask = state.selectedTask === id ? '' : id;
  if (action === 'complete-task') task.done = !task.done;
  if (action === 'delete-task') {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    modal.close();
  }
  if ((action === 'delete-task' || task.done) && state.selectedTask === id) state.selectedTask = '';
  commit();
}

function routineAction(action, card) {
  const index = +card.dataset.index;
  const saved = card.dataset.source === 'saved';
  const scenario = (saved ? state.scenarios : examples(english))[index];
  if (action === 'share') return share(scenario);
  if (action === 'edit-routine') return editor(scenario, saved ? index : -1);
  if (action === 'delete-routine' && confirm(t('Удалить сценарий?', 'Delete routine?'))) {
    state.scenarios.splice(index, 1);
    commit();
  }
  if (action === 'run') {
    const timer = makeTimer('scenario', scenario);
    if (!replaceTimer(timer)) return;
    audio.unlock();
    audio.ambient(state.settings);
    start(timer, Date.now(), selectedTask());
    go('scenarios', null, true);
  }
}

function presetAction(action, index) {
  const items = state.presets;
  if (action === 'edit-preset') return forms.presetForm(items, index);
  if (action === 'delete-preset') items.splice(index, 1);
  else {
    const target = index + (action === 'earlier' ? -1 : 1);
    if (items[target]) [items[index], items[target]] = [items[target], items[index]];
  }
  persist();
  forms.presetForm(items);
}

function setPreset(seconds) {
  const timer = active();
  if (!timer || !['pomodoro', 'countdown'].includes(timer.mode)) return;
  const config = timer.mode === 'pomodoro' ? { ...timer.config, focusSeconds: seconds } : { seconds };
  if (replaceTimer(makeTimer(timer.mode, config))) {
    modal.close();
    commit();
  }
}

function toggleFocus() {
  if (!$('.scene')) return;
  const full = document.body.classList.toggle('focus-mode');
  if (full) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) document.body.classList.remove('focus-mode');
});

document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action]');
  if (!el || el.closest('#studio-host')) return;
  const { action, sec, mode } = el.dataset;
  const id = el.closest('[data-id]')?.dataset.id;
  const index = Number(el.closest('[data-index]')?.dataset.index);
  if (action.endsWith('-task')) return taskAction(action, id);
  if (['toggle', 'reset', 'lap', 'finish', 'add-time'].includes(action)) return control(action, id, +sec);
  if (['run', 'edit-routine', 'delete-routine', 'share'].includes(action))
    return routineAction(action, el.closest('.routine'));
  if (['earlier', 'later', 'edit-preset', 'delete-preset'].includes(action))
    return presetAction(action, index);
  if (action.includes('step')) return changeSteps(action, el);
  switch (action) {
    case 'navigate':
      return go(el.dataset.page);
    case 'home':
      return go('timer');
    case 'mode':
      go('timer', mode);
      return $('.modes [aria-selected=true]').focus({ preventScroll: true });
    case 'close':
      return modal.close();
    case 'theme':
      return theme(state.settings.theme === 'light' ? 'dark' : 'light');
    case 'palette':
      return theme(el.dataset.theme);
    case 'settings':
      return forms.preferences(state.settings, audio.hasMelody());
    case 'goal':
      return forms.goalForm(state.settings);
    case 'modeSettings':
      return forms.timerForm(active());
    case 'new-timer':
      return forms.multiForm();
    case 'delete-timer':
      if (confirm(t('Удалить таймер?', 'Delete timer?'))) {
        delete state.timers[id];
        commit();
      }
      return;
    case 'presets':
      return forms.presetForm(state.presets);
    case 'preset':
      return setPreset(+sec);
    case 'shortcuts':
      return forms.shortcuts();
    case 'focusBtn':
      return toggleFocus();
    case 'pip':
      await openFloating(active().id, control);
      return refreshFloating(state);
    case 'period':
      period = el.dataset.period;
      return render();
    case 'bar-info':
      return toast(el.title);
    case 'date':
      filterDay = el.dataset.day;
      page = 'history';
      return render();
    case 'all-history':
      filterDay = '';
      return render();
    case 'export-csv': {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(['\uFEFF', historyCsv(state.history, filterDay)], { type: 'text/csv;charset=utf-8' }));
      link.download = 'ultimate-timer-history-' + (filterDay || dayKey(Date.now())) + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      return;
    }
    case 'export':
      return download(state);
    case 'import':
      return $('#importFile').click();
    case 'clear':
      if (confirm(t('Очистить историю сессий?', 'Clear all session history?'))) {
        state.history = [];
        commit();
      }
      return;
    case 'resetAll':
      if (
        !confirm(
          t(
            'Удалить все настройки, таймеры, задачи и историю?',
            'Delete all settings, timers, tasks and history?'
          )
        )
      )
        return;
      modal.close();
      state = initialState();
      readError = false;
      audio.ambient(state.settings);
      await audio.setMelody(null).catch(() => {});
      try {
        clearLegacy();
      } catch {
        /* Storage unavailable */
      }
      return go('timer');
    case 'forget':
      await audio.setMelody(null);
      state.settings.soundType = 'classic';
      persist();
      return forms.preferences(state.settings, false);
    case 'notify':
      await Notification.requestPermission();
      return forms.preferences(state.settings, audio.hasMelody());
    case 'test-sound':
      audio.beep({ ...state.settings, sound: true });
      return speak(t('Проверка звука', 'Sound check'), state.settings);
    case 'create':
      return editor();
    case 'library':
      return go('scenarios');
    case 'runner':
      return go('scenarios', null, true);
  }
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.closest('#studio-host')) return;
  const fields = Object.fromEntries(new FormData(form));
  const { name, id, index } = fields;
  const type = form.id === 'quickTask' ? 'task' : form.dataset.form;
  if (name !== undefined && !name.trim()) {
    const input = form.elements.namedItem('name');
    input.value = '';
    input.reportValidity();
    return;
  }
  const seconds = +fields.minutes * 60 + +fields.seconds;
  try {
    switch (type) {
      case 'task': {
        const task = state.tasks.find((t) => t.id === id);
        const info = { name: name.trim(), category: fields.category?.trim() || '' };
        if (task) Object.assign(task, info);
        else {
          state.selectedTask = uid();
          state.tasks.unshift({ ...info, id: state.selectedTask, done: false });
        }
        if (form.id === 'quickTask') form.reset();
        break;
      }
      case 'goal':
        Object.assign(state.settings, {
          goalType: fields.goalType,
          minutes: +fields.minutes,
          sessions: +fields.sessions
        });
        break;
      case 'multi': {
        const key = 'multi-' + uid();
        state.timers[key] = makeTimer('multi', forms.readTimer('multi', fields), key);
        break;
      }
      case 'timer':
        if (!replaceTimer(makeTimer(state.mode, forms.readTimer(state.mode, fields)))) return;
        break;
      case 'presets': {
        if (!inRange(seconds, 1, 86400)) throw new Error();
        const item = { name: name.trim(), seconds };
        if (+index < 0) state.presets.push(item);
        else state.presets[index] = item;
        persist();
        return forms.presetForm(state.presets);
      }
      case 'routine': {
        const item = readRoutine(fields);
        if (+index < 0) state.scenarios.unshift(item);
        else state.scenarios[index] = item;
        break;
      }
      default:
        return;
    }
  } catch {
    $('.error').textContent =
      type === 'routine'
        ? t('Проверьте названия, время и границы блока', 'Check names, durations and repeat range')
        : t('Укажите время от 1 секунды до 24 часов', 'Choose a duration between 1 second and 24 hours');
    return;
  }
  modal.close();
  commit();
});

document.addEventListener('input', ({ target }) => {
  if (target.closest('#studio-host')) return;
  if (['volume', 'ambientVolume', 'accent'].includes(target.id)) {
    state.settings[target.id] = target.type === 'color' ? target.value : +target.value;
    if (target.id === 'ambientVolume') audio.ambient(state.settings);
    if (target.id === 'accent') applyTheme(state.settings);
    persist();
  }
});

document.addEventListener('change', async ({ target }) => {
  if (target.closest('#studio-host')) return;
  const { id, value } = target;
  if (id === 'importFile' && target.files[0]) {
    try {
      const next = parseBackup(JSON.parse(await target.files[0].text()));
      if (!confirm(t('Заменить текущие данные копией?', 'Replace current data with this backup?'))) return;
      state = next;
      readError = false;
      modal.close();
      catchUp(Date.now(), true);
      audio.ambient(state.settings);
      go('timer');
      toast(t('Данные восстановлены', 'Data restored'));
    } catch {
      alert(t('Некорректная резервная копия', 'Invalid backup'));
    } finally {
      target.value = '';
    }
  }
  if (id === 'melody' && target.files[0]) {
    try {
      await audio.setMelody(target.files[0]);
      state.settings.soundType = 'custom';
      persist();
      forms.preferences(state.settings, true);
    } catch {
      $('#settingsMessage').textContent = t('Не удалось загрузить мелодию', 'Cannot load melody');
    }
  }
  if (['lang', 'sound', 'soundType', 'voice', 'wakeLock', 'ambient'].includes(id)) {
    state.settings[id] = target.type === 'checkbox' ? target.checked : value;
    if (id === 'ambient') audio.ambient(state.settings);
    commit();
    if (id === 'lang') forms.preferences(state.settings, audio.hasMelody());
  }
});

document.addEventListener('keydown', (event) => {
  if (
    modal.open ||
    event.target.closest?.('#studio-host') ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
  )
    return;
  if (event.target.role === 'tab' && ['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const tabs = $$('.modes button');
    const next = tabs.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1);
    tabs[
      event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (next + tabs.length) % tabs.length
    ].click();
    return;
  }
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === 't') return $('#header [data-action=theme]').click();
  if (key === 'escape') document.body.classList.remove('focus-mode');
  if (!$('.scene')) return;
  if (event.code === 'Space' && !event.target.matches('button:focus-visible:not([role=tab])')) {
    event.preventDefault();
    control('toggle');
  }
  if (key === 'r') control('reset');
  if (key === 'l') control('lap');
  if (key === 'f') toggleFocus();
  if (/^[1-4]$/.test(key)) setPreset(quickTimes[+key - 1]);
});

window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => {
  tick();
  keepAwake(running().length > 0 && state.settings.wakeLock);
});
document.addEventListener(
  'pointerdown',
  () => {
    audio.unlock();
    audio.ambient(state.settings);
  },
  { once: true }
);
modal.addEventListener('click', (event) => {
  if (event.target === modal) modal.close();
});
catchUp(Date.now(), true);
route();
// Check absolute deadlines even when background tabs stop painting frames.
setInterval(() => {
  if (running().length || today !== dayKey(Date.now())) tick();
  else if ($('#ending') && Date.now() % 1000 < 250) draw(Date.now());
}, 250);
audio.setMelody().catch(() => {});
registerWorker().catch(() => toast(t('Офлайн-кэш недоступен', 'Offline cache unavailable')));
