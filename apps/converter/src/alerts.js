import { alertReached, convertCurrencyAmount, validRate } from "./currency.js";
import { readJson, writeJson, STORAGE_KEYS } from "./storage.js";
import { $, decimal, message, node, number, removeButton, toast, tr } from "./ui.js";

const stored = readJson(STORAGE_KEYS.alerts, []);
let alerts = Array.isArray(stored) ? stored.filter((item) => validRate(item?.target)) : [];
const condition = (item) =>
  `1 ${item.from} ${item.direction === "above" ? "≥" : "≤"} ${number(item.target, 8)} ${item.to}`;
function render() {
  $("alertList").replaceChildren();
  for (const item of alerts) {
    const row = node("div", "", "row");
    const title = condition(item);
    row.append(
      node("span", title + (item.reached ? " · " + tr("reached") : "")),
      removeButton(title, () => {
        alerts = alerts.filter((other) => item !== other);
        writeJson(STORAGE_KEYS.alerts, alerts);
        render();
      }),
    );
    $("alertList").append(row);
  }
  $("openAlert").classList.toggle(
    "active",
    alerts.some((item) => !item.reached),
  );
}
export function checkAlerts({ rates, fiat, crypto }) {
  for (const item of alerts) {
    if (item.reached || !alertReached(item, rates, fiat, crypto)) continue;
    item.reached = true;
    writeJson(STORAGE_KEYS.alerts, alerts);
    const text = tr("reached") + " · " + condition(item);
    toast(text);
    if (globalThis.Notification?.permission === "granted") {
      const options = { body: text, icon: "icons/icon.svg", tag: condition(item) };
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.ready
          .then((worker) => worker.showNotification("Global Converter", options))
          .catch(() => {});
      } else {
        try {
          new Notification("Global Converter", options);
        } catch {
          /* In-app message is already visible. */
        }
      }
    }
  }
  render();
}
export function bindAlerts(state) {
  $("openAlert").onclick = () => {
    const { from, to, rates } = state;
    $("alertPair").textContent = from + " / " + to;
    $("targetRate").value = String(+convertCurrencyAmount(1, from, to, rates).toPrecision(8));
    message($("alertError"), "");
    render();
    $("alertDialog").showModal();
  };
  $("alertForm").onsubmit = async (event) => {
    event.preventDefault();
    const target = decimal($("targetRate").value);
    if (!validRate(target)) return message($("alertError"), tr("positive"));
    const item = { from: state.from, to: state.to, direction: $("direction").value, target };
    alerts.unshift(item);
    message($("alertError"), writeJson(STORAGE_KEYS.alerts, alerts) ? "" : tr("noStorage"));
    render();
    if (globalThis.Notification?.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        /* Keep in-app alerts. */
      }
    }
    if (globalThis.Notification?.permission !== "granted") toast(tr("inApp"));
    checkAlerts(state);
  };
  render();
}
