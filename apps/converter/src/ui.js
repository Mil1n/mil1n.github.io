import { messages, t } from "./i18n.js";
import { readString, STORAGE_KEYS } from "./storage.js";
import { isCrypto, regionFor } from "./currency.js";
import { icon } from "./icons.js";

export const $ = (id) => document.getElementById(id);
export const prefs = {
  lang: readString(STORAGE_KEYS.language, "ru"),
  precision: Number(readString(STORAGE_KEYS.precision, "4")),
};
if (!Object.hasOwn(messages, prefs.lang)) prefs.lang = "ru";
if (![2, 4, 6, 8].includes(prefs.precision)) prefs.precision = 4;
export const tr = (key) => t(prefs.lang, key);

export function number(n, digits = prefs.precision) {
  // Avoid displaying a small non-zero balance or rate as zero.
  if (n !== 0 && Math.abs(n) < 10 ** -digits) {
    return n.toLocaleString(prefs.lang, { maximumSignificantDigits: Math.min(digits, 6) });
  }
  return n.toLocaleString(prefs.lang, { maximumFractionDigits: digits });
}
// Hide binary floating point residue when a calculation becomes an editable input.
export function editable(value) {
  return typeof value === "number" && !Number.isInteger(value) ? Number(value.toPrecision(15)) : value;
}

export function animateChange(el) {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.animate(
      [
        { opacity: 0.55, transform: "translateY(3px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 190, easing: "ease-out" },
    );
  }
}
export function decimal(raw) {
  const clean = raw.trim().replace(",", ".");
  return /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(clean) ? Number(clean) : NaN;
}
export function label(el, text) {
  el.title = text;
  el.setAttribute("aria-label", text);
}
export function translate() {
  document.documentElement.lang = prefs.lang;
  $("languageSelect").value = prefs.lang;
  $("languageCode").textContent = prefs.lang.toUpperCase();
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = tr(el.dataset.i18n)));
  document.querySelectorAll("[data-label]").forEach((el) => label(el, tr(el.dataset.label)));
  document.querySelectorAll("[data-placeholder]").forEach((el) => (el.placeholder = tr(el.dataset.placeholder)));
}
export function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
export function button(text, click, className) {
  const el = node("button", text, className);
  el.type = "button";
  el.onclick = click;
  return el;
}
export function removeButton(name, click) {
  const el = button("", click, "square");
  label(el, tr("remove") + " " + name);
  el.append(icon("close"));
  return el;
}
export function flag(code) {
  if (isCrypto(code)) {
    const sign = { BTC: "₿", ETH: "♦", SOL: "S", USDT: "₮", DOGE: "Ð", BNB: "B", XRP: "X" };
    const coin = node("span", sign[code], "flag coin " + code);
    coin.setAttribute("aria-hidden", "true");
    return coin;
  }
  if (!regionFor(code)) return icon("globe");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "icons/flags.svg#" + regionFor(code));
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("flag");
  svg.append(use);
  return svg;
}
export function message(el, text) {
  el.hidden = !text;
  el.textContent = text;
}
let toastTimer;
export function toast(text) {
  clearTimeout(toastTimer);
  const el = $("toast");
  (document.querySelector("dialog[open]") || document.body).append(el);
  message(el, text);
  toastTimer = setTimeout(() => message(el, ""), 4000);
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(tr("copied"));
  } catch {
    toast(tr("copyFailed"));
  }
}
export function animateSwap(el) {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    el.animate([{ transform: "rotate(0)" }, { transform: "rotate(180deg)" }], {
      duration: 280,
      easing: "ease-out",
    });
  }
}
