import { t, title, button, esc, toast } from './ui.js';
import { current, phase } from './timer.js';
import { formatTime } from './time.js';
import { applyTheme } from './themes.js';
import { playButton } from './dashboard.js';

export const supportsFloating = 'documentPictureInPicture' in window;
let floating, timerId;

export async function openFloating(id, onAction) {
  if (floating) floating.close();
  try {
    floating = await window.documentPictureInPicture.requestWindow({ width: 340, height: 190 });
    timerId = id;
    const doc = floating.document;
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('styles.css', location.href).href;
    doc.head.append(css);
    doc.body.className = 'floating';
    doc.addEventListener('click', (event) => {
      const action = event.target.closest('button')?.dataset.action;
      if (action) onAction(action, id);
    });
    floating.addEventListener('pagehide', (e) => {
      if (e.currentTarget === floating) floating = null;
    });
  } catch {
    toast(t('Окно недоступно в этом браузере', 'Could not open a floating window'));
  }
}

export function refreshFloating(state) {
  if (!floating) return;
  const timer = state.timers[timerId];
  if (!timer) return floating.close();
  const doc = floating.document;
  applyTheme(state.settings, doc);
  doc.body.innerHTML = `<strong>${esc(phase(timer).name || title(phase(timer).kind))}</strong>
    <div role="timer" id="mini"></div><div class="row">${playButton(timer, 'primary')}
    ${button('reset', 'reset', title('reset'))}</div>`;
  tickFloating(state, Date.now());
}

export function tickFloating(state, now) {
  const el = floating?.document.getElementById('mini');
  if (el && state.timers[timerId]) el.textContent = formatTime(current(state.timers[timerId], now));
}
