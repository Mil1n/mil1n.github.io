import { compileGraph, fmt } from './math.js';
import { $, el } from './dom.js';
import { save, read } from './history.js';

function svgNode(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

function ticks(min, max, count) {
  const step = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(step));
  const size = [1, 2, 5, 10].find(v => v * power >= step) * power;
  const start = Math.ceil(min / size);
  const values = [];
  for (let i = 0; i <= count && (start + i) * size <= max; i++) {
    values.push((start + i) * size);
  }
  return values;
}

function fit(fn, angle) {
  const rx = angle === 'deg' ? 360 : 2 * Math.PI;
  const values = Array.from({ length: 201 }, (_, i) => fn((i - 100) * rx / 100))
    .filter(Number.isFinite).sort((a, b) => a - b);
  const skip = Math.floor(values.length * .02);
  const min = Math.min(0, values[skip] ?? 0);
  const max = Math.max(0, values.at(-1 - skip) ?? 0);
  const ry = (max - min) * .75 || 1;
  return { x: 0, rx, y: (min + max) / 2, ry };
}

function draw(container, fn, view, mini) {
  const w = container.clientWidth, h = container.clientHeight;
  if (!w || !h) return;
  const { x, y, rx, ry } = view;
  const X = v => w / 2 * (1 + (v - x) / rx);
  const Y = v => h / 2 * (1 - (v - y) / ry);
  const at = i => x + (2 * i / w - 1) * rx;
  const svg = svgNode('svg', { viewBox: '0 0 ' + w + ' ' + h, class: 'chart', role: 'img', 'aria-label': $('miniFormula').textContent });
  const gradId = container.id + 'Fill';
  const grad = svgNode('linearGradient', { id: gradId, x2: 0, y2: 1 });
  for (const [offset, opacity] of [[0, .28], [.5, .04], [1, .2]]) {
    grad.append(svgNode('stop', { offset, 'stop-color': 'var(--accent)', 'stop-opacity': opacity }));
  }
  svg.append(grad);
  const grid = svgNode('g', { stroke: 'var(--line)', 'stroke-width': 1 });
  const labels = svgNode('g', { fill: 'var(--muted)', 'font-size': mini ? 11 : 13 });
  const ticksX = ticks(x - rx, x + rx, Math.ceil(w / 27));
  const ticksY = ticks(y - ry, y + ry, Math.ceil(h / 24));
  function line(a, b, c, d, axis) {
    grid.append(svgNode('line', { x1: a, y1: b, x2: c, y2: d, ...(axis ? { stroke: 'var(--muted)', opacity: .63 } : {}) }));
  }
  const short = v => fmt(Number(v.toPrecision(4)));
  for (const v of ticksX) {
    const pos = X(v);
    line(pos, 0, pos, h, v === 0);
    if (pos > 12 && pos < w - 12 && (ticksX.length < 10 || Math.round(v / (ticksX[1] - ticksX[0])) % 2 === 0)) {
      labels.append(svgNode('text', { x: pos + (v === 0 ? -9 : 0), y: Math.min(h - 5, Math.max(15, Y(0) + 15)), 'text-anchor': 'middle' }, short(v)));
    }
  }
  for (const v of ticksY) {
    const pos = Y(v);
    line(0, pos, w, pos, v === 0);
    if (pos > 10 && pos < h - 9 && v !== 0 && (!mini || Number.isInteger(v))) {
      labels.append(svgNode('text', { x: Math.max(30, Math.min(w - 6, X(0) - 7)), y: pos + 4, 'text-anchor': 'end' }, short(v)));
    }
  }
  svg.append(grid, labels);
  let stroke = '', fill = '', segment = '', first, last;
  const baseline = Math.max(0, Math.min(h, Y(0)));
  const finish = () => {
    if (!segment) return;
    stroke += segment;
    fill += segment + 'L' + last + ' ' + baseline + 'H' + first + 'Z';
    segment = '';
  };
  let visible = false, previous;
  for (let i = 0; i <= w; i++) {
    const py = Y(fn(at(i)));
    if (!Number.isFinite(py) || Math.abs(py) > h * 8) { finish(); continue; }
    if (py >= 0 && py <= h) visible = true;
    if (segment && Math.abs(py - previous) > h) finish();
    if (!segment) first = i;
    segment += (segment ? 'L' : 'M') + i + ' ' + py.toFixed(2);
    previous = py;
    last = i;
  }
  finish();
  if (visible) {
    svg.append(svgNode('path', { d: fill, fill: 'url(#' + gradId + ')' }));
    svg.append(svgNode('path', { d: stroke, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.8, 'stroke-linejoin': 'round' }));
  } else {
    svg.append(svgNode('text', { x: w / 2, y: h / 2 - 15, 'text-anchor': 'middle', fill: 'var(--secondary)' }, 'Нет точек в этой области'));
  }
  const marker = svgNode('g', {});
  svg.append(marker);
  function trace(i, label) {
    marker.replaceChildren();
    const value = fn(at(i)), py = Y(value);
    if (!(py >= 0 && py <= h)) return;
    marker.append(svgNode('circle', { cx: i, cy: py, r: 9, fill: 'var(--accent)', opacity: .14 }));
    marker.append(svgNode('circle', { cx: i, cy: py, r: 5, fill: 'var(--accent)', stroke: 'var(--panel)', 'stroke-width': 2 }));
    if (!label) return;
    const text = 'x ' + short(at(i)) + '  ·  y ' + short(value);
    const width = text.length * 7 + 18;
    const left = Math.max(2, Math.min(w - width - 2, i - width / 2));
    const top = py < 42 ? py + 12 : py - 39;
    marker.append(svgNode('rect', { x: left, y: top, width, height: 27, rx: 7, fill: 'var(--ink)' }));
    marker.append(svgNode('text', { x: left + width / 2, y: top + 18, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--panel)' }, text));
  }
  trace(w * .59, false);
  container.replaceChildren(svg);
  container.onpointermove = event => {
    if (!event.buttons) trace(event.clientX - svg.getBoundingClientRect().left, true);
  };
  container.onclick = event => trace(event.clientX - svg.getBoundingClientRect().left, true);
  container.onpointerleave = () => trace(w * .59, false);
}

export function setupGraph(options) {
  const full = $('mainPlot'), mini = $('miniPlot'), input = $('function');
  let formula = read('function', 'sin(x)');
  let fn, original, view;
  const refresh = () => {
    if (!fn) return;
    draw(mini, fn, original, true);
    draw(full, fn, view, false);
  };
  function plot(raw = formula) {
    try {
      fn = compileGraph(raw, options());
      const degrees = options().angle === 'deg' && /\b(sin|cos|tan)\s*\(/i.test(raw);
      original = fit(fn, degrees ? 'deg' : 'rad');
      view = { ...original };
      formula = raw;
      $('miniFormula').textContent = 'f(x) = ' + raw.replace(/^\s*(y|f\(x\))\s*=/i, '');
      input.value = raw;
      $('plotError').textContent = '';
      save('function', raw);
      refresh();
    } catch (error) {
      $('plotError').textContent = error.message;
      if (raw === formula) {
        fn = null;
        input.value = formula;
        $('miniFormula').textContent = formula;
        for (const box of [mini, full]) box.replaceChildren(el('p', error.message, 'error'));
      }
    }
  }
  $('graphForm').onsubmit = event => { event.preventDefault(); plot(input.value.trim()); };
  $('graphExamples').onclick = event => { if (event.target.matches('button')) plot(event.target.textContent); };
  function zoom(factor) {
    if (!fn || view.rx * factor < 1e-5 || view.rx * factor > 1e6) return;
    view.rx *= factor;
    view.ry *= factor;
    refresh();
  }
  $('zoomIn').onclick = () => zoom(.7);
  $('zoomOut').onclick = () => zoom(1 / .7);
  $('fit').onclick = () => { view = { ...original }; refresh(); };
  let start;
  full.onpointerdown = e => {
    if (!fn) return;
    full.setPointerCapture(e.pointerId);
    start = { px: e.clientX, py: e.clientY, ...view };
  };
  full.addEventListener('pointermove', e => {
    if (!start) return;
    view.x = start.x - 2 * view.rx * (e.clientX - start.px) / full.clientWidth;
    view.y = start.y + 2 * view.ry * (e.clientY - start.py) / full.clientHeight;
    refresh();
  });
  full.onlostpointercapture = () => { start = null; };
  const observer = new ResizeObserver(refresh);
  observer.observe(mini);
  observer.observe(full);
  plot();
  return () => plot();
}
