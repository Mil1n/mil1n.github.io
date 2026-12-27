// Formula-like text must remain data when opened in a spreadsheet.
export function csvField(value) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function buildNotebookCsv(lines, results) {
  return ['line,expression,result,error', ...lines.map((expr, i) =>
    [i + 1, expr, results[i]?.error ? '' : results[i]?.rendered || '', results[i]?.error || ''].map(csvField).join(',')
  )].join('\n');
}

export function parseNotebookText(text) {
  if (typeof text !== 'string' || text.length > 200000) throw new RangeError('Файл слишком большой.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  if (lines.length > 200 || lines.some(line => line.length > 4096)) throw new RangeError('Не более 200 строк по 4096 символов.');
  return lines;
}
export function buildHistoryCsv(history) {
  const field = csvField;
  return 'expr,result,created_at\n' + history.map(h =>
    [h.expr, h.result, h.at || ''].map(field).join(',')
  ).join('\n');
}

export const buildHistoryJson = history => JSON.stringify(history, null, 2);

export function addHistory(history, expr, result) {
  history.unshift({ expr, result, at: new Date().toISOString() });
  history.splice(30);
}

export function toggleFavorite(favorites, expr) {
  const index = favorites.indexOf(expr);
  if (index < 0) favorites.unshift(expr);
  else favorites.splice(index, 1);
}

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem('calc_' + key);
    if (raw == null) return fallback;
    if (typeof fallback === 'string') return raw;
    const value = JSON.parse(raw);
    if (value && typeof value === 'object' && Array.isArray(value) === Array.isArray(fallback)) return value;
  } catch {
    // A corrupt entry or blocked storage must not prevent startup.
  }
  return fallback;
}

export function save(key, value) {
  try {
    localStorage.setItem('calc_' + key, typeof value === 'string' ? value : JSON.stringify(value));
  } catch {
    window.dispatchEvent(new Event('storage-unavailable'));
  }
}
