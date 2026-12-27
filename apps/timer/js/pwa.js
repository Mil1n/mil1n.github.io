import { t } from './ui.js';

export async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  let updating = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
  });
  const registration = await navigator.serviceWorker.register('./sw.js');
  function offerUpdate() {
    if (!registration.waiting || !navigator.serviceWorker.controller) return;
    const element = document.getElementById('update');
    element.hidden = false;
    element.innerHTML = `${t('Доступна новая версия', 'Update available')}
      <button class="chip">${t('Обновить', 'Reload')}</button>`;
    element.querySelector('button').onclick = () => {
      updating = true;
      registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
    };
  }
  offerUpdate();
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed') offerUpdate();
    });
  });
}
