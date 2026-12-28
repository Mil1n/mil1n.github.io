/* Time Studio is a local workspace with storage independent from the original timers. */
import * as worklog from './studio-worklog.js';
import * as planner from './studio-day.js';
import * as budget from './studio-budget.js';
import * as deadlines from './studio-deadlines.js';
import * as reports from './studio-reports.js';

const key = 'ultimateTimer.studio.v1';
const keys = ['worklog', 'day-planner', 'time-budget', 'deadlines'];
const maxSize = 2_000_000;
const features = [
  { id: 'work', ru: 'Рабочее время', en: 'Work log', symbol: '◷', module: worklog },
  { id: 'day', ru: 'План дня', en: 'Day planner', symbol: '▦', module: planner },
  { id: 'budget', ru: 'Бюджет времени', en: 'Time budgets', symbol: '◎', module: budget },
  { id: 'deadlines', ru: 'Дедлайны', en: 'Deadlines', symbol: '◇', module: deadlines },
  { id: 'reports', ru: 'Отчёты', en: 'Reports', symbol: '≡', module: reports }
];

function decode(text) {
  if (text == null) return {};
  if (typeof text !== 'string' || text.length > maxSize) throw Error('Invalid Studio storage');
  const value = JSON.parse(text);
  if (!value || Array.isArray(value) || typeof value !== 'object' ||
      Object.keys(value).some(k => !keys.includes(k))) throw Error('Invalid Studio storage');
  return value;
}
const schema = 'ultimate-timer-studio-v1';
const validators = {
  worklog: worklog.normalizeWorkEntries,
  'day-planner': planner.validatePlan,
  'time-budget': budget.normalizeBudgets,
  deadlines: deadlines.normalizeDeadlines
};
const canonical = value => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.keys(value).sort().map(k => [k,canonical(value[k])]));
  return value;
};
const canonicalRows = rows => rows.map(row => JSON.stringify(canonical(row))).sort();
function normalizeData(raw, strict = false) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).some(k => !keys.includes(k))) throw Error('Invalid Studio backup');
  const data = {};
  for (const k of keys) {
    const rows = Object.hasOwn(raw,k) ? raw[k] : [];
    if (!Array.isArray(rows) || typeof validators[k] !== 'function') throw Error('Invalid Studio records');
    const valid = validators[k](rows);
    if (!Array.isArray(valid) || valid.length !== rows.length) throw Error('Invalid Studio records');
    if (strict && JSON.stringify(canonicalRows(rows)) !== JSON.stringify(canonicalRows(valid))) throw Error('Invalid Studio record fields');
    data[k] = valid;
  }
  return data;
}
export function serializeStudioBackup(raw) {
  const text = JSON.stringify({ schema, data: normalizeData(raw) }, null, 2);
  if (new TextEncoder().encode(text).length > maxSize) throw Error('Studio backup too large');
  return text;
}
export function parseStudioBackup(text) {
  if (typeof text !== 'string' || text.length > maxSize || new TextEncoder().encode(text).length > maxSize) throw Error('Studio backup too large');
  const parsed = JSON.parse(text);
  if (!parsed || parsed.schema !== schema || Object.keys(parsed).length !== 2 ||
      !parsed.data || Object.keys(parsed.data).length !== keys.length) throw Error('Invalid Studio backup');
  return normalizeData(parsed.data, true);
}
function read() { return decode(localStorage.getItem(key)); }
function write(data) {
  const serialized = JSON.stringify(data);
  if (serialized.length > maxSize) throw Error('Studio storage limit');
  localStorage.setItem(key, serialized);
}
function download(name, text, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = String(name).replace(/[^\p{L}\p{N}._-]/gu, '_').slice(0, 120);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function stamp(state) {
  return [state.history.length, state.history[0]?.at, state.tasks.length, state.selectedTask].join(':');
}

export function mountStudio(container, getState) {
  const lang = getState().settings.lang === 'en' ? 'en' : 'ru';
  const tr = (ru, en) => lang === 'en' ? en : ru;
  let active = 'work', cleanups = [], destroyed = false, currentStamp = stamp(getState());
  const make = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const button = (text, fn, cls = 'ts-button') => {
    const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b;
  };
  const host = make('section','ts-host'); host.id = 'studio-host';
  const hero = make('div','ts-hero');
  hero.append(make('small','ts-eyebrow','ULTIMATE TIMER / TIME STUDIO'),
    make('h1','',tr('Время под контролем','Take control of your time')),
    make('p','',tr('Работа, планы, недельные цели и важные даты в одном месте. Запущенные таймеры продолжают отсчёт.','Work, plans, weekly targets and key dates in one place. Running timers continue in the background.')));
  const tabs = make('div','ts-tabs'); tabs.setAttribute('role','group'); tabs.setAttribute('aria-label','Time Studio');
  const strip = make('div','ts-actionbar');
  const status = make('p','ts-status'); status.setAttribute('role','status');
  const body = make('div','ts-content'); body.id = 'studio-content';
  const refresh = button(tr('Обновить расчёты','Refresh calculations'), () => {
    if (confirm(tr('Обновить раздел? Несохранённые поля будут сброшены.', 'Refresh this section? Unsaved fields will reset.'))) select(active);
  });
  const file = make('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
  file.addEventListener('change', async () => {
    const selected = file.files?.[0]; file.value = '';
    if (!selected) return;
    try {
      if (selected.size > maxSize) throw Error('Studio backup too large');
      const data = parseStudioBackup(await selected.text());
      if (destroyed) return;
      const count = keys.reduce((n,k) => n + data[k].length,0);
      if (!confirm(tr('Заменить только данные Time Studio из резервной копии? Записей: ', 'Replace only Time Studio data from this backup? Records: ') + count + tr('. Старые таймеры и историю не меняем.', '. Existing timers and history will not change.'))) return;
      write(data);
      select(active);
      status.textContent = tr('Данные Time Studio восстановлены.', 'Time Studio data restored.');
    } catch { if (!destroyed) status.textContent = tr('Некорректная копия или недоступное хранилище. Старые данные не изменены.', 'Invalid backup or unavailable storage. Existing data was not changed.'); }
  });
  const exportBtn = button(tr('Копия Studio JSON','Studio JSON backup'), () => {
    try { download('ultimate-timer-studio.json',serializeStudioBackup(read()),'application/json'); }
    catch { status.textContent = tr('Не удалось создать копию. Данные не изменены.','Could not create backup. Data was not changed.'); }
  });
  const importBtn = button(tr('Импорт Studio JSON','Import Studio JSON'), () => file.click());
  strip.append(refresh,exportBtn,importBtn,file);
  const privacy = make('p','ts-footnote',tr('Данные Time Studio остаются в этом браузере отдельно от старых таймеров. Новые записи не изменяют историю сессий.', 'Time Studio data stays in this browser separately from existing timers. New records do not modify session history.'));
  host.append(hero,tabs,strip,status,body,privacy);
  container.replaceChildren(host);
  const ctx = {
    root: body, lang, tr,
    getHistory: () => structuredClone(getState().history),
    getTasks: () => structuredClone(getState().tasks),
    load(name, fallback) {
      if (!keys.includes(name)) return fallback;
      try { return read()[name] ?? fallback; }
      catch { status.textContent = tr('Данные Studio повреждены или хранилище недоступно. Ничего не перезаписано.','Studio storage may be damaged or unavailable. Nothing was overwritten.'); return fallback; }
    },
    save(name, value) {
      if (!keys.includes(name)) return false;
      try { const data = read(); data[name] = value; write(data); return true; }
      catch { status.textContent = tr('Не удалось сохранить данные Studio.','Unable to save Studio data.'); return false; }
    },
    onCleanup(fn) { if (typeof fn === 'function') cleanups.push(fn); },
    download
  };
  function cleanup() {
    for (const fn of cleanups.splice(0)) { try { fn(); } catch { /* Releasing a local view must not interrupt timers. */ } }
  }
  const controls = [];
  function select(id) {
    if (destroyed) return;
    cleanup();
    active = id;
    body.replaceChildren();
    currentStamp = stamp(getState());
    status.textContent = '';
    for (const b of controls) b.setAttribute('aria-pressed',String(b.dataset.studioTab === id));
    try { features.find(f => f.id === id).module.mount(ctx); }
    catch (error) {
      console.error('Time Studio', id, error);
      body.append(make('p','ts-error',tr('Не удалось открыть раздел. Попробуйте снова.','Unable to open this section. Try again.')));
    }
  }
  for (const f of features) {
    const b = button(f.symbol + ' ' + tr(f.ru,f.en), () => select(f.id), 'ts-tab');
    b.dataset.studioTab = f.id;
    tabs.append(b); controls.push(b);
  }
  select(active);
  return {
    lang,
    refreshIfNeeded() {
      if (!destroyed && stamp(getState()) !== currentStamp) {
        status.textContent = tr('История таймеров изменилась. Обновите расчёты, когда закончите ввод.','Timer history changed. Refresh calculations when you finish editing.');
      }
    },
    dispose() { destroyed = true; cleanup(); }
  };
}
