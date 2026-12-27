const paths = {
  menu: 'M3 5h18M3 12h18M3 19h18',
  list: 'M10 5h11M10 12h11M10 19h11M2 5l1.5 1.5L6 3.5M2 12l1.5 1.5L6 10.5M2 19l1.5 1.5L6 17.5',
  calendar: 'M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
  sun: 'M17 12a5 5 0 11-10 0 5 5 0 1110 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  moon: 'M21 13A9 9 0 1111 3a7 7 0 0010 10Z',
  pin: 'M14 3l7 7-3 1-4 4v4l-9-9h4l4-4zM9 15l-6 6',
  chart: 'M4 20v-7m8 7V4m8 16V9',
  check: 'M4 12l5 5L20 6',
  circle: 'M22 12a10 10 0 11-20 0 10 10 0 1120 0M7 12l3 3 7-7',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18L18 6',
  user: 'M16 8a4 4 0 11-8 0 4 4 0 118 0M4 21a8 7 0 0116 0',
  settings: 'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4M7 4v4h4V4zM13 10v4h4v-4zM13 16v4h4v-4z',
  search: 'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 1115 0M16 16l5 5',
  timer: 'M20 14a8 8 0 11-16 0 8 8 0 1116 0M12 14l3-4M10 2h4M12 2v4m6 2 2-2',
  sort: 'M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4',
  send: 'M12 20V4M5 11l7-7 7 7',
  more: 'M4 12h.2M12 12h.2M20 12h.2',
  trash: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  flag: 'M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0',
  repeat: 'M16 3l3 3-3 3M5 11V9a3 3 0 013-3h11M8 21l-3-3 3-3m11-2v2a3 3 0 01-3 3H5',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  note: 'M4 3h16v13l-5 5H4zM15 21v-5h5M8 8h8m-8 4h6',
  select: 'M4 4h16v16H4zM8 12l3 3 5-6',
  award: 'M18 8a6 6 0 11-12 0 6 6 0 1112 0M8 13l-2 9 6-3 6 3-2-9',
  fire: 'M13 2q2 5-3 9-2-1-2-4Q1 14 7 20a8 8 0 0011-1q5-7-5-17Z',
  alert: 'M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 7v6m0 4v.1',
};

export function icon(name, size = 20) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (name === 'more' ? '3.2' : '1.8') + '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[name] + '"/></svg>';
}
