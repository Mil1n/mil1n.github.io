// The first symbol is shown in selectors. Other spellings are for the smart input.
function unit(names, factor = 1) {
  const aliases = names.split("|");
  return { label: aliases[0], aliases, factor };
}
function category(names, units, sample = "1", hint = "") {
  const [ru, en, uk] = names.split("|");
  return { names: { ru, en, uk }, units, sample, hint };
}

// Approximate women's sizing, aligned by row. Measurements vary by brand.
const clothing = {
  eu: [32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54],
  us: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22],
  uk: [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26],
};
const shoes = {
  eu: [35, 36, 37, 38, 39, 40, 41, 42],
  us: [5, 6, 6.5, 7.5, 8.5, 9, 10, 11],
  uk: [2.5, 3.5, 4, 5, 6, 6.5, 7.5, 8.5],
  cm: [22, 23, 23.5, 24, 25, 25.5, 26, 27],
};
export function sizeOptions(key, from) {
  if (key === "shoes") return shoes[from];
  if (key === "clothing") return clothing[from];
  return [];
}
const sizeUnits = { eu: unit("EU"), us: unit("US"), uk: unit("UK") };
export const unitDefinitions = {
  length: category("Длина|Length|Довжина", {
    meter: unit("m|м|метр|метра|метров|meters|metres"),
    kilometer: unit("km|км|километр|километра|километров|kilometers", 1000),
    centimeter: unit("cm|см|сантиметр|сантиметров", 0.01),
    millimeter: unit("mm|мм|миллиметр", 0.001),
    mile: unit("mi|миля|мили|миль|милі|miles", 1609.344),
    yard: unit("yd|ярд|ярды|ярдов|yards", 0.9144),
    foot: unit("ft|фут|футы|футов|feet", 0.3048),
    inch: unit("in|дюйм|дюймы|дюймов|inches", 0.0254),
  }),
  weight: category("Масса|Weight|Маса", {
    kilogram: unit("kg|кг|килограмм|килограммов|kilograms"),
    gram: unit("g|г|грамм|граммов|grams", 0.001),
    milligram: unit("mg|мг|миллиграмм", 0.000001),
    pound: unit("lb|lbs|фунт|фунты|фунтов|pounds", 0.45359237),
    ounce: unit("oz|унция|унции|унций|ounces", 0.028349523125),
    ton: unit("t|т|тонна|тонны|тонн|tonnes", 1000),
  }),
  temperature: category(
    "Температура|Temperature|Температура",
    {
      celsius: unit("°C|c|с|°с|цельсий"),
      fahrenheit: unit("°F|f|ф|фаренгейт"),
      kelvin: unit("K|к|кельвин"),
    },
    "36.6",
  ),
  area: category("Площадь|Area|Площа", {
    square_meter: unit("m²|м²|м2|m2"),
    square_kilometer: unit("km²|км²|км2|km2", 1e6),
    hectare: unit("ha|га|гектар|гектары", 10000),
    acre: unit("ac|акр|акры", 4046.8564224),
    square_foot: unit("ft²|фт²|ft2", 0.09290304),
  }),
  volume: category("Объём|Volume|Об’єм", {
    liter: unit("l|л|литр|литров|литры|liters|litres"),
    milliliter: unit("ml|мл|миллилитр", 0.001),
    cubic_meter: unit("m³|м³|м3|m3", 1000),
    gallon_us: unit("gal US|gal|галлон", 3.785411784),
    pint_us: unit("pt US|пинта", 0.473176473),
  }),
  speed: category("Скорость|Speed|Швидкість", {
    meter_per_second: unit("m/s|м/с"),
    kilometer_per_hour: unit("km/h|км/ч|км/год|kph", 1 / 3.6),
    mile_per_hour: unit("mph|миль/ч", 0.44704),
    knot: unit("kn|узел|узлы|knots", 1852 / 3600),
  }),
  pressure: category("Давление|Pressure|Тиск", {
    pascal: unit("Pa|Па"),
    kilopascal: unit("kPa|кПа", 1000),
    bar: unit("bar|бар", 100000),
    atmosphere: unit("atm|атм", 101325),
    psi: unit("psi", 6894.757293168),
  }),
  energy: category("Энергия|Energy|Енергія", {
    joule: unit("J|Дж"),
    kilojoule: unit("kJ|кДж", 1000),
    calorie: unit("cal|кал", 4.184),
    kilocalorie: unit("kcal|ккал", 4184),
    watt_hour: unit("Wh|Втч|Вт⋅ч", 3600),
    kilowatt_hour: unit("kWh|кВтч|кВт⋅ч", 3600000),
  }),
  data: category(
    "Информация|Data storage|Інформація",
    {
      gigabyte: unit("GB|ГБ|гигабайт|гигабайта|гигабайтов", 1e9),
      megabyte: unit("MB|МБ|мегабайт|мегабайтов", 1e6),
      terabyte: unit("TB|ТБ", 1e12),
      kilobyte: unit("KB|КБ", 1000),
      byte: unit("B|байт|bytes"),
      bit: unit("bit|бит|bits", 1 / 8),
      kibibyte: unit("KiB|КиБ", 1024),
      mebibyte: unit("MiB|МиБ", 1024 ** 2),
      gibibyte: unit("GiB|ГиБ", 1024 ** 3),
      tebibyte: unit("TiB|ТиБ", 1024 ** 4),
    },
    "2",
  ),
  bandwidth: category(
    "Интернет|Bandwidth|Швидкість мережі",
    {
      mbps: unit("Mbit/s|Мбит/с|Мбіт/с|Mbps", 1e6),
      megabytes: unit("MB/s|МБ/с|мбайт/с", 8e6),
      kbps: unit("kbit/s|Кбит/с|Kbps", 1000),
      gbps: unit("Gbit/s|Гбит/с|Gbps", 1e9),
      gigabytes: unit("GB/s|ГБ/с", 8e9),
    },
    "100",
  ),
  fuel: category(
    "Расход топлива|Fuel economy|Витрата пального",
    {
      l100: unit("L/100 km|л/100 км|л/100км|l/100km"),
      mpg: unit("MPG US|mpg", 235.21458333333334),
      imperial: unit("MPG UK", 282.4809363318222),
      kml: unit("km/L|км/л", 100),
    },
    "8",
  ),
  cooking: category(
    "Кулинария|Cooking|Кулінарія",
    {
      tablespoon: unit("tbsp|ст л|ст. л.|столовая ложка|ложки", 15),
      milliliter: unit("ml|мл"),
      teaspoon: unit("tsp|ч л|ч. л.|чайная ложка", 5),
      glass: unit("200 ml|стакан|стакана|стаканов|glass", 200),
      cup: unit("cup (250 ml)|cup|чашка|чашки|cups", 250),
      liter: unit("L|л", 1000),
    },
    "2",
    "cookingHint",
  ),
  clothing: category("Одежда|Clothing|Одяг", sizeUnits, "38", "sizeHint"),
  shoes: category("Обувь|Shoes|Взуття", { ...sizeUnits, cm: unit("cm|см") }, "38", "sizeHint"),
  color: category(
    "Цвета|Colors|Кольори",
    { hex: unit("HEX"), rgb: unit("RGB"), hsl: unit("HSL") },
    "#FF5733",
    "colorHint",
  ),
  radix: category(
    "Системы счисления|Number bases|Системи числення",
    {
      dec: unit("DEC", 10),
      bin: unit("BIN", 2),
      hex: unit("HEX", 16),
      oct: unit("OCT", 8),
    },
    "255",
  ),
  timezone: category(
    "Часовые пояса|Time zones|Часові пояси",
    {
      "Europe/Moscow": unit("Moscow|Москва|Москве|мск|MSK"),
      "Europe/London": unit("London|Лондон|Лондоне"),
      "Asia/Tokyo": unit("Tokyo|Токио|Токіо"),
      "Europe/Kyiv": unit("Kyiv|Киев|Київ"),
      "America/New_York": unit("New York|Нью-Йорк|NYC"),
      "America/Los_Angeles": unit("Los Angeles|Лос-Анджелес"),
      "Europe/Paris": unit("Paris|Париж"),
      "Asia/Dubai": unit("Dubai|Дубай"),
      "Asia/Almaty": unit("Almaty|Алматы"),
      "Asia/Shanghai": unit("Shanghai|Шанхай"),
      "Asia/Kolkata": unit("Delhi|Дели"),
      "Australia/Sydney": unit("Sydney|Сидней"),
      UTC: unit("UTC|GMT"),
    },
    "",
    "timeHint",
  ),
  duration: category("Время|Duration|Час", {
    second: unit("s|сек|с|секунда|секунд|seconds"),
    minute: unit("min|мин|хв|минута|минут|minutes", 60),
    hour: unit("h|ч|год|час|часа|hours", 3600),
    day: unit("day|день|сутки|доба|days", 86400),
    week: unit("week|неделя|тиждень|weeks", 604800),
  }),
  power: category("Мощность|Power|Потужність", {
    watt: unit("W|Вт|ватт|watt|watts"),
    kilowatt: unit("kW|кВт|киловатт|kilowatts", 1000),
    megawatt: unit("MW|МВт|megawatts", 1e6),
    horsepower: unit("hp (mechanical)|hp|л.с. (англ.)", 745.6998715822702),
    metric_hp: unit("PS|л.с.|лс|metric hp", 735.49875),
  }),
  frequency: category("Частота|Frequency|Частота", {
    hertz: unit("Hz|Гц|герц|hertz"),
    kilohertz: unit("kHz|кГц", 1e3),
    megahertz: unit("MHz|МГц", 1e6),
    gigahertz: unit("GHz|ГГц", 1e9),
    rpm: unit("rpm|об/мин|об/хв", 1 / 60),
  }),
  angle: category("Углы|Angle|Кути", {
    degree: unit("deg|°|градус|градусов|degrees"),
    radian: unit("rad|рад|радиан|radians", 180 / Math.PI),
    arcminute: unit("arcmin|угл. мин|′", 1 / 60),
    arcsecond: unit("arcsec|угл. сек|″", 1 / 3600),
  }),
  typography: category(
    "Типографика|Typography|Типографіка",
    {
      px: unit("px|пиксели|пикселей"),
      rem: unit("rem", 16),
      pt: unit("pt", 96 / 72),
    },
    "16",
    "typeHint",
  ),
};

export function convertTemperature(value, from, to) {
  const c = from === "fahrenheit" ? ((value - 32) * 5) / 9 : from === "kelvin" ? value - 273.15 : value;
  if (c < -273.15 - 1e-10) throw new RangeError("absoluteZero");
  return to === "fahrenheit" ? (c * 9) / 5 + 32 : to === "kelvin" ? c + 273.15 : c;
}

function convertSize(table, value, from, to) {
  const index = table[from].indexOf(value);
  if (index < 0) throw new RangeError("invalidSize");
  return table[to][index];
}

function convertRadix(value, from, to) {
  const digits = String(value).trim();
  if (!/^-?[\da-f]{1,256}$/i.test(digits)) throw new RangeError("invalidDigits");
  const prefixes = { 2: "0b", 8: "0o", 10: "", 16: "0x" };
  try {
    const number = BigInt(prefixes[from] + digits.replace(/^-/, "")) * (digits.startsWith("-") ? -1n : 1n);
    return number.toString(to).toUpperCase();
  } catch {
    throw new RangeError("invalidDigits");
  }
}

function readColor(value, from) {
  const raw = String(value).trim();
  if (from === "hex") {
    if (!/^#?([a-f\d]{3}|[a-f\d]{6})$/i.test(raw)) throw new RangeError("colorHint");
    let digits = raw.replace("#", "");
    if (digits.length === 3) digits = digits.replace(/./g, "$&$&");
    return digits.match(/../g).map((s) => parseInt(s, 16));
  }
  const tuple = raw.match(/^(?:(rgb|hsl)\(([^()]*)\)|([^()]+))$/i);
  if (!tuple || (tuple[1] && tuple[1].toLowerCase() !== from)) throw new RangeError("colorHint");
  const parts = (tuple[2] ?? tuple[3]).trim().split(/\s*,\s*|\s+/);
  if (parts.length !== 3) throw new RangeError("colorHint");
  if (from === "rgb") {
    if (!parts.every((n) => /^\d{1,3}$/.test(n) && Number(n) <= 255)) throw new RangeError("colorHint");
    return parts.map(Number);
  }
  if (!/^\d+(\.\d+)?°?$/.test(parts[0]) || !parts.slice(1).every((n) => /^\d+(\.\d+)?%?$/.test(n)))
    throw new RangeError("colorHint");
  const [h, sat, light] = parts.map(parseFloat);
  if (h > 360 || sat > 100 || light > 100) throw new RangeError("colorHint");
  const l = light / 100;
  const a = (sat / 100) * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}

function convertColor(value, from, to) {
  const rgb = readColor(value, from);
  if (to === "hex")
    return (
      "#" +
      rgb
        .map((c) => c.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  if (to === "rgb") return "rgb(" + rgb.join(", ") + ")";
  const [r, g, b] = rgb.map((n) => n / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min;
  const light = (max + min) / 2;
  const sat = delta ? delta / (1 - Math.abs(2 * light - 1)) : 0;
  const hue = !delta ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return `hsl(${(Math.round((hue + 6) * 600) % 3600) / 10}, ${Math.round(sat * 1000) / 10}%, ${Math.round(light * 1000) / 10}%)`;
}

// Use the zone's calendar fields, independent of the browser's own time zone.
export function wallTime(time, timeZone) {
  const fields = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(time);
  const f = Object.fromEntries(fields.map(({ type, value }) => [type, value]));
  return `${f.year}-${f.month}-${f.day}T${f.hour}:${f.minute}`;
}

function convertTime(value, from, to) {
  const wall = value.replace(" ", "T");
  const utc = Date.parse(wall + "Z");
  if (!Number.isFinite(utc) || new Date(utc).toISOString().slice(0, 16) !== wall) throw new RangeError("timeHint");
  // Try offsets on both sides of any DST change. Reject skipped or ambiguous times.
  const matches = new Set();
  for (const probe of [utc - 86400000, utc + 86400000]) {
    const offset = Date.parse(wallTime(probe, from) + "Z") - probe;
    if (wallTime(utc - offset, from) === wall) matches.add(utc - offset);
  }
  if (matches.size !== 1) throw new RangeError("dstError");
  return wallTime([...matches][0], to);
}

export function convertUnitValue(key, value, from, to) {
  const units = unitDefinitions[key]?.units;
  if (!units || !Object.hasOwn(units, from) || !Object.hasOwn(units, to)) throw new RangeError("badQuery");
  const a = units[from].factor,
    b = units[to].factor;
  if (key === "color") return convertColor(value, from, to);
  if (key === "radix") return convertRadix(value, a, b);
  if (key === "timezone") return convertTime(value, from, to);
  if (!Number.isFinite(value)) throw new RangeError("invalidAmount");
  if (key === "temperature") {
    const n = convertTemperature(value, from, to);
    if (!Number.isFinite(n)) throw new RangeError("invalidAmount");
    return n;
  }
  if (value < 0 && key !== "angle") throw new RangeError("negative");
  if (key === "clothing" || key === "shoes")
    return convertSize(key === "clothing" ? clothing : shoes, value, from, to);
  if (key === "fuel") {
    if (!value) throw new RangeError("positive");
    const liters = from === "l100" ? value : a / value;
    const n = to === "l100" ? liters : b / liters;
    if (!Number.isFinite(n)) throw new RangeError("invalidAmount");
    return n;
  }
  const result = (value * a) / b;
  if (!Number.isFinite(result)) throw new RangeError("invalidAmount");
  return result;
}
