import { $, button, node, prefs, tr } from "./ui.js";
import { readJson, writeJson, STORAGE_KEYS } from "./storage.js";

const entries = readJson(STORAGE_KEYS.history, []);
let items = Array.isArray(entries) ? entries.filter((entry) => typeof entry?.text === "string") : [];
let restore;

export function limitHistory(limit) {
  items = items.slice(0, limit);
  writeJson(STORAGE_KEYS.history, items);
  renderHistory();
}
export function addHistory(entry, limit) {
  if (!entry || (items[0]?.text === entry.text && items[0].categoryKey === entry.categoryKey)) return;
  items.unshift({ ...entry, createdAt: new Date().toISOString() });
  limitHistory(limit);
}
export function renderHistory() {
  const list = $("historyList");
  list.replaceChildren();
  $("clearHistoryBtn").disabled = $("exportHistoryBtn").disabled = !items.length;
  if (!items.length) list.append(node("li", tr("emptyHistory"), "subtle"));
  for (const entry of items) {
    const row = node("li");
    const repeat = button(entry.text, () => restore(entry));
    repeat.disabled = !["unit", "currency"].includes(entry.type);
    row.append(repeat);
    if (entry.createdAt) row.append(node("time", new Date(entry.createdAt).toLocaleString(prefs.lang)));
    list.append(row);
  }
}

function csvCell(value) {
  const text = String(value ?? "");
  const prefix = /^\s*[=+@-]/.test(text) && !Number.isFinite(Number(text)) ? "'" : "";
  return '"' + prefix + text.replaceAll('"', '""') + '"';
}
function exportCsv() {
  const columns = ["createdAt", "type", "categoryKey", "amount", "from", "to", "fee", "result", "text"];
  const rows = items.map((entry) => columns.map((key) => csvCell(entry[key])).join(","));
  const blob = new Blob(["\uFEFF", [columns.join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const link = node("a");
  link.href = URL.createObjectURL(blob);
  link.download = "global-converter-history.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function bindHistory(onRestore) {
  restore = onRestore;
  $("exportHistoryBtn").onclick = exportCsv;
  $("clearHistoryBtn").onclick = () => {
    if (confirm(tr("confirm"))) limitHistory(0);
  };
}
