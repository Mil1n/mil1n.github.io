import { DEFAULTS, readSettings, PRESETS } from './core.js';
import { $, all, storage, notify, button, copyText } from './ui.js';
import { t, translate, languages } from './i18n.js';
import { resetHistory } from './history.js';

const key = 'milinpass-settings';
const themes = ['midnight', 'light', 'aurora', 'amoled'];
const initial = {
  ...DEFAULTS, profiles: [], theme: 'midnight', language: 'ru', privacy: true, autoClearSeconds: 0
};

function parse(input) {
  const values = JSON.parse(input);
  const generator = readSettings(values);
  const { theme = 'midnight', language = 'ru', profiles = [], privacy = true, autoClearSeconds = 0 } = values;
  if (!themes.includes(theme) || !languages.includes(language) || typeof privacy !== 'boolean'
      || !Number.isInteger(autoClearSeconds) || autoClearSeconds < 0 || autoClearSeconds > 300
      || !Array.isArray(profiles) || profiles.length > 20) throw new Error('invalidSettings');

  const names = new Set();
  const validProfiles = profiles.map(({ name, settings }) => {
    if (typeof name !== 'string' || name.trim().length === 0 || name.length > 40 || names.has(name)) {
      throw new Error('invalidSettings');
    }
    names.add(name);
    return { name, settings: readSettings(settings) };
  });
  return { ...generator, theme, language, privacy, autoClearSeconds, profiles: validProfiles };
}

let state = { ...initial };
export const config = () => state;

export function save(changes) {
  state = { ...state, ...changes };
  try { storage.setItem(key, JSON.stringify(state)); }
  catch { notify('storageError'); }
}

function applyAppearance() {
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name=theme-color]').content =
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  all('#themes button[data-theme]').forEach(node => {
    node.setAttribute('aria-pressed', node.dataset.theme === state.theme);
  });
}

function syncPreferences() {
  $('privacy').checked = state.privacy;
  $('seconds').value = state.autoClearSeconds;
  applyAppearance();
  translate(state.language);
}

export function showProfiles(apply) {
  const list = $('profileList');
  list.replaceChildren();
  function add(name, settings, profile) {
    const row = document.createElement('div');
    row.className = 'item';
    const choose = document.createElement('button');
    choose.textContent = name;
    choose.onclick = () => {
      apply(settings);
      $('profiles').close();
    };
    row.append(choose);
    if (profile) {
      row.append(button('trash', 'remove', () => {
        save({ profiles: state.profiles.filter(item => item !== profile) });
        row.remove();
      }));
    }
    list.append(row);
  }
  state.profiles.forEach(profile => add(profile.name, profile.settings, profile));
  for (const [id, settings] of Object.entries(PRESETS)) add(t(id), settings);
  $('profileName').value = '';
  $('profiles').showModal();
}

export function initSettings({ apply, localize, schedule, getCurrent }) {
  const stored = storage.getItem(key);
  if (stored) {
    try { state = parse(stored); } catch { notify('invalidSettings'); }
  }
  syncPreferences();

  $('addProfile').onclick = () => {
    const name = $('profileName').value.trim();
    if (!name || state.profiles.length >= 20 || state.profiles.some(item => item.name === name)) {
      notify('invalidProfile');
      return;
    }
    try {
      const settings = readSettings(getCurrent());
      save({ profiles: [...state.profiles, { name, settings }] });
      showProfiles(apply);
    } catch (error) { notify(error.message); }
  };
  all('#themes button[data-theme]').forEach(node => {
    node.onclick = () => {
      save({ theme: node.dataset.theme });
      applyAppearance();
      $('themes').close();
    };
  });
  $('language').onclick = () => {
    save({ language: languages[(languages.indexOf(state.language) + 1) % languages.length] });
    translate(state.language);
    localize();
  };
  $('privacy').onchange = () => save({ privacy: $('privacy').checked });
  $('seconds').onchange = () => {
    if (!$('seconds').checkValidity()) {
      $('seconds').value = state.autoClearSeconds;
      notify('range');
      return;
    }
    save({ autoClearSeconds: Number($('seconds').value) });
    schedule();
  };
  $('preferences').addEventListener('close', () => {
    $('transfer').value = '';
    $('transfer').hidden = $('applyJSON').hidden = true;
  });
  $('export').onclick = () => {
    $('transfer').hidden = false;
    $('applyJSON').hidden = true;
    $('transfer').value = JSON.stringify(state, null, 2);
    $('transfer').select();
    copyText($('transfer').value);
  };
  $('import').onclick = () => {
    $('transfer').value = '';
    $('transfer').hidden = $('applyJSON').hidden = false;
    $('transfer').focus();
  };
  $('applyJSON').onclick = () => {
    try {
      const next = parse($('transfer').value);
      save(next);
      syncPreferences();
      apply(next);
      $('preferences').close();
    } catch { notify('invalidSettings'); }
  };
  $('reset').onclick = () => {
    if (!confirm(t('confirmReset'))) return;
    try {
      resetHistory();
      storage.removeItem(key);
      state = { ...initial };
      syncPreferences();
      apply(state);
      $('preferences').close();
    } catch (error) { notify(error.message); }
  };
}
