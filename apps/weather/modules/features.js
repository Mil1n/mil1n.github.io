const byId = id => document.getElementById(id);
const landscape = new Image();
landscape.src = new URL('../landscape.svg', import.meta.url);

export function saveCard(time) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#091b30';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const theme = getComputedStyle(document.body);
  const night = document.body.dataset.light === 'night';
  const sky = ctx.createLinearGradient(0, 0, 0, 480);
  sky.addColorStop(0, night ? '#0c1640' : theme.getPropertyValue('--sky').trim());
  sky.addColorStop(1, theme.getPropertyValue('--haze').trim());
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1080, 480);
  ctx.fillStyle = theme.getPropertyValue('--glow').trim();
  ctx.beginPath();
  ctx.arc(862, 150, 70, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();
  if (night) ctx.arc(833, 128, 69, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.restore();
  if (landscape.complete && landscape.naturalWidth) ctx.drawImage(landscape, -320, 0, 1400, 480);
  const shade = ctx.createLinearGradient(0, 0, 870, 0);
  shade.addColorStop(0, '#081a30');
  shade.addColorStop(.55, '#081a30d0');
  shade.addColorStop(1, '#081a3000');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1080, 480);
  function line(text, size, y, color = '#fff') {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px system-ui';
    ctx.fillText(text, 64, y, 952);
  }
  const read = id => byId(id).textContent;
  line('WEATHER PULSE    /    ' + time.replace('T', '  '), 30, 85, '#82ebda');
  line(read('cityName'), 54, 185);
  line(read('temperature'), 132, 352);
  line(read('weatherDescription') + '  ·  Ветер ' + read('wind'), 34, 437);
  const [range, ...rain] = read('summary').split('. ');
  line(range, 40, 570);
  line(rain.join('. '), 30, 635);
  line('Прогулка  ·  ' + read('bestTime'), 30, 735, '#82ebda');
  line('Open-Meteo', 21, 800);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = 'WeatherPulse-' + time.slice(0, 10) + '.png';
  link.click();
}

const note = byId('subscription');

// Explicit, one-shot notification from the visible forecast only.
// No location, subscription, timer, or background request is stored.
export async function showForecastNotification(name, stale) {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) {
    note.textContent = 'Для уведомлений нужен браузер с поддержкой PWA и HTTPS.';
    return;
  }
  const body = (stale ? 'Сохранённый прогноз, может устареть. ' : '') + byId('summary').textContent;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active) {
    note.textContent = 'Сервис уведомлений пока не готов. Повтори позже.';
    return;
  }
  if (await Notification.requestPermission() !== 'granted') {
    note.textContent = 'Уведомления запрещены в настройках браузера.';
    return;
  }
  await reg.showNotification(name, { body, icon: 'icon-192.png', tag: 'weather-summary' });
  note.textContent = 'Сводка отправлена. Фоновых проверок нет.';
}
