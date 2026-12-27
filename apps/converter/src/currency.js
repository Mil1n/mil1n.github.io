import { readJson, writeJson, STORAGE_KEYS } from "./storage.js";

export const DEMO_RATES = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.78,
  JPY: 155,
  CNY: 7.25,
  RUB: 89,
  KZT: 475,
  TRY: 33,
  CAD: 1.36,
  AUD: 1.5,
  UAH: 40,
  CHF: 0.9,
};
export const cryptoNames = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  USDT: "Tether",
  DOGE: "Dogecoin",
  BNB: "BNB",
  XRP: "XRP",
};
export const isCrypto = (code) => Object.hasOwn(cryptoNames, code);
const regions = {
  EUR: "EU",
  GBP: "GB",
  CNH: "CN",
  XAF: "",
  XOF: "",
  XCD: "",
  XPF: "",
  XDR: "",
  XCG: "CW",
  ANG: "CW",
  FOK: "FO",
  KID: "KI",
  TVD: "TV",
};
export const regionFor = (code) => regions[code] ?? code.slice(0, 2);

const names = new Map();
export function currencyName(code, locale = "ru") {
  if (isCrypto(code)) return cryptoNames[code];
  if (!names.has(locale)) names.set(locale, new Intl.DisplayNames(locale, { type: "currency" }));
  const name = names.get(locale).of(code) || code;
  return name[0].toUpperCase() + name.slice(1);
}

const aliases = {
  USD: "$|доллар|доллара|доллары|долларов|долар|долари|доларів|dollar|dollars",
  EUR: "€|евро|євро|euro|euros",
  RUB: "₽|руб|рубль|рубля|рубли|рублей|ruble|rubles",
  GBP: "£|фунт стерлингов|фунты стерлингов|pounds sterling",
  JPY: "¥|иена|иены|иен|yen",
  CNY: "юань|юани|юаней|yuan",
  KZT: "₸|тенге",
  UAH: "₴|гривна|гривны|гривні|гривен|гривень",
  TRY: "₺|лира|лиры|лир",
  BTC: "₿|биткоин|биткоины|биткоинов|bitcoin",
  ETH: "эфир|ethereum",
};
export function currencyCode(raw, locale = "ru", rates = {}) {
  const lower = raw.trim().toLowerCase();
  if (/^[a-z]{3,4}$/.test(lower) && Object.hasOwn(rates, lower.toUpperCase())) return lower.toUpperCase();
  const match = Object.keys(aliases).find((code) => aliases[code].split("|").includes(lower));
  return match || Object.keys(rates).find((code) => currencyName(code, locale).toLowerCase() === lower);
}
export function suggestCurrencies(raw, rates, limit = 5, locale = "ru") {
  const query = raw.trim().toLowerCase();
  const exact = currencyCode(raw, locale, rates);
  return Object.keys(rates)
    .filter(
      (code) =>
        code.toLowerCase().includes(query) ||
        currencyName(code, locale).toLowerCase().includes(query) ||
        aliases[code]?.includes(query),
    )
    .sort((a, b) => (a === exact ? -1 : b === exact ? 1 : 0))
    .slice(0, limit);
}

export const validRate = (value) => Number.isFinite(value) && value > 0;
export function convertCurrencyAmount(amount, from, to, rates, fee = 0) {
  if (!Number.isFinite(amount)) throw new RangeError("invalidAmount");
  if (amount < 0) throw new RangeError("negative");
  if (!Number.isFinite(fee) || fee < 0 || fee > 100) throw new RangeError("invalidFee");
  if (!validRate(rates[from]) || !validRate(rates[to])) throw new RangeError("invalidCurrency");
  const result = amount * (rates[to] / rates[from]) * ((100 - fee) / 100);
  if (!Number.isFinite(result)) throw new RangeError("invalidAmount");
  return result;
}

export const DAY = 86400000;
export const stale = (data, now = Date.now()) =>
  !data?.time_last_update_unix || now - data.time_last_update_unix * 1000 > 2 * DAY;
export const cryptoUrl = (date) =>
  `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/usd.min.json`;

export async function fetchJson(url, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, 9000);
  try {
    const response = await fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

function validSnapshot(data, crypto) {
  return (
    data?.rates &&
    validRate(data.time_last_update_unix) &&
    data.time_last_update_unix * 1000 <= Date.now() + DAY &&
    (crypto || data.rates.USD === 1) &&
    Object.keys(data.rates).length > 1 &&
    Object.entries(data.rates).every(
      ([code, value]) =>
        (crypto ? isCrypto(code) : /^[A-Z]{3}$/.test(code) && !isCrypto(code)) && validRate(value),
    )
  );
}

export function savedRates(crypto = false) {
  const data = readJson(crypto ? STORAGE_KEYS.crypto : STORAGE_KEYS.rates, null);
  if (validSnapshot(data, crypto)) return { ...data, mode: "cache" };
  return crypto ? null : { rates: DEMO_RATES, mode: "demo" };
}

const fiatSources = [
  {
    name: "ExchangeRate-API",
    url: "https://open.er-api.com/v6/latest/USD",
    parse: (data) => {
      if (data.result !== "success" || data.base_code !== "USD") throw new Error("Invalid base");
      return { rates: data.rates, time_last_update_unix: data.time_last_update_unix };
    },
  },
  {
    name: "Frankfurter",
    url: "https://api.frankfurter.dev/v1/latest?base=USD",
    parse: (data) => {
      if (data.base !== "USD") throw new Error("Invalid base");
      return { rates: { USD: 1, ...data.rates }, time_last_update_unix: Date.parse(data.date) / 1000 };
    },
  },
];
const cryptoSources = [
  {
    name: "Currency API",
    url: cryptoUrl("latest"),
    parse: (data) => ({
      rates: Object.fromEntries(Object.keys(cryptoNames).map((code) => [code, data.usd[code.toLowerCase()]])),
      time_last_update_unix: Date.parse(data.date) / 1000,
    }),
  },
];

export async function loadCurrencyRates(crypto = false) {
  const cached = savedRates(crypto);
  for (const source of crypto ? cryptoSources : fiatSources) {
    try {
      const data = source.parse(await fetchJson(source.url));
      if (!validSnapshot(data, crypto) || data.time_last_update_unix < cached?.time_last_update_unix) continue;
      const snapshot = { ...data, provider: source.name, cached_at: Date.now(), mode: "online" };
      writeJson(crypto ? STORAGE_KEYS.crypto : STORAGE_KEYS.rates, snapshot);
      return snapshot;
    } catch {
      /* Try the next source, then the last verified snapshot. */
    }
  }
  return cached;
}

export function alertReached(alert, rates, fiat, crypto) {
  const codes = [alert.from, alert.to];
  if (codes.some((code) => !validRate(rates[code]))) return false;
  const sources = [];
  if (!codes.every(isCrypto)) sources.push(fiat);
  if (codes.some(isCrypto)) sources.push(crypto);
  if (sources.some((data) => data?.mode !== "online" || stale(data))) return false;
  const rate = convertCurrencyAmount(1, alert.from, alert.to, rates);
  return alert.direction === "above" ? rate >= alert.target : rate <= alert.target;
}
