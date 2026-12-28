const $ = selector => document.querySelector(selector);
const form = $('[data-bmi-form]');
const fields = form.elements;
const panel = $('[data-result-content]');
const themeQuery = matchMedia('(prefers-color-scheme: dark)');

// Keep the calculator usable if the browser blocks storage or runs out of space.
const memory = new Map();
const storage = {
  getItem(key) {
    if (memory.has(key)) return memory.get(key);
    try {
      return localStorage.getItem(key);
    } catch {
      $('#storage-warning').hidden = false;
      return null;
    }
  },
  setItem(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value);
      $('#storage-warning').hidden = false;
    }
  },
  removeItem(key) {
    this.setItem(key, null);
  }
};

let lang = storage.getItem('bmi-lang') === 'en' ? 'en' : 'ru';
let units = storage.getItem('bmi-units') === 'imperial' ? 'imperial' : 'metric';
let theme = storage.getItem('bmi-calculator-theme') || 'system';
let fmt = createFormat(lang, units);
let records = BMIHistory.getHistory(storage);
let period = 'all';
let visible = [];
let current = null;
let submitted = null;
let result = null;
let previous = null;
let converted = {};

function selectButtons(name, value) {
  document.querySelectorAll('[' + name + ']').forEach(button => {
    button.setAttribute('aria-pressed', button.getAttribute(name) === value);
  });
}

function updateTheme() {
  const dark = theme === 'dark' || (theme === 'system' && themeQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  selectButtons('data-theme-choice', theme);
}

function updateUnits() {
  const imperial = units === 'imperial';
  selectButtons('data-units', units);
  $('#height-unit').textContent = imperial ? 'ft' : fmt.t.cm;
  $('#height-help').textContent = imperial ? fmt.t.feetHelp : fmt.t.metricHelp;
  $('#weight-unit').textContent = imperial ? 'lb' : fmt.t.kg;
  fields.height.placeholder = imperial ? '5' : '175';
  fields.weight.placeholder = imperial ? '150' : '68';
  $('#extra-height').hidden = !imperial;
  fields.inches.disabled = !imperial;
}

// Preserve the exact measurement behind rounded display values until the field is edited.
function switchUnits(next) {
  if (units === next) return;
  converted.height ??= BMICalculator.normalizeHeight(fields.height.value, units, fields.inches.value);
  converted.weight ??= BMICalculator.normalizeWeight(fields.weight.value, units);
  units = next;
  storage.setItem('bmi-units', units);
  fmt = createFormat(lang, units);
  const { height, weight } = converted;
  const imperial = units === 'imperial';
  fields.inches.value = '';
  if (height && imperial) {
    const { feet, inches } = BMICalculator.toFeet(height);
    fields.height.value = feet;
    fields.inches.value = fmt.decimal(inches);
  } else {
    fields.height.value = height ? fmt.decimal(height * 100) : '';
  }
  fields.weight.value = weight ? fmt.decimal(imperial ? BMICalculator.toPounds(weight) : weight) : '';
  clearError();
  updateUnits();
  renderResult();
  renderHistory();
}

function inputValues() {
  const data = Object.fromEntries(new FormData(form));
  // Convert the unedited fields without applying the display rounding a second time.
  const height = converted.height ?? BMICalculator.normalizeHeight(data.height, units, data.inches);
  const weight = converted.weight ?? BMICalculator.normalizeWeight(data.weight, units);
  if (!height || !weight) return { ...data, units };
  return { ...data, height, weight, units: 'metric' };
}

function renderResult() {
  const age = BMICalculator.normalizeAge(fields.age.value);
  const minor = result ? result.isChildOrTeen : age !== null && age < 18;
  $('#extras').hidden = minor;
  $('#pdf').hidden = !result;
  $('.result [data-about]').hidden = !!result;
  $('#guidance').hidden = !result || minor;
  previous = current ? BMIHistory.previousMeasurement(records, current) : null;
  panel.innerHTML = resultView(result, current, previous, fmt, minor);
  $('#advice').innerHTML = result && !minor ? adviceView(result, fmt, age !== null) : '';
}

function renderHistory() {
  visible = BMIHistory.filterHistory(records, period);
  selectButtons('data-period', period);
  $('#history-content').innerHTML = historyView(visible, records.length > 0, fmt);
  $('.history-actions').hidden = false;
  $('[data-backup-history]').disabled = !records.length;
  $('[data-clear-history]').disabled = !records.length;
  $('[data-export-history]').disabled = !visible.length;
}

function renderJournal() {
  const list=$('#journal-list');list.replaceChildren();
  const rows=BMIHistory.readJournal(storage);
  for(const row of rows) {
    const article=document.createElement('article'),title=document.createElement('strong'),note=document.createElement('p'),remove=document.createElement('button');
    title.textContent=row.date+' · '+fmt.t[{good:'moodGood',okay:'moodOkay',low:'moodLow'}[row.mood]]+(row.sleep===null?'':' · '+row.sleep+' h');
    note.textContent=row.note; remove.className='link';remove.textContent=fmt.t.journalDelete;
    remove.onclick=()=>{if(confirm(fmt.t.journalDelete+'?')){BMIHistory.deleteJournal(row.date,storage);renderJournal()}};
    title.onclick=()=>{$('#journal-date').value=row.date;$('#journal-mood').value=row.mood;$('#journal-sleep').value=row.sleep??'';$('#journal-note').value=row.note};
    article.append(title,note,remove);list.append(article);
  }
  $('#journal-download').disabled=!rows.length;
}
const localToday=new Date();
$('#journal-date').value=[localToday.getFullYear(),String(localToday.getMonth()+1).padStart(2,'0'),String(localToday.getDate()).padStart(2,'0')].join('-');
$('#journal-form').onsubmit=e=>{
 e.preventDefault();
 try{BMIHistory.saveJournal({date:$('#journal-date').value,mood:$('#journal-mood').value,sleep:$('#journal-sleep').value===''?null:$('#journal-sleep').valueAsNumber,note:$('#journal-note').value},storage);renderJournal()}catch{alert(fmt.t.importError)}
};
$('#journal-download').onclick=()=>download(new Blob([JSON.stringify({version:1,journal:BMIHistory.readJournal(storage)},null,2)],{type:'application/json'}),'bmi-wellness-journal.json');

function localize() {
  fmt = createFormat(lang, units);
  document.documentElement.lang = lang;
  document.title = fmt.t.title + ' · BMI Calculator';
  $('#lang').value = lang;
  $('#lang-code').textContent = lang.toUpperCase();
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = fmt.t[el.dataset.i18n];
  });
  document.querySelectorAll('[data-label]').forEach(el => {
    el.title = fmt.t[el.dataset.label];
    el.setAttribute('aria-label', el.title);
  });
  clearError();
  if (submitted) result = BMICalculator.buildResult(submitted, lang);
  updateUnits();
  renderResult();
  renderHistory();
  renderJournal();
}

function clearError() {
  $('#error').textContent = '';
  form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
}

function invalidate() {
  clearError();
  submitted = current = result = null;
  renderResult();
}

form.addEventListener('input', event => {
  const name = event.target.name;
  if (name === 'inches' || name === 'height') delete converted.height;
  if (name === 'weight') delete converted.weight;
  if (result || name === 'age') invalidate();
  else clearError();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  clearError();
  const data = inputValues();
  const calculation = BMICalculator.buildResult(data, lang);
  if (calculation.error) {
    $('#error').textContent = calculation.error;
    fields[calculation.field].setAttribute('aria-invalid', 'true');
    fields[calculation.field].focus();
    return;
  }
  submitted = data;
  result = calculation;
  records = BMIHistory.addHistoryItem(result, storage);
  current = records[0];
  renderResult();
  renderHistory();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    panel.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 400);
  }
  panel.focus({ preventScroll: true });
  $('.result').scrollIntoView({ block: 'nearest' });
});

form.addEventListener('reset', () => {
  converted = {};
  $('#extras').open = false;
  queueMicrotask(invalidate);
});

function updateRecords(next) {
  records = next;
  if (current && !records.some(item => item.id === current.id)) invalidate();
  else renderResult();
  renderHistory();
}

window.addEventListener('storage', event => {
  if (!event.key || event.key === BMIHistory.HISTORY_STORAGE_KEY) {
    updateRecords(BMIHistory.getHistory(storage));
  }
});

$('#history-content').addEventListener('click', event => {
  const button = event.target.closest('[data-delete]');
  if (!button || !confirm(fmt.t.confirmRemove)) return;
  const index = Number(button.dataset.delete);
  updateRecords(BMIHistory.removeHistoryItem(visible[index].id, storage));
  const next = $('[data-delete="' + Math.min(index, visible.length - 1) + '"]');
  (next || $('[data-period][aria-pressed=true]')).focus();
});

$('[data-clear-history]').addEventListener('click', () => {
  if (confirm(fmt.t.confirmClear)) updateRecords(BMIHistory.clearHistory(storage));
});

function download(blob, fileName) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

$('[data-export-history]').addEventListener('click', () => {
  const csv = BMIHistory.exportHistoryToCsv(visible, lang, units);
  download(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), 'bmi-history.csv');
});

$('[data-backup-history]').addEventListener('click', () => {
  download(new Blob([BMIHistory.historyBackup(records)], {type:'application/json'}), 'bmi-history.json');
});
$('[data-import-history]').addEventListener('click', () => $('#bmi-history-file').click());
$('#bmi-history-file').addEventListener('change', async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 1000000) throw new RangeError('Invalid backup');
    const merged = BMIHistory.mergeHistoryBackup(await file.text(), records);
    if (confirm(fmt.t.confirmImport)) updateRecords(BMIHistory.saveHistory(merged, storage));
  } catch { alert(fmt.t.importError); }
});

$('#pdf').addEventListener('click', async () => {
  if (!result) return;
  $('#pdf').disabled = true;
  $('#pdf span').textContent = fmt.t.pdfBusy;
  try {
    const recent = records.filter(item => item.isChildOrTeen === current.isChildOrTeen).slice(0, 5);
    const pdf = await createReport(result, current, previous, recent, fmt);
    download(pdf, 'bmi-report.pdf');
  } catch (error) {
    console.error(error);
    alert(fmt.t.pdfError);
  } finally {
    $('#pdf span').textContent = 'PDF';
    $('#pdf').disabled = false;
  }
});

$('#lang').addEventListener('change', event => {
  lang = event.target.value;
  storage.setItem('bmi-lang', lang);
  localize();
});
themeQuery.addEventListener('change', updateTheme);
document.querySelectorAll('[data-theme-choice]').forEach(button => {
  button.onclick = () => {
    theme = button.dataset.themeChoice;
    storage.setItem('bmi-calculator-theme', theme);
    updateTheme();
  };
});
document.querySelectorAll('[data-units]').forEach(button => {
  button.onclick = () => switchUnits(button.dataset.units);
});
document.querySelectorAll('[data-period]').forEach(button => {
  button.onclick = () => {
    period = button.dataset.period;
    renderHistory();
  };
});

function showDialog(title, body) {
  $('#dialog-title').textContent = title;
  $('#dialog-copy').innerHTML = body;
  $('dialog').showModal();
}
$('dialog button').onclick = () => $('dialog').close();
document.querySelectorAll('[data-about]').forEach(button => {
  button.onclick = () => {
    const { t } = fmt;
    showDialog(t.about, `<p><b>${t.formula}</b></p><p>${t.explanation}</p>${categoryLegend(lang)}
      <p>${t.ageHelp} ${t.childHelp}</p><p>${t.caution}</p>`);
  };
});

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
$('#install').onclick = async () => {
  if (installPrompt) {
    await installPrompt.prompt();
    installPrompt = null;
  } else {
    showDialog(fmt.t.install, `<p>${fmt.t.installHelp}</p><p>${fmt.t.offline}</p>`);
  }
};
window.addEventListener('appinstalled', () => { $('#install').hidden = true; });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn(error));
}

updateTheme();
localize();
