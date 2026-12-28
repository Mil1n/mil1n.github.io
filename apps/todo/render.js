import { asDate, monthGrid } from './planner.js';
import { filterTasks, getDeadlineStatus, getStats, getVisibleTasks, insights } from './tasks.js';
import { icon } from './icons.js';

export const $ = id => document.getElementById(id);
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const views = {
  all: ['Все задачи', 'list'], myDay: ['Мой день', 'sun'], calendar: ['Календарь', 'calendar'],
  pinned: ['Закреплённые', 'pin'], overdue: ['Просроченные', 'alert'],
  completed: ['Выполненные', 'circle'], stats: ['Статистика', 'chart'], studio: ['Task Studio', 'list'],
};
const priorities = { high: 'Высокий', medium: 'Средний', low: 'Низкий' };
const repeats = { none: 'Без повтора', daily: 'Каждый день', weekly: 'Каждую неделю', monthly: 'Каждый месяц' };
const colors = ['#8671ef', '#e89940', '#409edc', '#43b896', '#e97498', '#929ad3'];
const dot = i => '<i class="dot" style="--dot:' + colors[Math.max(0, i) % colors.length] + '"></i>';
const format = (day, options) => asDate(day).toLocaleDateString('ru-RU', options);
const short = day => format(day, { day: 'numeric', month: 'short' });
const label = (name, value) => '<label>' + name + value + '</label>';
const option = ([value, name]) => '<option value="' + escape(value) + '">' + escape(name) + '</option>';
const options = choices => Object.entries(choices).map(option).join('');
export const choices = values => values.map(value => option([value, value])).join('');
const count = n => '<small>' + n + '</small>';

export function fields(prefix) {
  function select(key, list = '') {
    return '<select id="' + prefix + key + '">' + list + '</select>';
  }
  return label('Категория', select('category')) +
    label('Приоритет', select('priority', options(priorities))) +
    label('Срок', '<input type="date" id="' + prefix + 'deadline">') +
    label('Время', '<input type="time" id="' + prefix + 'time">') +
    label('Повтор', select('repeat', options(repeats)));
}

export function preview(values) {
  return [values.deadline && short(values.deadline), values.time, values.category,
    priorities[values.priority]].filter(Boolean).join(' · ');
}

function currentTasks(data, ui) {
  if (ui.view === 'calendar') return data.tasks.filter(t => t.deadline === ui.day);
  if (ui.view === 'category') return data.tasks.filter(t => t.category === ui.category);
  return filterTasks(data.tasks, ui.view, ui.today);
}

function nav(data, ui) {
  $('views').innerHTML = Object.entries(views).map(([id, [name, glyph]]) => {
    const n = filterTasks(data.tasks, id, ui.today).filter(t => !t.completed || id === 'completed').length;
    return '<button data-view="' + id + '" aria-current="' + (ui.view === id) + '">' +
      icon(glyph) + name + (['calendar', 'stats', 'studio'].includes(id) ? '' : count(n)) + '</button>';
  }).join('');
  const totals = new Map();
  for (const t of data.tasks) {
    if (!t.completed) totals.set(t.category, (totals.get(t.category) || 0) + 1);
  }
  $('categories').innerHTML = data.categories.map((name, index) =>
    '<button data-category="' + index + '" aria-current="' + (ui.view === 'category' && ui.category === name)
    + '">' + dot(index) + '<span>' + escape(name) + '</span>' + count(totals.get(name) || 0) + '</button>'
  ).join('');
}

function calendar(data, ui) {
  const title = format(ui.day, { month: 'long', year: 'numeric' });
  const marked = new Map();
  data.tasks.forEach(t => {
    if (t.deadline && !t.completed) marked.set(t.deadline, (marked.get(t.deadline) || 0) + 1);
  });
  return '<div class="row"><strong>' + title + '</strong><button class="text-btn end" data-day="' +
    ui.today + '">Сегодня</button><button class="icon" data-move="-1" aria-label="Предыдущий месяц">' +
    icon('left') + '</button><button class="icon" data-move="1" aria-label="Следующий месяц">' +
    icon('right') + '</button></div><div class="grid">' +
    'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(d => '<small>' + d + '</small>').join('') +
    monthGrid(ui.day).map(day => {
      const n = marked.get(day) || 0;
      const style = day === ui.today ? 'today' : day.slice(0, 7) !== ui.day.slice(0, 7) ? 'muted' : '';
      return '<button class="' + style + '" aria-label="' + short(day) + ', активных задач ' + n +
        '" data-day="' + day + '" aria-pressed="' + (day === ui.day) + '">' + Number(day.slice(-2)) +
        (n ? '<i></i>' : '') + '</button>';
    }).join('') + '</div><b>' + short(ui.day) + '</b>';
}

function statistics(data, ui) {
  const { period, series, ranked, total, best, streak } = insights([...data.history, ...data.tasks], ui.today, ui.period);
  const awards = [
    { title: 'Первый шаг', hint: 'Завершить задачу', earned: total >= 1, icon: 'check' },
    { title: 'В потоке', hint: 'Три дня подряд', earned: best >= 3, icon: 'fire' },
    { title: 'Ритм недели', hint: 'Семь дней подряд', earned: best >= 7, icon: 'calendar' },
    { title: 'Полсотни', hint: 'Закрыть 50 задач', earned: total >= 50, icon: 'award' },
  ];
  const max = Math.max(1, ...series.map(d => d.count));
  const stats = [[period, 'за период'], [streak, 'дней подряд'], [best, 'рекорд серии'], [total, 'за всё время']];
  return '<div class="row wrap"><h2>Продуктивность</h2><div class="tabs end">' +
    [7, 30].map(n => '<button data-days="' + n + '" aria-pressed="' + (ui.period === n) + '">' + n + ' дней</button>').join('') +
    '</div></div><div class="tiles">' + stats.map(([n, text]) => '<div><strong>' + n + '</strong><small>' + text + '</small></div>').join('') +
    '</div><div class="bars">' + series.map(({ day, count }, i) => {
      const hint = short(day) + ' · ' + count;
      return '<div title="' + hint + '" role="img" aria-label="' + hint + '"><i style="height:' +
        Math.max(2, 100 * count / max) + '%"></i><small>' + (ui.period === 7 || i % 5 === 0 || i === 29 ? day.slice(-2) : '') + '</small></div>';
    }).join('') + '</div><h3>По категориям за всё время</h3>' +
    (ranked.map(([name, n]) => '<div class="rank">' + dot(data.categories.indexOf(name)) + '<span>' + escape(name) +
      '</span><progress max="' + total + '" value="' + n + '"></progress>' + n + '</div>').join('') ||
      '<small>Завершите первую задачу, чтобы увидеть статистику.</small>') +
    '<h3>Достижения</h3><div class="tiles">' + awards.map(award =>
      '<div class="badge ' + (award.earned ? 'earned' : '') + '">' + icon(award.icon, 25) +
      '<b>' + award.title + '</b><small>' + award.hint + (award.earned ? ' · получено' : '') + '</small></div>').join('') + '</div>';
}

function card(task, data, ui) {
  const status = getDeadlineStatus(task, ui.today);
  const steps = task.subtasks;
  const completed = steps.filter(s => s.completed).length;
  const open = ui.open.has(task.id);
  const planned = task.planned === ui.today;
  const selected = ui.selected.has(task.id);
  const button = (action, name, glyph, active = false) => '<button class="icon ' + (active ? 'accent' : '') +
    '" data-action="' + action + '" title="' + name + '" aria-label="' + name + '">' + icon(glyph, 18) + '</button>';
  let meta = '<span>' + dot(data.categories.indexOf(task.category)) + escape(task.category) + '</span>';
  if (task.deadline) {
    const date = { today: 'Сегодня', tomorrow: 'Завтра' }[status] || short(task.deadline);
    meta += '<span class="' + status + '">' + icon('calendar', 14) + date + ' ' + escape(task.time || '') + '</span>';
  }
  if (task.repeat !== 'none') meta += '<span title="' + repeats[task.repeat] + '">' + icon('repeat', 15) + '</span>';
  if (task.priority !== 'medium') meta += '<span class="' + task.priority + '">' + icon('flag', 14) + priorities[task.priority] + '</span>';
  if (task.notes) meta += icon('note', 15);
  if (steps.length) meta += '<button data-action="expand" aria-expanded="' + open + '">' + icon('list', 15) + completed + '/' + steps.length + icon(open ? 'down' : 'right', 13) + '</button>';
  const checklist = open ? steps.map((step, i) => '<label class="line"><input type="checkbox" data-step="' + i + '"' +
    (step.completed ? ' checked' : '') + '>' + escape(step.title) + '</label>').join('') : '';
  return '<li data-id="' + escape(task.id) + '" class="' + (task.completed ? 'done' : '') +
    '" draggable="' + (ui.sort === 'manual' && !ui.selecting) + '"><input class="' + (ui.selecting ? 'bulk-check' : 'task-checkbox') +
    '" aria-label="' + (ui.selecting ? 'Выбрать' : 'Выполнить') + ' задачу ' + escape(task.title) +
    '" type="checkbox"' + ((ui.selecting ? selected : task.completed) ? ' checked' : '') + '>' +
    '<div class="body"><button class="task-title" data-action="edit">' + escape(task.title) + '</button><div class="meta">' +
    meta + '</div>' + checklist + '</div><div class="commands">' +
    button('day', planned ? 'Убрать из плана' : 'В мой день', 'sun', planned) +
    button('pin', task.pinned ? 'Открепить' : 'Закрепить', 'pin', task.pinned) +
    button('edit', 'Изменить задачу', 'more') + '</div></li>';
}

export function render(data, ui) {
  nav(data, ui);
  const section = currentTasks(data, ui);
  const stats = getStats(section, ui.today);
  $('heading').textContent = ui.view === 'category' ? ui.category : views[ui.view][0];
  $('date-label').textContent = format(ui.today, { weekday: 'long', day: 'numeric', month: 'long' });
  $('progress').value = stats.percent;
  $('summary').textContent = 'Готово ' + stats.completed + ' из ' + stats.total;
  $('analytics').hidden = ui.view !== 'stats';
  $('workspace').hidden = ['stats','studio'].includes(ui.view);
  $('task-studio').hidden = ui.view !== 'studio';
  $('search-input').disabled = ['stats','studio'].includes(ui.view);
  if (ui.view === 'studio') return;
  if (ui.view === 'stats') {
    $('analytics').innerHTML = statistics(data, ui);
    return;
  }
  $('calendar').hidden = ui.view !== 'calendar';
  if (ui.view === 'calendar') $('calendar').innerHTML = calendar(data, ui);
  $('filters').hidden = ['completed', 'overdue'].includes(ui.view);
  for (const button of $('filters').children) button.setAttribute('aria-pressed', button.dataset.filter === ui.filter);
  const list = getVisibleTasks(section, ui.filter, ui.sort, ui.query);
  $('task-list').innerHTML = list.map(t => card(t, data, ui)).join('');
  $('empty').hidden = !!list.length;
  const empty = !data.tasks.length && !ui.query;
  $('empty').innerHTML = '<div>' + icon(empty ? 'circle' : 'list', 32) + '</div><h3>' +
    (empty ? 'Начнём с одной задачи?' : 'Здесь пока пусто') + '</h3><small>' +
    (empty ? 'Введите название в поле выше и нажмите Enter.' : ui.query ? 'Попробуйте другой запрос.' : 'В этом разделе пока нет подходящих задач.') + '</small>';
  $('select').setAttribute('aria-pressed', ui.selecting);
  $('bulk').hidden = !ui.selecting;
  $('bulk-delete').disabled = $('bulk-complete').disabled = !ui.selected.size;
  $('selection').textContent = 'Выбрано ' + ui.selected.size;
  $('clear-done').hidden = !['all', 'completed'].includes(ui.view) || !!ui.query || !stats.completed || ui.filter === 'active';
}
