const regions = new Intl.DisplayNames(["ru"], { type: "region" });
const countryName = code => code === "US" ? "США" : /^[A-Z]{2}$/.test(code) ? regions.of(code) : "";
const countryFlag = code => /^[A-Z]{2}$/.test(code)
  ? [...code].map(letter => String.fromCodePoint(letter.charCodeAt(0) + 127397)).join("") : "";
const stationId = s => s?.stationuuid || (s && `${s.name}-${s.url_resolved}`);
const splitTags = str => String(str || "").split(",").map(tag => tag.trim().toLowerCase()).filter(Boolean);

function webUrl(value) {
  try {
    const url = new URL(value);
    if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Invalid links are excluded from imports and directory results. */ }
  return "";
}

const CHECK_MAX_AGE = 48 * 60 * 60 * 1000;
const CATALOG_REFRESH_INTERVAL = 15 * 60 * 1000;
function checkTimestamp(item) {
  const raw = item?.lastchecktime_iso8601 || item?.lastchecktime;
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(raw)) return 0;
  // Radio Browser also supplies legacy UTC timestamps without an offset.
  const iso = raw.replace(" ", "T");
  const parsed = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : iso + "Z");
  return Number.isFinite(parsed) && parsed > 0 && parsed <= Date.now() + 300000 ? parsed : 0;
}
function directoryCheck(item) {
  const at = checkTimestamp(item);
  const flag = item?.lastcheckok;
  const ok = flag === true || flag === 1 || flag === "1";
  const failed = flag === false || flag === 0 || flag === "0";
  return at && (ok || failed) ? { at, ok } : null;
}
function normalizeStation(item) {
  const url_resolved = webUrl(item?.url_resolved || item?.url);
  if (!url_resolved || typeof item.name !== "string" || !item.name.trim()) return null;
  const code = String(item.countrycode || "").toUpperCase();
  return {
    stationuuid: String(item.stationuuid || "").slice(0, 120),
    name: item.name.trim().slice(0, 120), url_resolved,
    countrycode: /^[A-Z]{2}$/.test(code) ? code : "",
    country: String(item.country || "").slice(0, 80),
    tags: String(item.tags || "").slice(0, 240),
    language: String(item.language || "").slice(0, 100),
    bitrate: Number(item.bitrate) || 0, votes: Number(item.votes) || 0,
    lastcheckok: [true, false, 1, 0, "1", "0"].includes(item.lastcheckok) ? Number(item.lastcheckok) === 1 : null,
    lastchecktime_iso8601: checkTimestamp(item) ? new Date(checkTimestamp(item)).toISOString() : "",
    favicon: webUrl(item.favicon),
    geo_lat: Number.isFinite(item.geo_lat) && item.geo_lat >= -90 && item.geo_lat <= 90 ? item.geo_lat : null,
    geo_long: Number.isFinite(item.geo_long) && item.geo_long >= -180 && item.geo_long <= 180 ? item.geo_long : null,
  };
}

function uniqueStations(items) {
  const ids = new Set(), urls = new Set();
  return items.filter(s => {
    if (!s || ids.has(stationId(s)) || urls.has(s.url_resolved)) return false;
    ids.add(stationId(s));
    urls.add(s.url_resolved);
    return true;
  });
}

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("radio-online:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem("radio-online:" + key, JSON.stringify(value));
  } catch {
    if (!key.includes("cache")) window.dispatchEvent(new Event("storage-full"));
  }
}

function savedStations(key) {
  const items = read(key, []);
  return Array.isArray(items) ? items.map(normalizeStation).filter(Boolean) : [];
}

// Prefer genre matches, then language and country. Recent plays carry more weight.
function recommend(list, history, favorites) {
  const profile = new Map();
  function tokens(s) {
    return [
      ...splitTags(s.tags).map(tag => ["tag:" + tag, 5]),
      ...splitTags(s.language).map(lang => ["lang:" + lang, 2]),
      ...(s.countrycode ? [["country:" + s.countrycode, 1]] : []),
    ];
  }
  [...history, ...favorites].forEach((s, i) => {
    for (const [token, weight] of tokens(s)) {
      profile.set(token, (profile.get(token) || 0) + weight / (1 + i * 0.1));
    }
  });
  const heard = new Set(history.map(stationId));
  const score = s => tokens(s).reduce((sum, [key]) => sum + (profile.get(key) || 0), 0);
  return list.filter(s => !heard.has(stationId(s))).map(s => ({ s, score: score(s) }))
    .sort((a, b) => b.score - a.score).map(entry => entry.s);
}

const catalog = (() => {
  const mirrors = ["de1", "nl1", "at1", "all"].map(host => `https://${host}.api.radio-browser.info/json`);
  let preferred = read("active-api", "");
  async function request(path, signal) {
    const order = mirrors.includes(preferred) ? [preferred, ...mirrors.filter(m => m !== preferred)] : mirrors;
    for (const mirror of order) {
      if (signal?.aborted) throw signal.reason;
      const ctrl = new AbortController();
      const cancel = () => ctrl.abort();
      signal?.addEventListener("abort", cancel);
      const timeout = setTimeout(cancel, 5500);
      try {
        const response = await fetch(mirror + path, { signal: ctrl.signal, credentials: "omit", redirect: "error", cache: "no-store" });
        if (!response.ok) continue;
        const body = await response.text();
        if (body.length > 2000000) continue;
        const data = JSON.parse(body);
        if (!Array.isArray(data)) continue;
        preferred = mirror;
        save("active-api", mirror);
        return data;
      } catch (error) {
        if (signal?.aborted) throw error;
      } finally {
        clearTimeout(timeout);
        signal?.removeEventListener("abort", cancel);
      }
    }
    throw new Error("Каталог недоступен");
  }

  const stations = async (params, signal) => {
    const query = new URLSearchParams({ hidebroken: "false", order: "votes", reverse: "true", limit: "180", ...params });
    return uniqueStations((await request("/stations/search?" + query, signal)).map(normalizeStation));
  };

  function cachedAt(key) {
    const at = read("stations-cache:" + key, null)?.savedAt;
    return Number.isFinite(at) && at > 0 && at <= Date.now() ? at : 0;
  }

  function cached(key) {
    const data = read("stations-cache:" + key, null)?.data;
    return Array.isArray(data) ? data.map(normalizeStation).filter(Boolean) : [];
  }

  // Keep the most recent countries only, leaving room for the user's library.
  function remember(key, data) {
    const keys = read("cache-keys", []);
    const recent = [key, ...(Array.isArray(keys) ? keys : []).filter(k => k !== key)];
    for (const old of recent.splice(7)) {
      try { localStorage.removeItem("radio-online:stations-cache:" + old); } catch { /* private mode */ }
    }
    save("cache-keys", recent);
    save("stations-cache:" + key, { data, savedAt: Date.now() });
  }

  return { request, stations, cached, cachedAt, remember };
})();

// Only fixed built-in stations are looked up in the background. Match the exact
// resolved stream URL; a same-name station/other quality never verifies this one.
// Keep their local IDs and URLs intact, preserving artwork and library references.
const starterChecks = (() => {
  const keys = new Map(starterStations.map(s => [s.url_resolved, stationId(s)]));
  const saved = read("starter-checks-v1", {});
  const entries = Object.create(null);
  for (const id of keys.values()) {
    const row = saved?.[id];
    if (row && Number.isFinite(row.lookedAt) && row.lookedAt <= Date.now() &&
        row.lookedAt > 0 && (row.ok === true || row.ok === false || row.ok === null)) {
      entries[id] = { lookedAt: row.lookedAt, at: Number.isFinite(row.at) && row.at <= Date.now()+300000 ? row.at : 0, ok: row.ok };
    }
  }
  function persist() { save("starter-checks-v1", entries); }
  function accept(rows, lookedAt = Date.now()) {
    let changed = false;
    for (const row of rows) {
      const id = keys.get(row.url_resolved);
      const check = directoryCheck(row);
      if (!id || !check || (entries[id]?.at || 0) > check.at || (entries[id]?.at === check.at && entries[id].lookedAt >= lookedAt)) continue;
      entries[id] = { lookedAt, ...check }; changed = true;
    }
    if (changed) persist();
  }
  let busy = false, lastAttempt = 0;
  async function refresh(signal, force = false, onChange = () => {}) {
    // At most four fixed metadata queries per cycle and at most one cycle per minute,
    // even if the user clicks refresh repeatedly. Oldest checks rotate over all 21.
    if (busy || (lastAttempt && Date.now() - lastAttempt < 60000)) return;
    if (!force && lastAttempt && Date.now() - lastAttempt < CATALOG_REFRESH_INTERVAL) return;
    busy = true; lastAttempt = Date.now();
    const sorted = [...starterStations].sort((a,b)=>(entries[stationId(a)]?.lookedAt || 0)-(entries[stationId(b)]?.lookedAt || 0));
    const batch = sorted.filter(s => force || Date.now() - (entries[stationId(s)]?.lookedAt || 0) >= 6*3600000).slice(0,4);
    try {
      // Sequential and stop on directory outage rather than hammering mirrors.
      for (const s of batch) {
        if (signal?.aborted || document.hidden || !navigator.onLine) break;
        try {
          const rows = await catalog.stations({ name:s.name, hidebroken:"false", limit:"40" }, signal);
          if (signal?.aborted) break;
          accept(rows);
          const id=stationId(s), match = rows.find(row=>row.url_resolved===s.url_resolved);
          const check=directoryCheck(match);
          if (check && (entries[id]?.at || 0)<=check.at) entries[id]={lookedAt:Date.now(),...check};
          else if (!entries[id]?.at) entries[id]={lookedAt:Date.now(),at:0,ok:null};
          else entries[id].lookedAt=Date.now();
          persist(); onChange();
        } catch { break; }
      }
    } finally { busy = false; }
  }
  function status(s) {
    const own = directoryCheck(s), entry = entries[stationId(s)];
    // Imported/custom IDs must not borrow a starter check for a different URL.
    const expected = keys.get(s?.url_resolved);
    if (expected !== stationId(s) || !entry?.at || entry.at <= (own?.at || 0)) return own;
    return { at:entry.at, ok:entry.ok };
  }
  return { accept, refresh, status };
})();

function directoryStatus(s, now = Date.now()) {
  const check = starterChecks.status(s);
  if (!check) return { state:"unknown", at:0 };
  return { state: now-check.at > CHECK_MAX_AGE ? "stale" : check.ok ? "verified" : "unavailable", at:check.at, ok:check.ok };
}
function checkDate(at) {
  return at ? new Date(at).toLocaleString("ru", {dateStyle:"short", timeStyle:"short"}) : "";
}
