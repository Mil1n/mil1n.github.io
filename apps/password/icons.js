// Paths share a 24 × 24 viewBox and inherit foreground color.
const paths = {
  key: 'M14 13a6 6 0 1 0-3-3L2 19v3h5v-3h3v-3z M17 7h.01',
  phrase: 'M3 8V5h18v3M12 5v15M8 20h8',
  pin: 'M10 3 6 21M18 3l-4 18M3 9h19M2 15h19',
  shield: 'M12 2 3.5 5.5V11q0 7 8.5 11 8.5-4 8.5-11V5.5z M8.5 11.5l2.5 2.6 4.7-5',
  history: 'M3 4v5h5M3 9a9.25 9.25 0 1 1 1.8 9M12 7v5l3 2',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5.5 5-5.5 15 0 20 5.5-5 5.5-15 0-20',
  palette: 'M22 11c0-5-5-9-10-9a10 10 0 0 0 0 20c4 0-.5-5 3.5-6C18 15.5 22 17 22 11ZM7 10a.6.6 0 1 0 .1 0M10 6.5a.6.6 0 1 0 .1 0M15 7a.6.6 0 1 0 .1 0M18 11a.6.6 0 1 0 .1 0',
  gear: 'M19.8 10.1 21.9 10.4 21.9 13.6 19.8 13.9 18.9 16.1 20.1 17.9 17.9 20.1 16.1 18.9 13.9 19.8 13.6 21.9 10.4 21.9 10.1 19.8 7.9 18.9 6.1 20.1 3.9 17.9 5.1 16.1 4.2 13.9 2.1 13.6 2.1 10.4 4.2 10.1 5.1 7.9 3.9 6.1 6.1 3.9 7.9 5.1 10.1 4.2 10.4 2.1 13.6 2.1 13.9 4.2 16.1 5.1 17.9 3.9 20.1 6.1 18.9 7.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  eye: 'M1.5 12S5 4.8 12 4.8 22.5 12 22.5 12 19 19.2 12 19.2 1.5 12 1.5 12ZM15.2 12a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0',
  blind: 'M3 3l18 18M9 5q8-2 13.5 7l-3 4M6 6.5Q3 9 1.5 12q5.5 9 14 6.5M9 9a4 4 0 0 0 6 6',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3v4M21 14v3M18 21h3',
  trash: 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM15 5V4q0-1-2-1H5q-2 0-2 2v8q0 2 2 2',
  refresh: 'M21 4v6h-6M3 20v-6h6M21 10a9.25 9.25 0 0 0-17.5-1M3 14a9.25 9.25 0 0 0 17.5 1',
  tune: 'M3 6h3M10 6h11M3 12h11M18 12h3M3 18h5M12 18h9M10 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0M12 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  magic: 'm10 4 1.7 5.2q.3.8 1.1 1.1L18 12l-5.2 1.7q-.8.3-1.1 1.1L10 20l-1.7-5.2q-.3-.8-1.1-1.1L2 12l5.2-1.7q.8-.3 1.1-1.1zM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4',
  bookmark: 'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5z',
  minus: 'M5 12h14', plus: 'M5 12h14M12 5v14', close: 'M6 6l12 12M6 18 18 6',
  down: 'M6 9l6 6 6-6', check: 'm5 12 4 4 10-10',
  layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  lock: 'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  keyboard: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9h.01'
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}
