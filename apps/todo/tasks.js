import { normalizeStudio } from './studio-state.js';
import { asDate, dayKey, shiftDay, shiftMonth, validDay } from './planner.js';

export const FILTERS = Object.freeze({ all: 'all', active: 'active', completed: 'completed' });
export const SORTS = Object.freeze({
  manual: 'manual', newest: 'newest', oldest: 'oldest', priority: 'priority', deadline: 'deadline',
});
export const PRIORITIES = Object.freeze({ low: 1, medium: 2, high: 3 });
export const DEFAULT_CATEGORIES = ['Личное', 'Работа', 'Учёба', 'Дом', 'Покупки'];
export const REPEATS = ['none', 'daily', 'weekly', 'monthly'];

export function getNextDeadline(deadline, repeat, preferredDay) {
  const base = deadline || dayKey();
  if (repeat === 'daily') return shiftDay(base, 1);
  if (repeat === 'weekly') return shiftDay(base, 7);
  if (repeat === 'monthly') return shiftMonth(base, 1, preferredDay);
  return deadline || '';
}

export function createTask({
  title, category = DEFAULT_CATEGORIES[0], priority = 'medium',
  deadline = '', time = '', repeat = 'none', id = crypto.randomUUID(),
  createdAt = new Date().toISOString(), order = Date.now(),
  notes = '', subtasks = [], pinned = false, planned = '',
  monthDay = deadline ? asDate(deadline).getDate() : 0,
  nextId = '', completed = false, completedAt = '',
}) {
  return {
    id, title: title.trim(), category, priority, deadline, time, repeat, order,
    createdAt, completed, completedAt, pinned, planned, notes, subtasks, monthDay, nextId,
  };
}

export function addTask(tasks, input) {
  const minOrder = tasks.reduce((min, task) => Math.min(min, Number(task.order) || 0), 0);
  return [createTask({ ...input, order: minOrder - 1 }), ...tasks];
}

export function deleteTask(tasks, id) {
  return deleteManyTasks(tasks, [id]);
}

// Both bulk and single completion use the same transition. Link the next
// occurrence so reopening and ticking the original cannot duplicate it.
export function completeMany(tasks, ids, now = new Date()) {
  const selected = new Set(ids);
  const existing = new Set(tasks.map(task => task.id));
  const occurrences = [];
  const updated = tasks.map(task => {
    if (!selected.has(task.id) || task.completed) return task;
    const result = { ...task, completed: true, completedAt: now.toISOString() };
    if (task.repeat && task.repeat !== 'none' && !existing.has(task.nextId)) {
      const base = task.deadline || dayKey(now);
      const monthDay = task.monthDay || asDate(base).getDate();
      const next = createTask({
        title: task.title, category: task.category, priority: task.priority,
        repeat: task.repeat, time: task.time, notes: task.notes, pinned: task.pinned,
        subtasks: (task.subtasks || []).map(step => ({ ...step, completed: false })),
        deadline: getNextDeadline(base, task.repeat, monthDay), monthDay,
        order: (Number(task.order) || 0) - 0.5, createdAt: now.toISOString(),
      });
      result.nextId = next.id;
      occurrences.push(next);
    }
    return result;
  });
  return [...occurrences, ...updated];
}

export function toggleTask(tasks, id, now = new Date()) {
  if (tasks.find(task => task.id === id)?.completed) {
    return updateTask(tasks, id, { completed: false, completedAt: '' });
  }
  return completeMany(tasks, [id], now);
}

export function updateTask(tasks, id, updates) {
  return tasks.map(task => {
    if (task.id !== id) return task;
    const result = { ...task, ...updates };
    result.title = updates.title?.trim() || task.title;
    result.repeat = REPEATS.includes(updates.repeat) ? updates.repeat : task.repeat;
    if (result.deadline !== task.deadline) {
      result.monthDay = result.deadline ? asDate(result.deadline).getDate() : 0;
    }
    return result;
  });
}

export function deleteManyTasks(tasks, ids) {
  const selected = new Set(ids);
  return tasks.filter(task => !selected.has(task.id));
}

export function clearCompletedTasks(tasks) {
  return tasks.filter(task => !task.completed);
}

export function archiveCompleted(tasks, history = []) {
  const records = tasks.filter(task => task.completed && task.completedAt)
    .map(({ category, completedAt }) => ({ category, completedAt }));
  return { tasks: clearCompletedTasks(tasks), history: [...history, ...records] };
}

export function moveTask(tasks, sourceId, targetId) {
  const result = sortTasks(tasks, SORTS.manual);
  const from = result.findIndex(task => task.id === sourceId);
  const to = result.findIndex(task => task.id === targetId);
  if (from < 0 || to < 0 || from === to || !!result[from].pinned !== !!result[to].pinned) return tasks;
  result.splice(to, 0, ...result.splice(from, 1));
  return result.map((task, order) => ({ ...task, order }));
}

export function getDeadlineStatus(task, now = dayKey()) {
  if (!task.deadline || task.completed) return 'none';
  if (task.deadline < now) return 'overdue';
  if (task.deadline === now) return 'today';
  return task.deadline === shiftDay(now, 1) ? 'tomorrow' : 'upcoming';
}

export function getStats(tasks, now = dayKey()) {
  const completed = tasks.filter(task => task.completed).length;
  return {
    total: tasks.length, completed, active: tasks.length - completed,
    percent: tasks.length ? Math.round(completed / tasks.length * 100) : 0,
    overdue: tasks.filter(task => getDeadlineStatus(task, now) === 'overdue').length,
    dueToday: tasks.filter(task => getDeadlineStatus(task, now) === 'today').length,
  };
}

export function filterTasks(tasks, filter, now = dayKey()) {
  switch (filter) {
    case 'active': return tasks.filter(task => !task.completed);
    case 'completed': return tasks.filter(task => task.completed);
    case 'pinned': return tasks.filter(task => task.pinned);
    case 'myDay': return tasks.filter(task => task.planned === now || task.deadline === now);
    case 'overdue': return tasks.filter(task => getDeadlineStatus(task, now) === filter);
    default: return [...tasks];
  }
}

export function searchTasks(tasks, query) {
  const term = query.trim().toLowerCase();
  if (!term) return [...tasks];
  return tasks.filter(task => [
    task.title, task.category, task.priority, task.deadline, task.notes,
    ...(task.subtasks || []).map(step => step.title),
  ].join(' ').toLowerCase().includes(term));
}

export function sortTasks(tasks, sort) {
  return [...tasks].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    switch (sort) {
      case 'oldest': return new Date(a.createdAt) - new Date(b.createdAt);
      case 'newest': return new Date(b.createdAt) - new Date(a.createdAt);
      case 'priority': return (PRIORITIES[b.priority] || 0) - (PRIORITIES[a.priority] || 0);
      case 'deadline': {
        const key = t => (t.deadline || '9999-12-31') + (t.time || '23:59');
        return key(a).localeCompare(key(b));
      }
      default: return (Number(a.order) || 0) - (Number(b.order) || 0);
    }
  });
}

export function getVisibleTasks(tasks, filter, sort, query = '') {
  return sortTasks(searchTasks(filterTasks(tasks, filter), query), sort);
}

export function insights(records, today = dayKey(), days = 7) {
  const counts = new Map();
  const categories = new Map();
  let total = 0;
  for (const { completedAt, category } of records) {
    if (!completedAt) continue;
    const date = new Date(completedAt);
    if (!Number.isFinite(date.getTime())) continue;
    const day = dayKey(date);
    if (day > today) continue;
    total++;
    counts.set(day, (counts.get(day) || 0) + 1);
    categories.set(category, (categories.get(category) || 0) + 1);
  }
  const series = Array.from({ length: days }, (_, i) => {
    const day = shiftDay(today, i - days + 1);
    return { day, count: counts.get(day) || 0 };
  });
  let best = 0;
  let previous;
  let consecutive = 0;
  for (const day of [...counts.keys()].sort()) {
    consecutive = previous && shiftDay(previous, 1) === day ? consecutive + 1 : 1;
    best = Math.max(best, consecutive);
    previous = day;
  }
  const streak = previous === today || previous === shiftDay(today, -1) ? consecutive : 0;
  const ranked = [...categories].sort((a, b) => b[1] - a[1]);
  return { total, series, streak, best, ranked, period: series.reduce((sum, item) => sum + item.count, 0) };
}

export function getProductivity(records, now = dayKey()) {
  const stats = insights(records, now);
  return {
    completedToday: stats.series.at(-1).count,
    completedWeek: stats.period,
    bestCategory: stats.ranked[0]?.[0] || '—',
  };
}

const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function normalizeTasks(tasks, categories = DEFAULT_CATEGORIES) {
  if (!Array.isArray(tasks)) return [];
  const ids = new Set();
  return tasks.filter(task => typeof task?.title === 'string' && task.title.trim())
    .map((task, index) => {
      const deadline = validDay(task.deadline) ? task.deadline : '';
      const id = typeof task.id === 'string' && task.id && !ids.has(task.id) ? task.id : crypto.randomUUID();
      ids.add(id);
      return createTask({
        id, title: task.title, completed: Boolean(task.completed),
        category: categories.includes(task.category) ? task.category : categories[0],
        priority: Object.hasOwn(PRIORITIES, task.priority) ? task.priority : 'medium',
        deadline, time: deadline && typeof task.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.time) ? task.time : '',
        repeat: REPEATS.includes(task.repeat) ? task.repeat : 'none',
        order: Number.isFinite(Number(task.order)) ? Number(task.order) : index,
        createdAt: timestamp(task.createdAt) ? task.createdAt : new Date().toISOString(),
        completedAt: task.completed && timestamp(task.completedAt) ? task.completedAt : '',
        pinned: Boolean(task.pinned), planned: validDay(task.planned) ? task.planned : '',
        notes: typeof task.notes === 'string' ? task.notes : '',
        subtasks: Array.isArray(task.subtasks) ? task.subtasks
          .filter(step => typeof step?.title === 'string' && step.title.trim())
          .map(step => ({ title: step.title.trim(), completed: !!step.completed })) : [],
        monthDay: Number.isInteger(task.monthDay) && task.monthDay >= 1 && task.monthDay <= 31 ? task.monthDay : undefined,
        nextId: typeof task.nextId === 'string' ? task.nextId : '',
      });
    });
}

export function sanitizeData(value) {
  const raw = Array.isArray(value) ? { tasks: value } : value;
  if (!raw || !Array.isArray(raw.tasks)) throw new Error('В файле нет списка задач.');
  const saved = Array.isArray(raw.categories) ? raw.categories : [];
  const names = [...saved, ...raw.tasks.map(task => task?.category)];
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...names
    .filter(name => typeof name === 'string' && name.trim() && name.length <= 32)
    .map(name => name.trim())])];
  const tasks = normalizeTasks(raw.tasks, categories);
  if (tasks.length !== raw.tasks.length) throw new Error('Проверьте названия задач в файле.');
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .filter(entry => typeof entry?.category === 'string' && timestamp(entry.completedAt))
    .map(({ category, completedAt }) => ({ category, completedAt }));
  return { categories, tasks, history, studio: normalizeStudio(raw.studio, tasks) };
}

export function addCategory(data, name) {
  const text = name.trim().slice(0, 32);
  if (!text) throw new Error('Введите название категории.');
  const existing = data.categories.find(item => item.toLowerCase() === text.toLowerCase());
  if (existing) return existing;
  data.categories.push(text);
  return text;
}
