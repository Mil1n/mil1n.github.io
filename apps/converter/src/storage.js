export const STORAGE_KEYS = {
  rates: "currency_rates_cache_v1",
  crypto: "crypto_rates_cache_v2",
  charts: "chart_cache_v2",
  alerts: "rate_alerts_v2",
  history: "conversion_history_v1",
  favorites: "favorite_currency_pairs_v1",
  theme: "preferred_theme_v1",
  precision: "preferred_precision_v1",
  language: "preferred_language_v1",
  settings: "converter_settings_v1",
  compareCurrencies: "compare_currencies_v1",
};

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function readString(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

// Conversion should still work with disabled or full storage.
export function writeString(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function writeJson(key, value) {
  return writeString(key, JSON.stringify(value));
}
