import { isFocus } from './statistics.js';
import { dayKey, shiftDay } from './time.js';

export const BUDGET_KEY = 'time-budget';
export const MAX_GOALS = 50;
const SCOPES = ['all', 'task', 'category'];
const MAX_MINUTES = 7 * 24 * 60;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validName = (scope, value) => typeof value === 'string' && value.trim().length > 0 && value.length <= (scope === 'category' ? 40 : 100);
export const goalKey = goal => JSON.stringify([goal.scope, goal.name]);

export function validateGoal(raw) {
  if (!object(raw) || !SCOPES.includes(raw.scope)) return null;
  if (!Number.isInteger(raw.minutes) || raw.minutes < 1 || raw.minutes > MAX_MINUTES) return null;
  if (raw.scope !== 'all' && !validName(raw.scope, raw.name)) return null;
  return { scope: raw.scope, name: raw.scope === 'all' ? '' : raw.name, minutes: raw.minutes };
}

export function normalizeGoals(raw) {
  if (!Array.isArray(raw)) return [];
  const found = new Set(), result = [];
  for (const entry of raw.slice(0, MAX_GOALS * 3)) {
    const goal = validateGoal(entry);
    if (!goal || found.has(goalKey(goal))) continue;
    found.add(goalKey(goal)); result.push(goal);
    if (result.length === MAX_GOALS) break;
  }
  return result;
}

export const normalizeBudgets = normalizeGoals;

export function saveGoal(rawGoals, rawGoal, editKey = null) {
  const goals = normalizeGoals(rawGoals), goal = validateGoal(rawGoal);
  if (!goal) return { ok: false, code: 'invalid' };
  const existing = editKey === null ? -1 : goals.findIndex(g => goalKey(g) === editKey);
  if (editKey !== null && existing < 0) return { ok: false, code: 'missing' };
  if (goals.some((g, i) => i !== existing && goalKey(g) === goalKey(goal))) return { ok: false, code: 'duplicate' };
  if (existing < 0 && goals.length >= MAX_GOALS) return { ok: false, code: 'limit' };
  if (existing < 0) goals.push(goal); else goals[existing] = goal;
  return { ok: true, goals };
}

export function deleteGoal(rawGoals, key) { return normalizeGoals(rawGoals).filter(g => goalKey(g) !== key); }

// Local Monday→Sunday calendar boundaries, including DST and year changes.
// Stored completion day is authoritative; never reinterpret an old timestamp.
export function weekRange(now = new Date(), offset = 0) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime()) || ![0, -1].includes(offset)) throw new RangeError('Invalid week');
  const start = shiftDay(date, -((date.getDay() + 6) % 7) + offset * 7);
  const end = shiftDay(start, 6);
  return { start: dayKey(start), end: dayKey(end), through: offset === 0 ? dayKey(date) : dayKey(end) };
}

function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && dayKey(new Date(day + 'T12:00:00')) === day;
}

function included(item, range) {
  return object(item) && validDay(item.day) && item.day >= range.start && item.day <= range.through &&
    typeof item.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0 && item.duration < 1e10 &&
    isFocus(item);
}

function matches(item, goal) {
  if (goal.scope === 'all') return true;
  return object(item.task) && (goal.scope === 'task' ? item.task.name : item.task.category) === goal.name;
}

export function budgetProgress(rawGoals, history, now = new Date(), offset = 0) {
  const range = weekRange(now, offset);
  const eligible = Array.isArray(history) ? history.filter(item => included(item, range)) : [];
  return {
    ...range,
    goals: normalizeGoals(rawGoals).map(goal => {
      const completed = eligible.reduce((seconds, item) => seconds + (matches(item, goal) ? item.duration : 0), 0);
      const target = goal.minutes * 60;
      return { goal, target, completed, remaining: Math.max(0, target - completed),
        overage: Math.max(0, completed - target), percent: completed / target * 100 };
    })
  };
}

export function goalSuggestions(tasks, history, scope) {
  if (scope === 'all') return [];
  const get = scope === 'task' ? 'name' : 'category';
  const names = new Set();
  for (const task of Array.isArray(tasks) ? tasks : []) if (validName(scope, task?.[get])) names.add(task[get]);
  for (const item of Array.isArray(history) ? history : []) if (validName(scope, item?.task?.[get])) names.add(item.task[get]);
  return [...names].sort((a, b) => a.localeCompare(b)).slice(0, 1000);
}

export function mount(ctx) {
  const tr = ctx.tr || ((ru, en) => ctx.lang === 'en' ? en : ru);
  const root = ctx.root;
  const make = (tag, text, cls) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (cls) el.className = cls; return el; };
  const btn = (label, action, cls = 'ts-btn') => { const el = make('button', label, cls); el.type = 'button'; el.onclick = action; return el; };
  let goals = normalizeGoals(ctx.load(BUDGET_KEY, [])), offset = 0, editKey = null;
  let draft = { scope: 'all', name: '', minutes: '300' };
  const shell = make('section', undefined, 'ts-budget');
  const header = make('div', undefined, 'ts-card');
  header.append(make('h3', tr('Недельный бюджет фокуса', 'Weekly focus budget')),
    make('p', tr('Задайте цель в минутах на всю неделю, конкретную задачу или категорию. Период: понедельник — воскресенье по сохранённой дате завершения сессии.', 'Set a weekly minute goal for all focus, an exact task or a category. Week: Monday–Sunday, using the session’s stored completion date.')),
    make('p', tr('Считаются только завершённые фокус-сессии: таймер, мульти-таймер и рабочая фаза Pomodoro. Перерывы, текущие таймеры и другие режимы исключены.', 'Only completed focus sessions count: countdown, multi-timer, and Pomodoro focus. Breaks, running timers and other modes are excluded.')),
    make('p', tr('Цели могут пересекаться: минуты задачи входят и в её категорию. Общая сумма целей не рассчитывается. Одновременные записанные сессии складываются; это не время на часах.', 'Goals can overlap: task minutes also belong to its category. No combined total is calculated. Concurrent logged sessions are added; this is not elapsed wall-clock time.')));
  const formCard = make('div', undefined, 'ts-card'), resultsCard = make('div', undefined, 'ts-card');
  shell.append(header, formCard, resultsCard); root.replaceChildren(shell);
  const fmt = new Intl.NumberFormat(ctx.lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: 1 });
  const duration = seconds => {
    const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.floor(seconds % 60);
    return [h ? h + ' ' + tr('ч', 'h') : '', m ? m + ' ' + tr('мин', 'min') : '', s || (!h && !m) ? s + ' ' + tr('с', 's') : ''].filter(Boolean).join(' ');
  };
  const nameFor = goal => goal.scope === 'all' ? tr('Весь фокус', 'All focus') :
    (goal.scope === 'task' ? tr('Задача: ', 'Task: ') : tr('Категория: ', 'Category: ')) + goal.name;
  const persist = next => {
    if (ctx.save(BUDGET_KEY, next) === false) return false;
    goals = next; return true;
  };
  const reportError = (element, code) => {
    const messages = {
      invalid: tr('Введите точное имя и целое число минут от 1 до 10 080.', 'Enter an exact name and a whole number of minutes from 1 to 10,080.'),
      duplicate: tr('Для этой задачи или категории уже есть цель.', 'A goal already exists for this task or category.'),
      limit: tr('Можно создать не более 50 целей.', 'Up to 50 goals are supported.'),
      missing: tr('Цель больше не найдена.', 'This goal no longer exists.'),
      storage: tr('Не удалось сохранить цели. Попробуйте ещё раз.', 'Could not save your goals. Try again.')
    };
    element.textContent = messages[code] || messages.invalid;
  };
  function renderForm() {
    const title = make('h4', editKey === null ? tr('Добавить цель', 'Add goal') : tr('Изменить цель', 'Edit goal'));
    const form = make('form', undefined, 'ts-form'), fields = make('div', undefined, 'ts-grid');
    const label = (text, control) => { const el = make('label', text); el.append(control); return el; };
    const scope = make('select');
    for (const [value, text] of [['all', tr('Весь фокус', 'All focus')], ['task', tr('По задаче', 'By task')], ['category', tr('По категории', 'By category')]]) {
      const option = make('option', text); option.value = value; scope.append(option);
    }
    scope.value = draft.scope;
    const name = make('input'); name.type = 'text'; name.autocomplete = 'off'; name.value = draft.name;
    const nameLabel = label(tr('Точное имя', 'Exact name'), name), options = make('datalist');
    options.id = 'ts-budget-names'; name.setAttribute('list', options.id);
    const minutes = make('input'); minutes.type = 'number'; minutes.min = '1'; minutes.max = String(MAX_MINUTES); minutes.step = '1'; minutes.required = true; minutes.value = draft.minutes;
    const error = make('p', '', 'ts-error'); error.setAttribute('role', 'status');
    function refreshNames() {
      nameLabel.hidden = scope.value === 'all'; nameLabel.style.display = nameLabel.hidden ? 'none' : ''; name.disabled = scope.value === 'all'; name.required = !name.disabled;
      name.maxLength = scope.value === 'category' ? 40 : 100;
      options.replaceChildren(...goalSuggestions(ctx.getTasks(), ctx.getHistory(), scope.value).map(text => {
        const option = make('option'); option.value = text; return option;
      }));
      name.placeholder = scope.value === 'task' ? tr('Название задачи', 'Task name') : tr('Название категории', 'Category name');
    }
    scope.onchange = () => { draft.scope = scope.value; name.value = draft.name = ''; refreshNames(); };
    name.oninput = () => { draft.name = name.value; };
    minutes.oninput = () => { draft.minutes = minutes.value; };
    fields.append(label(tr('Тип цели', 'Goal type'), scope), nameLabel, label(tr('Минут в неделю', 'Minutes per week'), minutes), options);
    const actions = make('div', undefined, 'ts-actions'), submit = make('button', editKey === null ? tr('Добавить', 'Add') : tr('Сохранить', 'Save'), 'ts-btn ts-primary'); submit.type = 'submit';
    actions.append(submit);
    if (editKey !== null) actions.append(btn(tr('Отмена', 'Cancel'), () => { editKey = null; draft = { scope: 'all', name: '', minutes: '300' }; renderForm(); }));
    form.append(fields, actions, error);
    form.onsubmit = event => {
      event.preventDefault();
      const result = saveGoal(goals, { scope: scope.value, name: name.value, minutes: minutes.valueAsNumber }, editKey);
      if (!result.ok) { reportError(error, result.code); return; }
      if (!persist(result.goals)) { reportError(error, 'storage'); return; }
      editKey = null; draft = { scope: 'all', name: '', minutes: '300' };
      renderForm(); renderResults();
    };
    formCard.replaceChildren(title, form); refreshNames();
    if (editKey !== null) minutes.focus();
  }
  function renderResults() {
    const data = budgetProgress(goals, ctx.getHistory(), new Date(), offset);
    const controls = make('div', undefined, 'ts-actions');
    const current = btn(tr('Эта неделя', 'This week'), () => { offset = 0; renderResults(); });
    const previous = btn(tr('Прошлая неделя', 'Last week'), () => { offset = -1; renderResults(); });
    current.setAttribute('aria-pressed', String(offset === 0)); previous.setAttribute('aria-pressed', String(offset === -1));
    controls.append(current, previous, btn(tr('Обновить расчёт', 'Refresh calculation'), () => renderResults()));
    const dates = make('p', data.start + ' — ' + data.end, 'ts-muted');
    const details = make('p', offset === -1 ?
      tr('Прошлая неделя оценивается по вашим текущим целям. Исторические версии целей не сохраняются.', 'Last week is evaluated against your current goals. Historical target versions are not stored.') :
      tr('Учтены завершённые сессии по сегодня, ', 'Completed sessions counted through ') + data.through + '.', 'ts-muted');
    resultsCard.replaceChildren(make('h4', tr('Прогресс', 'Progress')), controls, dates, details);
    if (!data.goals.length) { resultsCard.append(make('p', tr('Пока нет целей. Добавьте первую выше.', 'No goals yet. Add your first goal above.'))); return; }
    const grid = make('div', undefined, 'ts-grid ts-budget-goals');
    for (const entry of data.goals) {
      const { goal, target, completed, remaining, overage, percent } = entry;
      const card = make('article', undefined, 'ts-card ts-budget-goal');
      const progress = make('progress'); progress.max = target; progress.value = Math.min(completed, target);
      progress.setAttribute('aria-label', nameFor(goal) + ': ' + fmt.format(percent) + '%');
      card.append(make('h4', nameFor(goal)), make('strong', duration(completed) + ' / ' + duration(target) + ' · ' + fmt.format(percent) + '%'), progress,
        make('p', overage > 0 ? tr('Сверх цели: ', 'Over goal: ') + duration(overage) : remaining > 0 ?
          tr('Осталось: ', 'Remaining: ') + duration(remaining) : tr('Цель выполнена!', 'Goal completed!')));
      const actions = make('div', undefined, 'ts-actions');
      actions.append(btn(tr('Изменить', 'Edit'), () => { editKey = goalKey(goal); draft = { ...goal, minutes: String(goal.minutes) }; renderForm(); }),
        btn(tr('Удалить', 'Delete'), () => {
          if (!window.confirm(tr('Удалить эту цель? История сессий сохранится.', 'Delete this goal? Session history will be kept.'))) return;
          if (!persist(deleteGoal(goals, goalKey(goal)))) { reportError(error, 'storage'); return; }
          if (editKey === goalKey(goal)) { editKey = null; draft = { scope: 'all', name: '', minutes: '300' }; renderForm(); }
          renderResults();
        }));
      const error = make('p', '', 'ts-error'); error.setAttribute('role', 'status');
      card.append(actions, error); grid.append(card);
    }
    resultsCard.append(grid);
  }
  renderForm(); renderResults();
}
