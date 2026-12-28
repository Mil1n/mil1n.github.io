import { sanitizeData } from './tasks.js';
import { hasStudioData, STUDIO_VERSION } from './studio-state.js';

const GUEST = 'todo.v4.local';
const ACCOUNT = 'todo.v4.session';

export function read(key, fallback = null) {
  const raw = localStorage.getItem(key);
  return raw === null ? fallback : JSON.parse(raw);
}

export function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function guest() {
  const current = read(GUEST);
  if (current) return sanitizeData(current);
  const old = read('todo.tasks.v3') || read('todo.tasks.v2') || read('todo.tasks.v1') || [];
  const categories = read('todo.categories.v1', []);
  return sanitizeData({ tasks: old, categories });
}

export async function api(path, method = 'GET', body) {
  const response = await fetch('./api/' + path, {
    method, cache: 'no-store', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Todo': '1' },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(12000),
  });
  const result = await response.json().catch(() => null);
  if (!result || !response.ok) {
    throw Object.assign(new Error(result?.error || 'Для аккаунтов нужен запуск через node server.mjs.'),
      { status: response.status });
  }
  return result;
}

// A pending upload has a base revision. Only a client that read that revision
// may replace it. The user chooses explicitly if two devices worked offline.
export class Workspace {
  constructor(onReplace, onStatus, request = api, online = () => navigator.onLine) {
    this.request = request;
    this.online = online;
    this.onReplace = onReplace;
    this.onStatus = onStatus;
    this.load();
  }

  load() {
    clearTimeout(this.timer);
    this.generation = Symbol();
    this.account = read(ACCOUNT);
    this.data = this.account ? sanitizeData(this.account.data) : guest();
    this.conflict = null;
    this.busy = false;
    this.reauth = false;
    this.status = this.account ? 'Ожидание сети' : 'На этом устройстве';
  }

  notify(status) {
    this.status = status;
    this.onStatus();
  }

  save(data) {
    if (this.account) {
      this.persist({ ...this.account, dirty: true, data });
      this.notify(this.conflict ? 'Конфликт версий' : 'Есть изменения');
      this.schedule();
    } else {
      write(GUEST, data);
    }
    this.data = data;
  }

  persist(account) {
    if (this.account && read(ACCOUNT)?.localId !== this.account.localId) {
      throw new Error('В другой вкладке есть изменения. Обновите страницу.');
    }
    account.localId = crypto.randomUUID();
    write(ACCOUNT, account);
    this.account = account;
    this.data = account.data;
  }

  async signIn(action, name, password, copy) {
    if (this.account && this.account.name !== name) throw new Error('Выйдите из текущего аккаунта.');
    const generation = this.generation;
    await this.request(action, 'POST', { name, password });
    if (generation !== this.generation) return;
    if (!this.account) {
      const remote = await this.request('data');
      if (generation !== this.generation) return;
      if (remote.name !== name) throw new Error('Аккаунт изменился.');
      const seed = action === 'register' && copy && remote.version === 0;
      const data = seed ? this.data : sanitizeData(remote.data || []);
      this.persist({ name, data, version: remote.version, dirty: seed });
      this.onReplace();
    }
    this.reauth = false;
    await this.sync();
  }

  async signOut() {
    if (this.busy || this.account?.dirty) throw new Error('Сначала завершите синхронизацию.');
    const base = this.account;
    await this.request('logout', 'POST');
    if (base !== this.account) return;
    localStorage.removeItem(ACCOUNT);
    this.load();
    this.onReplace();
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.sync(), 600);
  }

  async sync() {
    if (!this.account || this.busy || this.conflict || !this.online() || this.reauth) return;
    this.busy = true;
    const base = this.account;
    const generation = this.generation;
    this.notify('Синхронизация…');
    try {
      if (base.dirty) {
        if (hasStudioData(base.data.studio)) {
          // A legacy server discards the extension. Never send new metadata
          // to it or replace a local copy with a stripped server response.
          const capability = await this.request('data');
          if (generation !== this.generation) return;
          if (capability.name !== base.name) throw Object.assign(new Error('Войдите заново.'), {status:401});
          if (capability.studioVersion !== STUDIO_VERSION) throw new Error('Для синхронизации Task Studio обновите сервер. Локальные данные сохранены.');
          if (capability.version !== base.version) {
            this.conflict = capability;
            this.notify('Конфликт версий');
            return;
          }
        }
        const { version, studioVersion } = await this.request('data', 'PUT', {
          name: base.name, version: base.version, data: base.data,
        });
        if (generation !== this.generation) return;
        if (hasStudioData(base.data.studio) && studioVersion !== STUDIO_VERSION) {
          throw new Error('Для синхронизации Task Studio обновите сервер. Локальные данные сохранены.');
        }
        // Keep edits made while the upload was in flight.
        this.persist({ ...this.account, version, dirty: this.account !== base });
        if (this.account.dirty) this.schedule();
      } else {
        const remote = await this.request('data');
        if (generation !== this.generation) return;
        if (remote.name !== base.name) throw Object.assign(new Error('Войдите заново.'), { status: 401 });
        if (hasStudioData(base.data.studio) && remote.studioVersion !== STUDIO_VERSION) {
          throw new Error('Для синхронизации Task Studio обновите сервер. Локальные данные сохранены.');
        }
        if (remote.version !== base.version) {
          if (this.account !== base) {
            this.conflict = remote;
          } else {
            this.persist({ ...remote, data: sanitizeData(remote.data || []), dirty: false });
            this.onReplace(true);
          }
        }
      }
      this.notify(this.conflict ? 'Конфликт версий' : this.account.dirty ? 'Есть изменения' : 'Синхронизировано');
    } catch (error) {
      if (generation !== this.generation) return;
      if (error.status === 409) {
        const remote = await this.request('data').catch(() => null);
        if (generation !== this.generation) return;
        if (remote?.name === base.name) this.conflict = remote;
      }
      this.reauth = [401, 403].includes(error.status);
      this.notify(this.conflict ? 'Конфликт версий' : error.message || 'Нет связи с сервером');
    } finally {
      if (generation === this.generation) this.busy = false;
    }
  }

  async resolve(useLocal) {
    const remote = this.conflict;
    if (!remote) return;
    const data = useLocal ? this.data : sanitizeData(remote.data || []);
    this.persist({ data, name: remote.name, version: remote.version, dirty: useLocal });
    this.conflict = null;
    this.onReplace();
    await this.sync();
  }
}
