export const $ = id => document.getElementById(id);

const paths = {
  calculator: 'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 7h8M8 12h.2m3.8 0h.2m3.8 0h.2M8 16.5h.2m3.8 0h.2m3.8 0h.2',
  wave: 'M1.5 12C5 -5 8.5 9 12 12S19 29 22.5 12',
  book: 'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2ZM8 3v18m4-13h4m-4 4h3',
  wallet: 'M20 9V7H5a2 2 0 0 1 0-4h13v4M3 5v13q0 2 2 2h15v-4m1-5h-5a2 2 0 0 0 0 5h5ZM17 13.5h.1',
  history: 'M3 4v5h5M3 9a9 9 0 1 1 .5 7M12 7v5l3 2',
  moon: 'M20.7 14a9 9 0 0 1-10.8-11 9.1 9.1 0 1 0 10.8 11Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5m13-13L20 4',
  settings: 'M9.5 4 10 2h4l.5 2 2.8 1.6 2-.5 2 3.5-1.5 1.6v3.6l1.5 1.6-2 3.5-2-.5-2.8 1.6-.5 2h-4l-.5-2-2.8-1.6-2 .5-2-3.5 1.5-1.6v-3.6L2.7 8.6l2-3.5 2 .5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  down: 'M6 9l6 6 6-6',
  share: 'M9 11l7-4M9 13l7 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  more: 'M5 11.5a.5.5 0 1 0 .1 0M12 11.5a.5.5 0 1 0 .1 0M19 11.5a.5.5 0 1 0 .1 0',
  star: 'm12 2 3 6.5 7 1-5 5 .9 7-5.9-3.2-6 3.2 1-7-5-5 7-1Z',
  copy: 'M9 8h10q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 1-2ZM4 16q-1 0-1-2V5q0-2 2-2h10q1 0 1 1',
  erase: 'M21 5H8l-6 7 6 7h13q1 0 1-1V6q0-1-1-1ZM11 9l6 6m-6 0 6-6',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
  braces: 'M9 3H7q-2 0-2 2v4q0 3-3 3 3 0 3 3v4q0 2 2 2h2m6 0h2q2 0 2-2v-4q0-3 3-3-3 0-3-3V5q0-2-2-2h-2',
  expand: 'M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7',
  edit: 'm4 16 13-13 4 4-13 13-5 1ZM14 6l4 4',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  chevron: 'm9 6 6 6-6 6',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  fit: 'M9 3H3v6m0 6v6h6m6 0h6v-6m0-6V3h-6M9 12h6m-3-3v6',
  close: 'm6 6 12 12m0-12L6 18',
  keyboard: 'M2 5h20v14H2Zm4 4h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3M6 12h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3M9 15h6',
  image: 'M3 3h18v18H3Zm0 13 5-5 4 4 3-3 6 6M16 8h.1',
  print: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6Z',
  percent: 'M5 19 19 5M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  exchange: 'M3 8h17l-4-4M21 16H4l4 4',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

export function el(tag, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

export function action(label, name, onClick) {
  const button = el('button');
  button.title = label;
  button.setAttribute('aria-label', label);
  button.append(icon(name));
  button.onclick = onClick;
  return button;
}

export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, 2400);
}

export function download(name, content, type) {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
