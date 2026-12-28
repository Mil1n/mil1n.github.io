import { current, phase } from './timer.js';
import { splitTime } from './stopwatch.js';
import { formatTime } from './time.js';
import { buildStats, records } from './statistics.js';
import { $, $$, t, title, icon, button, options, clock, esc } from './ui.js';

const modes = ['countdown', 'stopwatch', 'pomodoro', 'interval', 'multi'];
const modeIcons = ['clock', 'timer', 'pomodoro', 'interval', 'multi'];
export const quickTimes = [300, 900, 1500, 3000];

export function header(page, settings) {
  const links = ['countdown', 'scenarios', 'stats', 'history', 'studio'];
  return `<div class="wrap header-inner">
    <button class="logo" data-action="home">${icon('brand', 34)}<span>Ultimate <b>Timer</b></span></button>
    <nav aria-label="${t('Разделы', 'Navigation')}">${links
      .map((key, i) => {
        const route = i === 0 ? 'timer' : key;
        return `<button data-action="navigate" data-page="${route}"
        ${route === page ? 'aria-current="page"' : ''}>${icon(i ? key : 'clock', 19)}${title(key)}${i === 0 ? '<i id="activeDot" hidden></i>' : ''}</button>`;
      })
      .join('')}</nav>
    <div class="row top-buttons">
      ${button('theme', settings.theme === 'light' ? 'sun' : 'moon', t('Сменить тему', 'Switch theme'))}
      ${button('settings', 'settings', title('settings'))}
    </div>
  </div>`;
}

function tabs(mode, timers) {
  return `<div class="modes" role="tablist" aria-label="${t('Режим', 'Mode')}">
    ${modes
      .map(
        (
          key,
          i
        ) => `<button role="tab" data-action="mode" data-mode="${key}" tabindex="${key === mode ? 0 : -1}"
      aria-selected="${key === mode}">${icon(modeIcons[i], 18)}${title(key)}
      ${Object.values(timers).some((t) => t.mode === key && t.status === 'running') ? '<i></i>' : ''}</button>`
      )
      .join('')}
  </div>`;
}

function goalPanel(state) {
  const stats = buildStats(state.history);
  const { streak } = records(state.history);
  const { minutes, sessions, goalType } = state.settings;
  const timed = goalType === 'minutes';
  const progress = timed ? Math.floor(stats.todayFocus / 60) : stats.todaySessions;
  const goal = timed ? minutes : sessions;
  const percent = Math.min(100, Math.floor((100 * progress) / goal));
  return `<section class="panel goals">
    <div class="row"><h2>${icon('goal', 22)}${title('goal')}</h2>${button('goal', 'edit', t('Изменить цель', 'Edit goal'))}</div>
    <div class="goal-main"><div class="goal-ring" style="--pct:${percent}%"><b>${percent}%</b></div>
      <div><div class="goal-value">${progress} <span>/ ${goal} ${timed ? title('min') : ''}</span></div>
      <div class="muted">${timed ? t('Время фокуса', 'Focus time') : title('sessions')}</div></div>
    </div>
    <div class="goal-footer">
      <div>${icon('flame')}${t('Серия дней', 'Day streak')} <strong>${streak}</strong></div>
      <div>${icon('check')}${title('sessions')} <strong>${stats.todaySessions}</strong></div>
    </div>
  </section>`;
}

function taskPanel({ tasks, selectedTask }) {
  return `<section class="panel tasks">
    <div class="row"><h2>${icon('tasks', 22)}${title('tasks')} <small>${tasks.filter((x) => !x.done).length}</small></h2>
      ${button('new-task', 'plus', t('Добавить задачу', 'Add task'), 'icon tint')}</div>
    ${
      tasks.length
        ? `<div class="task-list">${tasks
            .map(
              (
                task
              ) => `<div class="task ${task.id === selectedTask ? 'selected' : ''} ${task.done ? 'completed' : ''}" data-id="${task.id}">
      <input type="checkbox" aria-label="${esc(task.name)}" data-action="complete-task" ${task.done ? 'checked' : ''}>
      <button class="task-content" data-action="select-task" ${task.done ? 'disabled' : ''} title="${t('Выбрать для фокуса', 'Select to focus')}">
        <b>${esc(task.name)}</b><small>${esc(task.category)}</small></button>
      ${task.id === selectedTask ? icon('goal', 16) : ''}${button('edit-task', 'edit', title('edit'))}</div>`
            )
            .join('')}</div>`
        : `<div class="empty-tasks">
      <svg viewBox="0 0 108 88" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="53" cy="45" r="37" fill="currentColor" opacity=".055"/>
          <path d="M17 25h8m-4-4v8m62 28h10m-5-5v10M79 12h6m-3-3v6" stroke-width="2"/>
          <g transform="rotate(10 54 44)" stroke-width="2.4">
            <rect x="33" y="20" width="42" height="52" rx="7" fill="var(--panel)"/>
            <rect x="45" y="15" width="18" height="10" rx="4" fill="var(--panel)"/>
            <path d="m41 37 3 3 5-6m-8 17 3 3 5-6M55 38h11M55 52h11"/>
          </g>
          <circle cx="19" cy="60" r="2"/><circle cx="92" cy="32" r="2"/>
        </g>
      </svg>
      <b>${t('Пока нет задач', 'No tasks yet')}</b>
      <span>${t('Добавьте задачу, чтобы отследить время работы над ней', 'Add a task to track the time you spend on it')}</span>
    </div>`
    }
    <form class="add-task" id="quickTask">${icon('plus', 18)}<input name="name" required maxlength="100" aria-label="${title('tasks')}" placeholder="${t('Новая задача…', 'New task…')}">
      <button title="${title('add')}" aria-label="${title('add')}">↵</button></form>
  </section>`;
}

function presets(timer, state) {
  const active = ['running', 'paused'].includes(timer.status);
  if (timer.mode === 'stopwatch')
    return `<div class="presets">
    ${button('finish', 'check', t('Завершить и записать', 'Finish and log'), 'chip', active ? '' : 'disabled', true)}
    </div>`;
  if (active)
    return `<div class="presets">${[30, 60, 300]
      .map(
        (n) => `<button class="chip" data-action="add-time" data-sec="${n}">
    +${n === 30 ? t('30 сек', '30 sec') : n / 60 + ' ' + title('min')}</button>`
      )
      .join('')}</div>`;
  if (timer.mode === 'scenario') return `<div class="presets">${esc(timer.config.name)}</div>`;
  if (timer.mode === 'interval')
    return `<div class="presets">${t('Раундов', 'Rounds')} · ${timer.config.rounds} &nbsp; / &nbsp; ${formatTime(timer.config.work)} + ${formatTime(timer.config.rest)}</div>`;
  return `<div class="presets">${quickTimes
    .map(
      (n) => `<button class="chip" data-action="preset" data-sec="${n}"
    aria-pressed="${timer.total === n}">${n / 60} ${title('min')}</button>`
    )
    .join('')}
    ${button('presets', 'plus', t('Свои пресеты', 'Custom presets'), 'chip icon')}
    </div>`;
}

export function playButton(timer, cls = 'primary play') {
  const playing = timer.status === 'running';
  const label = playing ? t('Пауза', 'Pause') : title(timer.status === 'paused' ? 'resume' : 'start');
  return button('toggle', playing ? 'pause' : 'play', label, cls, '', true);
}

function hero(state, timer, isScenario) {
  const { mode, status } = timer;
  const step = phase(timer);
  const watch = mode === 'stopwatch';
  const idleLabel = watch && status === 'idle' ? title(mode) : title(status);
  const label =
    status === 'done'
      ? title('done')
      : step.name
        ? esc(step.name)
        : mode === 'interval' || mode === 'pomodoro'
          ? title(step.kind)
          : idleLabel;
  const count = mode === 'scenario' ? timer.index + 1 : step.round;
  const total =
    mode === 'scenario' ? timer.phases.length : timer.config.rounds || timer.config.sessionsBeforeLongBreak;
  return `<div class="scene" data-status="${status}" style="${step.color ? '--ring:' + step.color : ''}">
    ${isScenario ? button('library', 'back', title('scenarios'), 'chip back', '', true) : tabs(mode, state.timers)}
    <div class="dial">
      <svg viewBox="0 0 360 360" aria-hidden="true">
        <circle class="track" r="168" cx="180" cy="180"/>
        <circle id="progress" pathLength="100" r="168" cx="180" cy="180" transform="rotate(-90 180 180)"/>
        <circle id="knob" r="6.5" cx="180" cy="12"/>
      </svg>
      <div class="ticks"></div>
      <div class="readout">
        <div class="eyebrow">${label}${count ? ` · ${count}/${total}` : ''}</div>
        <button id="display" data-action="modeSettings" ${isScenario || watch ? 'disabled' : ''} title="${title(mode)}">00:00</button>
        <div class="ending">${icon(watch ? 'flag' : 'bell', 16)}<span id="ending"></span></div>
      </div>
    </div>
    ${presets(timer, state)}
    <div class="controls">
      ${button('reset', 'reset', title('reset'), 'round')}
      ${playButton(timer)}
      ${
        watch
          ? button('lap', 'flag', title('lap'), 'round', status === 'running' ? '' : 'disabled')
          : isScenario
            ? button('library', 'scenarios', title('scenarios'), 'round')
            : button('modeSettings', 'sliders', title('modeSettings'), 'round')
      }
    </div>
  </div>`;
}

function audioBar({ settings }, floating) {
  return `<div class="audio-bar">
    <label class="sound-select">${icon('audio', 22)}
      <span>${settings.ambient === 'off' ? title('ambient') : title(settings.ambient)}</span>${icon('down', 15)}
      <select id="ambient" aria-label="${title('ambient')}">${options(['off', 'rain', 'ocean', 'fire', 'white'], settings.ambient)}</select>
    </label>
    <label class="volume">${icon('volume', 18)}<input aria-label="${t('Громкость фона', 'Background volume')}" id="ambientVolume" type="range" min="0" max="1" step=".01" value="${settings.ambientVolume}"></label>
    <div class="tools">${floating ? button('pip', 'pip', title('pip')) : ''}${button('focusBtn', 'expand', title('focusBtn'))}</div>
  </div>`;
}

function multi(state) {
  const timers = Object.values(state.timers).filter((x) => x.mode === 'multi');
  return `<div class="multi">${tabs('multi', state.timers)}
    <div class="row"><h2>${t('Мои таймеры', 'My timers')}</h2>${button('new-timer', 'plus', title('add'), 'primary', '', true)}</div>
    ${!timers.length ? `<div class="empty">${icon('multi', 44)}<p>${t('Создайте несколько независимых таймеров', 'Add timers to run side by side')}</p></div>` : ''}
    <div class="multi-list">${timers
      .map(
        (tm) => `<article class="subcard" data-id="${tm.id}">
      <div class="row"><h3>${esc(tm.config.name)}</h3>${button('delete-timer', 'trash', title('delete'))}</div>
      <strong data-time="${tm.id}" role="timer"></strong>
      <div class="row">${playButton(tm, 'primary')}${button('reset', 'reset', title('reset'))}
      ${button('add-time', '', '+1 ' + title('min'), 'chip', 'data-sec="60" ' + (tm.status === 'done' ? 'disabled' : ''), true)}</div>
    </article>`
      )
      .join('')}</div>
  </div>`;
}

function laps(timer) {
  if (!timer.laps.length) return '';
  return `<section class="panel below"><h2>${title('laps')}</h2>${timer.laps
    .map(
      (time, i) =>
        `<div class="list-row"><span>${title('lap')} ${i + 1}</span><b>+${splitTime(time - (timer.laps[i - 1] || 0))}</b>${splitTime(time)}</div>`
    )
    .reverse()
    .join('')}</section>`;
}

function program(timer) {
  return `<section class="panel program"><h2>${icon('scenarios')}${esc(timer.config.name)}</h2>
    <div class="track-list">${timer.phases
      .map(
        (step, i) => `<div class="list-row ${i === timer.index ? 'selected' : ''}">
    <i style="background:${step.color}"></i><span>${esc(step.name)}</span><b>${formatTime(step.seconds)}</b></div>`
      )
      .join('')}</div></section>`;
}

export function dashboard(state, isScenario, floating) {
  const timer = state.timers[isScenario ? 'scenario' : state.mode];
  const many = !timer;
  return `<div class="dashboard"><div class="primary-column">
    <section class="panel player">${many ? multi(state) : hero(state, timer, isScenario) + audioBar(state, floating)}</section>
    ${timer?.mode === 'stopwatch' ? laps(timer) : ''}
    </div><aside>${isScenario ? program(timer) : goalPanel(state) + taskPanel(state)}</aside></div>
    <div class="under">${button('shortcuts', 'keyboard', title('shortcuts'), 'text-btn', '', true)}</div>`;
}

export function drawTime(timer, now) {
  const value = current(timer, now);
  const watch = timer.mode === 'stopwatch';
  const text = watch ? splitTime(value) : formatTime(value);
  const display = $('#display');
  if (display && display.textContent !== text) {
    display.textContent = text;
    display.classList.toggle('long', text.length > 5);
  }
  if (!display) return;
  const ratio = watch ? (value % 60) / 60 : value / timer.total;
  $('#progress').style.strokeDasharray = `${ratio * 100} 100`;
  $('#knob').setAttribute('transform', `rotate(${ratio * 360} 180 180)`);
  const ending = watch
    ? title('laps') + ' · ' + timer.laps.length
    : timer.status === 'done'
      ? title('done')
      : t('Финиш в ', 'Ends at ') + clock(now + value * 1000);
  if ($('#ending').textContent !== ending) $('#ending').textContent = ending;
}

export function drawMulti(state, now) {
  for (const node of $$('[data-time]')) {
    node.textContent = formatTime(current(state.timers[node.dataset.time], now));
  }
}
