import {
  $,
  animateChange,
  animateSwap,
  editable,
  button,
  copy,
  decimal,
  message,
  number,
  prefs,
  tr,
} from "./ui.js";
import { convertUnitValue, sizeOptions, unitDefinitions, wallTime } from "./units.js";

const category = $("unitCategory"),
  amount = $("unitAmount"),
  source = $("fromUnit"),
  target = $("toUnit");

function symbol(key, unit) {
  const def = unitDefinitions[key].units[unit];
  if (prefs.lang === "en") return def.label;
  if (prefs.lang === "uk") {
    const labels = {
      "Europe/Kyiv": "Київ",
      "Asia/Tokyo": "Токіо",
      "Australia/Sydney": "Сідней",
      "Asia/Shanghai": "Шанхай",
      "Asia/Kolkata": "Делі",
      "America/Los_Angeles": "Лос-Анджелес",
      kilometer_per_hour: "км/год",
      mbps: "Мбіт/с",
      kbps: "Кбіт/с",
      gbps: "Гбіт/с",
      bit: "біт",
    };
    if (labels[unit]) return labels[unit];
  }
  if (key === "timezone") return unit === "UTC" ? "UTC" : def.aliases[1];
  if (
    key === "data" ||
    key === "bandwidth" ||
    key === "area" ||
    key === "pressure" ||
    key === "energy" ||
    [
      "meter",
      "kilometer",
      "centimeter",
      "millimeter",
      "liter",
      "milliliter",
      "kilogram",
      "gram",
      "milligram",
      "ton",
      "kilometer_per_hour",
      "meter_per_second",
      "cubic_meter",
      "l100",
      "cm",
    ].includes(unit)
  ) {
    return def.aliases[1] || def.label;
  }
  return def.label;
}
export function unitText({ categoryKey: key, amount, from, to, result }) {
  if (key === "color") return `${amount} = ${result}`;
  const show = (n) => (typeof n === "number" ? number(n) : String(n).replace("T", " "));
  return `${show(amount)} ${symbol(key, from)} = ${show(result)} ${symbol(key, to)}`;
}

export function renderUnits() {
  const key = category.value;
  const from = source.value,
    to = target.value;
  const resultEl = $("unitResult");
  const text = ["radix", "color", "timezone"].includes(key);
  amount.type = key === "timezone" ? "datetime-local" : "text";
  amount.inputMode = text ? "text" : "decimal";
  $("colorPreview").hidden = true;
  $("unitShortcuts").replaceChildren();
  const sizes = sizeOptions(key, from);
  $("unitHint").textContent =
    tr(unitDefinitions[key].hint) +
    (sizes.length ? " " + symbol(key, from) + " · " + sizes.map((n) => number(n)).join(" / ") : "");
  try {
    const value = text ? amount.value : decimal(amount.value);
    const result = convertUnitValue(key, value, from, to);
    resultEl.textContent = typeof result === "number" ? number(result) : result.replace("T", " ");
    if (key === "color") {
      $("colorPreview").hidden = false;
      $("colorPreview").style.backgroundColor = convertUnitValue(key, value, from, "hex");
    }
    $("copyUnitBtn").disabled = false;
    message($("unitError"), "");
    const entry = { type: "unit", categoryKey: key, from, to, amount: value, result };
    entry.text = unitText(entry);
    for (const other of Object.keys(unitDefinitions[key].units)) {
      if (other === from || other === to) continue;
      const n = convertUnitValue(key, value, from, other);
      const short = typeof n === "number" ? number(n) : n.replace("T", " ");
      const caption = key === "color" ? short : short + " " + symbol(key, other);
      $("unitShortcuts").append(
        button(caption, () => {
          target.value = other;
          target.dispatchEvent(new Event("change"));
        }),
      );
    }
    return entry;
  } catch (error) {
    resultEl.textContent = "—";
    $("copyUnitBtn").disabled = true;
    message($("unitError"), tr(error.message));
  }
}

export function selectUnits(key, entry) {
  category.value = key;
  const def = unitDefinitions[key];
  const keys = Object.keys(def.units);
  for (const select of [source, target]) {
    select.replaceChildren(...keys.map((k) => new Option(symbol(key, k), k)));
  }
  source.value = entry?.from ?? keys[0];
  target.value = entry?.to ?? keys[1];
  amount.type = key === "timezone" ? "datetime-local" : "text";
  amount.value = editable(entry?.amount) ?? (key === "timezone" ? wallTime(Date.now(), source.value) : def.sample);
  if ($("units").dataset.category && $("units").dataset.category !== key)
    animateChange($("units").querySelector(".pair"));
  $("units").dataset.category = key;
  for (const card of $("unitCategoryCards").children) card.setAttribute("aria-pressed", card.dataset.key === key);
  return renderUnits();
}

export function translateUnits() {
  const key = category.value;
  const entry = key && { amount: amount.value, from: source.value, to: target.value };
  category.replaceChildren();
  $("unitCategoryCards").replaceChildren();
  for (const [k, def] of Object.entries(unitDefinitions)) {
    const name = def.names[prefs.lang];
    category.add(new Option(name, k));
    const card = button(name, () => selectUnits(k));
    card.dataset.key = k;
    $("unitCategoryCards").append(card);
  }
  selectUnits(key || "length", entry || null);
}

export function bindUnits(save) {
  category.onchange = () => selectUnits(category.value);
  amount.oninput = () => renderUnits();
  for (const el of [amount, source, target])
    el.onchange = () => {
      if (el !== amount) animateChange($("unitResult"));
      save(renderUnits());
    };
  $("copyUnitBtn").onclick = () => copy($("unitResult").textContent);
  $("swapUnits").onclick = () => {
    const entry = renderUnits();
    if (!entry) return;
    animateSwap($("swapUnits"));
    save(selectUnits(category.value, { amount: entry.result, from: entry.to, to: entry.from }));
  };
}
