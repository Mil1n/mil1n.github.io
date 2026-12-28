import { dayKey, parseInput, resolveDue, shiftMonth, calendarFile, planDay } from './planner.js';
import {
  addCategory, addTask, archiveCompleted, completeMany, deleteManyTasks, moveTask, sanitizeData, toggleTask, updateTask,
} from './tasks.js';
import { Workspace, read, write } from './storage.js';
import { $, choices, fields, preview, render } from './render.js';
import { setupFocus } from './focus.js';
import { icon } from './icons.js';
import { emptyStudio, normalizeStudio } from './studio-state.js';
import { mountTaskStudio } from './studio-shell.js';

const ui = {
  today: dayKey(), day: dayKey(), view: 'all', category: '', period: 7, filter: 'all',
  sort: read('todo.v4.sort', 'manual'), query: '', selecting: false, selected: new Set(), open: new Set(),
};
const settings = read('todo.v4.preferences', {
  dark: localStorage.getItem('todo.theme.v1') === 'dark',
  accent: localStorage.getItem('todo.accent.v1') || '#6254d9',
  smart: true,
});
let undo = null;
let toastTimer;
let editing = null;
let dragging = null;
let store;
let studioController=null;
try {
  store = new Workspace(replaced, accountStatus);
} catch (error) {
  alert('Сохранённые данные не удалось прочитать. Они остались без изменений. ' + error.message);
  throw error;
}

for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
for (const dialog of document.querySelectorAll('dialog')) {
  const close = document.createElement('button');
  close.className = 'icon close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Закрыть');
  close.innerHTML = icon('close');
  close.onclick = () => dialog.close();
  dialog.prepend(close);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

$('new-fields').innerHTML = fields('new-');
$('edit-fields').innerHTML = fields('edit-');
$('sort-select').value = ui.sort;
$('smart').checked = settings.smart;

function message(text, reversible = false) {
  const host = document.querySelector('dialog[open]') || document.body;
  host.append($('toast'));
  $('message').textContent = text;
  $('undo').hidden = !reversible;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, reversible ? 6500 : 5500);
}
$('dismiss').onclick = () => { $('toast').hidden = true; };

function repaint() {
  render(store.data, ui);
  const old = $('new-category').value;
  $('new-category').innerHTML = choices(store.data.categories);
  if (store.data.categories.includes(old)) $('new-category').value = old;
  if (ui.view === 'studio') {
    if (!studioController) studioController=mountTaskStudio($('task-studio'),{
      getData:()=>structuredClone({...store.data,studio:store.data.studio||emptyStudio()}),
      change:(label,operation)=>change(label,draft=>{draft.studio??=emptyStudio();operation(draft);}),
      today:()=>ui.today,
      openTask:id=>{const task=store.data.tasks.find(t=>t.id===id);if(task)edit(task);},
    });
    else studioController.update();
  }
}

function resetSelection() {
  ui.selected.clear();
  ui.selecting = false;
}

function navigate(view, category = '') {
  Object.assign(ui, { view, category, query: '', filter: 'all' });
  resetSelection();
  $('search-input').value = '';
  menu(false);
  repaint();
  $('new-category').value = category || store.data.categories[0];
  $('new-deadline').value = view === 'calendar' ? ui.day : '';
  window.scrollTo(0, 0);
}

function replaced(background = false) {
  undo = null;
  $('toast').hidden = true;
  resetSelection();
  if (background) {
    repaint();
  } else {
    ui.open.clear();
    studioController?.destroy(); studioController=null;
    $('edit').close();
    navigate('all');
    resetForm();
  }
  accountStatus();
}

function change(label, operation) {
  const data = structuredClone(store.data);
  const before = store.data;
  try {
    operation(data);
    data.studio=normalizeStudio(data.studio,data.tasks);
    store.save(data);
    undo = before;
  } catch (error) {
    repaint();
    message('Не удалось сохранить. ' + error.message);
    return false;
  }
  resetSelection();
  animateChanges(before);
  message(label, true);
  return true;
}

// Keep the DOM update synchronous so rapid clicks and undo always see current data.
function animateChanges(before) {
  if (ui.view==='studio'||matchMedia('(prefers-reduced-motion: reduce)').matches) return repaint();
  const old = new Map(before.tasks.map(task => [task.id, task.completed]));
  const rows = new Map([...list.children].map(row => [row.dataset.id, { row, rect: row.getBoundingClientRect() }]));
  repaint();
  for (const row of list.children) {
    const id = row.dataset.id;
    const rect = rows.get(id)?.rect;
    rows.delete(id);
    const offset = rect ? rect.top - row.getBoundingClientRect().top : 10;
    if (offset) {
      row.animate([
        { transform: 'translateY(' + offset + 'px)', opacity: rect ? 1 : 0 },
        { transform: 'none', opacity: 1 },
      ], { duration: 200, easing: 'ease-out' });
    }
    if (!old.get(id) && row.classList.contains('done')) {
      row.querySelector('.task-checkbox')?.animate(
        [{ transform: 'scale(.7)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], 260,
      );
    }
  }
  for (const { row, rect } of rows.values()) {
    if (rect.bottom < 0 || rect.top > innerHeight) continue;
    const ghost = document.createElement('div');
    ghost.className = 'leaving ' + row.className;
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.top = rect.top + 'px';
    ghost.style.left = rect.left + 'px';
    ghost.style.width = rect.width + 'px';
    ghost.append(...row.childNodes);
    document.body.append(ghost);
    ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(15px)' }],
      { duration: 150, easing: 'ease-out' }).onfinish = () => ghost.remove();
  }
}

function revert() {
  if (!undo) return;
  store.save(undo);
  undo = null;
  resetSelection();
  repaint();
  message('Действие отменено');
}
$('undo').onclick = revert;

function menu(open) {
  $('sidebar').classList.toggle('open', open);
  $('shade').hidden = !open;
  $('menu').setAttribute('aria-expanded', open);
  if (open) $('hide-menu').focus();
}
$('menu').onclick = () => menu(true);
$('hide-menu').onclick = $('shade').onclick = () => menu(false);
$('views').onclick = event => {
  const target = event.target.closest('[data-view]');
  if (target) navigate(target.dataset.view);
};
$('categories').onclick = event => {
  const target = event.target.closest('[data-category]');
  if (target) navigate('category', store.data.categories[target.dataset.category]);
};
$('add-category').onclick = () => {
  menu(false);
  $('category-name').value = '';
  $('category').showModal();
};
$('category-form').onsubmit = event => {
  event.preventDefault();
  let category;
  if (change('Категория добавлена', data => { category = addCategory(data, $('category-name').value); })) {
    $('category').close();
    navigate('category', category);
    message('Категория добавлена', true);
    $('task-input').focus();
  }
};

const keys = ['category', 'priority', 'deadline', 'time', 'repeat'];
function setFields(prefix, values) {
  for (const key of keys) $(prefix + key).value = values[key] || '';
}
function getFields(prefix) {
  return Object.fromEntries(keys.map(key => [key, $(prefix + key).value]));
}
function resetForm() {
  setFields('new-', {
    category: ui.category || store.data.categories[0], priority: 'medium', repeat: 'none',
    deadline: ui.view === 'calendar' ? ui.day : '',
  });
  $('task-input').value = '';
  $('parsed').hidden = true;
}
function parse() {
  const title = $('task-input').value.trim();
  return $('smart').checked ? parseInput(title, ui.today) : { title };
}
function showParsed() {
  const text = preview(parse());
  $('parsed').textContent = text;
  $('parsed').hidden = !text;
}
$('task-input').oninput = showParsed;
$('smart').onchange = () => {
  settings.smart = $('smart').checked;
  write('todo.v4.preferences', settings);
  showParsed();
};
$('details').onclick = () => {
  $('parameters').hidden = !$('parameters').hidden;
  $('details').setAttribute('aria-expanded', !$('parameters').hidden);
};
$('task-form').onsubmit = event => {
  event.preventDefault();
  const values = { ...getFields('new-'), ...parse() };
  if (!values.title) return;
  values.deadline = resolveDue(values);
  values.planned = ui.view === 'myDay' ? ui.today : '';
  values.pinned = ui.view === 'pinned';
  if (!change('Задача добавлена', data => {
    values.category = addCategory(data, values.category);
    data.tasks = addTask(data.tasks, values);
  })) return;
  if (ui.view === 'calendar' && values.deadline) ui.day = values.deadline;
  if (['completed', 'overdue'].includes(ui.view) || (ui.view === 'calendar' && !values.deadline)) navigate('all');
  else navigate(ui.view, ui.category ? values.category : '');
  resetForm();
  $('task-input').focus();
};

$('search-input').oninput = event => {
  ui.query = event.target.value;
  resetSelection();
  repaint();
};
$('sort-select').onchange = event => {
  ui.sort = event.target.value;
  write('todo.v4.sort', ui.sort);
  repaint();
};
$('filters').onclick = event => {
  if (!event.target.dataset.filter) return;
  ui.filter = event.target.dataset.filter;
  resetSelection();
  repaint();
};
$('calendar').onclick = event => {
  const b = event.target.closest('button');
  if (!b) return;
  ui.day = b.dataset.day || shiftMonth(ui.day, Number(b.dataset.move));
  $('new-deadline').value = ui.day;
  resetSelection();
  repaint();
};
$('analytics').onclick = event => {
  if (event.target.dataset.days) {
    ui.period = Number(event.target.dataset.days);
    repaint();
  }
};

function stepField(step = { title: '', completed: false }) {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = '<input type="checkbox" aria-label="Готово"><input type="text" aria-label="Подзадача" placeholder="Подзадача" maxlength="160">' +
    '<button type="button" class="icon" aria-label="Убрать подзадачу">' + icon('close', 16) + '</button>';
  row.children[0].checked = step.completed;
  row.children[1].value = step.title;
  row.children[2].onclick = () => row.remove();
  $('steps').append(row);
  return row.children[1];
}
$('new-step').onclick = () => stepField().focus();
function edit(task) {
  editing = task.id;
  $('edit-category').innerHTML = choices(store.data.categories);
  setFields('edit-', task);
  $('edit-title').value = task.title;
  $('edit-notes').value = task.notes;
  $('edit-pinned').checked = task.pinned;
  $('edit-planned').checked = task.planned === ui.today;
  $('steps').replaceChildren();
  task.subtasks.forEach(stepField);
  $('edit').showModal();
}
$('edit-form').onsubmit = event => {
  event.preventDefault();
  const values = getFields('edit-');
  values.title = $('edit-title').value.trim();
  if (!values.title) return message('Введите название задачи.');
  values.notes = $('edit-notes').value.trim();
  values.deadline = resolveDue(values);
  values.pinned = $('edit-pinned').checked;
  values.planned = $('edit-planned').checked ? ui.today : '';
  values.subtasks = [...$('steps').children].map(row => ({
    title: row.children[1].value.trim(), completed: row.children[0].checked,
  })).filter(item => item.title);
  $('edit').close();
  change('Задача изменена', data => { data.tasks = updateTask(data.tasks, editing, values); });
};
$('delete-task').onclick = () => {
  $('edit').close();
  change('Задача удалена', data => { data.tasks = deleteManyTasks(data.tasks, [editing]); });
};

const list = $('task-list');
const taskFor = el => store.data.tasks.find(t => t.id === el.closest('li')?.dataset.id);
list.onclick = event => {
  const action = event.target.closest('button')?.dataset.action;
  if (!action) return;
  const task = taskFor(event.target);
  if (action === 'edit') edit(task);
  if (action === 'expand') {
    if (ui.open.has(task.id)) ui.open.delete(task.id);
    else ui.open.add(task.id);
    repaint();
  }
  if (action === 'pin' || action === 'day') {
    const patch = action === 'pin' ? { pinned: !task.pinned } : { planned: task.planned === ui.today ? '' : ui.today };
    change('Задача обновлена', data => { data.tasks = updateTask(data.tasks, task.id, patch); });
  }
};
list.onchange = event => {
  const input = event.target;
  const task = taskFor(input);
  if (input.classList.contains('bulk-check')) {
    if (input.checked) ui.selected.add(task.id);
    else ui.selected.delete(task.id);
    repaint();
  } else if (input.hasAttribute('data-step')) {
    change('Подзадача обновлена', data => {
      data.tasks.find(t => t.id === task.id).subtasks[input.dataset.step].completed = input.checked;
    });
  } else {
    change(task.completed ? 'Задача возвращена' : 'Задача выполнена', data => {
      data.tasks = toggleTask(data.tasks, task.id);
    });
  }
};
list.ondragstart = event => {
  const task = taskFor(event.target);
  if (!task || ui.sort !== 'manual' || ui.selecting) return event.preventDefault();
  dragging = task.id;
  event.dataTransfer.setData('text/plain', dragging);
};
list.ondragover = event => { if (dragging) event.preventDefault(); };
list.ondragend = () => { dragging = null; };
list.ondrop = event => {
  event.preventDefault();
  const target = taskFor(event.target);
  if (!target || !dragging || target.id === dragging) return;
  if (target.pinned !== store.data.tasks.find(t => t.id === dragging)?.pinned) {
    return message('Закреплённые задачи перемещаются отдельно.');
  }
  change('Порядок изменён', data => { data.tasks = moveTask(data.tasks, dragging, target.id); });
  dragging = null;
};
$('select').onclick = $('finish-select').onclick = () => {
  ui.selecting = !ui.selecting;
  ui.selected.clear();
  repaint();
};
$('bulk-complete').onclick = () => change('Задачи выполнены', data => {
  data.tasks = completeMany(data.tasks, ui.selected);
});
$('bulk-delete').onclick = () => change('Задачи удалены', data => {
  data.tasks = deleteManyTasks(data.tasks, ui.selected);
});
$('clear-done').onclick = () => change('Список очищен. История сохранена.', data => {
  Object.assign(data, archiveCompleted(data.tasks, data.history));
});

function theme() {
  const root = document.documentElement;
  root.dataset.theme = settings.dark ? 'dark' : 'light';
  if (!/^#[a-f0-9]{6}$/i.test(settings.accent)) settings.accent = '#6254d9';
  const rgb = settings.accent.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
  const [r, g, b] = rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  root.style.setProperty('--on-brand', luminance > 0.179 ? '#101122' : '#fff');
  root.style.setProperty('--brand', settings.accent);
  root.style.setProperty('--primary', settings.dark ? 'color-mix(in srgb, var(--brand) 44%, #efedff)'
    : luminance > 0.2 ? 'color-mix(in srgb, var(--brand) 40%, #191638)' : 'var(--brand)');
  $('accent-input').value = settings.accent;
  $('theme-toggle').innerHTML = icon(settings.dark ? 'sun' : 'moon');
  write('todo.v4.preferences', settings);
}
$('theme-toggle').onclick = () => { settings.dark = !settings.dark; theme(); };
$('accent-input').oninput = event => { settings.accent = event.target.value; theme(); };
$('settings-button').onclick = () => { menu(false); $('settings').showModal(); };

let dayPlan = [];
function refreshDayPlan() {
  const estimates=Object.fromEntries([...$('plan-estimates').querySelectorAll('input')].map(el=>[el.dataset.task,Number(el.value)]));
  const result=$('plan-result');result.replaceChildren();
  try {
    const plan=planDay(store.data.tasks,ui.today,$('plan-start').value,$('plan-minutes').valueAsNumber,estimates);
    const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    dayPlan=plan.blocks.map(b=>b.task.id);
    for(const block of plan.blocks) {
      const row=document.createElement('p');row.textContent=time(block.start)+' – '+time(block.end)+' · '+block.task.title;result.append(row);
    }
    const note=document.createElement('p');note.textContent='Не поместилось: '+plan.omitted.length+' · Осталось '+plan.remaining+' мин.';result.append(note);
    $('plan-apply').disabled=!dayPlan.length;
  } catch(error) { dayPlan=[];$('plan-apply').disabled=true;result.textContent=error.message; }
}
$('day-planner').onclick=()=>{
  const list=$('plan-estimates');list.replaceChildren();dayPlan=[];
  for(const task of store.data.tasks.filter(t=>!t.completed)) {
    const row=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input');
    name.textContent=task.title;input.type='number';input.min=5;input.max=720;input.value=25;input.dataset.task=task.id;input.setAttribute('aria-label','Минуты: '+task.title);
    row.append(name,input);list.append(row);
  }
  $('day-planner-dialog').showModal();refreshDayPlan();
};
$('plan-preview').onclick=refreshDayPlan;
$('plan-apply').onclick=()=>{
  const ids=new Set(dayPlan);
  if(change('План дня обновлён', data=>{data.tasks=data.tasks.map(t=>ids.has(t.id)&&!t.completed?{...t,planned:ui.today}:t)})){
    $('day-planner-dialog').close();navigate('myDay');
  }
};
function backup() {
  const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'todo-' + ui.today + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$('export').onclick = $('backup').onclick = backup;
$('export-calendar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([calendarFile(store.data.tasks)], {type:'text/calendar;charset=utf-8'}));
  a.download = 'todo-' + ui.today + '.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('import').onclick = () => $('import-file').click();
$('import-file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    const data = sanitizeData(JSON.parse(await file.text()));
    if (!confirm('Заменить текущий список, историю и данные Task Studio? Задач в файле — ' + data.tasks.length + '.')) return;
    $('settings').close();
    if (change('Задачи импортированы', draft => Object.assign(draft, data))) navigate('all');
  } catch (error) {
    message('Импорт не удался. ' + error.message);
  }
};

function accountStatus() {
  const name = store.account?.name;
  $('profile').textContent = name || 'Гость';
  $('status').textContent = store.status;
  $('account-state').textContent = (name ? name + ' · ' : '') + store.status;
  $('session').hidden = !name;
  $('register').hidden = $('copy-option').hidden = !!name;
  $('conflict').hidden = !store.conflict;
  $('login').readOnly = !!name;
  if (name) $('login').value = name;
  $('auth').hidden = !!name && !store.reauth;
}
$('account-button').onclick = () => {
  menu(false);
  accountStatus();
  $('account').showModal();
};
async function accountAction(operation) {
  const buttons = $('account').querySelectorAll('button:not(.close)');
  buttons.forEach(b => { b.disabled = true; });
  try {
    await operation();
    accountStatus();
  } catch (error) {
    message(error.message);
  } finally {
    buttons.forEach(b => { b.disabled = false; });
    $('password').value = '';
  }
}
$('auth').onsubmit = event => {
  event.preventDefault();
  accountAction(() => store.signIn(event.submitter?.value || 'login',
    $('login').value.trim().toLowerCase(), $('password').value, $('copy').checked));
};
$('sync').onclick = () => accountAction(() => store.sync());
$('logout').onclick = () => accountAction(() => store.signOut());
$('keep-local').onclick = () => accountAction(() => store.resolve(true));
$('keep-remote').onclick = () => accountAction(() => store.resolve(false));
function sync() {
  $('offline').hidden = navigator.onLine;
  if (navigator.onLine && !$('edit').open && !document.hidden) store.sync();
}
window.addEventListener('online', sync);
window.addEventListener('offline', sync);
window.addEventListener('focus', sync);
document.addEventListener('visibilitychange', sync);
setInterval(sync, 30000);
window.addEventListener('storage', event => {
  if (event.key === 'todo.v4.session' || (!store.account && event.key === 'todo.v4.local')) {
    const previous = store.account?.name;
    store.load();
    replaced(previous === store.account?.name);
  }
});

document.addEventListener('keydown', event => {
  if (document.querySelector('dialog[open]')) return;
  const typing = event.target.matches('input, textarea, select');
  const mod = event.ctrlKey || event.metaKey;
  if (event.key === 'Escape') {
    menu(false);
    $('task-input').value = $('search-input').value = ui.query = '';
    showParsed();
    repaint();
  } else if (mod && event.code === 'KeyK') {
    event.preventDefault();
    if (['stats','studio'].includes(ui.view)) navigate('all');
    $('search-input').focus();
  } else if (!typing && event.key === '/') {
    event.preventDefault();
    if (['stats','studio'].includes(ui.view)) navigate('all');
    $('task-input').focus();
  } else if (mod && event.code === 'KeyZ' && (!typing || !event.target.value)) {
    event.preventDefault();
    revert();
  }
});

theme();
accountStatus();
repaint();
resetForm();
sync();
setupFocus(store, message, () => {
  if (dayKey() !== ui.today) {
    ui.today = dayKey();
    repaint();
  }
});
$('focus-task').onclick = () => {
  $('edit-form').requestSubmit();
  if (!$('edit').open) {
    $('focus').click();
    $('timer-task').value = editing;
    $('timer-task').dispatchEvent(new Event('change'));
  }
};

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').then(registration => {
    const offer = () => {
      if (!registration.waiting || !navigator.serviceWorker.controller) return;
      $('update').hidden = false;
      $('update').onclick = () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        registration.waiting.postMessage('activate');
      };
    };
    offer();
    registration.addEventListener('updatefound', () => {
      registration.installing?.addEventListener('statechange', offer);
    });
  }).catch(() => message('Офлайн-кеш недоступен.'));
}
