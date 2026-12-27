import { DAY, cryptoUrl, fetchJson, isCrypto, validRate } from "./currency.js";
import { readJson, writeJson, STORAGE_KEYS } from "./storage.js";

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function cache() {
  const stored = readJson(STORAGE_KEYS.charts, []);
  return Array.isArray(stored) ? stored : [];
}
function save(record) {
  const rest = cache().filter((item) => item?.key !== record.key);
  writeJson(STORAGE_KEYS.charts, [record, ...rest].slice(0, 16));
}

export function selectPeriod(points, days) {
  if (days === 1) return points.slice(-2);
  const end = Date.parse(points.at(-1)?.date);
  return points.filter((point) => Date.parse(point.date) >= end - days * DAY);
}

export function changePercent(points) {
  return (points.at(-1).value / points[0].value - 1) * 100;
}

async function fiatHistory(from, to, signal) {
  const start = iso(Date.now() - 380 * DAY);
  try {
    const data = await fetchJson(
      `https://api.frankfurter.dev/v2/rates?base=${from}&quotes=${to}&from=${start}`,
      signal,
    );
    const points = data
      .filter((p) => p.base === from && p.quote === to && validRate(p.rate) && Number.isFinite(Date.parse(p.date)))
      .map((p) => ({ date: p.date, value: p.rate }))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (points.length >= 2) return points;
  } catch (error) {
    if (signal.aborted) throw error;
  }

  // The legacy ECB endpoint has narrower coverage and a different response shape.
  const data = await fetchJson(`https://api.frankfurter.dev/v1/${start}..?base=${from}&symbols=${to}`, signal);
  if (data.base !== from) return [];
  return Object.entries(data.rates)
    .filter(([date, rates]) => validRate(rates[to]) && Number.isFinite(Date.parse(date)))
    .map(([date, rates]) => ({ date, value: rates[to] }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Currency API publishes dated snapshots. Sample a maximum of 13 dates, three at a time.
async function cryptoHistory(from, to, days, lastDate, signal) {
  const points = [];
  const samples = Math.min(days, 12);
  const dates = Array.from({ length: samples + 1 }, (_, i) =>
    iso(lastDate - Math.round((i * days) / samples) * DAY),
  );
  async function worker() {
    while (dates.length && !signal.aborted) {
      const date = dates.pop();
      try {
        const data = await fetchJson(cryptoUrl(date), signal);
        const a = data.usd[from.toLowerCase()],
          b = data.usd[to.toLowerCase()];
        if (data.date === date && validRate(a) && validRate(b)) points.push({ date, value: b / a });
      } catch {
        /* Leave missing observations out of the series. */
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return points.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getSeries(from, to, days, cryptoDate, signal) {
  const crypto = isCrypto(from) || isCrypto(to);
  const provider = crypto ? "Currency API" : "Frankfurter";
  const key = [from, to, crypto ? days : "daily"].join("-");
  const cached = cache().find(
    (item) =>
      item?.key === key &&
      Array.isArray(item.points) &&
      item.points.every((p) => validRate(p?.value) && Number.isFinite(Date.parse(p.date))),
  );
  let record = cached;
  let offline = globalThis.navigator?.onLine === false;
  if (!cached || Date.now() - cached.savedAt > 3600000) {
    try {
      const points = crypto
        ? await cryptoHistory(from, to, days, cryptoDate, signal)
        : await fiatHistory(from, to, signal);
      if (points.length < 2 || signal.aborted) throw new Error("noSeries");
      record = { key, points, savedAt: Date.now() };
      save(record);
    } catch {
      offline = true;
    }
  }
  return { provider, offline, points: selectPeriod(record?.points ?? [], days) };
}
