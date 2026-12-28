/**
 * Convert Studio finance lab. Manual educational calculations only.
 * Values are not persisted, fetched or submitted anywhere.
 */
const MAX_VALUE = 1e12;
const MAX_RESULT = 1e15;
const MIN_RATE = 1e-12;

export function parseFinanceNumber(value, { min = 0, max = MAX_VALUE, exclusiveMin = false, exclusiveMax = false } = {}) {
  let n;
  if (typeof value === "number") n = value;
  else if (typeof value === "string" && /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value.trim())) {
    n = Number(value.trim().replace(",", "."));
  } else throw new RangeError("number");
  if (!Number.isFinite(n) || (exclusiveMin ? n <= min : n < min) || (exclusiveMax ? n >= max : n > max)) {
    throw new RangeError("number");
  }
  return n;
}
function checked(value) {
  if (!Number.isFinite(value) || value < 0 || value > MAX_RESULT) throw new RangeError("result");
  return value;
}

/**
 * rate = target units per one source unit.
 * Fee is deducted from the gross source amount: gross × percent/100 + fixed.
 * Reverse mode calculates the gross source amount needed for a target amount.
 */
export function calculateQuote({ mode = "source", amount, rate, percent = 0, fixed = 0 } = {}) {
  if (mode !== "source" && mode !== "target") throw new RangeError("mode");
  amount = parseFinanceNumber(amount, { exclusiveMin: true });
  rate = parseFinanceNumber(rate, { min: MIN_RATE });
  percent = parseFinanceNumber(percent, { max: 100, exclusiveMax: true });
  fixed = parseFinanceNumber(fixed);
  const fraction = percent / 100;
  const gross = mode === "source" ? amount : checked((amount / rate + fixed) / (1 - fraction));
  const fee = checked(gross * fraction + fixed);
  const net = gross - fee;
  if (net <= 0) throw new RangeError("insufficient");
  const target = mode === "target" ? amount : checked(net * rate);
  return { gross: checked(gross), fee, net: checked(net), target };
}

export function calculateBudget(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 12) throw new RangeError("items");
  const converted = items.map(({ amount, rate, sameCurrency = false }) => {
    amount = parseFinanceNumber(amount);
    rate = sameCurrency ? 1 : parseFinanceNumber(rate, { min: MIN_RATE });
    return checked(amount * rate);
  });
  return { converted, total: checked(converted.reduce((sum, item) => sum + item, 0)) };
}

const STRINGS = {
  ru: {
    title: "Финансовая лаборатория", lead: "Учебные расчёты по вашим ручным данным. Курсы не обновляются автоматически; данные не сохраняются.", compare: "Сравнение до 5 вариантов обмена",
    assumption: "Курс = единицы целевой валюты за 1 исходную. Комиссия удерживается из всей исходной суммы: сумма × % / 100 + фиксированная комиссия. Остаток умножается на курс. Все результаты приблизительные, без банковского округления.",
    sourceMode: "Сколько получу", targetMode: "Сколько нужно отправить", direction: "Режим расчёта", sourceCode: "Исходная валюта", targetCode: "Целевая валюта", grossInput: "Общая исходная сумма", targetInput: "Желаемая целевая сумма",
    quote: "Вариант", rate: "Курс (целевых за 1 исходную)", percent: "Комиссия, %", fixed: "Фиксированная комиссия (исходная)", addQuote: "Добавить вариант", remove: "Удалить", reset: "Сбросить",
    gross: "Исходная сумма", fee: "Комиссия", net: "К обмену", receive: "Получаемая сумма", incomplete: "Заполните корректные числа и коды валют (2–8 букв/цифр).", insufficient: "Сумма должна превышать комиссию.", invalid: "Некорректное значение или слишком большой результат.", quoteRange: "1–5 вариантов",
    budget: "Бюджет поездки", budgetNote: "Сумма расходов в выбранной валюте. Для каждой позиции укажите ручной курс к валюте бюджета либо отметьте, что валюта совпадает. Это не персональная финансовая рекомендация.",
    budgetCurrency: "Валюта бюджета", item: "Расход", itemName: "Название (необязательно)", expense: "Сумма", same: "Уже в валюте бюджета", itemCurrency: "Валюта расхода", budgetRate: "Курс (валюты бюджета за 1)", addItem: "Добавить расход", total: "Итого", rowResult: "В валюте бюджета", incompleteBudget: "Итог появится, когда все расходы заполнены корректно.", rowRange: "1–12 расходов",
  },
  en: {
    title: "Financial calculation lab", lead: "Educational calculations using your manual inputs. Rates do not update automatically; inputs are not stored.", compare: "Compare up to 5 exchange quotes",
    assumption: "Rate = target currency units per 1 source unit. The fee is deducted from the entire source amount: amount × % / 100 + fixed fee. Multiply the remainder by the rate. Results are approximate and do not apply bank rounding.",
    sourceMode: "How much will I receive?", targetMode: "How much must I send?", direction: "Calculation mode", sourceCode: "Source currency", targetCode: "Target currency", grossInput: "Total source amount", targetInput: "Desired target amount",
    quote: "Quote", rate: "Rate (target per 1 source)", percent: "Fee, %", fixed: "Fixed fee (source)", addQuote: "Add quote", remove: "Remove", reset: "Reset",
    gross: "Source amount", fee: "Fee", net: "Amount exchanged", receive: "Target amount", incomplete: "Enter valid numbers and currency codes (2–8 letters/digits).", insufficient: "Amount must exceed fees.", invalid: "Invalid value or result too large.", quoteRange: "1–5 quotes",
    budget: "Travel budget", budgetNote: "Total expenses in your chosen currency. For each item enter a manual conversion rate, or mark that it is already in the budget currency. This is not personal financial advice.",
    budgetCurrency: "Budget currency", item: "Expense", itemName: "Name (optional)", expense: "Amount", same: "Already in budget currency", itemCurrency: "Expense currency", budgetRate: "Rate (budget units per 1)", addItem: "Add expense", total: "Total", rowResult: "In budget currency", incompleteBudget: "Total appears when all expenses are valid.", rowRange: "1–12 expenses",
  },
  uk: {
    title: "Фінансова лабораторія", lead: "Навчальні розрахунки за вашими ручними даними. Курси не оновлюються автоматично; дані не зберігаються.", compare: "Порівняння до 5 варіантів обміну",
    assumption: "Курс = одиниці цільової валюти за 1 вихідну. Комісія утримується з усієї вихідної суми: сума × % / 100 + фіксована комісія. Залишок множиться на курс. Усі результати приблизні, без банківського округлення.",
    sourceMode: "Скільки отримаю", targetMode: "Скільки потрібно надіслати", direction: "Режим розрахунку", sourceCode: "Вихідна валюта", targetCode: "Цільова валюта", grossInput: "Загальна вихідна сума", targetInput: "Бажана цільова сума",
    quote: "Варіант", rate: "Курс (цільових за 1 вихідну)", percent: "Комісія, %", fixed: "Фіксована комісія (вихідна)", addQuote: "Додати варіант", remove: "Видалити", reset: "Скинути",
    gross: "Вихідна сума", fee: "Комісія", net: "До обміну", receive: "Цільова сума", incomplete: "Введіть коректні числа та коди валют (2–8 літер/цифр).", insufficient: "Сума має перевищувати комісію.", invalid: "Некоректне значення або завеликий результат.", quoteRange: "1–5 варіантів",
    budget: "Бюджет подорожі", budgetNote: "Сума витрат у вибраній валюті. Для кожної позиції вкажіть ручний курс до валюти бюджету або позначте, що валюта збігається. Це не персональна фінансова рекомендація.",
    budgetCurrency: "Валюта бюджету", item: "Витрата", itemName: "Назва (необов’язково)", expense: "Сума", same: "Вже у валюті бюджету", itemCurrency: "Валюта витрати", budgetRate: "Курс (валюти бюджету за 1)", addItem: "Додати витрату", total: "Усього", rowResult: "У валюті бюджету", incompleteBudget: "Підсумок з’явиться після коректного заповнення всіх витрат.", rowRange: "1–12 витрат",
  },
};

const STYLES = `
.studio-finance { display:grid; gap:16px; max-width:100%; min-width:0; color:var(--ink,inherit); }
.studio-finance .sf-panel { min-width:0; padding:clamp(12px,3vw,24px); border:1px solid var(--line,#ddd); border-radius:16px; background:var(--paper,#fff); display:grid; gap:13px; }
.studio-finance .sf-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr)); gap:12px; min-width:0; }
.studio-finance .sf-field { display:flex; flex-direction:column; gap:5px; min-width:0; font-size:.88rem; color:var(--muted,inherit); }
.studio-finance input:not([type=checkbox]), .studio-finance select { display:block; min-width:0; width:100%; max-width:100%; color:var(--ink,inherit); background:var(--field,#eee); font:inherit; border:1px solid var(--line,#ddd); border-radius:10px; padding:10px; }
.studio-finance h2,.studio-finance h3 { margin:0; font-size:clamp(1.05rem,3vw,1.35rem); }
.studio-finance p { margin:0; }
.studio-finance .sf-note { font-size:.86rem; line-height:1.55; color:var(--muted,inherit); }
.studio-finance .sf-list { display:grid; gap:12px; }
.studio-finance .sf-entry { display:grid; gap:9px; border:1px solid var(--line,#ddd); border-radius:12px; margin:0; padding:10px 12px 12px; min-width:0; }
.studio-finance .sf-entry legend { color:var(--accent,inherit); font-weight:700; padding:0 6px; }
.studio-finance .sf-output { display:block; overflow-wrap:anywhere; min-width:0; background:var(--shade,#f2f5fc); padding:10px 12px; color:var(--ink,inherit); border-radius:10px; font-size:.91rem; line-height:1.55; white-space:pre-line; }
.studio-finance .sf-output[data-error=true] { color:var(--warn,#a33); }
.studio-finance .sf-actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.studio-finance .sf-actions button,.studio-finance .sf-remove { border:1px solid var(--line,#ddd); border-radius:10px; padding:8px 12px; color:var(--ink,inherit); background:var(--field,#eee); cursor:pointer; font:inherit; max-width:100%; }
.studio-finance button:disabled { opacity:.5; cursor:not-allowed; }
.studio-finance .sf-check { display:flex; gap:7px; align-items:center; font-size:.88rem; }
.studio-finance .sf-total { font-weight:750; font-size:1.05rem; }
.studio-finance .sf-remove { justify-self:start; }
@media(max-width:480px){ .studio-finance .sf-grid { grid-template-columns:1fr; } }
`;

/** Mount the manual lab in its own container. No global listeners, storage, or fetch. */
export function mountFinance(container, ctx = {}) {
  const d = container.ownerDocument || document;
  const lang = ["ru", "en", "uk"].includes(ctx.lang) ? ctx.lang : "ru";
  const t = STRINGS[lang];
  const format = new Intl.NumberFormat(lang, { maximumFractionDigits: 8 });
  const num = (v) => v !== 0 && Math.abs(v) < 1e-8 ? v.toExponential(6) : format.format(v);
  const approx = (v, code) => "≈ " + num(v) + " " + code;
  const make = (tag, cls, text) => {
    const node = d.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, fn, cls) => {
    const el = make("button", cls, text);
    el.type = "button";
    el.addEventListener("click", fn);
    return el;
  };
  const field = (label, input) => {
    const wrap = make("label", "sf-field");
    const span = make("span", "", label);
    wrap.append(span, input);
    return { wrap, span, input };
  };
  const input = (label, { value = "", decimal = false, maxLength = 28, placeholder = "" } = {}) => {
    const el = make("input");
    el.type = "text";
    el.autocomplete = "off";
    el.spellcheck = false;
    el.maxLength = maxLength;
    el.value = value;
    if (decimal) el.inputMode = "decimal";
    if (placeholder) el.placeholder = placeholder;
    return field(label, el);
  };
  const code = (label, value) => input(label, { value, maxLength: 8, placeholder: "EUR" });
  const currency = (v) => {
    const value = v.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,8}$/.test(value)) throw new RangeError("code");
    return value;
  };
  const result = () => {
    const el = make("output", "sf-output");
    el.setAttribute("aria-live", "polite");
    return el;
  };
  function show(el, text, error = false) {
    el.textContent = text;
    el.dataset.error = String(error);
  }
  const listen = (element, fn) => element.addEventListener("input", fn);
  const root = make("div", "studio-finance");
  const style = make("style", "", STYLES);
  root.append(style);
  const intro = make("div", "sf-panel");
  intro.append(make("h2", "", t.title), make("p", "sf-note", t.lead));
  root.append(intro);

  // Exchange comparison
  const compare = make("section", "sf-panel");
  compare.append(make("h3", "", t.compare), make("p", "sf-note", t.assumption));
  const controls = make("div", "sf-grid");
  const select = make("select");
  for (const [value, text] of [["source", t.sourceMode], ["target", t.targetMode]]) {
    const opt = make("option", "", text); opt.value = value; select.append(opt);
  }
  const mode = field(t.direction, select);
  const source = code(t.sourceCode, "USD");
  const target = code(t.targetCode, "EUR");
  const amount = input(t.grossInput, { decimal: true, placeholder: "1000" });
  controls.append(mode.wrap, source.wrap, target.wrap, amount.wrap);
  compare.append(controls);
  const quoteList = make("div", "sf-list");
  compare.append(quoteList);
  const quotes = [];
  const quoteActions = make("div", "sf-actions");
  const addQuoteBtn = button(t.addQuote, () => addQuote());
  const resetQuoteBtn = button(t.reset, () => {
    select.value = "source"; source.input.value = "USD"; target.input.value = "EUR"; amount.input.value = "";
    quotes.splice(0); quoteList.replaceChildren(); addQuote(); addQuote(); updateQuotes();
  });
  quoteActions.append(addQuoteBtn, resetQuoteBtn, make("span", "sf-note", t.quoteRange));
  compare.append(quoteActions);
  root.append(compare);
  function updateQuotes() {
    amount.span.textContent = select.value === "source" ? t.grossInput : t.targetInput;
    quotes.forEach((q, i) => {
      q.legend.textContent = t.quote + " " + (i + 1);
      q.remove.disabled = quotes.length <= 1;
      try {
        const from = currency(source.input), to = currency(target.input);
        const info = calculateQuote({ mode: select.value, amount: amount.input.value, rate: q.rate.input.value,
          percent: q.percent.input.value, fixed: q.fixed.input.value });
        show(q.out, [
          t.gross + ": " + approx(info.gross, from),
          t.fee + ": " + approx(info.fee, from),
          t.net + ": " + approx(info.net, from),
          t.receive + ": " + approx(info.target, to),
        ].join("\n"));
      } catch (e) {
        show(q.out, e.message === "insufficient" ? t.insufficient : e.message === "result" ? t.invalid : t.incomplete, true);
      }
    });
    addQuoteBtn.disabled = quotes.length >= 5;
  }
  function addQuote() {
    if (quotes.length >= 5) return;
    const entry = make("fieldset", "sf-entry"), legend = make("legend");
    const fields = make("div", "sf-grid");
    const rate = input(t.rate, { decimal: true, placeholder: "0.9" });
    const percent = input(t.percent, { decimal: true, value: "0" });
    const fixed = input(t.fixed, { decimal: true, value: "0" });
    fields.append(rate.wrap, percent.wrap, fixed.wrap);
    const out = result();
    const q = { entry, legend, rate, percent, fixed, out };
    q.remove = button(t.remove, () => {
      if (quotes.length <= 1) return;
      quotes.splice(quotes.indexOf(q), 1); entry.remove(); updateQuotes();
    }, "sf-remove");
    entry.append(legend, fields, out, q.remove); quoteList.append(entry); quotes.push(q);
    [rate, percent, fixed].forEach((f) => listen(f.input, updateQuotes));
    updateQuotes();
  }
  select.addEventListener("change", updateQuotes);
  [source, target, amount].forEach((f) => listen(f.input, updateQuotes));
  addQuote(); addQuote();

  // Local travel budget
  const budget = make("section", "sf-panel");
  budget.append(make("h3", "", t.budget), make("p", "sf-note", t.budgetNote));
  const budgetCode = code(t.budgetCurrency, "EUR");
  budget.append(budgetCode.wrap);
  const itemList = make("div", "sf-list"), items = [];
  budget.append(itemList);
  const total = result(); total.classList.add("sf-total");
  const budgetActions = make("div", "sf-actions");
  const addItemBtn = button(t.addItem, () => addItem());
  const resetBudgetBtn = button(t.reset, () => {
    budgetCode.input.value = "EUR"; items.splice(0); itemList.replaceChildren(); addItem(); updateBudget();
  });
  budgetActions.append(addItemBtn, resetBudgetBtn, make("span", "sf-note", t.rowRange));
  budget.append(budgetActions, total);
  root.append(budget);
  function updateBudget() {
    let valid = true, to;
    const data = [];
    try { to = currency(budgetCode.input); } catch { valid = false; }
    for (const [i, row] of items.entries()) {
      row.legend.textContent = t.item + " " + (i + 1);
      row.remove.disabled = items.length <= 1;
      row.rate.input.disabled = row.same.checked;
      row.from.input.disabled = row.same.checked;
      try {
        if (!to) throw new RangeError("code");
        if (!row.same.checked) currency(row.from.input);
        const record = { amount: row.amount.input.value, rate: row.rate.input.value, sameCurrency: row.same.checked };
        const value = calculateBudget([record]).total;
        data.push(record);
        show(row.out, t.rowResult + ": " + approx(value, to));
      } catch {
        valid = false;
        show(row.out, t.incomplete, true);
      }
    }
    try {
      if (!valid) throw new RangeError("incomplete");
      show(total, t.total + ": " + approx(calculateBudget(data).total, to));
    } catch (e) {
      show(total, e.message === "result" ? t.invalid : t.incompleteBudget, true);
    }
    addItemBtn.disabled = items.length >= 12;
  }
  function addItem() {
    if (items.length >= 12) return;
    const entry = make("fieldset", "sf-entry"), legend = make("legend"), fields = make("div", "sf-grid");
    const name = input(t.itemName, { maxLength: 60 });
    const amount = input(t.expense, { decimal: true, placeholder: "50" });
    const from = code(t.itemCurrency, "USD");
    const rate = input(t.budgetRate, { decimal: true, placeholder: "0.9" });
    const same = make("input"); same.type = "checkbox"; same.checked = true;
    const sameLabel = make("label", "sf-check"); sameLabel.append(same, make("span", "", t.same));
    const out = result(), row = { entry, legend, name, amount, from, rate, same, out };
    row.remove = button(t.remove, () => {
      if (items.length <= 1) return;
      items.splice(items.indexOf(row), 1); entry.remove(); updateBudget();
    }, "sf-remove");
    fields.append(name.wrap, amount.wrap, from.wrap, rate.wrap);
    entry.append(legend, fields, sameLabel, out, row.remove);
    itemList.append(entry); items.push(row);
    [amount, from, rate].forEach((f) => listen(f.input, updateBudget));
    same.addEventListener("change", updateBudget);
    updateBudget();
  }
  listen(budgetCode.input, updateBudget);
  addItem();
  container.replaceChildren(root);
  return { destroy: () => { if (root.parentNode === container) root.remove(); } };
}

