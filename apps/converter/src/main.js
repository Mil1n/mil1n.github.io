import { $, button, label, message, prefs, toast, tr, translate } from "./ui.js";
import { readString, STORAGE_KEYS, writeJson, writeString } from "./storage.js";
import { renderUnits, selectUnits, bindUnits, translateUnits, unitText } from "./unit-view.js";
import {
  bindExchange,
  currencyText,
  pairSources,
  rateWarning,
  refreshRates,
  renderExchange,
  renderStatus,
  restoreCurrency,
  settings,
  state,
} from "./exchange.js";
import { addHistory, bindHistory, limitHistory, renderHistory } from "./history.js";
import { parseQuery } from "./query.js";
import { icon } from "./icons.js";
import { setupStudio } from "./studio.js";

const save = (entry) => addHistory(entry, settings.historyLimit);
const saveSettings = () => writeJson(STORAGE_KEYS.settings, settings);
const root = document.documentElement;
const studio = setupStudio();
const examples = {
  ru: ["100 USD в RUB", "15 км в мили", "36,6 °C в °F", "#FF5733 в RGB"],
  en: ["100 USD to EUR", "15 km to miles", "36.6 °C to °F", "#FF5733 to RGB"],
  uk: ["100 USD у UAH", "15 км у милі", "36,6 °C у °F", "#FF5733 у RGB"],
};

function page() {
  const name = location.hash.slice(1);
  return ["units", "history", "studio"].includes(name) ? name : "currency";
}
function navigate() {
  const name = page();
  root.dataset.view = name;
  if (name === "studio") studio.show();
  $("pageTitle").textContent = tr(name + "Title");
  document.title = $("pageTitle").textContent + " · Global Converter";
  for (const section of document.querySelectorAll(".views > section")) section.hidden = section.id !== name;
  for (const link of document.querySelectorAll("nav a")) {
    if (link.hash === "#" + name) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
}
function restore(entry) {
  const current = entry.type === "currency" ? restoreCurrency(entry) : selectUnits(entry.categoryKey, entry);
  if (!current) return;
  const route = entry.type === "currency" ? "currency" : "units";
  if (page() !== route) history.pushState(null, "", "#" + route);
  navigate();
  return current;
}
function preview() {
  const raw = $("query").value.trim();
  const el = $("queryPreview");
  $("examples").hidden = Boolean(raw);
  if (!raw) {
    message(el, "");
    return;
  }
  try {
    const entry = parseQuery(raw, state.rates, prefs.lang);
    const text = (entry.chain || [entry]).map(stage => stage.type === "currency" ? currencyText(stage) : unitText(stage)).join("  →  ");
    const note = entry.type === "currency" && rateWarning(pairSources(entry.from, entry.to));
    message(el, text + (note ? " · " + note : ""));
    el.classList.remove("warning");
    return entry;
  } catch (error) {
    el.classList.add("warning");
    message(el, tr(error.message));
  }
}
function submit() {
  const entry = preview();
  if (!entry) {
    $("query").focus();
    return;
  }
  if (entry.chain) {
    const current=restore(entry);
    if (current) for (const stage of entry.chain) save({...stage,text:stage.type==="currency"?currencyText(stage):unitText(stage)});
  } else save(restore(entry));
  $("query").blur();
}
function renderExamples() {
  $("examples").replaceChildren(
    ...examples[prefs.lang].map((query) =>
      button(query, () => {
        $("query").value = query;
        submit();
      }),
    ),
  );
}
function clearQuery() {
  $("query").value = "";
  preview();
}
function bindSearch() {
  $("query").oninput = preview;
  $("smartForm").onsubmit = (e) => {
    e.preventDefault();
    submit();
  };
  document.addEventListener("keydown", (e) => {
    if (e.target === $("query") && e.key === "Escape") {
      clearQuery();
      $("query").blur();
    }
    if (
      e.key === "/" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !document.querySelector("dialog[open]") &&
      !e.target.matches("input,select,textarea")
    ) {
      e.preventDefault();
      if (page() === "studio") { history.pushState(null, "", "#currency"); navigate(); }
      $("query").focus();
      $("query").select();
    }
  });
  document.querySelectorAll("header a").forEach(
    (link) =>
      (link.onclick = (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        clearQuery();
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        navigate();
      }),
  );
  window.onhashchange = () => {
    clearQuery();
    navigate();
  };
}

function theme(value) {
  root.dataset.theme = value;
  root.dataset.accent = settings.accent;
  $("themeSelect").value = value;
  $("themeToggle").replaceChildren(icon(value === "dark" ? "sun" : "moon"));
  label($("themeToggle"), tr(value === "dark" ? "lightTheme" : "darkTheme"));
  writeString(STORAGE_KEYS.theme, value);
}

function clock() {
  $("liveClock").textContent = new Date().toLocaleString(prefs.lang, { dateStyle: "medium", timeStyle: "medium" });
}
const narrow = matchMedia("(max-width:600px)");
function placeholder() {
  $("query").placeholder = tr(narrow.matches ? "shortPlaceholder" : "placeholder");
}
narrow.onchange = placeholder;
function applyLanguage() {
  translate();
  placeholder();
  theme(readString(STORAGE_KEYS.theme, "light"));
  renderExamples();
  preview();
  navigate();
  clock();
  translateUnits();
  renderExchange();
  renderHistory();
}
function bindSettings() {
  $("openSettings").onclick = () => $("settingsDialog").showModal();
  $("themeToggle").onclick = () => theme(root.dataset.theme === "dark" ? "light" : "dark");
  $("themeSelect").onchange = (e) => theme(e.target.value);
  $("accentSelect").value = settings.accent;
  $("accentSelect").onchange = (e) => {
    settings.accent = e.target.value;
    root.dataset.accent = settings.accent;
    saveSettings();
  };
  $("precisionSelect").value = prefs.precision;
  $("precisionSelect").onchange = (e) => {
    prefs.precision = Number(e.target.value);
    writeString(STORAGE_KEYS.precision, e.target.value);
    renderExchange(false);
    renderUnits();
    preview();
  };
  $("languageSelect").onchange = (e) => {
    if (studio.hasMounted() && !confirm(tr("studioLanguageConfirm"))) { e.target.value = prefs.lang; return; }
    prefs.lang = e.target.value;
    studio.languageChanged();
    writeString(STORAGE_KEYS.language, prefs.lang);
    applyLanguage();
  };
  $("defaultCurrencyInput").onchange = (e) => {
    settings.defaultCurrency = e.target.value;
    saveSettings();
  };
  $("historyLimitInput").value = settings.historyLimit;
  $("historyLimitInput").onchange = (e) => {
    settings.historyLimit = Math.min(50, Math.max(1, Math.trunc(e.target.value) || 10));
    e.target.value = settings.historyLimit;
    limitHistory(settings.historyLimit);
    saveSettings();
  };
  $("showQuickRatesToggle").checked = settings.showQuickRates;
  $("showQuickRatesToggle").onchange = (e) => {
    settings.showQuickRates = e.target.checked;
    renderExchange(false);
    saveSettings();
  };
  $("clearAllDataBtn").onclick = () => {
    if (!confirm(tr("confirm"))) return;
    try {
      Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
      location.reload();
    } catch {
      toast(tr("noStorage"));
    }
  };
  document.querySelectorAll("[data-close]").forEach((el) => (el.onclick = () => el.closest("dialog").close()));
}

document.querySelectorAll("[data-icon]").forEach((el) => el.replaceWith(icon(el.dataset.icon)));
bindSearch();
bindExchange(save, preview);
bindUnits(save);
bindHistory(restore);
bindSettings();
applyLanguage();
setInterval(clock, 1000);
setInterval(renderStatus, 60000);
setInterval(() => refreshRates(preview), 15 * 60000);
window.addEventListener("online", () => refreshRates(preview));
refreshRates(preview);
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => toast(tr("swError")));
}
