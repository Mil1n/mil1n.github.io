import { aligned, decimal, product, sum } from './decimal.js';

// Coefficients are stored in ascending powers: [constant, linear, quadratic, cubic].
function trim(p) {
  while (p.length > 1 && p.at(-1) === 0) p.pop();
  if (!p.every(Number.isFinite)) throw new Error('Слишком большие коэффициенты.');
  return p;
}

function add(a, b, sign) {
  return trim(Array.from({ length: Math.max(a.length, b.length) },
    (_, i) => sum(a[i] ?? 0, sign * (b[i] ?? 0))));
}

function multiply(a, b) {
  if (a.length + b.length > 5) throw new Error('Поддерживаются степени x до третьей включительно.');
  const result = Array(a.length + b.length - 1).fill(0);
  a.forEach((v, i) => b.forEach((w, j) => { result[i + j] = sum(result[i + j], product(v, w)); }));
  return trim(result);
}

function polynomial(node, constant) {
  const convert = child => polynomial(child, constant);
  if (node.type === 'name' && node.name === 'x') return [0, 1];
  if (node.type === 'group') return convert(node.arg);
  if (node.type === 'unary') return convert(node.arg).map(v => node.op === '-' ? -v : v);
  if (node.type === 'postfix' && node.op === '%') return convert(node.arg).map(v => v / 100);
  if (node.type !== 'binary') return [constant(node)];
  const a = convert(node.left);
  const b = convert(node.right);
  switch (node.op) {
    case '+': return add(a, b, 1);
    case '-': return add(a, b, -1);
    case '*': return multiply(a, b);
    case '/':
      if (b.length !== 1) throw new Error('Переменная в знаменателе не поддерживается.');
      if (b[0] === 0) throw new Error('Деление на ноль.');
      return trim(a.map(v => v / b[0]));
    case '^': {
      if (b.length !== 1) throw new Error('Переменная в показателе не поддерживается.');
      if (a.length === 1) return trim([a[0] ** b[0]]);
      if (![0, 1, 2, 3].includes(b[0])) throw new Error('Допустимы целые степени x от 0 до 3.');
      let result = [1];
      for (let i = 0; i < b[0]; i++) result = multiply(result, a);
      return result;
    }
  }
}

function quadratic(a, b, c, explain) {
  const { ints: [A, B, C], exponent } = aligned([a, b, c]);
  const d = decimal(B * B - 4n * A * C, exponent * 2);
  explain('Вычисляем дискриминант D = b² − 4ac', d);
  if (d < 0) return [];
  if (d === 0) return [-b / (2 * a)];
  // Avoid cancellation when one root is much smaller than the other.
  const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(d));
  return [q / a, c / q];
}

function cubic(a, b, c, d, explain, steps) {
  if (d === 0) {
    steps.push('Выносим x за скобки. Один корень равен нулю, остальные ищем в квадратном уравнении.');
    return [...new Set([0, ...quadratic(a, b, c, explain)])];
  }
  // Compute the sign of the discriminant before converting to floating point.
  // Subtracting two nearly equal doubles here can turn one repeated root into two.
  const { ints: [A, B, C, D], exponent } = aligned([a, b, c, d]);
  const p0 = B * B - 3n * A * C;
  const q0 = 2n * B ** 3n - 9n * A * B * C + 27n * A * A * D;
  const disc = q0 * q0 - 4n * p0 ** 3n;
  const shift = b / (3 * a);
  const p = -decimal(p0, 2 * exponent) / (3 * a ** 2);
  const q = decimal(q0, 3 * exponent) / (27 * a ** 3);
  const delta = decimal(disc, 6 * exponent) / (54 * a ** 3) ** 2;
  explain('Подставляем x = t − b/(3a). В уравнении t³ + pt + q = 0 получаем p', p);
  explain('Свободный член q', q);
  explain('Δ = (q/2)² + (p/3)³', delta);
  if (disc === 0n) {
    steps.push('Δ = 0. Уравнение имеет кратный корень.');
    if (p0 === 0n) return [-shift];
    const repeated = decimal(9n * A * D - B * C, 2 * exponent) / (2 * decimal(p0, 2 * exponent));
    return [repeated, -b / a - 2 * repeated];
  }
  if (disc > 0n) {
    steps.push('Δ > 0. По формуле Кардано находим t = ∛(−q/2 + √Δ) + ∛(−q/2 − √Δ) и возвращаемся к x.');
    const u = Math.cbrt(-q / 2 - (q < 0 ? -1 : 1) * Math.sqrt(delta));
    return [u - p / (3 * u) - shift];
  }
  steps.push('Δ < 0. Находим три действительных корня через косинус и возвращаемся к x.');
  const r = Math.sqrt(-p / 3);
  const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r ** 3))));
  return [0, 1, 2].map(k => 2 * r * Math.cos((phi + 2 * Math.PI * k) / 3) - shift);
}

export function solveEquation({ tree, right, target }, evaluate, fmt, steps) {
  let foundX = false;
  function check(node, insideFunction = false) {
    if (node.type === 'unit' || target) throw new Error('Уравнения с единицами не поддерживаются.');
    if (node.type === 'name' && node.name === 'x') {
      if (insideFunction) throw new Error('В уравнениях поддерживаются только полиномы от x.');
      foundX = true;
    }
    if (node.arg) check(node.arg, insideFunction || node.op === '!');
    if (node.left) { check(node.left, insideFunction); check(node.right, insideFunction); }
    node.args?.forEach(arg => check(arg, true));
  }
  check(tree);
  check(right);
  if (!foundX) throw new Error('Для уравнения укажите переменную x.');
  const coeff = add(polynomial(tree, evaluate), polynomial(right, evaluate), -1);
  const [d, c, b, a] = coeff;
  const explain = (label, value) => steps.push(label + ' = ' + fmt(value));
  let roots;
  if (coeff.length === 1) throw new Error(d === 0 ? 'Бесконечно много решений.' : 'Нет решения.');
  if (coeff.length === 2) {
    steps.push('Переносим слагаемые: ' + fmt(c) + ' · x = ' + fmt(-d));
    explain('Делим обе части на ' + fmt(c) + '. Получаем x', -d / c);
    return -d / c;
  }
  if (coeff.length === 3) {
    steps.push('Собираем ax² + bx + c = 0. a = ' + fmt(b) + ', b = ' + fmt(c) + ', c = ' + fmt(d));
    roots = quadratic(b, c, d, explain);
    if (!roots.length) throw new Error('Нет действительных решений.');
    steps.push('Используем формулу x = (−b ± √D) / (2a).');
  } else {
    steps.push('Собираем ax³ + bx² + cx + d = 0. Коэффициенты: ' + [a, b, c, d].map(fmt).join('; '));
    roots = cubic(a, b, c, d, explain, steps);
  }
  // Polish simple roots and verify each against the original polynomial.
  return roots.map(x => {
    const residual = t => (((a ?? 0) * t + b) * t + c) * t + d;
    const derivative = (3 * (a ?? 0) * x + 2 * b) * x + c;
    if (derivative) {
      const improved = x - residual(x) / derivative;
      if (Math.abs(residual(improved)) < Math.abs(residual(x))) x = improved;
    }
    const integer = Math.round(x);
    if (Math.abs(integer - x) <= 1e-10 && residual(integer) === 0) x = integer;
    const scale = coeff.reduceRight((s, v) => s * Math.abs(x) + Math.abs(v), 0);
    if (!Number.isFinite(scale) || !(Math.abs(residual(x)) <= 1e-10 * scale)) {
      throw new Error('Не удалось подтвердить корни с достаточной точностью.');
    }
    return x;
  }).sort((u, v) => u - v);
}
