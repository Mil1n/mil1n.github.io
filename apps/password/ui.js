import { t, tip } from './i18n.js';
import { icon } from './icons.js';

export const $ = id => document.getElementById(id);
export const all = selector => document.querySelectorAll(selector);

let toastTimer;
export function notify(message) {
  const toast = $('toast');
  const container = document.querySelector('dialog[open]') || document.body;
  container.append(toast);
  toast.textContent = t(message);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
  if (container !== document.body) toast.scrollIntoView({ block: 'nearest' });
}

export const storage = {
  getItem(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  },
  setItem(key, value) {
    try { localStorage.setItem(key, value); }
    catch { throw new Error('storageError'); }
  },
  removeItem(key) {
    try { localStorage.removeItem(key); }
    catch { throw new Error('storageError'); }
  }
};

export function button(name, key, action) {
  const node = document.createElement('button');
  tip(node, key);
  node.append(icon(name));
  node.onclick = action;
  return node;
}

export function initUI() {
  all('[data-icon]').forEach(node => node.prepend(icon(node.dataset.icon)));
  all('dialog').forEach(dialog => {
    const close = button('close', 'close', () => dialog.close());
    close.className = 'close';
    close.dataset.tip = 'close';
    dialog.querySelector('h2').id = dialog.id + 'Title';
    dialog.setAttribute('aria-labelledby', dialog.id + 'Title');
    dialog.prepend(close);
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => { $('toast').hidden = true; });
  });
}

export function renderChecks(list, checks) {
  list.replaceChildren();
  for (const [label, passed] of Object.entries(checks)) {
    const item = document.createElement('li');
    if (passed) item.className = 'pass';
    item.append(icon(passed ? 'check' : 'minus'), t(label));
    item.setAttribute('aria-label', (passed ? '✓ ' : '− ') + t(label));
    list.append(item);
  }
}

export function renderItems(list, entries, copy, masked = false) {
  list.replaceChildren();
  for (const { value, time } of entries) {
    const row = document.createElement('div');
    row.className = 'item';
    const content = document.createElement('div');
    const text = document.createElement('span');
    text.textContent = masked ? '••••••••' : value;
    content.append(text);
    if (time) {
      const date = document.createElement('small');
      const stamp = new Date(time);
      date.textContent = Number.isNaN(stamp.valueOf()) ? time : stamp.toLocaleString(document.documentElement.lang);
      content.append(date);
    }
    row.append(content);
    if (masked) {
      let hidden = true;
      const reveal = button('eye', 'reveal', () => {
        hidden = !hidden;
        text.textContent = hidden ? '••••••••' : value;
        reveal.replaceChildren(icon(hidden ? 'eye' : 'blind'));
        tip(reveal, hidden ? 'reveal' : 'hide');
      });
      row.append(reveal);
    }
    row.append(button('copy', 'copy', () => copy(value)));
    list.append(row);
  }
}

export async function copyText(value) {
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
    else {
      const field = document.createElement('textarea');
      field.className = 'clipboard';
      field.value = value;
      const focused = document.activeElement;
      (document.querySelector('dialog[open]') || document.body).append(field);
      try {
        field.select();
        if (!document.execCommand('copy')) throw new Error('copyError');
      } finally {
        field.remove();
        focused?.focus();
      }
    }
    notify('copied');
    return true;
  } catch {
    notify('copyError');
    return false;
  }
}
