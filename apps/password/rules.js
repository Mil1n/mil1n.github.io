import { DEFAULTS, readSettings } from './core.js';

// A deliberately small grammar. Reject unconsumed text rather than silently
// ignoring a site restriction. Each request starts from the same defaults.
export function parseRules(text) {
  if (typeof text !== 'string' || text.length > 300) throw new Error('unknownRule');
  let rest = text.toLowerCase().trim().replace(/\s+/g, ' ');
  const changes = {};
  function set(key, value) {
    if (key in changes && changes[key] !== value) throw new Error('incompatible');
    changes[key] = value;
  }
  function take(re) {
    const match = rest.match(re);
    if (match) rest = rest.slice(match[0].length).trimStart();
    return match;
  }
  function exclude(word) {
    if (/^(цифр|digit|number)/.test(word)) set('numbers', false);
    else if (/^(спец|sym|special|символ)/.test(word)) set('symbols', false);
    else if (/^(загл|проп|велик|upper)/.test(word)) set('upper', false);
    else if (/^(стро|мал|lower)/.test(word)) set('lower', false);
    else { set('upper', false); set('lower', false); }
  }
  while (rest) {
    if (take(/^(?:[,;.]|(?:и|і|та|and|with|с|з|пароль|password) )/)) continue;
    const length = take(/^(?:длина|длиной|довжина|довжиною|length) ?[:=]? ?(\d+)(?: ?(?:символ[а-яі]*|characters?|chars?))?/)
      || take(/^(\d+) ?(?:символ[а-яі]*|знак[а-яі]*|characters?|chars?)/);
    if (length) {
      set('length', Number(length[1]));
      continue;
    }
    const min = take(/^(?:(?:минимум|мінімум|не менее|не менше|at least|min(?:imum)?) )?(\d+) ?(цифр[а-яі]*|digits?|numbers?|спецсимвол[а-яі]*|(?:special )?symbols?)/);
    if (min) {
      const numeric = /^(цифр|digit|number)/.test(min[2]);
      const n = Number(min[1]);
      set(numeric ? 'numbers' : 'symbols', n > 0);
      set(numeric ? 'minNumbers' : 'minSymbols', n);
      continue;
    }
    if (take(/^(?:без (?:похожих|схожих)(?: (?:букв|літер|символов|символів|знаков))?|(?:no|without|exclude) (?:similar|ambiguous)(?: (?:characters|chars|letters))?)/)) {
      set('excludeAmbiguous', true);
      continue;
    }
    const letters = take(/^(?:только буквы(?: и цифры)?|тільки літери(?: (?:і|та) цифри)?|(?:only )?letters and (?:numbers|digits)|letters only|alphanumeric)/);
    if (letters) {
      set('symbols', false);
      set('numbers', /цифр|digits|numbers|alphanumeric/.test(letters[0]));
      continue;
    }
    if (take(/^(?:без|no|without|exclude) /)) {
      const word = /^(?:цифры|цифр|digits|numbers|спецсимвол(?:ов|ів)|специальных символов|(?:special )?symbols|заглавных(?: букв)?|прописных(?: букв)?|великих(?: літер)?|uppercase|строчных(?: букв)?|малих(?: літер)?|lowercase|букв|літер|letters)/;
      const first = take(word);
      if (!first) throw new Error('unknownRule');
      exclude(first[0]);
      while (take(/^(?:и|і|та|and|or) /)) {
        const next = take(word);
        if (!next) break;
        exclude(next[0]);
      }
      continue;
    }
    if (take(/^(?:(?:из |зі? )?(?:специальных символов|спецсимвол[а-яі]*|(?:special )?symbols?) ?(?:только|лише|тільки|only|[:=])?|(?:только|only) (?:спецсимволы|symbols))/)) {
      const symbols = take(/^[!-/:-@[-`{-~]+(?: (?:(?:и|і|та|and) )?[!-/:-@[-`{-~]+)*/);
      if (!symbols) throw new Error('unknownRule');
      let chars = symbols[0].replace(/ (?:и|і|та|and) | /g, '');
      // A comma before another clause separates rules, not characters.
      if (rest) chars = chars.replace(/[,;]$/, '');
      set('symbols', true);
      set('customSymbols', chars);
      continue;
    }
    throw new Error('unknownRule');
  }
  if (!Object.keys(changes).length) throw new Error('unknownRule');
  return readSettings({ ...DEFAULTS, ...changes });
}
