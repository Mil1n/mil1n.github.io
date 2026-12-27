import { HistoryStore, VAULT_KEY, LEGACY_KEY } from './vault.js';
import { $, storage, notify, copyText, renderItems } from './ui.js';
import { t } from './i18n.js';

const store = new HistoryStore(storage);
const dialog = $('history');
const select = $('historyMode');
let backupText = '';
let backupController;
let backupSequence = 0;
function clearBackup() {
  backupSequence++;
  backupController?.abort();
  backupController = undefined;
  backupText = '';
  $('backupMaster').value = $('backupFile').value = '';
  $('backupForm').hidden = true;
  $('backupName').textContent = '';
}

function downloadBackup() {
  try {
    const data = store.exportEncrypted();
    const url = URL.createObjectURL(new Blob([data], {type:'application/json'}));
    const a = document.createElement('a');
    a.href = url; a.download = 'milinpass-encrypted-history.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) { notify(error.message); }
}

async function chooseBackup(event) {
  const file = event.target.files?.[0];
  clearBackup();
  if (!file) return;
  if (file.size > 34000) return notify('invalidBackup');
  const seq = backupSequence;
  try {
    const value = await file.text();
    if (seq !== backupSequence || !dialog.open) return;
    backupText = value;
    $('backupName').textContent = file.name;
    $('backupForm').hidden = false;
    $('backupMaster').focus();
  } catch { notify('invalidBackup'); }
}

async function restoreBackup() {
  if (!backupText) return;
  if (store.exists && !confirm(t('backupReplace'))) return;
  const controller = new AbortController();
  backupController = controller;
  const master = $('backupMaster').value;
  $('backupMaster').value = '';
  $('restoreBackup').disabled = true;
  try {
    await store.importEncrypted(backupText, master, store.exists, controller.signal);
    if (!controller.signal.aborted && dialog.open) {
      clearBackup();
      select.value = 'vault';
      render();
      notify('backupRestored');
    }
  } catch (error) { if (!controller.signal.aborted && dialog.open) notify(error.message); }
  finally { $('restoreBackup').disabled = false; if (backupController === controller) backupController = undefined; }
}


function clearInputs() {
  $('master').value = $('confirmMaster').value = '';
}

function updateLegacy() {
  $('historyDot').hidden = $('legacy').hidden = !storage.getItem(LEGACY_KEY);
}

function render() {
  updateLegacy();
  clearInputs();
  const locked = select.value === 'vault' && store.mode !== 'vault';
  $('locked').hidden = !locked;
  $('unlock').textContent = t(store.exists ? 'unlock' : 'createVault');
  $('confirmLabel').hidden = store.exists;
  $('deleteVault').hidden = !store.exists;
  $('downloadBackup').disabled = !store.exists;
  $('entries').hidden = locked || store.mode === 'off';
  $('lock').hidden = store.mode !== 'vault';
  $('clearHistory').disabled = !store.entries.length;
  renderItems($('historyList'), store.entries, copyText, true);
  if (!store.entries.length) $('historyList').textContent = t('empty');
}

export function openHistory() {
  select.value = store.mode === 'off' && store.exists ? 'vault' : store.mode;
  render();
  dialog.showModal();
}

export function remember(value) {
  store.remember(value).catch(error => notify(error.message));
}

export function lockHistory() {
  clearBackup();
  if (store.mode === 'vault' || !$('locked').hidden) store.lock();
  clearInputs();
  $('historyList').replaceChildren();
  dialog.close();
}

export function resetHistory() {
  store.deleteVault();
  storage.removeItem(LEGACY_KEY);
  updateLegacy();
}

export function initHistory() {
  updateLegacy();
  $('downloadBackup').onclick = downloadBackup;
  $('chooseBackup').onclick = () => $('backupFile').click();
  $('backupFile').onchange = chooseBackup;
  $('restoreBackup').onclick = restoreBackup;
  dialog.addEventListener('close', () => {
    clearBackup();
    clearInputs();
    $('historyList').replaceChildren();
  });
  select.onchange = () => {
    if (store.mode === 'memory' && store.entries.length && !confirm(t('discard'))) {
      select.value = store.mode;
      return;
    }
    if (select.value === 'memory') store.useMemory();
    else store.lock();
    render();
  };
  $('unlock').onclick = async () => {
    const create = !$('confirmLabel').hidden;
    if (create && $('master').value !== $('confirmMaster').value) {
      notify('mismatch');
      return;
    }
    const unlock = store.unlock($('master').value, create);
    clearInputs();
    $('unlock').disabled = select.disabled = true;
    try {
      await unlock;
      if (dialog.open) render();
      else store.lock();
    } catch (error) {
      if (dialog.open) notify(['crypto', 'shortMaster', 'vaultChanged', 'storageError'].includes(error.message)
        ? error.message : 'wrongMaster');
    } finally {
      $('unlock').disabled = select.disabled = false;
    }
  };
  $('lock').onclick = () => { store.lock(); render(); };
  $('clearHistory').onclick = async () => {
    if (!confirm(t('confirmDelete'))) return;
    try { await store.clear(); render(); } catch (error) { notify(error.message); }
  };
  $('deleteVault').onclick = () => {
    if (!confirm(t('confirmDelete'))) return;
    try { store.deleteVault(); render(); } catch (error) { notify(error.message); }
  };
  $('moveLegacy').onclick = () => {
    if (store.mode === 'memory' && store.entries.length && !confirm(t('discard'))) return;
    try {
      store.moveLegacy();
      select.value = store.mode;
      render();
    } catch { notify('invalidSettings'); }
  };
  $('dropLegacy').onclick = () => {
    if (!confirm(t('confirmDelete'))) return;
    try { storage.removeItem(LEGACY_KEY); updateLegacy(); } catch (error) { notify(error.message); }
  };
  window.addEventListener('storage', event => {
    if (event.key === LEGACY_KEY || event.key === null) updateLegacy();
    if (event.key === VAULT_KEY || event.key === null) lockHistory();
  });
}
