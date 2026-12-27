import {
  convertCurrencyAmount,
  currencyName,
  isCrypto,
  loadCurrencyRates,
  savedRates,
  stale,
  suggestCurrencies,
} from "./currency.js";
import { readJson, readString, writeJson, writeString, STORAGE_KEYS } from "./storage.js";
import {
  $,
  animateChange,
  animateSwap,
  editable,
  button,
  copy,
  decimal,
  flag,
  label,
  message,
  node,
  number,
  prefs,
  removeButton,
  toast,
  tr,
} from "./ui.js";
import { icon } from "./icons.js";
import { bindChart, renderChart } from "./chart.js";
import { bindAlerts, checkAlerts } from "./alerts.js";

const settings = {
  defaultCurrency: "USD",
  historyLimit: 10,
  showQuickRates: true,
  accent: "violet",
  ...readJson(STORAGE_KEYS.settings, {}),
};
const stored = readJson(STORAGE_KEYS.favorites, [
  { from: "USD", to: "EUR" },
  { from: "EUR", to: "USD" },
]);
let favorites = Array.isArray(stored) ? stored.filter((pair) => pair?.from && pair?.to) : [];
let compare = readString(STORAGE_KEYS.compareCurrencies, "EUR,GBP,JPY,CNY");
const state = {
  fiat: savedRates(),
  crypto: savedRates(true),
  rates: {},
  from: settings.defaultCurrency,
  to: settings.defaultCurrency === "EUR" ? "USD" : "EUR",
  days: 30,
};
let syncing = false;
let initialLoad = true;
let pairChanged = false;
let side,
  filter = "all";
const codes = (raw) => [
  ...new Set(
    raw
      .trim()
      .toUpperCase()
      .split(/[,\s]+/)
      .filter(Boolean),
  ),
];
const favoriteIndex = () => favorites.findIndex((pair) => pair.from === state.from && pair.to === state.to);
export { settings, state };

export function currencyText({ from, to, amount, fee, result }) {
  return `${number(amount)} ${from} = ${number(result)} ${to}` + (fee ? ` (−${number(fee)}%)` : "");
}
function picker(side) {
  const code = state[side];
  const el = $(side + "Currency");
  if (el.dataset.code && el.dataset.code !== code) animateChange(el);
  el.dataset.code = code;
  el.replaceChildren(flag(code), node("strong", code), icon("down"));
  label(el, tr(side) + " · " + code + " · " + currencyName(code, prefs.lang));
}
function renderPicker() {
  const list = $("currencyList");
  const matches = suggestCurrencies($("currencySearch").value, state.rates, Infinity, prefs.lang).filter(
    (code) => filter === "all" || isCrypto(code) === (filter === "crypto"),
  );
  list.replaceChildren();
  if (!matches.length)
    list.append(node("p", tr(filter === "crypto" && !state.crypto ? "cryptoOffline" : "noResults"), "subtle"));
  for (const code of matches) {
    const el = button("", () => {
      $("currencyDialog").close();
      choose({ [side]: code });
    });
    el.append(flag(code), node("strong", code), node("span", currencyName(code, prefs.lang)));
    if (code === state[side]) el.append(icon("check"));
    list.append(el);
  }
  list.scrollTop = 0;
  for (const btn of $("filters").children) btn.setAttribute("aria-pressed", btn.dataset.filter === filter);
}
function openPicker(key) {
  side = key;
  filter = "all";
  $("pickerTitle").textContent = tr(key === "from" ? "send" : "receive");
  $("currencySearch").value = "";
  renderPicker();
  $("currencyDialog").showModal();
  $("currencySearch").focus();
}

function renderFavorites() {
  const index = favoriteIndex();
  $("favoriteBtn").setAttribute("aria-pressed", index >= 0);
  label($("favoriteBtn"), tr(index >= 0 ? "removeFavorite" : "favorite"));
  const list = $("favoritesList");
  list.replaceChildren();
  if (!favorites.length) list.append(node("span", tr("emptyFavorites"), "subtle"));
  for (const pair of favorites) {
    const name = pair.from + " → " + pair.to;
    const chip = node("div", "", "chip");
    chip.append(
      button(name, () => choose(pair)),
      removeButton(name, () => toggleFavorite(pair)),
    );
    list.append(chip);
  }
}
function toggleFavorite(pair) {
  const exists = favorites.some((p) => p.from === pair.from && p.to === pair.to);
  favorites = exists
    ? favorites.filter((p) => p.from !== pair.from || p.to !== pair.to)
    : [pair, ...favorites].slice(0, 12);
  writeJson(STORAGE_KEYS.favorites, favorites);
  renderFavorites();
}
function renderQuick() {
  $("quickRatesPanel").hidden = !settings.showQuickRates;
  $("quickRates").replaceChildren();
  const { from, rates } = state;
  for (const code of ["USD", "EUR", "GBP", "RUB", "CNY", "JPY"]) {
    if (code === from || !rates[code]) continue;
    const rate = convertCurrencyAmount(1, from, code, rates);
    $("quickRates").append(button(`${from} → ${code} · ${number(rate)}`, () => choose({ to: code })));
  }
}

function renderComparison(entry) {
  const list = $("compareTable");
  list.replaceChildren();
  for (const code of codes(compare).slice(0, 8)) {
    if (!/^[A-Z]{3,4}$/.test(code)) continue;
    const el = button("", () => choose({ to: code }));
    el.disabled = !state.rates[code];
    const head = node("span");
    head.append(flag(code), node("strong", code));
    const value =
      entry && !el.disabled
        ? number(convertCurrencyAmount(entry.amount, state.from, code, state.rates, entry.fee))
        : "—";
    el.append(head, node("span", currencyName(code, prefs.lang), "subtle"), node("strong", value));
    if (isCrypto(code) && (state.crypto?.mode === "cache" || stale(state.crypto))) {
      el.append(node("small", tr(stale(state.crypto) ? "outdated" : "cached"), "warning"));
    }
    list.append(el);
  }
}
function editCompare() {
  $("compareCurrencies").value = compare;
  $("compareOptions").replaceChildren();
  for (const code of ["USD", "EUR", "GBP", "JPY", "RUB", "CNY", "KZT", "UAH", "BTC", "ETH", "SOL", "USDT"]) {
    if (!state.rates[code]) continue;
    $("compareOptions").append(
      button(code, () => {
        const selected = new Set(codes($("compareCurrencies").value));
        if (!selected.delete(code)) selected.add(code);
        $("compareCurrencies").value = [...selected].join(", ");
        markOptions();
      }),
    );
  }
  markOptions();
  $("compareDialog").showModal();
}
function markOptions() {
  const selected = codes($("compareCurrencies").value);
  for (const el of $("compareOptions").children)
    el.setAttribute("aria-pressed", selected.includes(el.textContent));
  message($("compareError"), "");
}

export function renderStatus() {
  const sources = pairSources(state.from, state.to);
  const status = $("dataStatus");
  const warning = rateWarning(sources);
  status.textContent = syncing ? tr("loading") : warning || tr("updated");
  status.classList.toggle("warning", Boolean(warning));
  $("ratesInfo").textContent = sources
    .filter((d) => d.time_last_update_unix)
    .map((data) => {
      const stamp = new Date(data.time_last_update_unix * 1000).toLocaleString(prefs.lang, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
      return stamp + " · " + data.provider;
    })
    .join(" / ");
}

export function pairSources(from, to) {
  const { fiat, crypto } = state;
  const pair = [from, to];
  const sources = [];
  if (!pair.every(isCrypto)) sources.push(fiat);
  if (pair.some(isCrypto) && crypto) sources.push(crypto);
  return sources;
}
export function rateWarning(sources) {
  if (sources.some((data) => data.mode === "demo")) return tr("demo");
  if (sources.some((data) => stale(data))) return tr("outdated");
  if (sources.some((data) => data.mode === "cache")) return tr("cached");
  return "";
}

export function renderAmount() {
  const { from, to, rates } = state;
  const amount = decimal($("amount").value);
  const fee = decimal($("fee").value || "0");
  let entry;
  try {
    const result = convertCurrencyAmount(amount, from, to, rates, fee);
    entry = { type: "currency", from, to, amount, fee, result };
    entry.text = currencyText(entry);
    $("currencyResult").textContent = number(result);
    message($("currencyError"), "");
  } catch (error) {
    $("currencyResult").textContent = "—";
    message($("currencyError"), tr(error.message));
  }
  $("copyCurrencyBtn").disabled = !entry;
  renderComparison(entry);
  return entry;
}
let lastChart;
function chart() {
  lastChart = [state.from, state.to, state.crypto?.time_last_update_unix];
  renderChart({
    ...state,
    cryptoDate: state.crypto?.time_last_update_unix * 1000,
    lang: prefs.lang,
    number,
    t: tr,
  });
}
export function renderExchange(updateChart = true) {
  picker("from");
  picker("to");
  const { from, to, rates } = state;
  $("chartPair").textContent = from + " / " + to;
  $("oneRate").textContent = `1 ${from} = ${number(convertCurrencyAmount(1, from, to, rates), 6)} ${to}`;
  renderFavorites();
  renderQuick();
  renderStatus();
  if (updateChart) chart();
  return renderAmount();
}
let save;
function choose({ from = state.from, to = state.to }, record = true) {
  if (!state.rates[from] || !state.rates[to]) {
    toast(tr("invalidCurrency"));
    return;
  }
  pairChanged = true;
  state.from = from;
  state.to = to;
  const entry = renderExchange();
  if (record) save(entry);
  return entry;
}
export function restoreCurrency(entry) {
  if (!state.rates[entry.from] || !state.rates[entry.to]) {
    toast(tr("invalidCurrency"));
    return;
  }
  $("amount").value = editable(entry.amount);
  $("fee").value = entry.fee || 0;
  return choose(entry, false);
}

function syncSources() {
  const { fiat, crypto } = state;
  state.rates = { ...fiat.rates, ...crypto?.rates };
  if (!pairChanged && state.rates[settings.defaultCurrency]) state.from = settings.defaultCurrency;
  if (!state.rates[state.from]) state.from = "USD";
  if (!state.rates[state.to]) state.to = state.rates.EUR ? "EUR" : "USD";
  const options = Object.keys(state.rates).sort();
  if (!options.includes(settings.defaultCurrency)) options.push(settings.defaultCurrency);
  $("defaultCurrencyInput").replaceChildren(...options.map((code) => new Option(code, code)));
  $("defaultCurrencyInput").value = settings.defaultCurrency;
  if ($("currencyDialog").open) renderPicker();
}
export async function refreshRates(preview) {
  if (syncing) return;
  syncing = true;
  $("refreshRatesBtn").disabled = true;
  renderStatus();
  await Promise.all(
    ["fiat", "crypto"].map(async (key) => {
      state[key] = await loadCurrencyRates(key === "crypto");
      syncSources();
      renderExchange(false);
      preview();
    }),
  );
  syncing = false;
  $("refreshRatesBtn").disabled = false;
  renderStatus();
  checkAlerts(state);
  const [from, to, stamp] = lastChart;
  if (
    !initialLoad ||
    from !== state.from ||
    to !== state.to ||
    ([from, to].some(isCrypto) && stamp !== state.crypto?.time_last_update_unix)
  )
    chart();
  initialLoad = false;
}

export function bindExchange(onSave, preview) {
  save = onSave;
  bindChart();
  bindAlerts(state);
  syncSources();
  for (const key of ["from", "to"]) $(key + "Currency").onclick = () => openPicker(key);
  $("currencySearch").oninput = renderPicker;
  $("currencySearch").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      $("currencyList").querySelector("button")?.click();
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      $("currencyList").querySelector("button")?.focus();
    }
  };
  $("currencyList").onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      (e.key === "ArrowDown"
        ? e.target.nextElementSibling
        : (e.target.previousElementSibling ?? $("currencySearch"))
      )?.focus();
    }
  };
  for (const el of $("filters").children)
    el.onclick = () => {
      filter = el.dataset.filter;
      renderPicker();
    };
  for (const el of [$("amount"), $("fee")]) {
    el.oninput = renderAmount;
    el.onchange = () => save(renderAmount());
  }
  $("swapBtn").onclick = () => {
    animateSwap($("swapBtn"));
    choose({ from: state.to, to: state.from });
  };
  $("resetBtn").onclick = () =>
    restoreCurrency({
      from: state.rates[settings.defaultCurrency] ? settings.defaultCurrency : "USD",
      to: settings.defaultCurrency === "EUR" ? "USD" : "EUR",
      amount: 1,
    });
  $("favoriteBtn").onclick = () => toggleFavorite({ from: state.from, to: state.to });
  $("refreshRatesBtn").onclick = () => refreshRates(preview);
  $("copyCurrencyBtn").onclick = () => copy($("currencyResult").textContent + " " + state.to);
  $("editCompare").onclick = editCompare;
  $("compareCurrencies").oninput = markOptions;
  $("compareForm").onsubmit = (e) => {
    e.preventDefault();
    const selected = codes($("compareCurrencies").value);
    if (!selected.length || selected.length > 8) return message($("compareError"), tr("codes"));
    if (selected.some((code) => !state.rates[code])) return message($("compareError"), tr("invalidCurrency"));
    compare = selected.join(", ");
    writeString(STORAGE_KEYS.compareCurrencies, compare);
    $("compareDialog").close();
    renderAmount();
  };
  for (const el of $("periods").children)
    el.onclick = () => {
      state.days = Number(el.dataset.days);
      for (const period of $("periods").children) period.setAttribute("aria-pressed", period === el);
      chart();
    };
}
