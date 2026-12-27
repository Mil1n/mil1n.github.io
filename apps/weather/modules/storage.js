import { CACHE_TTL_MS } from './constants.js';
import { cityKey } from './formatters.js';

export function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); } catch { return fallback; }
}
export function writeJson(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
export function saveCity(list, storageKey, city, limit = 6) {
  const normalized = { name: city.name, admin1: city.admin1, country: city.country, latitude: city.latitude, longitude: city.longitude };
  const next = [normalized, ...list.filter((item) => cityKey(item) !== cityKey(normalized))].slice(0, limit);
  writeJson(storageKey, next);
  return next;
}
const PREFIX = 'weatherPulseForecast:';
export const MAX_STALE_MS = 72 * 60 * 60 * 1000;
const MAX_CACHED_CITIES = 24;
export function getForecastCache(city, { allowStale = false, now = Date.now() } = {}) {
  const cached = readJson(PREFIX + cityKey(city), null);
  const age = now - cached?.savedAt;
  if (!cached?.weather?.current || !cached.weather.hourly?.time?.length || !cached.weather.daily?.time?.length ||
      !Number.isFinite(age) || age < 0 || age > (allowStale ? MAX_STALE_MS : CACHE_TTL_MS)) return null;
  return { ...cached, stale: age > CACHE_TTL_MS };
}
export function setForecastCache(city, weather, airQuality) {
  const key = PREFIX + cityKey(city);
  try {
    const rows = [];
    for (let i=0; i<localStorage.length; i++) {
      const storageKey = localStorage.key(i);
      if (storageKey?.startsWith(PREFIX) && storageKey !== key) rows.push([storageKey, readJson(storageKey, null)?.savedAt || 0]);
    }
    const now = Date.now();
    rows.sort((a,b) => b[1]-a[1]);
    for (const [i,[storageKey, savedAt]] of rows.entries()) {
      if (i >= MAX_CACHED_CITIES - 1 || now - savedAt > MAX_STALE_MS) localStorage.removeItem(storageKey);
    }
    try { writeJson(key, { savedAt: now, weather, airQuality }); }
    catch {
      // Quota may be shared with other apps. Only evict this application's old snapshots.
      for (const [storageKey] of rows.reverse()) {
        localStorage.removeItem(storageKey);
        try { writeJson(key, { savedAt: now, weather, airQuality }); return now; } catch {}
      }
    }
    return now;
  } catch { return Date.now(); }
}
