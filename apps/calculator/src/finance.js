export function finance(kind, amount, annualRate, months = 1) {
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(annualRate)
    || annualRate < 0 || !Number.isSafeInteger(months) || months <= 0) {
    throw new Error('Проверьте сумму, ставку и срок в целых месяцах.');
  }
  const rate = annualRate / 100;
  const monthly = rate / 12;
  const growth = months * Math.log1p(monthly);
  let rows;
  if (kind === 'loan') {
    const payment = monthly ? amount * monthly / -Math.expm1(-growth) : amount / months;
    rows = { 'Платёж в месяц': payment, 'Итого': payment * months, 'Переплата': payment * months - amount };
  } else if (kind === 'deposit') {
    const interest = amount * Math.expm1(growth);
    rows = { 'Сумма в конце срока': amount + interest, 'Доход': interest };
  } else if (kind === 'vat') {
    rows = { 'С НДС': amount * (1 + rate), 'НДС': amount * rate };
  } else {
    throw new Error('Неизвестный тип расчёта.');
  }
  if (!Object.values(rows).every(Number.isFinite)) throw new Error('Слишком большое число.');
  return rows;
}
