import { changePercent, getSeries } from "./market.js";
import { isCrypto, DAY } from "./currency.js";
import { icon } from "./icons.js";

const $ = (id) => document.getElementById(id);
let request;
let series = [];
let selected = 0;
let locale;
let format;
let coords = [];

const dateLabel = (date) =>
  new Date(date).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" });

function resetMarker() {
  $("marker").hidden = true;
  $("chartTooltip").hidden = true;
}

function mark(index) {
  if (!series.length) return;
  selected = Math.max(0, Math.min(index, series.length - 1));
  const { date, value } = series[selected];
  const [x, y] = coords[selected];
  $("marker").hidden = false;
  $("marker").style.left = x / 10 + "%";
  $("marker").style.setProperty("--y", y / 2 + "%");
  $("chartTooltip").hidden = false;
  $("chartTooltip").style.left = `clamp(72px, ${x / 10}%, 100% - 72px)`;
  $("chartTooltip").textContent = dateLabel(date) + " · " + format(value, 6);
}
export function bindChart() {
  const plot = $("plot");
  plot.onpointermove = (e) => {
    const rect = plot.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1000;
    const i = coords.findIndex(([cx]) => cx >= x);
    mark(i < 0 ? coords.length - 1 : i > 0 && x - coords[i - 1][0] < coords[i][0] - x ? i - 1 : i);
  };
  plot.onpointerleave = plot.onblur = resetMarker;
  plot.onfocus = () => mark(series.length - 1);
  plot.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      mark(selected + (e.key === "ArrowLeft" ? -1 : 1));
    }
  };
}

function draw(points) {
  series = points;
  const values = points.map((p) => p.value);
  const max = Math.max(...values),
    min = Math.min(...values);
  const span = max - min || max * 0.01;
  const top = max + span * 0.12,
    bottom = min - span * 0.12;
  const start = Date.parse(points[0].date);
  const duration = Date.parse(points.at(-1).date) - start;
  coords = points.map(({ date, value }) => [
    ((Date.parse(date) - start) / duration) * 1000,
    ((top - value) / (top - bottom)) * 200,
  ]);
  const path = "M" + coords.map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2)).join(" L");
  $("line").setAttribute("d", path);
  $("area").setAttribute("d", path + " V200 H0 Z");
  $("endDot").style.top = coords.at(-1)[1] / 2 + "%";
  $("yAxis").replaceChildren();
  const digits = Math.min(10, Math.max(2, Math.ceil(-Math.log10(span / 4))));
  for (let i = 0; i < 5; i++) {
    const tick = document.createElement("span");
    tick.textContent = format(top - ((top - bottom) * i) / 4, digits);
    $("yAxis").append(tick);
  }
  $("xAxis").replaceChildren();
  const count = Math.min(5, points.length);
  for (let i = 0; i < count; i++) {
    const tick = document.createElement("span");
    tick.textContent = dateLabel(start + (duration * i) / (count - 1));
    $("xAxis").append(tick);
  }
}

export async function renderChart({ from, to, days, cryptoDate, lang, number, t }) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  locale = lang;
  format = number;
  resetMarker();
  $("plotWrap").hidden = true;
  $("change").hidden = true;
  $("chartSource").textContent = "";
  $("chartMessage").hidden = false;
  $("chartMessage").textContent = t("loadingChart");
  if (from === to || ((isCrypto(from) || isCrypto(to)) && !cryptoDate)) {
    $("chartMessage").textContent = t("noSeries");
    return;
  }
  const { points, offline, provider } = await getSeries(from, to, days, cryptoDate, controller.signal);
  if (controller.signal.aborted) return;
  if (points.length < 2) {
    $("chartMessage").textContent = t("noSeries");
    return;
  }
  const pct = changePercent(points);
  $("change").hidden = false;
  $("change").classList.toggle("down", pct < 0);
  $("change").textContent = (pct > 0 ? "+" : "") + number(pct, 2) + "%";
  if (pct) $("change").prepend(icon("right"));
  $("chartSource").textContent =
    provider +
    " · " +
    dateLabel(points[0].date) +
    " – " +
    dateLabel(points.at(-1).date) +
    (offline ? " · " + t("cached") : "") +
    (Date.now() - Date.parse(points.at(-1).date) > 2 * DAY ? " · " + t("outdated") : "");
  $("plot").setAttribute(
    "aria-label",
    from + " / " + to + " · " + $("chartSource").textContent + " · " + t("chartKeys"),
  );
  $("chartMessage").hidden = true;
  $("plotWrap").hidden = false;
  draw(points);
}
