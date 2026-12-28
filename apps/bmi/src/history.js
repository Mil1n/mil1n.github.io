(function (root) {
  const bmi = typeof module !== 'undefined' ? require('./bmi') : root.BMICalculator;
  const HISTORY_STORAGE_KEY = 'bmi-calculator-history';
  const HISTORY_LIMIT = 1000;

  function createHistoryItem(result, createdAt = new Date()) {
    return {
      id: crypto.getRandomValues(new Uint32Array(4)).join('-'),
      createdAt: createdAt.toISOString(),
      bmi: result.bmi,
      isChildOrTeen: result.isChildOrTeen,
      height: result.heightMeters * 100,
      weight: result.weightKg
    };
  }

  function getHistory(storage = root.localStorage) {
    try {
      const data = JSON.parse(storage.getItem(HISTORY_STORAGE_KEY));
      if (!Array.isArray(data)) return [];
      // Old records included adult categories even for children. Keep only the measurements.
      return data.filter(item =>
        typeof item?.id === 'string' && Number.isFinite(Date.parse(item.createdAt)) &&
        [item.bmi, item.height, item.weight].every(n => Number.isFinite(n) && n > 0)
      ).map(({ id, createdAt, bmi, height, weight, isChildOrTeen }) => ({
        id, createdAt, bmi, height, weight,
        isChildOrTeen: typeof isChildOrTeen === 'boolean' ? isChildOrTeen : null
      }));
    } catch {
      return [];
    }
  }

  function categoryLabel(item, lang = 'ru') {
    if (item.isChildOrTeen === null || item.isChildOrTeen === undefined) return '—';
    if (item.isChildOrTeen) return lang === 'ru' ? 'До 18 лет' : 'Under 18';
    return bmi.getCategory(item.bmi, lang).title;
  }

  function isSameMeasurement(a, b) {
    return Boolean(a && b && a.height === b.height && a.weight === b.weight &&
      a.isChildOrTeen === b.isChildOrTeen &&
      new Date(a.createdAt).toDateString() === new Date(b.createdAt).toDateString());
  }

  function saveHistory(history, storage = root.localStorage) {
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    return history;
  }

  function addHistoryItem(result, storage = root.localStorage, createdAt = new Date()) {
    const item = createHistoryItem(result, createdAt);
    const history = getHistory(storage);
    if (isSameMeasurement(item, history[0])) history.shift();
    return saveHistory([item, ...history].slice(0, HISTORY_LIMIT), storage);
  }

  function removeHistoryItem(id, storage = root.localStorage) {
    return saveHistory(getHistory(storage).filter(item => item.id !== id), storage);
  }

  function clearHistory(storage = root.localStorage) {
    storage.removeItem(HISTORY_STORAGE_KEY);
    return [];
  }

  function filterHistory(history, period, now = new Date()) {
    const days = { week: 7, month: 30, year: 365 }[period];
    if (!days) return history;
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - days + 1);
    return history.filter(item => {
      const date = new Date(item.createdAt);
      return date >= start && date <= now;
    });
  }

  function previousMeasurement(history, current) {
    const index = history.findIndex(item => item.id === current.id);
    if (index < 0) return null;
    return history.slice(index + 1).find(item => item.isChildOrTeen === current.isChildOrTeen) || null;
  }

  const dateFormats = {};
  function formatHistoryDate(value, lang = 'ru') {
    dateFormats[lang] ??= new Intl.DateTimeFormat(lang, {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
    return dateFormats[lang].format(new Date(value));
  }

  // Imported files contain measurements only. Recalculate BMI and reject invalid history.
  function mergeHistoryBackup(text, current) {
    if (typeof text !== 'string' || text.length > 500000) throw new RangeError('Invalid backup');
    const data = JSON.parse(text);
    if (data?.version !== 1 || !Array.isArray(data.measurements) || data.measurements.length > HISTORY_LIMIT) throw new RangeError('Invalid backup');
    const incoming = data.measurements.map(item => {
      if (!item || typeof item.id !== 'string' || !/^[\w-]{1,128}$/.test(item.id) ||
        typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt)) ||
        !Number.isFinite(item.height) || item.height < 50 || item.height > 250 ||
        !Number.isFinite(item.weight) || item.weight < 2 || item.weight > 500 ||
        ![null, true, false].includes(item.isChildOrTeen)) throw new RangeError('Invalid measurement');
      return {id:item.id, createdAt:new Date(item.createdAt).toISOString(), height:item.height, weight:item.weight,
        bmi:bmi.calculateBmi(item.weight, item.height / 100), isChildOrTeen:item.isChildOrTeen};
    });
    const map = new Map(current.map(item => [item.id, item]));
    for (const item of incoming) if (!map.has(item.id)) map.set(item.id, item);
    return [...map.values()].sort((a,b) => Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,HISTORY_LIMIT);
  }

  const JOURNAL_KEY = 'bmi-wellness-journal-v1';
  function journalEntry(date, mood, sleep, note) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date ||
        !['good','okay','low'].includes(mood) || sleep!==null&&(!Number.isFinite(sleep)||sleep<0||sleep>24) ||
        typeof note!=='string'||note.length>400) throw new RangeError('Invalid journal entry');
    return {date,mood,sleep,note:note.trim()};
  }
  function readJournal(storage = root.localStorage) {
    try {const records=JSON.parse(storage.getItem(JOURNAL_KEY));return Array.isArray(records)?records.slice(0,365).flatMap(e=>{try{return [journalEntry(e.date,e.mood,e.sleep,e.note)]}catch{return []}}):[];}catch{return []}
  }
  function saveJournal(entry, storage = root.localStorage) {
    const valid=journalEntry(entry.date,entry.mood,entry.sleep,entry.note);
    const rows=[valid,...readJournal(storage).filter(x=>x.date!==valid.date)].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,365);
    storage.setItem(JOURNAL_KEY,JSON.stringify(rows));return rows;
  }
  function deleteJournal(date, storage=root.localStorage) {
    const rows=readJournal(storage).filter(x=>x.date!==date);
    storage.setItem(JOURNAL_KEY,JSON.stringify(rows));return rows;
  }

  const historyBackup = history => JSON.stringify({version:1, measurements:history}, null, 2);

  function exportHistoryToCsv(history, lang = 'ru', units = 'metric') {
    const imperial = units === 'imperial';
    const header = lang === 'ru' ? ['Дата', 'BMI', 'Категория'] : ['Date', 'BMI', 'Category'];
    const [height, weight] = lang === 'ru' ? ['Рост', 'Вес'] : ['Height', 'Weight'];
    const [cm, kg] = lang === 'ru' ? ['см', 'кг'] : ['cm', 'kg'];
    if (imperial) header.push(height + ', ft', height + ', in', weight + ', lb');
    else header.push(height + ', ' + cm, weight + ', ' + kg);

    const rows = history.map(item => {
      const fields = [formatHistoryDate(item.createdAt, lang), item.bmi.toFixed(1), categoryLabel(item, lang)];
      if (imperial) {
        const { feet, inches } = bmi.toFeet(item.height / 100);
        return [...fields, feet, inches, bmi.toPounds(item.weight).toFixed(2)];
      }
      return [...fields, +item.height.toFixed(2), +item.weight.toFixed(2)];
    });
    return [header, ...rows].map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',')).join('\n');
  }

  const api = {
    HISTORY_LIMIT, HISTORY_STORAGE_KEY, addHistoryItem, clearHistory, createHistoryItem,
    exportHistoryToCsv, formatHistoryDate, getHistory, categoryLabel, filterHistory,
    previousMeasurement, isSameMeasurement, removeHistoryItem, saveHistory, historyBackup, mergeHistoryBackup, readJournal, saveJournal, deleteJournal
  };
  root.BMIHistory = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
