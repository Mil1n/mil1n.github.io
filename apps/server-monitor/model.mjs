const loopback = hostname => ["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname);
export const tokenValid = value => typeof value === "string" && /^[A-Za-z0-9._~-]{32,128}$/.test(value);

export function endpointURL(value, pageHostname = "") {
  if (typeof value !== "string" || !value.trim() || value.length > 500 || /[\u0000-\u0020\\?#]/.test(value.trim())) throw Error("endpoint");
  let url;
  try { url = new URL(value.trim()); } catch { throw Error("endpoint"); }
  if (!url.hostname || url.username || url.password || url.search || url.hash) throw Error("endpoint");
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback(pageHostname) && loopback(url.hostname))) throw Error("https");
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/.test(url.pathname)) throw Error("endpoint");
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = path.endsWith("/v1/metrics") ? path : path + "/v1/metrics";
  return url.href;
}

const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const finite = v => typeof v === "number" && Number.isFinite(v);
const integer = v => Number.isSafeInteger(v) && v >= 0;
const bounded = (v, min, max) => finite(v) && v >= min && v <= max;
const maybe = (value, check) => value === null || check(value);

function bytes(value, memory = false) {
  if (value === null) return null;
  if (!record(value) || !["totalBytes","usedBytes","availableBytes"].every(k => integer(value[k]))
      || value.usedBytes > value.totalBytes || value.availableBytes > value.totalBytes
      || value.usedBytes + value.availableBytes > value.totalBytes) throw Error("metric");
  if (memory && typeof value.availableEstimated !== "boolean") throw Error("metric");
  return {totalBytes:value.totalBytes, usedBytes:value.usedBytes, availableBytes:value.availableBytes,
    ...(memory ? {availableEstimated:value.availableEstimated} : {})};
}

export function parseSnapshot(value) {
  if (!record(value) || value.version !== 1 || typeof value.sampledAt !== "string" || value.sampledAt.length > 32
      || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value.sampledAt)
      || !Number.isFinite(Date.parse(value.sampledAt))) throw Error("metric");
  if (!record(value.cpu) || !maybe(value.cpu.percent, v => bounded(v, 0, 100))
      || !maybe(value.cpu.cores, v => integer(v) && v > 0 && v <= 4096)
      || !maybe(value.temperatureC, v => bounded(v,-40,150))
      || !maybe(value.uptimeSeconds, integer)) throw Error("metric");
  const d = value.docker;
  if (!record(d) || !["disabled","unavailable","available"].includes(d.status)) throw Error("metric");
  if (d.status === "available") {
    if (![d.running,d.healthy,d.unhealthy].every(integer) || d.healthy + d.unhealthy > d.running) throw Error("metric");
  } else if ([d.running,d.healthy,d.unhealthy].some(x => x !== null)) throw Error("metric");
  return {version:1,sampledAt:value.sampledAt,cpu:{percent:value.cpu.percent,cores:value.cpu.cores},
    memory:bytes(value.memory,true),swap:bytes(value.swap),disk:bytes(value.disk),
    temperatureC:value.temperatureC,uptimeSeconds:value.uptimeSeconds,
    docker:{status:d.status,running:d.running,healthy:d.healthy,unhealthy:d.unhealthy}};
}

export function percentage(value) {
  return value && value.totalBytes > 0 ? Math.min(100, Math.max(0, 100 * value.usedBytes / value.totalBytes)) : null;
}

export function demoSnapshot(index = 0, when = new Date()) {
  // Synthetic deterministic examples. Never present these as live measurements.
  const steps = [23, 31, 18, 42, 27, 35, 29, 21];
  const cpu = steps[index % steps.length], GiB = 1024 ** 3;
  const bytes = (total, used) => ({totalBytes:Math.round(total*GiB),usedBytes:Math.round(used*GiB),
    availableBytes:Math.round(total*GiB)-Math.round(used*GiB)});
  return {version:1,sampledAt:when.toISOString(),cpu:{percent:cpu,cores:4},
    memory:{...bytes(8,3.8 + (index%4)*0.1),availableEstimated:false},
    swap:bytes(8,0.2),disk:bytes(465,92.4 + (index%3)*0.1),
    temperatureC:42 + (index%5)*0.7,uptimeSeconds:75600+15*index,
    docker:{status:"available",running:3,healthy:2,unhealthy:0}};
}

export function bytesLabel(value, locale) {
  if (!integer(value)) return "—";
  if (value === 0) return "0 B";
  const exponent = Math.min(5,Math.floor(Math.log(value)/Math.log(1024)));
  return new Intl.NumberFormat(locale,{maximumFractionDigits:exponent ? 1 : 0}).format(value/1024**exponent)+" "+["B","KiB","MiB","GiB","TiB","PiB"][exponent];
}
