import { formatDay, formatDirection, formatHour, speed } from './formatters.js';
import { fetchJson } from './api.js';

const directions = ['СЗ', 'С', 'СВ', 'З', 'Центр', 'В', 'ЮЗ', 'Ю', 'ЮВ'];
const fields = 'precipitation,wind_speed_10m,wind_direction_10m';

export function samplePoints({ latitude, longitude }) {
  const step = 15 / 111;
  const longitudeStep = step / Math.max(.01, Math.cos(latitude * Math.PI / 180));
  return directions.map((_, i) => {
    const lat = latitude + (1 - Math.floor(i / 3)) * step;
    const lon = longitude + (i % 3 - 1) * longitudeStep;
    return {
      lat: Math.max(-90, Math.min(90, lat)).toFixed(4),
      lon: ((lon + 540) % 360 - 180).toFixed(4),
    };
  });
}

let activeMap;

export function setupMap(place, units, weather) {
  if (activeMap?.weather === weather) {
    activeMap.setUnits(units);
    return;
  }
  activeMap?.abort();
  const controller = new AbortController();
  const panel = document.getElementById('map');
  const grid = document.getElementById('points');
  const reading = document.getElementById('reading');
  const layer = document.getElementById('layer');
  const slider = document.getElementById('mapTime');
  const clock = document.getElementById('mapClock');
  const coords = samplePoints(place);
  let wind = false;
  let data;
  let loading = false;
  let selected = 4;
  slider.value = 0;
  clock.textContent = '';
  grid.replaceChildren();
  activeMap = {
    weather,
    abort: () => controller.abort(),
    setUnits(value) {
      units = value;
      if (data) draw();
    },
  };

  function draw() {
    const hour = Number(slider.value);
    const localTime = hour ? data[4].hourly.time[hour] : data[4].current.time;
    clock.textContent = (hour ? formatDay(localTime.slice(0, 10)) : 'Сейчас') + ' · ' + formatHour(localTime);
    slider.setAttribute('aria-valuetext', clock.textContent);
    layer.textContent = wind ? 'Показать осадки' : 'Показать ветер';
    data.forEach(({ current, hourly }, i) => {
      const field = name => hour ? hourly[name][hour] : current[name];
      const rain = field('precipitation');
      const velocity = field('wind_speed_10m');
      const direction = field('wind_direction_10m');
      const rainLabel = rain == null ? '—' : rain + ' мм';
      const speedLabel = velocity == null ? '—' : speed(velocity, units);
      const button = grid.children[i];
      const position = document.createElement('small');
      position.textContent = directions[i];
      button.replaceChildren(position);
      if (wind && direction != null && velocity > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'wind-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↑';
        // Meteorological direction indicates where the wind comes from.
        arrow.style.transform = 'rotate(' + (direction + 180) + 'deg)';
        button.append(arrow);
      }
      button.append(wind ? speedLabel : rainLabel);
      const value = wind ? velocity : rain;
      const lightness = 19 + Math.min(24, value * (wind ? .7 : 12));
      button.style.backgroundColor = 'hsl(' + (wind ? 260 : 199) + ' 62% ' + lightness + '%)';
      button.setAttribute('aria-pressed', String(selected === i));
      if (selected === i) {
        const location = i === 4 ? place.name : coords[i].lat + ', ' + coords[i].lon;
        const bearing = direction == null || !velocity ? '' : ' (' + formatDirection(direction) + ')';
        reading.textContent = location + ' · ' + rainLabel + ' · ' + speedLabel + bearing;
      }
    });
  }

  async function load() {
    if (!panel.open || loading || data) return;
    loading = true;
    layer.disabled = slider.disabled = true;
    reading.textContent = 'Загружаем прогноз…';
    const query = new URLSearchParams({
      latitude: coords.map(point => point.lat).join(','),
      longitude: coords.map(point => point.lon).join(','),
      current: fields, hourly: fields, forecast_hours: 12, timezone: weather.timezone || 'auto',
    });
    try {
      const result = await fetchJson('https://api.open-meteo.com/v1/forecast?' + query, 'Карта недоступна', controller.signal);
      if (controller.signal.aborted) return;
      if (result.length !== coords.length || !result.every(point => point.current && point.hourly?.time?.length)) {
        throw new Error('Нет данных по всем точкам');
      }
      data = result;
      slider.max = Math.min(...data.map(point => point.hourly.time.length)) - 1;
      data.forEach((_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.onclick = () => { selected = i; draw(); };
        grid.append(button);
      });
      draw();
      layer.disabled = slider.disabled = false;
    } catch {
      if (controller.signal.aborted) return;
      data = null;
      grid.replaceChildren();
      reading.textContent = 'Карта недоступна. Закрой и открой её ещё раз.';
    } finally {
      loading = false;
    }
  }
  layer.onclick = () => { wind = !wind; draw(); };
  slider.oninput = draw;
  panel.ontoggle = load;
  load();
}
