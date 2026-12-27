import { t } from './i18n.js';
import { WORD_LISTS } from './words.js';
export { WORD_LISTS };

export const DEFAULT_SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>/?';
export const AMBIGUOUS = 'O0Il1';
export const DEFAULT_CHARS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: DEFAULT_SYMBOLS
};

export const DEFAULTS = {
  mode: 'password', length: 20, upper: true, lower: true, numbers: true, symbols: true,
  excludeAmbiguous: false, excludedChars: '', customSymbols: DEFAULT_SYMBOLS, minUpper: 1, minLower: 1, minNumbers: 1, minSymbols: 1,
  wordCount: 6, wordList: 'en', separator: '-', caseMode: 'title', phraseNumber: true,
  phraseSymbol: true, pinLength: 6
};
export const PRESETS = {
  maximum: { ...DEFAULTS, length: 32 },
  readable: { ...DEFAULTS, length: 24, excludeAmbiguous: true },
  limited: { ...DEFAULTS, symbols: false, excludeAmbiguous: true, minSymbols: 0 },
  alnum: { ...DEFAULTS, length: 24, symbols: false, minSymbols: 0 },
  passphrase: { ...DEFAULTS, mode: 'passphrase' },
  restricted: { ...DEFAULTS, length: 16, customSymbols: '!@#', excludeAmbiguous: true },
  workstation: { ...DEFAULTS, length: 24, minUpper: 2, minLower: 2, minNumbers: 3, minSymbols: 2 },
  longKey: { ...DEFAULTS, length: 48, symbols: false, minSymbols: 0 }
};

export function hasCrypto(cryptoRef = globalThis.crypto) {
  return typeof cryptoRef?.getRandomValues === 'function';
}

export function randomInt(max, cryptoRef = globalThis.crypto) {
  const range = 2 ** 32;
  if (!Number.isSafeInteger(max) || max < 1 || max > range) throw new RangeError('range');
  if (!hasCrypto(cryptoRef)) throw new Error('crypto');
  const limit = range - range % max;
  const a = new Uint32Array(1);
  do cryptoRef.getRandomValues(a); while (a[0] >= limit);
  return a[0] % max;
}

function integer(n, min, max) {
  if (!Number.isInteger(n) || n < min || n > max) throw new RangeError('range');
  return n;
}

// Pick a uniform index even when there are more than 2^53 possibilities.
function randomIndex(size, rng) {
  if (size === 1n) return 0n;
  const bits = (size - 1n).toString(2).length;
  let index;
  do {
    index = 0n;
    for (let left = bits; left > 0; left -= 32) {
      const n = Math.min(left, 32);
      index = (index << BigInt(n)) + BigInt(rng(2 ** n));
    }
  } while (index >= size);
  return index;
}

function groups(settings) {
  const selected = [];
  for (const [key, alphabet] of Object.entries(DEFAULT_CHARS)) {
    if (!settings[key]) continue;
    let chars = alphabet;
    if (key === 'symbols') {
      const symbols = settings.customSymbols ?? alphabet;
      // The four alphabets must be disjoint for counting and sampling.
      if (typeof symbols !== 'string' || !/^[!-/:-@[-`{-~]{1,64}$/.test(symbols)) {
        throw new RangeError('invalidSymbols');
      }
      chars = [...new Set(symbols)].join('');
    }
    if (settings.excludeAmbiguous) chars = [...chars].filter(c => !AMBIGUOUS.includes(c)).join('');
    const excluded = settings.excludedChars ?? '';
    if (typeof excluded !== 'string' || !/^[!-~]{0,94}$/.test(excluded)) throw new RangeError('invalidExclusions');
    chars = [...chars].filter(c => !excluded.includes(c)).join('');
    if (!chars.length) throw new RangeError('incompatible');
    let min = 1;
    if (key === 'upper') min = Math.max(1, integer(settings.minUpper ?? 1, 0, 8));
    if (key === 'lower') min = Math.max(1, integer(settings.minLower ?? 1, 0, 8));
    if (key === 'numbers') min = Math.max(1, integer(settings.minNumbers ?? 1, 0, 8));
    if (key === 'symbols') min = Math.max(1, integer(settings.minSymbols ?? 1, 0, 8));
    selected.push({ chars, min });
  }
  return selected;
}

export function selectedSets(settings) {
  return groups(settings).map(group => group.chars);
}

export function buildPool(settings) {
  return selectedSets(settings).join('');
}

// Count valid suffixes. Each next character owns a block of exactly as many
// indices as there are valid ways to complete that prefix.
function passwordSpace(settings) {
  const length = integer(settings.length, 12, 64);
  const sets = groups(settings);
  if (!sets.length) throw new RangeError('emptyPool');
  const required = sets.map(s => s.min);
  const memo = new Map();

  function count(left, need) {
    if (need.reduce((a, b) => a + b, 0) > left) return 0n;
    if (!left) return 1n;
    const key = need.reduce((key, n) => key * 10 + n, left);
    if (memo.has(key)) return memo.get(key);
    let total = 0n;
    sets.forEach(({ chars }, i) => {
      const before = need[i];
      if (before) need[i]--;
      total += BigInt(chars.length) * count(left - 1, need);
      need[i] = before;
    });
    memo.set(key, total);
    return total;
  }

  const size = count(length, required);
  if (!size) throw new RangeError('incompatible');

  function generate(rng = randomInt) {
    const need = [...required];
    let index = randomIndex(size, rng);
    let result = '';
    for (let left = length; left > 0; left--) {
      for (const [i, { chars }] of sets.entries()) {
        const before = need[i];
        if (before) need[i]--;
        const ways = count(left - 1, need);
        const block = BigInt(chars.length) * ways;
        if (index < block) {
          result += chars[Number(index / ways)];
          index %= ways;
          break;
        }
        index -= block;
        need[i] = before;
      }
    }
    return result;
  }

  return { generate, entropy: size.toString(2).length - 1 };
}

export function generatePassword(settings, rng = randomInt) {
  return passwordSpace(settings).generate(rng);
}

export function generatePin(length = 6, rng = randomInt) {
  return Array.from({ length: integer(length, 4, 12) }, () => rng(10)).join('');
}

function phraseOptions(settings, wordLists) {
  const words = wordLists[settings.wordList ?? 'en'];
  const count = integer(settings.wordCount ?? 6, 3, 8);
  const separator = settings.separator ?? '-';
  if (!Array.isArray(words) || !words.length || !['-', '_', '.', ' '].includes(separator)) {
    throw new RangeError('range');
  }
  return { words, count, separator };
}

export function generatePassphrase(settings, rng = randomInt, wordLists = WORD_LISTS) {
  const { words, count, separator } = phraseOptions(settings, wordLists);
  const picked = Array.from({ length: count }, () => words[rng(words.length)]);
  if (settings.caseMode === 'title') picked[0] = picked[0][0].toUpperCase() + picked[0].slice(1);
  let phrase = picked.join(separator);
  if (settings.caseMode === 'upper') phrase = phrase.toUpperCase();
  if (settings.phraseNumber) phrase += separator + (rng(90) + 10);
  if (settings.phraseSymbol) phrase += DEFAULT_SYMBOLS[rng(DEFAULT_SYMBOLS.length)];
  return phrase;
}

export function passphraseEntropy(settings, wordLists = WORD_LISTS) {
  const { words, count } = phraseOptions(settings, wordLists);
  let bits = count * Math.log2(words.length);
  if (settings.phraseNumber) bits += Math.log2(90);
  if (settings.phraseSymbol) bits += Math.log2(DEFAULT_SYMBOLS.length);
  return Math.floor(bits);
}

export function createGenerator(settings) {
  const s = { ...settings };
  if (s.mode === 'passphrase') {
    return { generate: (rng) => generatePassphrase(s, rng), entropy: passphraseEntropy(s) };
  }
  if (s.mode === 'pin') {
    const n = integer(s.pinLength, 4, 12);
    return { generate: (rng) => generatePin(n, rng), entropy: Math.floor(n * Math.log2(10)) };
  }
  return passwordSpace(s);
}

// Read only known, typed generator fields from storage, profiles and JSON.
// Older MilinPass exports used the preset name to switch to phrase mode.
export function readSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalidSettings');
  const values = { ...DEFAULTS };
  let found = false;
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    if (!Object.hasOwn(input, key)) continue;
    if (typeof input[key] !== typeof fallback) throw new Error('invalidSettings');
    values[key] = input[key];
    found = true;
  }
  if (!values.symbols && !values.customSymbols) values.customSymbols = DEFAULT_SYMBOLS;
  if (!input.mode && input.preset === 'passphrase') values.mode = 'passphrase';
  if (!found || !['password', 'passphrase', 'pin'].includes(values.mode)
      || !['en', 'ru'].includes(values.wordList) || !['title', 'upper', 'lower'].includes(values.caseMode)
      || values.customSymbols.length > 64) throw new Error('invalidSettings');
  integer(values.pinLength, 4, 12);
  integer(values.minUpper, 0, 8);
  integer(values.minLower, 0, 8);
  if (!/^[!-~]{0,94}$/.test(values.excludedChars)) throw new Error('invalidExclusions');
  integer(values.minNumbers, 0, 8);
  integer(values.minSymbols, 0, 8);
  phraseOptions(values, WORD_LISTS);
  passwordSpace(values);
  return values;
}

const COMMON = ['1234', 'qwerty', 'password', 'admin', 'letmein', '1111', '0000', 'пароль',
  'йцукен', 'asdf', 'zxcv', 'welcome', 'iloveyou', 'dragon', 'monkey', 'abcde', '9876'];

const DICTIONARY = new Set([...WORD_LISTS.en, ...WORD_LISTS.ru].map(word => word.toLowerCase()));
const KEYBOARD = ['0123456789','abcdefghijklmnopqrstuvwxyz','абвгдежзийклмнопрстуфхцчшщъыьэюя','qwertyuiop','asdfghjkl','zxcvbnm','йцукенгшщзхъ','фывапролджэ','ячсмитьбю'];

export function passwordSignals(value) {
  const normalized = value.toLowerCase().normalize('NFKC');
  const letters = normalized.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  const substituted = normalized.replace(/[@4]/g, 'a').replace(/[03]/g, c => c === '0' ? 'o' : 'e').replace(/[!1]/g, 'i').replace(/5/g, 's').replace(/7/g, 't');
  const common = COMMON.some(pattern => normalized.includes(pattern) || substituted.includes(pattern));
  const dictionary = letters.length >= 4 && DICTIONARY.has(letters);
  const sequences = KEYBOARD.some(row => {
    const reverse = [...row].reverse().join('');
    for (let i = 0; i <= row.length - 4; i++) {
      if (normalized.includes(row.slice(i,i+4)) || normalized.includes(reverse.slice(i,i+4))) return true;
    }
    return false;
  });
  const dates = /(?:^|\D)(?:0[1-9]|[12]\d|3[01])[-./](?:0[1-9]|1[0-2])[-./](?:19|20)?\d{2}(?:\D|$)|(?:^|\D)(?:19|20)\d{2}[-./](?:0[1-9]|1[0-2])[-./](?:0[1-9]|[12]\d|3[01])(?:\D|$)|(?:^|\D)(?:0[1-9]|[12]\d|3[01])(?:0[1-9]|1[0-2])(?:19|20)\d{2}(?:\D|$)/.test(normalized);
  const repeated = /(.)\1{2,}|^(.{1,32})\2+$/u.test(normalized);
  return { common, dictionary, sequences, dates, repeated };
}

export function hasCommonPattern(value) {
  return Object.values(passwordSignals(value)).some(Boolean);
}

// The origin of a user's password is unknown. Only report observable signals.
export function inspectPassword(value) {
  const length = [...value].length;
  const signals = passwordSignals(value);
  const checks = {
    longEnough: length >= 16,
    mixedCase: /\p{Lu}/u.test(value) && /\p{Ll}/u.test(value),
    hasDigits: /\p{N}/u.test(value),
    hasSymbols: /[^\p{L}\p{N}]/u.test(value),
    noPatterns: !!length && !Object.values(signals).some(Boolean)
  };
  const strength = !length ? 'noData' : length < 12 || !checks.noPatterns ? 'weak'
    : length >= 16 && Object.values(checks).filter(Boolean).length >= 4 ? 'goodSigns' : 'improve';
  return { checks, strength, signals };
}

export function estimateEntropy(value, settings = {}) {
  if (!value || (!settings.mode && !settings.length)) return 0;
  return createGenerator(settings).entropy;
}

export function scorePassword(value, settings, entropy = estimateEntropy(value, settings)) {
  const score = Math.min(100, Math.round(entropy / 128 * 100));
  const label = !value ? 'noData' : entropy < 40 ? 'weak' : entropy < 70 ? 'medium'
    : entropy < 100 ? 'strong' : 'veryStrong';
  const phrase = settings?.mode === 'passphrase' && ['strong', 'veryStrong'].includes(label);
  return { score, label: phrase ? label + 'Phrase' : label, entropy, checks: inspectPassword(value).checks };
}

export function weakSettingsMessage(settings, lang = 'ru') {
  if (settings.mode === 'pin') return t('pinWarning', lang);
  if (settings.mode === 'passphrase') return settings.wordCount < 5 ? t('wordsWarning', lang) : '';
  if (selectedSets(settings).length === 1) return t('setsWarning', lang);
  if (settings.length < 16) return t('lengthWarning', lang);
  return '';
}
