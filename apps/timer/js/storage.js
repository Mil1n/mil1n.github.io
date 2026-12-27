import { makeTimer, defaults, reset } from './timer.js';
import { dayKey, getModeFromHash } from './time.js';
import { isColor, inRange, isName, parseScenario } from './scenarios.js';
import { themes } from './themes.js';

const key = 'ultimateTimer.v3';
const legacy = ['ultimateTimerSettings', 'ultimateTimerRuntime'];
export const defaultSettings = {
  lang: 'ru',
  theme: 'dark',
  accent: '',
  sound: true,
  soundType: 'classic',
  voice: false,
  wakeLock: false,
  volume: 0.25,
  ambient: 'off',
  ambientVolume: 0.35,
  goalType: 'minutes',
  minutes: 120,
  sessions: 8
};
export const uid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2);

export function initialState() {
  const timers = {};
  for (const mode of Object.keys(defaults)) timers[mode] = makeTimer(mode);
  return {
    mode: 'countdown',
    settings: { ...defaultSettings },
    timers,
    tasks: [],
    selectedTask: '',
    scenarios: [],
    presets: [],
    history: []
  };
}

function check(valid) {
  if (!valid) throw new Error('Invalid data');
}

function settingsFrom(s) {
  const result = {};
  for (const k of Object.keys(defaultSettings)) {
    check(typeof s[k] === typeof defaultSettings[k]);
    result[k] = s[k];
  }
  check(Object.hasOwn(themes, s.theme) && (!s.accent || isColor(s.accent)) && ['ru', 'en'].includes(s.lang));
  check(
    ['off', 'rain', 'fire', 'ocean', 'white'].includes(s.ambient) &&
      ['classic', 'soft', 'alert', 'custom'].includes(s.soundType)
  );
  check(
    ['minutes', 'sessions'].includes(s.goalType) && inRange(s.minutes, 1, 1440) && inRange(s.sessions, 1, 999)
  );
  check([s.volume, s.ambientVolume].every((v) => v >= 0 && v <= 1));
  return result;
}

function taskFrom(task) {
  check(isName(task.name, 100) && typeof task.category === 'string' && task.category.length <= 40);
  return { name: task.name, category: task.category };
}

function restoreTimer(id, saved) {
  const multi = saved.mode === 'multi';
  check(multi ? /^multi-[\w-]{1,60}$/.test(id) : id === saved.mode);
  if (multi) check(isName(saved.config.name));
  const config = saved.mode === 'scenario' ? parseScenario(saved.config) : {};
  const fields = multi ? ['seconds', 'name'] : Object.keys(defaults[saved.mode] || {});
  for (const field of fields) config[field] = saved.config[field];
  const timer = makeTimer(saved.mode, config, id);
  check(inRange(saved.index, 0, timer.phases.length - 1));
  check(['idle', 'paused', 'running', 'done'].includes(saved.status));
  check(
    Array.isArray(saved.laps) &&
      [saved.value, saved.total, saved.work, ...saved.laps].every(
        (n) => Number.isFinite(n) && n >= 0 && n < 1e10
      )
  );
  if (saved.mode !== 'stopwatch') check(saved.total > 0 && saved.value <= saved.total);
  check(inRange(saved.anchor, 0, 8640000000000000));
  const { value, total, work, anchor, index, status, laps, task } = saved;
  return Object.assign(timer, {
    value,
    total,
    work,
    anchor,
    index,
    status,
    laps,
    task: task && taskFrom(task)
  });
}

// Old versions kept one running timer and a Russian date string. Preserve the local day when available.
function migrate({ settings: old, runtime: r }) {
  const state = initialState();
  const { timers, settings } = state;
  state.mode = getModeFromHash('#' + old.mode);
  for (const field of ['theme', 'sound', 'soundType', 'voice', 'wakeLock', 'volume']) {
    settings[field] = old[field] ?? settings[field];
  }
  const seconds = Math.max(1, (old.minutes ?? 25) * 60 + (old.seconds || 0));
  timers.countdown = makeTimer('countdown', { seconds });
  timers.pomodoro = makeTimer('pomodoro', {
    focusSeconds: seconds,
    shortBreakMinutes: old.shortBreakMinutes ?? 5,
    longBreakMinutes: old.longBreakMinutes ?? 15,
    sessionsBeforeLongBreak: old.sessionsBeforeLongBreak ?? 4,
    auto: !!old.autoStartPomodoro
  });
  timers.interval = makeTimer('interval', {
    warmup: old.warmupSeconds ?? 0,
    work: old.workSeconds ?? 40,
    rest: old.restSeconds ?? 20,
    cooldown: old.cooldownSeconds ?? 0,
    rounds: old.rounds ?? 8,
    auto: old.autoStartInterval ?? true
  });
  state.presets = old.customPresets || [];
  state.history = (old.history || []).map((h) => {
    const match = String(h.at).match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s+(\d\d?):(\d\d):(\d\d)/);
    const at = match
      ? new Date(match[3], match[2] - 1, match[1], match[4], match[5], match[6]).getTime()
      : new Date(h.day + 'T12:00').getTime();
    return {
      name: h.label || '',
      mode: h.mode,
      at,
      day: dayKey(at),
      duration: h.duration || 0,
      kind: /перерыв/i.test(h.label) ? 'short' : h.mode
    };
  });
  if (r && Object.hasOwn(timers, r.mode)) {
    const t = timers[r.mode];
    const part = r.mode === 'interval' ? r.intervalState : r.pomodoroState;
    if (part && ['pomodoro', 'interval'].includes(t.mode)) {
      t.index = Math.max(
        0,
        t.phases.findIndex(
          (p) => p.kind === part.phase && (!p.round || p.round === (part.round ?? part.session))
        )
      );
    }
    t.total = t.phases[t.index].seconds;
    t.work = t.phases.slice(0, t.index).reduce((s, p) => s + (p.kind === 'work' ? p.seconds : 0), 0);
    t.value = Math.max(
      0,
      t.mode === 'interval'
        ? r.intervalState.phaseRemaining
        : t.mode === 'stopwatch'
          ? r.elapsed
          : r.remaining
    );
    t.anchor = r.savedAt || Date.now();
    t.laps = (r.laps || []).slice().reverse();
    t.status = r.running ? 'running' : t.value === t.total ? 'idle' : 'paused';
    if (t.mode !== 'stopwatch' && !t.value && !r.running) reset(t);
  }
  return state;
}

export function parseBackup(data) {
  check(data && data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings));
  if (data.version !== 3) {
    check((data.version === 2 || data.version == null) && Object.hasOwn(defaults, data.settings.mode));
    data = migrate(data);
  }
  const state = initialState();
  state.mode = getModeFromHash('#' + data.mode);
  state.settings = settingsFrom(data.settings);
  for (const [id, timer] of Object.entries(data.timers)) state.timers[id] = restoreTimer(id, timer);
  state.tasks = data.tasks.map((task) => {
    check(typeof task.id === 'string' && /^[\w-]{1,60}$/.test(task.id) && typeof task.done === 'boolean');
    return { ...taskFrom(task), id: task.id, done: task.done };
  });
  state.selectedTask = state.tasks.find((t) => !t.done && t.id === data.selectedTask)?.id || '';
  state.scenarios = data.scenarios.map(parseScenario);
  state.presets = data.presets.map(({ name, seconds }) => {
    check(isName(name) && inRange(seconds, 1, 86400));
    return { name, seconds };
  });
  state.history = data.history.map(({ name, mode, task, duration, at, day, kind }) => {
    check(typeof name === 'string' && typeof kind === 'string' && Number.isFinite(duration) && duration >= 0);
    check(
      inRange(at, 0, 8640000000000000) &&
        /^\d{4}-\d\d-\d\d$/.test(day) &&
        [...Object.keys(defaults), 'multi', 'scenario'].includes(mode)
    );
    return { name, mode, duration, at, day, kind, task: task && taskFrom(task) };
  });
  return state;
}

export function serialize(state) {
  const timers = {};
  for (const [id, { phases, ...timer }] of Object.entries(state.timers)) timers[id] = timer;
  return JSON.stringify({ ...state, version: 3, timers });
}

export function load() {
  const saved = localStorage.getItem(key);
  if (saved) return parseBackup(JSON.parse(saved));
  const [settings, runtime] = legacy.map((name) => JSON.parse(localStorage.getItem(name)));
  return settings ? parseBackup({ settings, runtime }) : initialState();
}

export function save(state) {
  localStorage.setItem(key, serialize(state));
}

export function clearLegacy() {
  legacy.forEach((name) => localStorage.removeItem(name));
}

export function download(state) {
  const blob = new Blob([serialize(state)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'ultimate-timer-' + dayKey(Date.now()) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
