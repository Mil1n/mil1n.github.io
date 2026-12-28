// SVG line icons share one stroke and inherit the surrounding control's colour.
const Art = (() => {
  const paths = {
    game: '<path d="M8 6h8c3 0 4 2 5 6l1 5c.6 4-2 5-4 3l-3-3H9l-3 3c-2 2-4.6 1-4-3l1-5c1-4 2-6 5-6Z"/><path d="M5 11h5m-2.5-2.5v5M15 12h.2M18 10h.2"/>',
    online: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4" ry="9.5"/><path d="M3 12h18"/>',
    profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z"/>',
    settings: '<path d="M9 4l1-2h4l1 2 2 1 2-.3 2 3.5-1.6 2v3.6l1.6 2-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.6-2v-3.6L3 8.2l2-3.5L7 5Z"/><circle cx="12" cy="12" r="3.3"/>',
    sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
    classic: '<path d="M3 3l6 6m0-6L3 9m12 6 6 6m0-6-6 6"/><circle cx="6" cy="18" r="3.4"/><circle cx="18" cy="6" r="3.4"/>',
    infinity: '<path d="M12 12C3-2-3 18 6 17c5-.5 7-10 12-10 9 0 3 19-6 5Z"/>',
    blitz: '<path d="M14 2 4 14h7l-1 8 10-12h-7z" fill="currentColor"/>',
    ultimate: '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M8.6 2v20M15.4 2v20M2 8.6h20M2 15.4h20"/>',
    powerups: '<path d="M9 2c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9Zm10 0v5m-2.5-2.5h5m-3 11v6m-3-3h6"/>',
    timed: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m6 2 2-2m-8 8 3-4"/>',
    survival: '<path d="M10 2c1 6-6 7-6 13a8 8 0 0 0 16 0c0-4-2-6-3-7 0 3-2 4-2 4s1-6-5-10Z"/><path d="M12 14c-1 3-3 3-3 5a3 3 0 0 0 6 0c0-2-1-3-3-5Z"/>',
    gomoku: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
    misere: '<path d="M4 4l16 16M20 4L4 20M12 2v3M12 19v3"/>',
    big: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><rect x="8" y="8" width="8" height="8" rx="1"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    right: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>', back: '<path d="M21 12H3m7-7-7 7 7 7"/>',
    close: '<path d="M6 6l12 12m0-12L6 18"/>', check: '<path d="m4 12 5 5L20 6"/>',
    sliders: '<path d="M3 6h3m5 0h10M3 18h10m5 0h3"/><circle cx="8" cy="6" r="2.5"/><circle cx="16" cy="18" r="2.5"/>',
    bot: '<rect x="3" y="7" width="18" height="13" rx="4"/><path d="M12 3v4M10 3h4M8 12v3m8-3v3M1 12v3m22-3v3"/>',
    human: '<circle cx="9" cy="8" r="3.6"/><path d="M2 20a7 7 0 0 1 14 0m0-15a3.5 3.5 0 0 1 0 7m2 2a6 6 0 0 1 4 6"/>',
    hint: '<path d="M8 16c0-3-3-3-3-7a7 7 0 0 1 14 0c0 4-3 4-3 7ZM9 19h6m-5 3h4"/>',
    restart: '<path d="M3 4v6h6M3.3 10a9 9 0 1 1 .6 6"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    bar: '<path d="M4 19v-3m5 3v-7m5 7V8m5 11V4" stroke-width="3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.25"/>',
    play: '<path d="M6 4v16l14-8Z" fill="currentColor"/>',
    daily: '<path d="M8 2v5m8-5v5M3 10h18m-12 5 2 2 4-4"/><rect x="3" y="4" width="18" height="17" rx="3"/>',
    cup: '<path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v6m-5 1h10"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H3V3h12v2"/>',
    swap: '<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
    double: '<path d="M3 5v14l9-7ZM12 5v14l9-7Z"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M9 9h.1m5.9 0h.1M8 14q4 5 8 0"/>',
  };

  function icon(name, size = 20) {
    return `<svg aria-hidden="true" class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[name] || ''}</svg>`;
  }

  function mark(symbol) {
    const shape = {
      X: '<path d="M20 20L80 80M80 20L20 80"/>',
      O: '<circle cx="50" cy="50" r="35"/>',
      '△': '<path d="M50 12 89 83H11Z"/>', '◇': '<path d="M50 9 87 50 50 91 13 50Z"/>',
      '✦': '<path d="M50 10Q54 46 90 50 54 54 50 90 46 54 10 50 46 46 50 10Z" fill="currentColor"/>',
      '●': '<circle cx="50" cy="50" r="31" fill="currentColor"/>',
    };
    return `<svg class="mark" aria-hidden="true" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">${shape[symbol]}</svg>`;
  }
  return { icon, mark };
})();

const UI = (() => {
  const { icon, mark } = Art;
  function escape(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }
  function button(action, content, value = '', css = '', extra = '') {
    return `<button type="button" class="${css}" data-act="${action}" data-value="${value}" ${extra}>${content}</button>`;
  }
  function avatar(kind, frame = 'ring') {
    const byte = kind === 'kitty' || kind === 'byte';
    return `<span class="avatar ${kind} ${frame}"><img draggable="false" alt="" src="assets/${byte ? 'byte' : 'nova'}.svg">${kind === 'royal' ? '<span>♛</span>' : ''}</span>`;
  }
  function select(key, list, selected, title, t, glyph = '') {
    return `<label class="field">${title}<span>${glyph ? icon(glyph, 17) : ''}
      <select data-choice="${key}">${list.map(v => `<option value="${v}" ${v === selected ? 'selected' : ''}>${t(v)}</option>`).join('')}</select>
      ${icon('down', 16)}</span></label>`;
  }
  const time = ms => Math.max(0, Math.ceil(ms / 1000));
  return { escape, icon, mark, button, avatar, select, time };
})();
