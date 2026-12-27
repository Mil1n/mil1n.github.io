export const VAULT_KEY = 'milinpass-vault-v1';
export const LEGACY_KEY = 'milinpass-history';
const encoder = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));

async function derive(master, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(master), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

function checkEntries(data) {
  if (!Array.isArray(data) || data.length > 10 || data.some(entry =>
    typeof entry?.value !== 'string' || entry.value.length > 128 ||
    typeof entry.time !== 'string' || entry.time.length > 80)) throw new Error('invalidSettings');
  return data;
}

const BACKUP_FORMAT = 'milinpass-encrypted-history';
function validatedRecord(record) {
  if (!record || typeof record !== 'object' ||
      Object.keys(record).sort().join(',') !== 'data,iv,salt') throw new Error('invalidBackup');
  for (const [field, max] of Object.entries({ salt: 24, iv: 16, data: 32000 })) {
    const value = record[field];
    if (typeof value !== 'string' || value.length > max || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('invalidBackup');
    if (encode(decode(value)) !== value) throw new Error('invalidBackup');
  }
  if (decode(record.salt).length !== 16 || decode(record.iv).length !== 12 || decode(record.data).length < 16) throw new Error('invalidBackup');
  return record;
}

// Plain entries and the non-extractable CryptoKey live only in this page.
// Re-locking invalidates any work still waiting for Web Crypto.
export class HistoryStore {
  #storage;
  #key;
  #snapshot;
  #salt;
  #generation = 0;
  #pending = Promise.resolve();
  entries = [];
  mode = 'off';

  constructor(storage) {
    this.#storage = storage;
  }

  get exists() {
    return !!this.#storage.getItem(VAULT_KEY);
  }

  lock() {
    this.#generation++;
    this.#key = this.#salt = this.#snapshot = undefined;
    this.mode = 'off';
    this.entries = [];
  }

  useMemory() {
    this.lock();
    this.mode = 'memory';
  }

  moveLegacy() {
    const entries = checkEntries(JSON.parse(this.#storage.getItem(LEGACY_KEY)));
    this.useMemory();
    this.entries = entries;
    this.#storage.removeItem(LEGACY_KEY);
  }

  async unlock(master, create = false) {
    if (!globalThis.crypto?.subtle) throw new Error('crypto');
    if (master.length < 12 || master.length > 256) throw new Error('shortMaster');
    const generation = this.#generation;
    const snapshot = this.#storage.getItem(VAULT_KEY);
    if (create === !!snapshot) throw new Error('vaultChanged');
    const record = create ? null : JSON.parse(snapshot);
    const salt = create ? crypto.getRandomValues(new Uint8Array(16)) : decode(record.salt);
    const key = await derive(master, salt);
    let entries;
    if (create) {
      entries = this.entries;
    } else {
      const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(record.iv) }, key, decode(record.data));
      entries = checkEntries(JSON.parse(new TextDecoder().decode(bytes)));
    }
    if (generation !== this.#generation || this.#storage.getItem(VAULT_KEY) !== snapshot) {
      throw new Error('vaultChanged');
    }
    this.#snapshot = snapshot;
    this.#key = key;
    this.#salt = salt;
    this.entries = entries;
    this.mode = 'vault';
    if (create) {
      try { await this.#save(entries); }
      catch (error) { this.lock(); throw error; }
    }
  }

  exportEncrypted() {
    const snapshot = this.#storage.getItem(VAULT_KEY);
    if (!snapshot) throw new Error('noBackup');
    const record = validatedRecord(JSON.parse(snapshot));
    return JSON.stringify({ format: BACKUP_FORMAT, version: 1, record }, null, 2);
  }

  async importEncrypted(text, master, replace = false, signal) {
    if (typeof text !== 'string' || text.length > 34000) throw new Error('invalidBackup');
    if (typeof master !== 'string' || master.length < 12 || master.length > 256) throw new Error('shortMaster');
    let record;
    try {
      const file = JSON.parse(text);
      if (file.format !== BACKUP_FORMAT || file.version !== 1) throw new Error('invalidBackup');
      record = validatedRecord(file.record);
    } catch { throw new Error('invalidBackup'); }
    const before = this.#storage.getItem(VAULT_KEY);
    if (before && !replace) throw new Error('backupExists');
    const generation = this.#generation;
    const key = await derive(master, decode(record.salt));
    try {
      const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(record.iv) }, key, decode(record.data));
      checkEntries(JSON.parse(new TextDecoder().decode(bytes)));
    } catch { throw new Error('wrongMaster'); }
    if (signal?.aborted || generation !== this.#generation || this.#storage.getItem(VAULT_KEY) !== before) throw new Error('vaultChanged');
    this.#storage.setItem(VAULT_KEY, JSON.stringify(record));
    this.lock();
  }

  async #save(entries) {
    if (this.mode === 'vault') {
      const generation = this.#generation;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.#key,
        encoder.encode(JSON.stringify(entries)));
      if (generation !== this.#generation) return;
      if (this.#storage.getItem(VAULT_KEY) !== this.#snapshot) {
        this.lock();
        throw new Error('vaultChanged');
      }
      const record = JSON.stringify({ salt: encode(this.#salt), iv: encode(iv), data: encode(data) });
      this.#storage.setItem(VAULT_KEY, record);
      this.#snapshot = record;
    }
    this.entries = entries;
  }

  #update(change) {
    if (this.mode === 'off') return Promise.resolve();
    const generation = this.#generation;
    const next = this.#pending.then(() => {
      if (generation === this.#generation) return this.#save(change(this.entries));
    });
    this.#pending = next.catch(() => {});
    return next;
  }

  remember(value) {
    const item = { value, time: new Date().toISOString() };
    return this.#update(entries => [item, ...entries.filter(entry => entry.value !== value)].slice(0, 10));
  }

  clear() {
    return this.#update(() => []);
  }

  deleteVault() {
    this.lock();
    this.#storage.removeItem(VAULT_KEY);
  }
}
