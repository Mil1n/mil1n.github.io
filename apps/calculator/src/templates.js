export const defaults = [
  { name: 'Процент от числа', expr: '{процент}% от {число}', category: 'Финансы' },
  { name: 'Квадратное уравнение', expr: 'x^2 - 5x + 6 = 0', category: 'Учёба' },
  { name: 'Перевод расстояния', expr: '{км} km + {метры} m to km', category: 'Единицы' },
  { name: 'Цена со скидкой', expr: '{цена} - {скидка}% от {цена}', category: 'Финансы' },
  { name: 'Площадь комнаты', expr: '{длина} * {ширина}', category: 'Быт' }
];

export const serializeTemplates = templates => JSON.stringify(templates, null, 2);

const placeholder = /\{([a-zа-яё_][a-zа-яё_0-9]*)\}/giu;
export function parameters(expr) {
  if (/[{}]/.test(expr.replace(placeholder, ''))) throw new Error('Проверьте параметры. Пример: {цена}.');
  return [...new Set(Array.from(expr.matchAll(placeholder), match => match[1]))];
}

export function fillTemplate(expr, values) {
  return expr.replace(placeholder, (_, key) => {
    const value = String(values[key] ?? '').trim().replace(',', '.');
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) || !Number.isFinite(Number(value))) {
      throw new Error('Введите число в поле «' + key + '».');
    }
    return value.startsWith('-') ? '(' + value + ')' : value;
  });
}

export function importTemplatesData(raw) {
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('Файл шаблонов должен содержать массив.');
  return data.map((item, index) => {
    if (!item || typeof item.name !== 'string' || typeof item.expr !== 'string' || !item.name.trim() || !item.expr.trim()) {
      throw new Error('Шаблон #' + (index + 1) + ' должен содержать name и expr.');
    }
    parameters(item.expr);
    return { name: item.name, expr: item.expr, category: String(item.category || 'Мои') };
  });
}
