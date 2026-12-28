import { $, el, icon, download, toast } from './dom.js';
import { calculate, state } from './math.js';
import { notation } from './notation.js';
import { read, save } from './history.js';
import { setupGraph } from './graph.js';
import { setupLibrary } from './library.js';
import { setupNotebook, setupFinance } from './pages.js';
import { setupStudio } from './studio.js';

for (const placeholder of document.querySelectorAll('[data-icon]')) {
  placeholder.replaceWith(icon(placeholder.dataset.icon));
}
for (const button of document.querySelectorAll('[aria-label]:is(a,button)')) button.title = button.getAttribute('aria-label');
window.addEventListener('storage-unavailable', () => toast('Не удалось сохранить данные в браузере'));

const params = new URLSearchParams(location.search);
const input = $('expr'), output = $('result');
const variables = read('variables', {});
const options = () => ({ angle: state.angle, variables });
let current, committed = false;

function setting(key, allowed) {
  const value = params.get(key) || read(key, '');
  return allowed.includes(value) ? value : allowed[0];
}
function setMode(mode) {
  state.mode = mode;
  $('sciButtons').hidden = mode !== 'scientific';
  for (const button of $('mode').children) button.setAttribute('aria-pressed', button.dataset.mode === mode);
}
function setTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  $('theme').value = theme;
  $('themeBtn').replaceChildren(icon(theme === 'light' ? 'moon' : 'sun'));
}
function updateSettings() {
  $('locale').value = state.locale;
  $('decimal').textContent = $('decimal').dataset.k = state.locale === 'ru-RU' ? ',' : '.';
  $('angleMode').value = $('angles').value = state.angle;
}
setMode(setting('mode', ['basic', 'scientific']));
setTheme(setting('theme', ['light', 'dark', 'amoled']));
state.angle = setting('angle', ['rad', 'deg']);
state.locale = setting('locale', ['ru-RU', 'en-US']);
updateSettings();

function route() {
  const views = [...document.querySelectorAll('[data-view]')];
  const selected = views.find(view => '#' + view.id === location.hash) ?? $('calculator');
  views.forEach(view => { view.hidden = view !== selected; });
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + selected.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}
if (!location.hash && ['finance', 'household'].includes(params.get('mode'))) location.hash = 'finance';
window.addEventListener('hashchange', route);
route();

const refreshGraph = setupGraph(options);
const refreshBook = setupNotebook(options);
setupFinance(params.get('mode') === 'household' ? 'vat' : 'loan');
const refreshStudio=setupStudio({options,getOptions:options,sendToCalculator(expression){if(typeof expression==='string'&&expression.length<=4096)load(expression,false)}});
const library = setupLibrary({
  load, insert, options,
  changed(fromCalculator) {
    refreshGraph();
    refreshBook();
    if (!fromCalculator) preview();
  }
});

function renderSteps() {
  const box = $('explain');
  if (box.hidden) return;
  if (!current) {
    box.textContent = 'Введите выражение, чтобы увидеть шаги решения.';
    return;
  }
  const formula = el('div');
  formula.append(notation(current.parsed));
  const list = el('ol');
  for (const step of current.steps) list.append(el('li', step));
  box.replaceChildren(formula, list, el('strong', 'Итог: ' + current.rendered));
}

function preview(submit = false, entering = false) {
  committed = false;
  current = null;
  const raw = input.value.trim();
  $('error').textContent = '';
  $('preview').replaceChildren();
  library.favoriteState();
  if (raw || submit) {
    try {
      current = calculate(raw, options());
      const formula = notation(current.parsed);
      $('preview').append(formula);
      if (formula.getBoundingClientRect().width > $('preview').clientWidth ||
        formula.getBoundingClientRect().height > $('preview').clientHeight) $('preview').replaceChildren();
    } catch (error) {
      if (submit || (!entering && document.activeElement !== input)) $('error').textContent = error.message;
    }
  }
  const text = current?.rendered ?? (raw ? '…' : '0');
  output.textContent = text;
  output.className = text.length > 12 ? 'long' : text.length > 7 ? 'medium' : '';
  renderSteps();
}

function evaluate() {
  preview(true);
  if (!current) return;
  const row = current;
  library.record(input.value.trim(), row);
  committed = true;
  input.blur();
  output.classList.add('done');
}

function load(raw, submit) {
  $('drawer').close();
  if ($('calculator').hidden) {
    location.hash = 'calculator';
    route();
  }
  input.value = raw;
  if (submit) evaluate();
  else preview();
  $('calculator').scrollIntoView({ block: 'nearest' });
}

function insert(value) {
  if (committed && /^[\dπ.,√a-z(]/i.test(value)) {
    input.value = '';
  } else if (committed && /^[+*/^%!\-]/.test(value) && typeof current.result === 'number' && !current.unitLabel) {
    // Continue the calculation from the answer, including its original precedence.
    input.value = current.result < 0 ? '(' + current.result + ')' : String(current.result);
    input.setSelectionRange(input.value.length, input.value.length);
  }
  input.setRangeText(value, input.selectionStart, input.selectionEnd, 'end');
  if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
  preview(false, true);
}
function clear() {
  input.value = '';
  preview();
}
function press(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const key = button.dataset.k;
  if (key === '=') return evaluate();
  if (key === 'AC') return clear();
  if (key === '⌫') {
    if (input.selectionEnd === input.selectionStart && input.selectionStart > 0) input.selectionStart--;
    insert('');
  } else insert(key);
}

const scientific = [
  ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['ln', 'ln('], ['log', 'log('],
  ['asin', 'asin('], ['acos', 'acos('], ['atan', 'atan('], ['∛', 'cbrt('], ['|x|', 'abs('],
  ['xʸ', '^'], ['e', 'e'], ['n!', '!'], ['C(n;k)', 'comb('], ['A(n;k)', 'perm('],
  ['x', 'x'], ['a', 'a'], [';', ';'], ['=', '='], ['exp', 'exp(']
];
for (const [label, key] of scientific) {
  const button = el('button', label);
  button.dataset.k = key;
  if (key === '=') {
    button.title = 'Вставить знак равенства';
    button.setAttribute('aria-label', button.title);
  }
  $('sciButtons').append(button);
}
$('calcButtons').onclick = press;
$('sciButtons').onclick = event => {
  const button = event.target.closest('button');
  if (button) insert(button.dataset.k);
};
input.onfocus = () => { committed = false; };
input.oninput = () => preview();
input.onblur = event => {
  if (!current && input.value.trim() && !event.relatedTarget?.closest('.keys')) preview();
};
input.onkeydown = event => {
  if (event.key === 'Enter') evaluate();
  if (event.key === 'Escape') clear();
};
document.addEventListener('keydown', event => {
  if ($('drawer').open || $('calculator').hidden || event.ctrlKey || event.altKey || event.metaKey ||
    event.target.matches('input,select,textarea')) return;
  if (event.key === 'Escape') clear();
  else if (event.key === 'Enter' && event.target === document.body) evaluate();
  else if (event.key === '/' && !committed) { event.preventDefault(); input.focus(); }
  else if (/^[0-9+*/().,^%-]$/.test(event.key)) { event.preventDefault(); insert(event.key); }
});
$('stepsBtn').onclick = () => {
  const box = $('explain');
  box.hidden = !box.hidden;
  $('stepsBtn').setAttribute('aria-expanded', !box.hidden);
  renderSteps();
  if (!box.hidden) box.scrollIntoView({ block: 'nearest' });
};
$('mode').onclick = event => {
  const mode = event.target.dataset.mode;
  if (mode) { setMode(mode); save('mode', mode); }
};
$('themeBtn').onclick = () => {
  setTheme(state.theme === 'light' ? 'dark' : 'light');
  save('theme', state.theme);
};
$('theme').onchange = () => { setTheme($('theme').value); save('theme', state.theme); };
$('locale').onchange = $('angleMode').onchange = $('angles').onchange = event => {
  const key = event.target.id === 'locale' ? 'locale' : 'angle';
  state[key] = event.target.value;
  save(key, state[key]);
  updateSettings();
  refreshGraph();
  refreshBook();
  refreshStudio();
  preview();
};

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Скопировано');
  } catch {
    toast('Нет доступа к буферу обмена');
  }
}
function share() {
  const url = new URL(location.pathname, location.origin);
  for (const key of ['locale', 'mode', 'angle', 'theme']) url.searchParams.set(key, state[key]);
  url.searchParams.set('expr', input.value);
  url.searchParams.set('auto', '1');
  copy(url.toString());
}
$('shareBtn').onclick = share;
$('shareMenu').onclick = () => { $('drawer').close(); share(); };
$('copyResultBtn').onclick = () => current ? copy(current.rendered) : toast('Сначала введите выражение');

function exportRow(callback) {
  $('drawer').close();
  if (!current) return toast('Сначала введите выражение');
  callback(current.explanation);
}
$('copyMarkdownBtn').onclick = () => exportRow(text => copy('## Расчёт\n\n~~~text\n' + text + '\n~~~'));
$('exportImageBtn').onclick = () => exportRow(text => {
  const lines = text.split('\n').flatMap(line => line.match(/.{1,60}/gu) || ['']);
  const height = 88 + lines.length * 31;
  const rows = lines.map((line, i) => {
    const escaped = line.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return '<text x="36" y="' + (55 + i * 31) + '">' + escaped + '</text>';
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="' + height + '">' +
    '<rect width="100%" height="100%" rx="24" fill="#17142e"/><g fill="#f3f1ff" font-family="monospace" font-size="20">' +
    rows.join('') + '</g></svg>';
  download('calculator-result.svg', svg, 'image/svg+xml');
});
$('printBtn').onclick = () => exportRow(text => { $('printResult').textContent = text; window.print(); });

// Shared links may preview a calculation but must never overwrite saved variables.
input.value = params.get('expr') || '';
preview(params.get('auto') === '1' && Boolean(input.value));
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  $('installBtn').hidden = false;
  $('installBtn').onclick = async () => {
    await event.prompt();
    $('installBtn').hidden = true;
  };
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { $('offline').hidden = false; })
    .catch(() => { $('offline').hidden = true; });
}
