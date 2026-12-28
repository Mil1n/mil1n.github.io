const paths = {
  brand: 'M9 2h6m7 3-1.6 1.6M4 9a9 9 0 1 1-1 7M12 14l4-4M2 12h4',
  timer: 'M9 2h6m6 3-2 2M12 6a8 8 0 1 0 .01 0M12 14l3-3',
  clock: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  pomodoro: 'M12 6C1 1-2 21 12 21S23 1 12 6m0 1c0-3 1-4 3-5M8 9q-2 1-2 4',
  interval: 'M5 8l-2 2 3 3-2 2 5 5 2-2 3 3 2-2M9 4l-2 2 11 11 2-2M3 5l2-2m14 18 2-2',
  multi: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7',
  scenarios: 'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
  stats: 'M4 20V10m8 10V4m8 16v-7',
  studio: 'M3 4h18v16H3zM3 9h18M8 3v3m8-3v3M7 13h3m4 0h3m-10 4h3m4 0h3',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  moon: 'M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun: 'M12 7a5 5 0 1 0 .01 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5M18.5 18.5 20 20M4 20l1.5-1.5M18.5 5.5 20 4',
  settings:
    'M9 4l.7-2h4.6l.7 2 2 1.2 2.2-.5 2.3 4-1.5 1.6v3.4l1.5 1.6-2.3 4-2.2-.5-2 1.2-.7 2H9.7L9 20l-2-1.2-2.2.5-2.3-4L4 13.7v-3.4L2.5 8.7l2.3-4 2.2.5zM12 8.5a3.5 3.5 0 1 0 .01 0',
  sliders:
    'M3 6h9m4 0h5M3 12h3m4 0h11M3 18h11m4 0h3M14 4a2 2 0 1 0 .01 0M8 10a2 2 0 1 0 .01 0M16 16a2 2 0 1 0 .01 0',
  play: 'M6 4Q6 2 8 3l13 8q2 1 0 2L8 21Q6 22 6 20z',
  pause: 'M5 4h4v16H5zM15 4h4v16h-4z',
  reset: 'M4 9a8.6 8.6 0 1 1 0 6M4 4v5h5',
  goal: 'M21 12a9 9 0 1 1-9-9m4.5 8a4.7 4.7 0 1 1-4-3.6M12 12l6-6m0 0V3l3-2v3h3l-3 2z',
  edit: 'M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z',
  check: 'M4 12l5 5L20 6',
  tasks: 'M9 6h12M9 12h12M9 18h12M2 5l1 1 2-2M2 11l1 1 2-2M2 17l1 1 2-2',
  plus: 'M12 5v14M5 12h14',
  close: 'M5 5l14 14m0-14L5 19',
  flame: 'M12 22c9 0 11-11 3-19q1 5-3 7Q9 9 9 6C-1 16 7 22 12 22Zm0 0q-6-2 0-8 6 6 0 8Z',
  bell: 'M3 17h18l-2-3v-4a7 7 0 0 0-14 0v4zM10 20q2 3 4 0M12 2V1',
  audio: 'M3 10v4m4-8v12m5-15v18m5-14v10m4-8v6',
  volume: 'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  pip: 'M8 19H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3m-11 3h11v8H11z',
  down: 'M6 9l6 6 6-6',
  up: 'M6 15l6-6 6 6',
  back: 'M20 12H4m7-7-7 7 7 7',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  share: 'M8 11l8-5M8 13l8 5M18 2a3 3 0 1 0 .01 0M18 16a3 3 0 1 0 .01 0M5 9a3 3 0 1 0 .01 0',
  save: 'M5 4h14v17l-7-5-7 5z',
  flag: 'M5 22V3m0 1q4-3 8 0t8 0v10q-4 3-8 0t-8 0',
  download: 'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  upload: 'M12 15V2m-5 5 5-5 5 5M4 16v5h16v-5',
  calendar: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
  keyboard:
    'M2 5h20v14H2zM5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15h8',
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H2q0 7 6 7m9-7h5q0 7-6 7M12 14v6m-5 1h10',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'
};

export function icon(name, size = 20) {
  const solid = name === 'play' || name === 'pause';
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24"
    fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor"
    stroke-width="${solid ? 0 : name === 'brand' ? 2.5 : 1.8}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${paths[name]}"/></svg>`;
}
