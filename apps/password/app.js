import { createGenerator, inspectPassword, scorePassword, weakSettingsMessage } from './core.js';
import { parseRules } from './rules.js';
import { initHistory, openHistory, lockHistory, remember } from './history.js';
import { config, initSettings, showProfiles, save } from './settings.js';
import { $, all, copyText, initUI, notify, renderItems, renderChecks } from './ui.js';
import { t, tip } from './i18n.js';
import { icon } from './icons.js';
import { encode } from './vendor/uqr.js';
import { generateTool, checkExposure, localSafetyLab } from './security.js';

const modes = {
  password: { length: 'length', min: 12, max: 64 },
  passphrase: { length: 'wordCount', min: 3, max: 8 },
  pin: { length: 'pinLength', min: 4, max: 12 }
};
const flags = ['upper', 'lower', 'numbers', 'symbols', 'excludeAmbiguous', 'phraseNumber', 'phraseSymbol'];
const fields = ['customSymbols', 'excludedChars', 'minUpper', 'minLower', 'wordList', 'caseMode', 'separator', 'minNumbers', 'minSymbols'];

let generator;
let secret = '';
let batch = [];
let revealed = true;
let timer;
let expires = 0;
let errorKey = '';

function currentSettings() {
  const values = { [modes[config().mode].length]: Number($('length').value) };
  for (const id of flags) values[id] = $(id).checked;
  for (const id of fields) values[id] = $(id).type === 'number' ? $(id).valueAsNumber : $(id).value;
  return { ...config(), ...values };
}

function syncControls() {
  const { mode } = config();
  const range = $('length');
  document.querySelector('label[for=length]').textContent = t(mode === 'passphrase' ? 'words' : modes[mode].length);
  $('lenVal').value = range.value;
  $('decrease').disabled = range.value === range.min;
  $('increase').disabled = range.value === range.max;
  const percent = (range.value - range.min) / (range.max - range.min);
  range.style.setProperty('--percent', percent * 100 + '%');
  $('customSymbols').disabled = $('minSymbols').disabled = !$('symbols').checked;
  $('minNumbers').disabled = !$('numbers').checked;
  $('minUpper').disabled = !$('upper').checked;
  $('minLower').disabled = !$('lower').checked;
  $('example').textContent = t('example');
  $('ruleText').placeholder = t('example');
}

function apply(settings) {
  const { mode } = settings;
  const range = modes[mode];
  for (const id of flags) $(id).checked = settings[id];
  for (const id of fields) $(id).value = settings[id];
  for (const id of ['minUpper', 'minLower', 'minNumbers', 'minSymbols']) if (!settings[id]) $(id).value = 1;
  $('length').min = range.min;
  $('length').max = range.max;
  $('length').value = settings[range.length];
  $('passwordOptions').hidden = $('more').hidden = $('smartBtn').hidden = mode !== 'password';
  $('phraseOptions').hidden = mode !== 'passphrase';
  all('[data-mode]').forEach(node => node.setAttribute('aria-pressed', node.dataset.mode === mode));
  save({ ...settings, mode });
  updateGenerator();
}

function updateGenerator() {
  syncControls();
  const values = currentSettings();
  try {
    if (!values.numbers) values.minNumbers = config().minNumbers || 1;
    if (!values.symbols) {
      values.minSymbols = config().minSymbols || 1;
      values.customSymbols = config().customSymbols;
    }
    for (const id of ['minUpper', 'minLower', 'minNumbers', 'minSymbols']) {
      if (!$(id).disabled && !$(id).validity.valid) throw new RangeError('range');
    }
    generator = createGenerator(values);
    save(values);
    generate();
  } catch (error) {
    generator = null;
    clearResult(error.message);
  }
}

function paint() {
  const output = $('password');
  output.replaceChildren();
  output.classList.toggle('long', secret.length > 26);
  if (!revealed) {
    output.textContent = '•'.repeat(secret.length);
  } else {
    for (const run of secret.match(/\d+|\p{L}+|[^\d\p{L}]+/gu) || []) {
      const span = document.createElement('span');
      span.textContent = run;
      span.className = /\d/.test(run) ? 'digit' : /\p{L}/u.test(run) ? '' : 'symbol';
      output.append(span);
    }
  }
  $('revealBtn').replaceChildren(icon(revealed ? 'eye' : 'blind'));
  tip($('revealBtn'), revealed ? 'hide' : 'reveal');
  $('revealBtn').setAttribute('aria-pressed', revealed);
  for (const id of ['revealBtn', 'copyBtn', 'showQR', 'clearPasswordBtn', 'strength']) $(id).disabled = !secret;
  $('generateBtn').disabled = $('batchBtn').disabled = !generator;
  const { score, label, entropy } = scorePassword(secret, config(), secret ? generator.entropy : 0);
  $('strength').style.color = !secret ? 'var(--muted)' : entropy < 40 ? 'var(--red)'
    : entropy < 70 ? 'var(--orange)' : 'var(--green)';
  document.querySelector('.ring').style.setProperty('--percent', score + '%');
  $('scoreText').textContent = t(label);
  $('bits').textContent = secret ? '≈ ' + entropy + ' ' + t('bits') : '';
  $('problem').hidden = !errorKey;
  $('problem').textContent = errorKey ? t(errorKey) : '';
  const message = generator ? weakSettingsMessage(config(), config().language) : '';
  $('warning').textContent = message;
  $('warning').hidden = !message;
}

function schedule() {
  clearTimeout(timer);
  const delay = config().autoClearSeconds * 1000;
  expires = delay && (secret || batch.length) ? Date.now() + delay : 0;
  if (expires) timer = setTimeout(() => { clearResult(); notify('cleared'); }, delay);
}

function clearBatch() {
  batch = [];
  $('batchList').replaceChildren();
  $('copyBatch').hidden = true;
}

function clearResult(error = '') {
  secret = '';
  errorKey = error;
  clearBatch();
  $('qr').close();
  $('batch').close();
  $('details').close();
  schedule();
  paint();
}

function generate(explicit = false) {
  if (!generator) return;
  try {
    secret = generator.generate();
  } catch (error) {
    generator = null;
    clearResult(error.message);
    return;
  }
  errorKey = '';
  if (explicit) remember(secret);
  paint();
  schedule();
  if (explicit) {
    const card = document.querySelector('.result');
    card.classList.remove('fresh');
    void card.offsetWidth;
    card.classList.add('fresh');
  }
}

async function copy(value) {
  if (await copyText(value)) remember(value);
}

function showQR() {
  if (!secret) return;
  const canvas = $('qrCanvas');
  const { size, data } = encode(secret, { border: 4, ecc: 'M' });
  const scale = 10;
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  data.forEach((row, y) => row.forEach((black, x) => {
    if (black) ctx.fillRect(x * scale, y * scale, scale, scale);
  }));
  $('qr').showModal();
}

function assess() {
  const value = $('testPassword').value;
  const { strength, checks, signals } = inspectPassword(value);
  $('assessment').textContent = t(strength);
  renderChecks($('indicators'), checks);
  const detected = Object.fromEntries(Object.entries(signals).filter(([,detected]) => detected).map(([name]) => ['signal_' + name, false]));
  renderChecks($('signalList'), detected);
  $('checkExposure').disabled = !value || !!exposureController;
}

let exposureController;
function clearExposure() {
  exposureController?.abort();
  exposureController = undefined;
  $('exposureStatus').textContent = '';
  $('checkExposure').disabled = !$('testPassword').value;
}

async function runExposure() {
  clearExposure();
  const value = $('testPassword').value;
  if (!value) return;
  const controller = new AbortController();
  exposureController = controller;
  $('checkExposure').disabled = true;
  $('exposureStatus').textContent = t('exposurePending');
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const count = await checkExposure(value, { signal: controller.signal });
    if (exposureController !== controller || !$('checker').open) return;
    $('exposureStatus').textContent = count
      ? t('exposureFound').replace('{count}', count.toLocaleString(document.documentElement.lang))
      : t('exposureNotFound');
  } catch {
    if (exposureController === controller && $('checker').open) $('exposureStatus').textContent = t('exposureUnavailable');
  } finally {
    clearTimeout(timeout);
    if (exposureController === controller) { exposureController = undefined; assess(); }
  }
}

let toolTimer;
function clearTool() {
  clearTimeout(toolTimer);
  $('toolResult').value = '';
  $('copyTool').disabled = true;
}
function toolOptions() {
  const kind = $('toolKind').value;
  $('toolSizeLabel').hidden = !['token', 'key'].includes(kind);
  $('toolCountLabel').hidden = kind !== 'recovery';
  $('toolDescription').textContent = t('toolDesc_' + kind);
}
function makeTool() {
  clearTool();
  try {
    $('toolResult').value = generateTool($('toolKind').value, Number($('toolSize').value), $('toolCount').valueAsNumber);
    $('copyTool').disabled = false;
    toolTimer = setTimeout(clearTool, (config().autoClearSeconds || 120) * 1000);
  } catch (error) { notify(error.message); }
}

function openDialog(id) {
  if (id === 'profiles') return showProfiles(apply);
  if (id === 'history') return openHistory();
  if (id === 'checker') { clearExposure(); assess(); }
  if (id === 'toolkit') { clearTool(); toolOptions(); }
  if (id === 'details') {
    $('detailScore').textContent = $('scoreText').textContent + ' · ' + $('bits').textContent;
    renderChecks($('policyList'), inspectPassword(secret).checks);
  }
  $(id).showModal();
}

const labFields=['lab1','lab2','lab3'];
function clearLab() {for(const id of labFields) $(id).value='';$('labResult').textContent=''}
$('labRun').onclick=()=>{
  try {
    const report=localSafetyLab(labFields.map(id=>$(id).value));
    clearLab();
    $('labResult').textContent=t('labSummary').replace('{n}',report.count).replace('{d}',report.duplicates).replace('{s}',report.short).replace('{p}',report.common);
  }catch{clearLab();notify('range')}
};
function setPrivacy() {
  clearLab();
  clearExposure();
  clearTool();
  $('toolkit').close();
  lockHistory();
  $('testPassword').value = '';
  $('checker').close();
  $('qr').close();
  $('qrCanvas').width = 0;
  $('batch').close();
  clearBatch();
  if (config().privacy) {
    revealed = false;
    paint();
  }
}

initUI();
initHistory();
initSettings({
  apply, schedule, getCurrent: currentSettings,
  localize() { syncControls(); paint(); }
});
apply(config());

all('[data-open]').forEach(node => { node.onclick = () => openDialog(node.dataset.open); });
all('[data-mode]').forEach(node => {
  node.onclick = () => {
    if (node.dataset.mode !== config().mode) apply({ ...config(), mode: node.dataset.mode });
  };
});
$('length').oninput = updateGenerator;
$('decrease').onclick = () => { $('length').stepDown(); updateGenerator(); };
$('increase').onclick = () => { $('length').stepUp(); updateGenerator(); };
for (const id of [...flags, ...fields]) $(id).oninput = updateGenerator;
$('more').onclick = () => {
  $('advanced').hidden = !$('advanced').hidden;
  $('more').setAttribute('aria-expanded', !$('advanced').hidden);
};
$('generateBtn').onclick = () => generate(true);
$('revealBtn').onclick = () => { revealed = !revealed; paint(); };
$('clearPasswordBtn').onclick = () => clearResult();
$('copyBtn').onclick = () => copy(secret);
$('showQR').onclick = showQR;
$('qr').addEventListener('close', () => { $('qrCanvas').width = 0; });
$('testPassword').oninput = () => { clearExposure(); assess(); };
$('checkExposure').onclick = runExposure;
$('toolKind').onchange = () => { clearTool(); toolOptions(); };
$('toolSize').onchange = $('toolCount').onchange = clearTool;
$('makeTool').onclick = makeTool;
$('clearTool').onclick = clearTool;
$('copyTool').onclick = () => copyText($('toolResult').value);
$('toolkit').addEventListener('close', clearTool);
$('checker').addEventListener('close', () => { clearLab(); clearExposure(); $('testPassword').value = ''; assess(); });

$('example').onclick = () => { $('ruleText').value = t('example'); };
$('applyRules').onclick = () => {
  try {
    const parsed = parseRules($('ruleText').value);
    apply(parsed);
    $('advanced').hidden = false;
    $('more').setAttribute('aria-expanded', 'true');
    $('smart').close();
  } catch (error) { notify(error.message); }
};
$('smart').addEventListener('close', () => { $('ruleText').value = ''; });
$('makeBatch').onclick = () => {
  const n = $('batchCount').valueAsNumber;
  if (!Number.isInteger(n) || n < 2 || n > 50) return notify('range');
  try {
    batch = Array.from({ length: n }, () => ({ value: generator.generate() }));
    renderItems($('batchList'), batch, copy);
    $('copyBatch').hidden = false;
    schedule();
  } catch (error) { clearBatch(); notify(error.message); }
};
$('copyBatch').onclick = () => copyText(batch.map(entry => entry.value).join('\n'));
$('batch').addEventListener('close', clearBatch);

document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing
      || document.querySelector('dialog[open]') || event.target.matches('input, textarea, select')) return;
  const shortcuts = {
    g: 'generateBtn', п: 'generateBtn', c: 'copyBtn', с: 'copyBtn', v: 'revealBtn', м: 'revealBtn'
  };
  const key = event.key.toLowerCase();
  if (Object.hasOwn(shortcuts, key)) $(shortcuts[key]).click();
  else if (['h', 'р'].includes(key)) openHistory();
  else if (key === '?') openDialog('shortcuts');
  else if (key === 'escape' && revealed) $('revealBtn').click();
  else return;
  event.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPrivacy();
  else if (expires && Date.now() >= expires) clearResult();
});
window.addEventListener('pagehide', setPrivacy);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./service-worker.js').catch(() => notify('offlineError'));
}
