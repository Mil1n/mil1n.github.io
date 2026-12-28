import { sum, product } from './decimal.js';
import { parseInput, constants, functions } from './parser.js';
import { solveEquation } from './equations.js';

export const state = { angle: 'rad', locale: 'ru-RU' };

function finite(value) {
  if (!Number.isFinite(value)) throw new Error('Результат вне области действительных конечных чисел.');
  return value === 0 ? 0 : value;
}

const formats = new Map();
export function fmt(value) {
  const size = Math.abs(finite(value));
  const scientific = size >= 1e16 || (size > 0 && size < 1e-8);
  const digits = Number.isSafeInteger(value) ? 16 : 15;
  const key = state.locale + scientific + digits;
  if (!formats.has(key)) {
    formats.set(key, new Intl.NumberFormat(state.locale, {
      notation: scientific ? 'scientific' : 'standard', maximumSignificantDigits: digits
    }));
  }
  return formats.get(key).format(value === 0 ? 0 : value);
}

function binary(op, a, b, plotting) {
  switch (op) {
    case '+': return plotting ? a + b : sum(a, b);
    case '-': return plotting ? a - b : sum(a, -b);
    case '*': return plotting ? a * b : product(a, b);
    case '/':
      if (b === 0) throw new Error('Деление на ноль.');
      return a / b;
    case '^': return a ** b;
  }
}

const operations = {
  '+': 'Складываем', '-': 'Вычитаем', '*': 'Умножаем', '/': 'Делим', '^': 'Возводим в степень'
};
const symbols = { '*': '×', '/': '÷', '-': '−' };

function evaluator({ angle = state.angle, variables = {}, x } = {}, steps) {
  let base;
  function visit(node) {
    switch (node.type) {
      case 'number': return node.value;
      case 'unit': {
        const { unit, value } = node;
        if (base && unit.group !== base.group) throw new Error('Нельзя смешивать разные типы единиц.');
        base = unit;
        const converted = finite(unit.toBase(value));
        steps?.push('Приводим к базовой единице: ' + fmt(value) + ' ' + unit.symbol + ' = ' + fmt(converted) + ' ' + unit.label);
        return converted;
      }
      case 'name': {
        const name = node.name;
        if (Object.hasOwn(constants, name)) return constants[name];
        if (name === 'x') {
          if (x == null) throw new Error('Для x укажите уравнение или откройте график. В уравнениях нужны полиномы.');
          return x;
        }
        if (!Object.hasOwn(variables, name)) throw new Error('Неизвестная функция или переменная: ' + name);
        const value = finite(variables[name]);
        steps?.push('Подставляем ' + name + ' = ' + fmt(value));
        return value;
      }
      case 'group': return visit(node.arg);
      case 'unary': return node.op === '-' ? -visit(node.arg) : visit(node.arg);
      case 'postfix': {
        const a = visit(node.arg);
        const result = node.op === '%' ? a / 100 : functions.fact(a);
        steps?.push((node.op === '%' ? 'Делим на 100: ' : 'Вычисляем факториал: ') + fmt(a) + node.op + ' = ' + fmt(result));
        return result;
      }
      case 'binary': {
        const a = visit(node.left), b = visit(node.right);
        const result = finite(binary(node.op, a, b, !steps));
        steps?.push(operations[node.op] + ': ' + fmt(a) + ' ' + (symbols[node.op] ?? node.op) + ' ' + fmt(b) + ' = ' + fmt(result));
        return result;
      }
      case 'call': {
        const name = node.name;
        const args = node.args.map(visit);
        const trig = ['sin', 'cos', 'tan'].includes(name);
        const input = trig && angle === 'deg' ? [args[0] * Math.PI / 180] : args;
        const quarterTurns = args[0] / (angle === 'deg' ? 90 : Math.PI / 2);
        const exactAxis = trig && Number.isSafeInteger(quarterTurns);
        if (name === 'tan' && exactAxis && quarterTurns % 2 !== 0) {
          throw new Error('Тангенс не определён для этого угла.');
        }
        let result = finite(functions[name](...input));
        if (exactAxis && (name === 'cos' ? quarterTurns % 2 !== 0 : quarterTurns % 2 === 0)) result = 0;
        if (angle === 'deg' && ['asin', 'acos', 'atan'].includes(name)) result *= 180 / Math.PI;
        steps?.push('Вычисляем ' + name + '(' + args.map(fmt).join('; ') + (trig ? ' ' + angle : '') + ') = ' + fmt(result));
        return result;
      }
    }
  }
  return { visit, get base() { return base; } };
}

export function calculate(raw, options = {}) {
  const parsed = parseInput(raw);
  const { tree, notes, expr, equation, assignment, target } = parsed;
  const steps = [...notes];
  const engine = evaluator(options, steps);
  let result, rendered, unitLabel = '';
  if (equation) {
    result = solveEquation(parsed, engine.visit, fmt, steps);
    const roots = Array.isArray(result) ? result : [result];
    rendered = roots.map((v, i) => 'x' + (roots.length > 1 ? '₁₂₃'[i] : '') + ' = ' + fmt(v)).join('; ');
  } else {
    result = finite(engine.visit(tree));
    unitLabel = engine.base?.label ?? '';
    if (target) {
      if (target.group !== engine.base?.group) throw new Error('Целевая единица не соответствует исходной.');
      const converted = finite(target.fromBase(result));
      steps.push('Переводим: ' + fmt(result) + ' ' + unitLabel + ' = ' + fmt(converted) + ' ' + target.symbol);
      result = converted;
      unitLabel = target.symbol;
    }
    if (assignment && unitLabel) throw new Error('В переменную можно сохранить число без единиц.');
    if (assignment) steps.push('Записываем ' + fmt(result) + ' в переменную ' + assignment + '.');
    rendered = (assignment ? assignment + ' = ' : '') + fmt(result) + (unitLabel ? ' ' + unitLabel : '');
  }
  const explanation = ['Формула: ' + expr, ...steps, 'Итог: ' + rendered].join('\n');
  return { result, rendered, assignment, steps, explanation, unitLabel, parsed };
}

export function validateExpressionPreview(raw) {
  if (!raw.trim()) return { ok: true, message: 'Введите выражение.' };
  try {
    return { ok: true, message: parseInput(raw).expr };
  } catch (error) {
    return { ok: false, message: error.message };
  }
}

export function compileGraph(raw, options = {}) {
  const { tree, equation, assignment, target } = parseInput(raw.replace(/^\s*(y|f\(x\))\s*=/i, ''));
  if (equation || assignment || target) throw new Error('Введите функцию от x без единиц.');
  function check(node) {
    if (node.type === 'unit') throw new Error('График не поддерживает единицы.');
    if (node.type === 'name' && node.name !== 'x') evaluator(options).visit(node);
    if (node.arg) check(node.arg);
    if (node.left) { check(node.left); check(node.right); }
    node.args?.forEach(check);
  }
  check(tree);
  return x => {
    try {
      return finite(evaluator({ ...options, x }).visit(tree));
    } catch {
      return NaN; // A domain gap must break the curve, never join two branches.
    }
  };
}

export function notebookResults(lines, options = {}) {
  const variables = { ...options.variables };
  return lines.map(line => {
    if (!line.trim()) return null;
    try {
      const row = calculate(line, { ...options, variables });
      if (row.assignment) variables[row.assignment] = row.result;
      if (typeof row.result === 'number' && !row.unitLabel) variables.ans = row.result;
      return row;
    } catch (error) {
      return { error: error.message };
    }
  });
}

// Interactive function table uses the same restricted parser as the graph.
export function notebookFunction(lines, formula, start, end, count, options = {}) {
  if (![start,end].every(Number.isFinite) || !(end > start) || Math.abs(start)>1e6 || Math.abs(end)>1e6 ||
      !Number.isInteger(count) || count<2 || count>101) throw new RangeError('Допустимо 2–101 точек, диапазон от −1000000 до 1000000.');
  const variables = {...options.variables};
  for (const row of notebookResults(lines, options)) {
    if (row?.assignment) variables[row.assignment] = row.result;
    if (typeof row?.result === 'number' && !row.unitLabel) variables.ans = row.result;
  }
  const fn = compileGraph(formula, {...options,variables});
  return Array.from({length:count}, (_, i) => {const x = start + (end-start)*i/(count-1); return {x,y:fn(x)}});
}
