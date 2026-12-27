// Decimal arithmetic for coefficients and ordinary input. Preserve the decimal
// representation of each operand, then convert the result back to a Number once.
function parts(value) {
  if (!Number.isFinite(value)) throw new Error('Слишком большое число.');
  const [digits, power = 0] = String(value).split('e');
  return [BigInt(digits.replace('.', '')), Number(power) - (digits.split('.')[1]?.length ?? 0)];
}

export function aligned(values) {
  const pairs = values.map(parts);
  const exponent = Math.min(...pairs.map(([, exp]) => exp));
  const ints = pairs.map(([n, exp]) => n * 10n ** BigInt(exp - exponent));
  return { ints, exponent };
}

export function decimal(n, exponent) {
  return Number(String(n) + 'e' + exponent);
}

export function sum(a, b) {
  if (Number.isInteger(a) && Number.isInteger(b)) return a + b;
  const { ints: [x, y], exponent } = aligned([a, b]);
  return decimal(x + y, exponent);
}

export function product(a, b) {
  if (Number.isInteger(a) && Number.isInteger(b)) return a * b;
  const [x, i] = parts(a), [y, j] = parts(b);
  return decimal(x * y, i + j);
}
