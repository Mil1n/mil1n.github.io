import { dayKey, shiftDay } from './time.js';

export const isFocus = (item) =>
  ['countdown', 'multi', 'pomodoro'].includes(item.mode) && !['short', 'long'].includes(item.kind);
const isSession = (item) => item.mode !== 'pomodoro' || isFocus(item);

export function buildStats(history, now = new Date()) {
  const today = dayKey(now);
  const start = dayKey(shiftDay(now, -6));
  const stats = {
    allSessions: 0,
    todaySessions: 0,
    todayFocus: 0,
    todayTraining: 0,
    weekSessions: 0,
    weekFocus: 0,
    byMode: {}
  };
  for (const item of history) {
    if (!isSession(item)) continue;
    const duration = item.duration || 0;
    stats.allSessions++;
    stats.byMode[item.mode] = (stats.byMode[item.mode] || 0) + duration;
    if (item.day === today) {
      stats.todaySessions++;
      if (isFocus(item)) stats.todayFocus += duration;
      if (item.mode === 'interval') stats.todayTraining += duration;
    }
    if (item.day >= start && item.day <= today) {
      stats.weekSessions++;
      if (isFocus(item)) stats.weekFocus += duration;
    }
  }
  return stats;
}

export function records(history, now = new Date()) {
  const days = new Map();
  let longest = 0;
  for (const item of history) {
    if (!isSession(item)) continue;
    longest = Math.max(longest, item.duration);
    days.set(item.day, (days.get(item.day) || 0) + item.duration);
  }
  let best = 0,
    streak = 0,
    previous;
  for (const key of [...days.keys()].sort()) {
    const date = new Date(key + 'T12:00');
    streak = dayKey(shiftDay(date, -1)) === previous ? streak + 1 : 1;
    best = Math.max(best, streak);
    previous = key;
  }
  if (previous !== dayKey(now) && previous !== dayKey(shiftDay(now, -1))) streak = 0;
  return { days, longest, best, streak };
}

export function analytics(history, period, now = new Date()) {
  const months = period === 'year';
  const size = months ? 12 : period === 'month' ? 30 : 7;
  const buckets = new Map();
  for (let i = size - 1; i >= 0; i--) {
    const date = months ? new Date(now.getFullYear(), now.getMonth() - i, 1) : shiftDay(now, -i);
    const key = dayKey(date).slice(0, months ? 7 : 10);
    buckets.set(key, { date, seconds: 0, focus: 0, count: 0 });
  }
  let seconds = 0,
    count = 0,
    focus = 0;
  const tasks = new Map(),
    categories = new Map();
  for (const item of history) {
    const bucket = buckets.get(item.day.slice(0, months ? 7 : 10));
    if (!bucket || !isSession(item) || item.day > dayKey(now)) continue;
    const duration = item.duration;
    seconds += duration;
    count++;
    bucket.count++;
    bucket.seconds += duration;
    if (isFocus(item)) {
      bucket.focus += duration;
      focus += duration;
    }
    if (item.task) {
      const { name, category } = item.task;
      tasks.set(name, (tasks.get(name) || 0) + duration);
      if (category) categories.set(category, (categories.get(category) || 0) + duration);
    }
  }
  return {
    buckets: [...buckets.values()],
    seconds,
    count,
    focus,
    average: count ? seconds / count : 0,
    tasks,
    categories
  };
}

// Export a selected day or the full session history without exposing unrelated settings.
export function historyCsv(history, day = '') {
  function cell(value) {
    let text = String(value ?? '');
    if (typeof value === 'string' && (/^\s*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  return ['day,completed_at,mode,phase,duration_seconds,name,task,category', ...history.filter(h => !day || h.day === day).map(h =>
    [h.day, new Date(h.at).toISOString(), h.mode, h.kind, h.duration, h.name, h.task?.name, h.task?.category].map(cell).join(',')
  )].join('\r\n');
}
