/* Time Studio: manually entered, local deadlines. No network or background alarms. */
const KEY = 'deadlines';
export const MAX_DEADLINES = 100;
const MAX_TITLE = 120;
const MINUTE = 60000;

function parts(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  if (year < 1970 || year > 9998 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const utc = Date.UTC(year, month - 1, day, hour, minute);
  const check = new Date(utc);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return { year, month, day, hour, minute, utc };
}
function localRoundtrip(timestamp, p) {
  const d = new Date(timestamp);
  return d.getFullYear() === p.year && d.getMonth() + 1 === p.month && d.getDate() === p.day &&
    d.getHours() === p.hour && d.getMinutes() === p.minute && d.getSeconds() === 0;
}
export function localZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'local'; } catch { return 'local'; }
}
export function offsetLabel(offsetMinutes) {
  const offset = -offsetMinutes;
  return 'UTC' + (offset < 0 ? '−' : '+') + String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0') + ':' + String(Math.abs(offset) % 60).padStart(2, '0');
}

/**
 * Resolve a wall-clock minute in the browser's current time zone. Collect
 * every observed nearby UTC offset and round-trip each candidate. Gaps have
 * zero instants; folds have multiple instants and require explicit selection.
 */
export function resolveLocal(value) {
  const p = parts(value);
  if (!p) return { kind: 'invalid', choices: [] };
  const offsets = new Set();
  for (let delta = -36 * 60; delta <= 36 * 60; delta += 30) {
    offsets.add(new Date(p.utc + delta * MINUTE).getTimezoneOffset());
  }
  const choices = [...offsets].flatMap(offsetMinutes => {
    const dueAt = p.utc + offsetMinutes * MINUTE;
    return Number.isInteger(offsetMinutes) && localRoundtrip(dueAt, p)
      ? [{ dueAt, offsetMinutes, local: value, zone: localZone() }] : [];
  }).sort((a, b) => a.dueAt - b.dueAt);
  return { kind: choices.length === 0 ? 'gap' : choices.length > 1 ? 'ambiguous' : 'valid', choices };
}
function cleanTitle(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.length <= MAX_TITLE && !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text) ? text : null;
}
function validateRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(value.id)) return null;
  const title = cleanTitle(value.title), p = parts(value.local);
  if (!title || !p || typeof value.zone !== 'string' || !/^[A-Za-z0-9._+/-]{1,100}$/.test(value.zone) || typeof value.done !== 'boolean') return null;
  if (!Number.isInteger(value.offsetMinutes) || Math.abs(value.offsetMinutes) > 24 * 60 || !Number.isSafeInteger(value.dueAt)) return null;
  if (value.dueAt !== p.utc + value.offsetMinutes * MINUTE) return null;
  return { id: value.id, title, dueAt: value.dueAt, local: value.local, zone: value.zone, offsetMinutes: value.offsetMinutes, done: value.done };
}
export function normalizeDeadlines(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set(), records = [];
  for (const raw of value.slice(0, MAX_DEADLINES * 2)) {
    const entry = validateRecord(raw);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id); records.push(entry);
    if (records.length === MAX_DEADLINES) break;
  }
  return records;
}
export function createDeadline(id, title, local, selectedDueAt) {
  const resolution = resolveLocal(local);
  const choice = resolution.kind === 'valid' ? resolution.choices[0] :
    resolution.kind === 'ambiguous' && Number.isSafeInteger(selectedDueAt) ? resolution.choices.find(item => item.dueAt === selectedDueAt) : null;
  return choice ? validateRecord({ id, title, ...choice, done: false }) : null;
}
export function editDeadline(previous, title, local, selectedDueAt) {
  const entry = validateRecord(previous);
  if (!entry) return null;
  // A title-only edit does not silently reinterpret the old time in a new zone.
  if (local === entry.local) return validateRecord({ ...entry, title });
  const changed = createDeadline(entry.id, title, local, selectedDueAt);
  return changed ? { ...changed, done: entry.done } : null;
}
export function remaining(dueAt, now = Date.now()) {
  const delta = dueAt - now;
  const seconds = delta >= 0 ? Math.ceil(delta / 1000) : Math.floor(-delta / 1000);
  return { overdue: delta < 0, days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
}
export function escapeIcsText(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\t/g, ' ');
}
export function foldIcsLine(line) {
  const encoder = new TextEncoder();
  const lines = [];
  let chunk = '', bytes = 0;
  // Iterate Unicode code points so folding never splits a UTF-8 sequence.
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) { lines.push(chunk); chunk = ' '; bytes = 1; }
    chunk += char; bytes += size;
  }
  return [...lines, chunk].join('\r\n');
}
function utcStamp(timestamp) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1970 || date.getUTCFullYear() > 9999) throw new RangeError('Invalid calendar timestamp');
  return date.toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';
}
export function deadlinesIcs(entries, now = Date.now()) {
  const records = normalizeDeadlines(entries);
  const dtstamp = utcStamp(now);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MIL1N//Time Studio//EN', 'CALSCALE:GREGORIAN'];
  for (const record of records) lines.push(
    'BEGIN:VEVENT',
    'UID:' + record.id + '@time-studio.mil1n.local',
    'DTSTAMP:' + dtstamp,
    'DTSTART:' + utcStamp(record.dueAt),
    'SUMMARY:' + escapeIcsText(record.title),
    'END:VEVENT',
  );
  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

export function mount(ctx) {
  const { root, load, save, download, onCleanup } = ctx;
  const tr = ctx.tr || ((ru, en) => ctx.lang === 'en' ? en : ru);
  const el = (tag, cls = '', text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, fn) => {
    const node = el('button', 'ts-button', text);
    node.type = 'button'; node.addEventListener('click', fn); return node;
  };
  const label = (name, input) => { const node = el('label', 'ts-field', name); node.append(input); return node; };
  const card = el('section', 'ts-card ts-deadlines');
  card.append(el('h2', '', tr('Дедлайны', 'Deadlines')),
    el('p', 'ts-note', tr('Отсчёт обновляется, пока открыт этот экран. Фоновые уведомления не гарантируются; экспорт ICS создаёт только файл для ручного импорта.',
      'Countdowns update while this screen is open. Background alerts are not guaranteed; ICS export creates a file for manual import only.')));
  let entries = [];
  const feedback = el('p', 'ts-status');
  feedback.setAttribute('role', 'status');
  try { entries = normalizeDeadlines(load(KEY, [])); }
  catch { feedback.textContent = tr('Не удалось прочитать локальные дедлайны.', 'Could not load local deadlines.'); }

  const form = el('form', 'ts-form');
  const title = el('input'); title.type = 'text'; title.maxLength = MAX_TITLE; title.required = true;
  title.placeholder = tr('Например: сдать проект', 'E.g. Submit project');
  const due = el('input'); due.type = 'datetime-local'; due.required = true; due.min = '1970-01-01T00:00'; due.max = '9998-12-31T23:59'; due.step = '60';
  const dateNote = el('p', 'ts-note');
  const foldSelect = el('select');
  const foldLabel = label(tr('Выбери одно время', 'Choose the exact time'), foldSelect);
  foldLabel.hidden = true;
  const actions = el('div', 'ts-actions');
  const submit = el('button', 'ts-button ts-primary', tr('Добавить', 'Add')); submit.type = 'submit';
  const cancel = button(tr('Отмена', 'Cancel'), () => clearForm());
  cancel.hidden = true;
  actions.append(submit, cancel);
  form.append(label(tr('Название', 'Title'), title), label(tr('Местное время', 'Local date and time'), due), dateNote, foldLabel, actions);
  const tools = el('div', 'ts-actions');
  const exportAll = button(tr('Скачать все ICS', 'Download all ICS'), () => exportCalendar(entries, 'deadlines.ics'));
  tools.append(exportAll);
  const list = el('div', 'ts-stack');
  card.append(form, feedback, tools, list); root.append(card);
  let editing = null;
  let countdowns = [];
  function setFeedback(text) { feedback.textContent = text; }
  function resolutionNote() {
    foldLabel.hidden = true; foldSelect.replaceChildren(); foldSelect.required = false;
    const previous = entries.find(record => record.id === editing);
    if (previous && due.value === previous.local) {
      dateNote.textContent = tr('Исходное время сохранено: ', 'Original time retained: ') + previous.zone + ' · ' + offsetLabel(previous.offsetMinutes);
      return;
    }
    const result = resolveLocal(due.value);
    dateNote.textContent = tr('Часовой пояс устройства: ', 'Device time zone: ') + localZone();
    if (result.kind === 'gap') dateNote.textContent += ' · ' + tr('Такого местного времени нет из-за перевода часов.', 'This local time does not exist due to a clock change.');
    if (result.kind === 'ambiguous') {
      dateNote.textContent += ' · ' + tr('Перевод часов: это время встречается дважды. Выбери нужное смещение UTC.', 'Clock change: this time occurs twice. Select the intended UTC offset.');
      foldLabel.hidden = false; foldSelect.required = true;
      const placeholder = el('option', '', tr('Выбери смещение', 'Select offset')); placeholder.value = ''; foldSelect.append(placeholder);
      for (const choice of result.choices) {
        const option = el('option', '', offsetLabel(choice.offsetMinutes) + ' · ' + new Date(choice.dueAt).toISOString());
        option.value = String(choice.dueAt); foldSelect.append(option);
      }
    }
  }
  due.addEventListener('input', resolutionNote);
  function clearForm() {
    editing = null; title.value = ''; due.value = ''; cancel.hidden = true;
    submit.textContent = tr('Добавить', 'Add'); resolutionNote();
  }
  function persist(next) {
    try {
      if (save(KEY, next) === false) throw new Error('Storage unavailable');
      entries = next; renderList(); return true;
    } catch { setFeedback(tr('Не удалось сохранить. Изменения не применены.', 'Could not save. Changes were not applied.')); return false; }
  }
  function newId() {
    let candidate;
    do {
      candidate = globalThis.crypto?.randomUUID?.() || ('d-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12));
    } while (entries.some(item => item.id === candidate));
    return candidate;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const previous = entries.find(record => record.id === editing);
    if (!previous && entries.length >= MAX_DEADLINES) { setFeedback(tr('Лимит: 100 дедлайнов.', 'Limit: 100 deadlines.')); return; }
    const selected = foldSelect.value ? Number(foldSelect.value) : undefined;
    const record = previous ? editDeadline(previous, title.value, due.value, selected) : createDeadline(newId(), title.value, due.value, selected);
    if (!record) { setFeedback(tr('Проверь название, дату, время и выбранное смещение UTC.', 'Check the title, date, time and selected UTC offset.')); return; }
    const next = previous ? entries.map(item => item.id === record.id ? record : item) : [...entries, record];
    if (persist(next)) { clearForm(); setFeedback(tr('Сохранено локально.', 'Saved locally.')); }
  });
  function exportCalendar(records, filename) {
    if (!records.length) return;
    try { download(filename, deadlinesIcs(records), 'text/calendar;charset=utf-8'); }
    catch { setFeedback(tr('Не удалось создать ICS.', 'Could not create ICS.')); }
  }
  function updateClocks() {
    const now = Date.now();
    for (const { record, node } of countdowns) {
      const value = remaining(record.dueAt, now);
      const time = [value.hours, value.minutes, value.seconds].map(n => String(n).padStart(2, '0')).join(':');
      node.textContent = (value.overdue ? tr('Просрочено на ', 'Overdue by ') : tr('Осталось ', 'Remaining ')) +
        (value.days ? value.days + tr(' д. ', ' d ') : '') + time;
      node.classList.toggle('ts-overdue', value.overdue);
    }
  }
  function renderList() {
    countdowns = []; list.replaceChildren(); exportAll.disabled = !entries.length;
    if (!entries.length) { list.append(el('p', 'ts-note', tr('Нет дедлайнов. Добавь первый.', 'No deadlines. Add your first.'))); return; }
    const sorted = entries.slice().sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt - b.dueAt);
    for (const record of sorted) {
      const row = el('article', 'ts-card ts-deadline');
      row.append(el('h3', '', record.title),
        el('p', 'ts-note', record.local.replace('T', ' ') + ' · ' + record.zone + ' · ' + offsetLabel(record.offsetMinutes)));
      const clock = el('p', 'ts-countdown');
      if (record.done) clock.textContent = tr('✓ Завершён', '✓ Done');
      else countdowns.push({ record, node: clock });
      const rowActions = el('div', 'ts-actions');
      rowActions.append(
        button(record.done ? tr('Вернуть', 'Reopen') : tr('Готово', 'Done'), () => {
          if (persist(entries.map(item => item.id === record.id ? { ...item, done: !item.done } : item))) setFeedback(tr('Сохранено локально.', 'Saved locally.'));
        }),
        button(tr('Изменить', 'Edit'), () => {
          editing = record.id; title.value = record.title; due.value = record.local;
          submit.textContent = tr('Сохранить', 'Save'); cancel.hidden = false; resolutionNote(); title.focus();
        }),
        button('ICS', () => exportCalendar([record], 'deadline.ics')),
        button(tr('Удалить', 'Delete'), () => {
          if (!globalThis.confirm(tr('Удалить этот дедлайн?', 'Delete this deadline?'))) return;
          if (persist(entries.filter(item => item.id !== record.id))) {
            if (editing === record.id) clearForm();
            setFeedback(tr('Удалено.', 'Deleted.'));
          }
        }),
      );
      row.append(clock, rowActions); list.append(row);
    }
    updateClocks();
  }
  resolutionNote(); renderList();
  const timer = globalThis.setInterval(updateClocks, 1000);
  onCleanup(() => globalThis.clearInterval(timer));
}
