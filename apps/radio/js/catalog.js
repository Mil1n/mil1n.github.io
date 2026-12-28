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
    lastcheckok: Number(item.lastcheckok) === 1,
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
  const mirrors = ["de1", "nl1", "at1"].map(host => `https://${host}.api.radio-browser.info/json`);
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
        const response = await fetch(mirror + path, { signal: ctrl.signal });
        if (!response.ok) continue;
        const data = await response.json();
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
    const query = new URLSearchParams({ hidebroken: "true", order: "votes", reverse: "true", limit: "180", ...params });
    return uniqueStations((await request("/stations/search?" + query, signal)).map(normalizeStation));
  };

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

  return { request, stations, cached, remember };
})();
