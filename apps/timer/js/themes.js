export const themes = {
  dark: '#65ebc6',
  light: '#087967',
  amoled: '#b3ff6a',
  midnight: '#b79bff',
  forest: '#a4e399',
  ocean: '#6edbff',
  sunset: '#ffa37e'
};

export function applyTheme(settings, doc = document) {
  const root = doc.documentElement;
  root.dataset.theme = settings.theme;
  const accent = settings.accent || themes[settings.theme];
  root.style.setProperty('--accent', accent);
  const rgb = accent
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  const light = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 145;
  root.style.setProperty('--ink', light ? '#07221c' : '#fff');
  const meta = doc.querySelector('meta[name=theme-color]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
  root.lang = settings.lang;
}
