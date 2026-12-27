export const unitFactors = {
  mm: { factor: 0.001, label: 'm', group: 'distance' },
  cm: { factor: 0.01, label: 'm', group: 'distance' },
  m: { factor: 1, label: 'm', group: 'distance' },
  km: { factor: 1000, label: 'm', group: 'distance' },
  in: { factor: 0.0254, label: 'm', group: 'distance' },
  ft: { factor: 0.3048, label: 'm', group: 'distance' },
  mile: { factor: 1609.344, label: 'm', group: 'distance' },
  cm2: { factor: 0.0001, label: 'm²', group: 'area' },
  m2: { factor: 1, label: 'm²', group: 'area' },
  km2: { factor: 1000000, label: 'm²', group: 'area' },
  ml: { factor: 0.001, label: 'l', group: 'volume' },
  l: { factor: 1, label: 'l', group: 'volume' },
  m3: { factor: 1000, label: 'l', group: 'volume' },
  oz: { factor: 28.349523125, label: 'g', group: 'weight' },
  lb: { factor: 453.59237, label: 'g', group: 'weight' },
  mg: { factor: 0.001, label: 'g', group: 'weight' },
  g: { factor: 1, label: 'g', group: 'weight' },
  kg: { factor: 1000, label: 'g', group: 'weight' },
  s: { factor: 1, label: 's', group: 'time' },
  min: { factor: 60, label: 's', group: 'time' },
  h: { factor: 3600, label: 's', group: 'time' },
  'm/s': { factor: 1, label: 'm/s', group: 'speed' },
  'km/h': { factor: 1000 / 3600, label: 'm/s', group: 'speed' }
};
const unitConverters = {
  c: { label: '°C', group: 'temperature', toBase: v => v, fromBase: v => v },
  f: { label: '°C', group: 'temperature', toBase: v => (v - 32) * 5 / 9, fromBase: v => v * 9 / 5 + 32 },
  k: { label: '°C', group: 'temperature', toBase: v => v - 273.15, fromBase: v => v + 273.15 }
};
const unitAliases = { 'м': 'm', 'км': 'km', 'см': 'cm', 'мм': 'mm', 'м2': 'm2', 'см2': 'cm2', 'км2': 'km2', 'м3': 'm3', sec: 's', hour: 'h' };

export function unitInfo(raw) {
  const name = raw.toLowerCase().replace('°', '').replace('²', '2').replace('³', '3');
  const id = Object.hasOwn(unitAliases, name) ? unitAliases[name] : name;
  if (Object.hasOwn(unitFactors, id)) {
    const { factor, group, label } = unitFactors[id];
    return { group, label, symbol: id, toBase: n => n * factor, fromBase: n => n / factor };
  }
  if (Object.hasOwn(unitConverters, id)) {
    return { ...unitConverters[id], symbol: id === 'k' ? 'K' : '°' + id.toUpperCase() };
  }
  return null;
}
