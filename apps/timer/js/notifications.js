import { t } from './ui.js';

export function speak(message, settings) {
  if (!settings.voice || !window.speechSynthesis) return;
  const text = new SpeechSynthesisUtterance(message);
  text.lang = t('ru-RU', 'en-US');
  speechSynthesis.speak(text);
}

export async function notify(message, settings) {
  speak(message, settings);
  if (settings.sound) navigator.vibrate?.([120, 70, 120]);
  if (window.Notification?.permission !== 'granted') return;
  const options = { body: message, icon: 'icons/icon.svg' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.active) await registration.showNotification('Ultimate Timer', options);
    else new Notification('Ultimate Timer', options);
  } catch {
    /* Permission can be revoked while a timer is running. */
  }
}

let lock,
  requesting = false;
export async function keepAwake(enabled) {
  if (requesting || !navigator.wakeLock) return;
  if (!enabled || document.hidden) {
    await lock?.release().catch(() => {});
    lock = null;
  } else if (!lock) {
    requesting = true;
    try {
      const result = await navigator.wakeLock.request('screen');
      lock = result;
      result.addEventListener('release', () => {
        if (lock === result) lock = null;
      });
    } catch {
      /* System battery restrictions may prevent a screen lock. */
    } finally {
      requesting = false;
    }
  }
}
