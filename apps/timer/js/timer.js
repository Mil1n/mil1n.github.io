import { pomodoroPlan } from './pomodoro.js';
import { intervalPlan } from './intervals.js';
import { inRange, parseScenario, scenarioPlan } from './scenarios.js';
import { dayKey } from './time.js';

export const defaults = {
  countdown: { seconds: 1500 },
  stopwatch: {},
  pomodoro: {
    focusSeconds: 1500,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    auto: false
  },
  interval: { warmup: 0, work: 40, rest: 20, cooldown: 0, rounds: 8, auto: true }
};

export function makeTimer(mode, config = defaults[mode], id = mode) {
  let phases;
  switch (mode) {
    case 'countdown':
    case 'multi':
      if (inRange(config.seconds, 1, 86400)) phases = [{ kind: mode, seconds: config.seconds }];
      break;
    case 'stopwatch':
      phases = [{ kind: mode, seconds: 0 }];
      break;
    case 'pomodoro':
      if (
        inRange(config.focusSeconds, 1, 86400) &&
        inRange(config.shortBreakMinutes, 1, 120) &&
        inRange(config.longBreakMinutes, 1, 240) &&
        inRange(config.sessionsBeforeLongBreak, 1, 12) &&
        typeof config.auto === 'boolean'
      )
        phases = pomodoroPlan(config);
      break;
    case 'interval':
      if (
        inRange(config.rounds, 1, 99) &&
        inRange(config.work, 1, 3600) &&
        [config.warmup, config.rest, config.cooldown].every((n) => inRange(n, 0, 3600)) &&
        typeof config.auto === 'boolean'
      )
        phases = intervalPlan(config);
      break;
    case 'scenario':
      config = parseScenario(config);
      phases = scenarioPlan(config);
      break;
  }
  if (!phases) throw new Error('Invalid timer');
  const timer = { mode, config: { ...config }, id, phases };
  reset(timer);
  return timer;
}

export function phase(timer) {
  return timer.phases[timer.index];
}

function selectPhase(timer, index) {
  timer.index = index;
  timer.total = phase(timer).seconds;
  timer.value = timer.total;
}

export function reset(timer) {
  Object.assign(timer, { status: 'idle', anchor: 0, laps: [], work: 0, task: null });
  selectPhase(timer, 0);
}

export function current(timer, now) {
  if (timer.status !== 'running') return timer.value;
  const delta = Math.max(0, now - timer.anchor) / 1000;
  return timer.mode === 'stopwatch' ? timer.value + delta : Math.max(0, timer.value - delta);
}

const snapshotTask = (task) => (task ? { name: task.name, category: task.category } : null);

export function start(timer, now, task) {
  if (timer.status === 'running') return;
  if (timer.status === 'done') reset(timer);
  if (timer.status === 'idle' || !timer.task) {
    timer.task = snapshotTask(task);
  }
  timer.anchor = now;
  timer.status = 'running';
}

export function pause(timer, now) {
  if (timer.status !== 'running') return;
  timer.value = current(timer, now);
  timer.status = 'paused';
}

export function addTime(timer, seconds) {
  if (timer.mode === 'stopwatch' || timer.status === 'done') return;
  timer.value += seconds;
  timer.total += seconds;
  if (timer.status === 'idle') timer.status = 'paused';
}

function entry(timer, at, duration) {
  const { mode, config, task } = timer;
  return { mode, name: config.name || '', task, duration, at, day: dayKey(at), kind: phase(timer).kind };
}

export function finishStopwatch(timer, now) {
  if (timer.mode !== 'stopwatch' || !['running', 'paused'].includes(timer.status)) return;
  pause(timer, now);
  timer.status = 'done';
  return entry(timer, now, timer.value);
}

// Move between absolute deadlines, including time spent suspended or reloading.
// Only the latest event needs to make sound when several phases have elapsed.
export function advance(timer, now, nextTask = timer.task) {
  const events = [];
  if (timer.mode === 'stopwatch') return events;
  while (timer.status === 'running') {
    const at = timer.anchor + Math.round(timer.value * 1000);
    if (at > now) break;
    const finished = phase(timer);
    const pomodoro = timer.mode === 'pomodoro';
    const last = timer.index === timer.phases.length - 1;
    const done = last && !pomodoro;
    const event = { at, finished, done };
    if (timer.mode === 'scenario' || finished.kind === 'work') timer.work += timer.total;
    if (done || finished.kind === 'focus') {
      event.entry = entry(timer, at, timer.work || timer.total);
    }
    events.push(event);
    timer.anchor = at;
    if (done) {
      timer.value = 0;
      timer.status = 'done';
    } else {
      selectPhase(timer, last ? 0 : timer.index + 1);
      // A long absence should not produce days of fictitious Pomodoro sessions.
      if (timer.config.auto === false || (pomodoro && events.length >= timer.phases.length)) {
        timer.status = 'paused';
      }
      if (pomodoro) {
        timer.task =
          timer.status === 'running' && phase(timer).kind === 'focus' ? snapshotTask(nextTask) : null;
      }
    }
  }
  return events;
}
