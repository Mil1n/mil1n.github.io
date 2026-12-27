import { unitInfo } from './units.js';

export const functions = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10,
  exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil,
  comb: (n, k) => selections(n, k, true),
  perm: (n, k) => selections(n, k, false),
  fact: n => selections(n, n, false)
};

function selections(n, k, unordered) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(k) || k < 0 || k > n) {
    throw new Error('Нужны целые числа, 0 ≤ k ≤ n.');
  }
  if (unordered) k = Math.min(k, n - k);
  let value = 1n;
  for (let i = 1; i <= k; i++) {
    value *= BigInt(n - i + 1);
    if (unordered) value /= BigInt(i);
    if (!Number.isFinite(Number(value))) throw new Error('Слишком большое число.');
  }
  return Number(value);
}

export const constants = { pi: Math.PI, 'π': Math.PI, e: Math.E };
export const identifier = /^[a-zа-яё_][a-zа-яё_0-9]*$/iu;
export function isVariable(name) {
  return identifier.test(name) && !['x', 'ans', 'to', 'в', 'от', 'of', '__proto__'].includes(name)
    && !Object.hasOwn(constants, name) && !Object.hasOwn(functions, name)
    && !Object.hasOwn(Object.prototype, name);
}

export function parseLocaleInput(raw) {
  // A comma between integers in a two-argument combinatorics call is a separator.
  const expr = raw.trim().toLowerCase()
    .replace(/\b(comb|perm)\(\s*(\d+)\s*,\s*(\d+)\s*\)/g, '$1($2;$3)')
    .replace(/,/g, '.').replace(/[×·]/g, '*').replace(/(?<=\d)\s*х\s*(?=\d)/g, '*')
    .replace(/[÷:]/g, '/').replace(/[−–—]/g, '-')
    .replace(/([сcкk]?[mм])([²³])/g, (_, unit, p) => unit + (p === '²' ? '2' : '3'))
    .replace(/²/g, '^2').replace(/³/g, '^3')
    .replace(/%\s*(?:от|of)\s*/g, '% * ').replace(/\s+/g, ' ');
  return { expr, notes: expr === raw.trim() ? [] : ['Нормализуем запись: ' + expr] };
}

function tokenize(text) {
  const pattern = /\s+|(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|(?:km\/h|m\/s)\b|°?[a-zа-яё_][a-zа-яё_0-9]*|π|[-+*/^%!();√]/gy;
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const match = pattern.exec(text);
    if (!match) throw new Error('Недопустимый символ: ' + text[i]);
    if (match[0].trim()) tokens.push(match[0]);
    if (tokens.length > 256) throw new Error('Слишком длинная формула.');
    i = pattern.lastIndex;
  }
  return tokens;
}

const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4 };
const bracketError = 'Несбалансированные скобки.';

// A single syntax tree drives calculation, formula layout, plotting and polynomial extraction.
export function parse(text) {
  const tokens = tokenize(text);
  let cursor = 0;
  const peek = () => tokens[cursor];
  const next = () => tokens[cursor++];
  function close() {
    if (next() !== ')') throw new Error(bracketError);
  }

  function prefix() {
    const token = next();
    if (!token) throw new Error('Допишите выражение.');
    if (token === '(') {
      const arg = expression(0);
      close();
      return { type: 'group', arg };
    }
    if (token === '+' || token === '-') {
      const arg = expression(3);
      if (token === '-' && arg.type === 'unit' && arg.unit.group === 'temperature') {
        return { ...arg, value: -arg.value };
      }
      return { type: 'unary', op: token, arg };
    }
    if (token === '√') return { type: 'call', name: 'sqrt', args: [expression(5)] };
    if (/^[\d.]/.test(token)) {
      const value = Number(token);
      if (!Number.isFinite(value)) throw new Error('Слишком большое число.');
      const unit = peek() && unitInfo(peek());
      if (unit) {
        next();
        return { type: 'unit', value, unit };
      }
      return { type: 'number', value };
    }
    if (Object.hasOwn(functions, token)) {
      if (next() !== '(') throw new Error('После имени функции нужны скобки.');
      const args = [expression(0)];
      while (peek() === ';') {
        next();
        args.push(expression(0));
      }
      close();
      if (args.length !== functions[token].length) {
        throw new Error('Проверьте число аргументов ' + token + '. Разделитель аргументов — ;');
      }
      return { type: 'call', name: token, args };
    }
    if (identifier.test(token) || token === 'π') return { type: 'name', name: token };
    throw new Error(token === ')' ? bracketError : 'Ожидалось число или имя.');
  }

  function expression(min) {
    let left = prefix();
    while (peek() && peek() !== ')' && peek() !== ';') {
      if (peek() === '!' || peek() === '%') {
        left = { type: 'postfix', op: next(), arg: left };
        continue;
      }
      const implicit = !Object.hasOwn(precedence, peek());
      if (implicit && left.type === 'number' && /^[\d.]/.test(peek())) {
        throw new Error('Между числами нужен знак операции.');
      }
      const op = implicit ? '*' : peek();
      if (precedence[op] < min) break;
      if (!implicit) next();
      const right = expression(precedence[op] + (op === '^' ? 0 : 1));
      left = { type: 'binary', op, left, right, implicit };
    }
    return left;
  }
  const tree = expression(0);
  if (peek()) throw new Error(peek() === ')' ? bracketError : 'Лишний разделитель аргументов.');
  return tree;
}

export function parseInput(raw) {
  if (raw.length > 4096) throw new Error('Слишком длинная формула.');
  const { expr, notes } = parseLocaleInput(raw);
  if (!expr) throw new Error('Введите выражение.');
  const targetMatch = expr.match(/\s+(?:to|в)\s*([a-zа-я°/0-9]+)$/);
  const target = targetMatch ? unitInfo(targetMatch[1]) : null;
  if (targetMatch && !target) throw new Error('Неизвестная целевая единица.');
  const parts = expr.slice(0, targetMatch?.index).split('=');
  if (parts.length > 2) throw new Error('Допустим один знак равенства.');
  const lhs = parts[0].trim();
  const assignment = parts.length === 2 && isVariable(lhs) ? lhs : null;
  const equation = parts.length === 2 && !assignment;
  return { expr, notes, target, assignment, equation,
    tree: parse(assignment ? parts[1] : parts[0]),
    right: equation ? parse(parts[1]) : null };
}
