// One set of small, currentColor line icons. No runtime requests for an icon font.
const paths = {
  gamepad: 'M8 5h8q4 0 5 5l1 7q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-7q1-5 5-5ZM6 11h4m-2-2v4m7-1h.1M18 10h.1',
  chart: 'M5 19v-7m7 7V4m7 15V8',
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 2v6m-4 1h8',
  bolt: 'M14 2 4 14h7l-1 8 10-12h-7Z',
  volume: 'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  muted: 'M3 9h4l5-5v16l-5-5H3Zm13 1 5 5m0-5-5 5',
  settings: 'M10 2h4l.7 2.5 2 .9 2.3-1.1L21.7 8 20 10v4l1.7 2-2.7 3.7-2.3-1.1-2 .9L14 22h-4l-.7-2.5-2-.9L5 19.7 2.3 16 4 14v-4L2.3 8 5 4.3l2.3 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  down: 'm6 9 6 6 6-6',
  target: 'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 6-6V3l3-1-1 4h-2',
  hash: 'M4 8h17M3 16h17M10 3 6 21M18 3l-4 18',
  enter: 'M20 5v9H4m5-5-5 5 5 5',
  timer: 'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4m-2 0v4m6 2 2-2m-8 8 3-4',
  bulb: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9Zm1 4h4',
  restart: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  flag: 'M5 22V4c6-5 8 5 16 0v11c-8 5-10-5-16 0',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Zm3-3v6m8-6v6M3 11h18M8 16h1m5 0h1',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  sliders: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  heart: 'M12 21 4 13C-2 6 6 0 12 7c6-7 14-1 8 6Z',
  bot: 'M6 7h12q2 0 2 2v9q0 2-2 2H6q-2 0-2-2V9q0-2 2-2ZM12 7V3h-2m-1 9v3m6-3v3M2 12v3m20-3v3',
  swords: 'M3 3l5 1 11 12-3 3L4 8Zm11 17 6-6m-2 4 3 3M5 16l4-4m-6 9 3-3m-2-4 6 6m5-11 5-5 1-1-1 5-3 3',
  infinity: 'M12 12C8 5 2 6 2 12s6 7 10 0 10-6 10 0-6 7-10 0Z',
  shuffle: 'M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 5-3h2l-3-3m0 6 3-3',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h5m4-4v6l3 2',
  share: 'M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',
  spark: 'M11 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9Zm8 0v4m-2-2h4',
  flame: 'M12 22c-7 0-11-8-6-15 0 3 2 4 2 4s5-5 3-10c8 5 10 11 8 16q-2 5-7 5Z',
  close: 'M6 6l12 12M6 18 18 6',
  check: 'm4 12 5 5L20 6',
  lock: 'M5 10h14v11H5Zm3 0V7a4 4 0 1 1 8 0v3',
  higher: 'M12 21V3m-7 7 7-7 7 7',
  lower: 'M12 3v18m-7-7 7 7 7-7',
  temp: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Zm3-4v7',
};

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

document.querySelectorAll('[data-icon]').forEach(node => node.append(icon(node.dataset.icon)));
