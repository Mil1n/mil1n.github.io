export const shortcuts = [
  { id: 'milo', icon: '✦', ru: 'Milo AI', en: 'Milo AI', path: '../milo/' },
  { id: 'weather', icon: '☀', ru: 'Погода', en: 'Weather', path: '../weather/' },
  { id: 'radio', icon: '◉', ru: 'Радио', en: 'Radio', path: '../radio/' },
  { id: 'calculator', icon: '＋', ru: 'Калькулятор', en: 'Calculator', path: '../calculator/' },
  { id: 'project', icon: '⌘', ru: 'Dev Center', en: 'Dev Center', path: '../project-board/' },
  { id: 'github', icon: '◈', ru: 'GitHub', en: 'GitHub', url: 'https://github.com/Mil1n' },
  { id: 'mdn', icon: 'M', ru: 'MDN Web Docs', en: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
  { id: 'wiki', icon: 'W', ru: 'Википедия', en: 'Wikipedia', url: 'https://www.wikipedia.org/' },
];
export const MAX_ITEMS = 30;
const domain = /^(?:[\w\p{L}-]+\.)+[\w\p{L}-]{2,}(?::\d+)?(?:[/?#]|$)/u;
const scheme = /^[a-z][a-z\d+.-]*:/i;
const unsafe = /[\u0000-\u001f\u007f\\]/;
export function parseAddress(input, engine = 'duck') {
  const value = typeof input === 'string' ? input.trim() : '';
  if (!value || value.length > 2000 || unsafe.test(input)) return { error: 'invalid' };
  if (value.startsWith('//') || value.startsWith('/') || value.startsWith('./') || value.startsWith('../')) return { error: 'invalid' };
  const hostlike = domain.test(value);
  if (scheme.test(value) || hostlike) {
    // Lock direct navigation to explicit HTTPS addresses. No alternate schemes.
    if (!hostlike && !/^https:\/\//i.test(value)) return {error:'scheme'};
    if (/^https:\/\//i.test(value) && !/^https:\/\/[^/]/i.test(value)) return {error:'invalid'};
    if (/\s/.test(value) || /@/.test(value.split(/[/?#]/).slice(0, /^https:\/\//i.test(value) ? 3 : 1).join('/'))) return {error:'invalid'};
    try {
      const url = new URL(hostlike ? 'https://' + value : value);
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return {error:'invalid'};
      return { kind:'site', url:url.href, label:url.hostname, stored:url.origin + '/' };
    } catch { return {error:'invalid'}; }
  }
  // An email/credential-shaped address or malformed URL should not be sent as a search.
  if (/[@]|:\/\/|%40|^https?\b/i.test(value)) return {error:'invalid'};
  const base = engine === 'google' ? 'https://www.google.com/search?q=' : 'https://duckduckgo.com/?q=';
  return { kind:'search', url:base + encodeURIComponent(value), label:value, stored:null };
}
export function fromShortcut(shortcut, base = 'https://mil1n.github.io/apps/browser/') {
  if (!shortcuts.includes(shortcut)) return null;
  if (shortcut.path) return {kind:'app',url:new URL(shortcut.path, base).href,label:shortcut.id,stored:'app:'+shortcut.id};
  return parseAddress(shortcut.url);
}
export function fromStored(value, base) {
  if (typeof value !== 'string') return null;
  if (value.startsWith('app:')) {
    const shortcut = shortcuts.find(x=>x.path && value === 'app:'+x.id);
    return shortcut ? fromShortcut(shortcut,base) : null;
  }
  const parsed = parseAddress(value);
  return parsed.kind === 'site' && parsed.stored === value ? parsed : null;
}
export function sanitizeList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(x=>fromStored(x)))].slice(0,MAX_ITEMS);
}
export function addRecent(list, destination) {
  if (!destination?.stored || !fromStored(destination.stored)) return list;
  return [destination.stored, ...list.filter(x=>x!==destination.stored)].slice(0,MAX_ITEMS);
}
export class SessionNavigation {
  constructor() {this.clear();}
  clear() { this.entries=[]; this.index=-1; }
  add(destination) {
    if (!destination || destination.error) return null;
    this.entries = [...this.entries.slice(0,this.index+1),destination].slice(-50);
    this.index=this.entries.length-1;
    return this.current;
  }
  move(delta) { const i=this.index+delta;if (i>=0 && i<this.entries.length) this.index=i;return this.current; }
  get current(){return this.entries[this.index]||null;}
  get canBack(){return this.index>0;}
  get canForward(){return this.index<this.entries.length-1;}
}
