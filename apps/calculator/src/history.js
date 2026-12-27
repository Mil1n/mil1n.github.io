export function buildHistoryCsv(history) {
  function field(text) {
    return '"' + text.replaceAll('"', '""') + '"';
  }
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
