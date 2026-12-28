import { toggleTask, sortTasks, searchTasks, getDeadlineStatus } from './tasks.js';

export const BOARD_COLUMNS = Object.freeze([
  { id: 'planned', label: 'Запланировано', hint: 'Следующие задачи' },
  { id: 'doing', label: 'В процессе', hint: 'Текущая работа' },
  { id: 'done', label: 'Готово', hint: 'Завершённые задачи' },
]);
const columnIds = new Set(BOARD_COLUMNS.map(c => c.id));
export function taskColumn(task, doing = []) {
  return task.completed ? 'done' : doing.includes(task.id) ? 'doing' : 'planned';
}
export function boardGroups(data, query = '', category = '') {
  const doing = data.studio?.doing || [];
  const groups = { planned: [], doing: [], done: [] };
  for (const task of sortTasks(searchTasks(data.tasks, query).filter(t => !category || t.category === category), 'manual')) {
    groups[taskColumn(task, doing)].push(task);
  }
  return groups;
}
// The existing task lifecycle owns completion, including recurring occurrences.
export function moveBoardTask(draft, id, column, now = new Date()) {
  if (!columnIds.has(column)) throw new Error('Неизвестный этап.');
  const task = draft.tasks.find(t => t.id === id);
  if (!task) throw new Error('Задача больше не существует.');
  if (taskColumn(task, draft.studio.doing) === column) return false;
  if (task.completed !== (column === 'done')) draft.tasks = toggleTask(draft.tasks, id, now);
  const active = new Set(draft.tasks.filter(t => !t.completed).map(t => t.id));
  const doing = new Set(draft.studio.doing.filter(taskId => taskId !== id && active.has(taskId)));
  if (column === 'doing') doing.add(id);
  draft.studio.doing = [...doing];
  return true;
}
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const priorities = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };
const deadlines = { overdue: 'Просрочено', today: 'Сегодня', tomorrow: 'Завтра' };

export function mountBoard(root, ctx) {
  let dragId = null, disposed = false;
  const panel = el('section', 'studio-board');
  const intro = el('div', 'studio-board-intro');
  intro.append(el('div', 'studio-board-eyebrow', 'TASK STUDIO / KANBAN'),
    el('h2', '', 'Доска задач'), el('p', '', 'Перетаскивайте карточки между этапами или меняйте этап через список. Изменения сразу применяются к вашим задачам.'));
  const toolbar = el('div', 'studio-board-toolbar');
  const searchLabel = el('label', '', 'Поиск');
  const search = el('input', 'studio-board-input');
  search.type = 'search'; search.placeholder = 'Название, заметка…'; searchLabel.append(search);
  const categoryLabel = el('label', '', 'Категория');
  const category = el('select', 'studio-board-input'); categoryLabel.append(category);
  toolbar.append(searchLabel, categoryLabel);
  const status = el('p', 'studio-board-status'); status.setAttribute('role','status');
  const grid = el('div', 'studio-board-grid');
  panel.append(intro, toolbar, status, grid);
  root.replaceChildren(panel);

  const controls = new Map();
  function move(id, column) {
    if (disposed) return;
    const task = ctx.getData().tasks.find(t => t.id === id);
    if (!task || taskColumn(task, ctx.getData().studio?.doing) === column) return;
    const label = BOARD_COLUMNS.find(c => c.id === column)?.label;
    if (!label) return;
    const ok = ctx.change('Этап задачи: ' + label, draft => moveBoardTask(draft, id, column));
    if (disposed) return;
    render();
    status.textContent = ok ? task.title + ' → ' + label : 'Не удалось изменить этап.';
    controls.get(id)?.focus({ preventScroll: true });
  }
  function card(task, column) {
    const article = el('article','studio-board-card');
    article.dataset.taskId = task.id; article.draggable = true;
    article.addEventListener('dragstart', e => {
      if (e.target.closest('button,select,input')) { e.preventDefault(); return; }
      dragId = task.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', task.id);
      article.classList.add('studio-board-dragging');
    });
    article.addEventListener('dragend', () => { dragId = null; article.classList.remove('studio-board-dragging'); clearDrop(); });
    const details = el('div','studio-board-badges');
    details.append(el('span','studio-board-category',task.category), el('span','studio-board-priority ' + (task.priority === 'high' ? 'studio-board-high':''),
      priorities[task.priority] || 'Средний'));
    if (task.pinned) details.append(el('span','','Закреплено'));
    const title = el('button','studio-board-title',task.title);
    title.type = 'button'; title.title = 'Открыть задачу'; title.onclick = () => ctx.openTask(task.id);
    article.append(details,title);
    if (task.notes) article.append(el('p','studio-board-notes',task.notes));
    const meta = el('div','studio-board-meta');
    if (task.deadline) {
      const due = getDeadlineStatus(task, ctx.today());
      meta.append(el('span',due === 'overdue' ? 'studio-board-overdue':'',
        (deadlines[due] ? deadlines[due] + ' · ' : '') + task.deadline + (task.time ? ' ' + task.time : '')));
    }
    if (task.planned && task.planned !== task.deadline) meta.append(el('span','','План: '+task.planned));
    if (task.repeat && task.repeat !== 'none') meta.append(el('span','','↻ ' + ({daily:'Ежедневно',weekly:'Еженедельно',monthly:'Ежемесячно'}[task.repeat] || task.repeat)));
    const steps = task.subtasks || [];
    if (steps.length) {
      const count = steps.filter(s => s.completed).length;
      const progress = el('progress','studio-board-progress'); progress.max = steps.length; progress.value = count;
      progress.setAttribute('aria-label','Подзадачи: ' + count + ' из ' + steps.length);
      meta.append(el('span','','Подзадачи: ' + count + '/' + steps.length), progress);
    }
    if (meta.childElementCount) article.append(meta);
    const label = el('label','studio-board-move','Этап');
    const select = el('select','studio-board-input');
    select.setAttribute('aria-label','Этап задачи «' + task.title + '»');
    for (const c of BOARD_COLUMNS) { const opt = el('option','', c.label); opt.value = c.id; select.append(opt); }
    select.value = column;
    select.onchange = () => move(task.id,select.value);
    label.append(select); article.append(label); controls.set(task.id,select);
    return article;
  }
  function clearDrop() {
    grid.querySelectorAll('.studio-board-drop').forEach(n => n.classList.remove('studio-board-drop'));
  }
  function render() {
    if (disposed) return;
    const data = ctx.getData();
    const remembered = category.value;
    const all = el('option','','Все категории'); all.value = '';
    category.replaceChildren(all);
    for (const c of data.categories) { const o=el('option','',c); o.value=c; category.append(o); }
    if (data.categories.includes(remembered)) category.value=remembered;
    const groups = boardGroups(data,search.value,category.value);
    const total = Object.values(groups).reduce((n,g)=>n+g.length,0);
    status.textContent = 'Показано: ' + total + ' из ' + data.tasks.length;
    dragId = null; controls.clear(); grid.replaceChildren();
    for (const c of BOARD_COLUMNS) {
      const section = el('section','studio-board-column studio-board-' + c.id);
      section.dataset.column = c.id;
      const header = el('header','studio-board-column-head');
      const heading = el('h3','',c.label);
      heading.id = 'studio-board-heading-' + c.id;
      section.setAttribute('aria-labelledby',heading.id);
      header.append(heading,el('span','studio-board-count',String(groups[c.id].length)));
      section.append(header,el('p','studio-board-hint',c.hint));
      const list = el('div','studio-board-cards');
      if (!groups[c.id].length) list.append(el('p','studio-board-empty','Нет задач'));
      for (const task of groups[c.id]) list.append(card(task,c.id));
      section.append(list);
      section.ondragover = e => {
        if (!dragId) return;
        e.preventDefault(); e.dataTransfer.dropEffect='move';
        clearDrop(); section.classList.add('studio-board-drop');
      };
      section.ondragleave = e => { if (!section.contains(e.relatedTarget)) section.classList.remove('studio-board-drop'); };
      section.ondrop = e => {
        if (!dragId) return;
        e.preventDefault(); const id=dragId; dragId=null; clearDrop();
        move(id,c.id);
      };
      grid.append(section);
    }
  }
  search.oninput=render; category.onchange=render;
  render();
  return { update:render, destroy(){ disposed=true; dragId=null; controls.clear(); panel.remove(); } };
}
