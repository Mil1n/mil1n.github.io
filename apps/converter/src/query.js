import { currencyCode, convertCurrencyAmount } from "./currency.js";
import { convertUnitValue, unitDefinitions, wallTime } from "./units.js";

function invalid() {
  throw new RangeError("badQuery");
}

// Recursive descent for numbers, unary signs, parentheses and four operators only.
export function evaluate(input) {
  if (!input || input.length > 180) invalid();
  const source = input.replaceAll(",", ".").replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-");
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/()]|\S/g) ?? [];
  let i = 0;
  function atom() {
    const token = tokens[i++];
    if (token === "-") return -atom();
    if (token === "+") return atom();
    if (token === "(") {
      const result = sum();
      if (tokens[i++] !== ")") invalid();
      return result;
    }
    if (!Number.isFinite(Number(token))) invalid();
    return Number(token);
  }
  function product() {
    let n = atom();
    while (["*", "/"].includes(tokens[i])) n = tokens[i++] === "*" ? n * atom() : n / atom();
    return n;
  }
  function sum() {
    let n = product();
    while (["+", "-"].includes(tokens[i])) n = tokens[i++] === "+" ? n + product() : n - product();
    return n;
  }
  const value = sum();
  if (i !== tokens.length || !Number.isFinite(value)) invalid();
  return value;
}

function resolve(units, text) {
  const lower = text.toLowerCase();
  return Object.keys(units).find(
    (key) => key.toLowerCase() === lower || units[key].aliases.some((alias) => alias.toLowerCase() === lower),
  );
}

function splitSource(left) {
  if (/^#|^(rgb|hsl)\(/i.test(left)) return [left, left.startsWith("#") ? "hex" : left.slice(0, 3)];
  const special = left.match(/^(.+?)\s+(bin|oct|dec|hex|rgb|hsl)$/i);
  if (special) return special.slice(1);
  const time = left.match(/^((?:\d{4}-\d\d-\d\d[ T])?\d\d:\d\d)\s+(.+)$/);
  if (time) return time.slice(1);
  const prefix = left.match(/^([$€₽£¥₴₿₸₺])\s*(.+)$/);
  if (prefix) return [prefix[2], prefix[1]];
  const match = left.match(/^([\d.,+\-*/×÷−()\s]+)(.+)$/);
  if (!match) invalid();
  return [match[1].trim(), match[2].trim()];
}

export function parseQuery(text, rates, locale = "ru") {
  if (text.length > 180) invalid();
  const parts = text.trim().split(/\s+(?:в|у|to|into)\s+|\s*(?:→|->|=)\s*/i);
  if (parts.length < 2 || parts.length > 6 || parts.some(p=>!p.trim())) invalid();
  if (parts.length > 2) {
    // All following stages keep the first stage's category; unit ambiguity can't silently switch categories.
    const first = parseQuery(parts.slice(0,2).join(' → '), rates, locale);
    const chain = [first];
    for (const dest of parts.slice(2)) {
      const prev=chain.at(-1), from=prev.to, amount=prev.result;
      if (prev.type === 'unit') {
        const to=resolve(unitDefinitions[prev.categoryKey].units,dest.trim());
        if (!to) invalid();
        chain.push({type:'unit',categoryKey:prev.categoryKey,from,to,amount,result:convertUnitValue(prev.categoryKey,amount,from,to)});
      } else {
        const to=currencyCode(dest.trim(),locale,rates);
        if (!to) invalid();
        chain.push({type:'currency',from,to,amount,result:convertCurrencyAmount(amount,from,to,rates),fee:0});
      }
    }
    return {...chain.at(-1),chain};
  }
  let [raw, source] = splitSource(parts[0]);
  const dest = parts[1];
  const sizes = source.match(/^(одежда|одяг|clothing|обувь|взуття|shoes)\s+(.+)$/i);
  if (sizes) source = sizes[2];
  for (const [categoryKey, { units }] of Object.entries(unitDefinitions)) {
    if (sizes && categoryKey !== (/^(shoes|обувь|взуття)$/i.test(sizes[1]) ? "shoes" : "clothing")) continue;
    const from = resolve(units, source),
      to = resolve(units, dest);
    if (!from || !to) continue;
    if (categoryKey === "timezone" && raw.length === 5) raw = wallTime(Date.now(), from).slice(0, 11) + raw;
    const amount = ["timezone", "radix", "color"].includes(categoryKey) ? raw : evaluate(raw);
    const result = convertUnitValue(categoryKey, amount, from, to);
    return { type: "unit", categoryKey, from, to, amount, result };
  }
  const from = currencyCode(source, locale, rates),
    to = currencyCode(dest, locale, rates);
  if (!from || !to) invalid();
  const amount = evaluate(raw);
  return { type: "currency", from, to, amount, result: convertCurrencyAmount(amount, from, to, rates), fee: 0 };
}
