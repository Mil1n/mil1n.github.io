(function (root) {
  const advice = typeof module !== 'undefined' ? require('./advice') : root.BMIAdvice;
  const HEIGHT_LIMITS = { min: 0.5, max: 2.5 };
  const WEIGHT_LIMITS = { min: 2, max: 500 };
  const HEALTHY_BMI_RANGE = { min: 18.5, max: 24.9 };
  const METERS_PER_INCH = 0.0254;
  const KG_PER_LB = 0.45359237;
  const BMI_CATEGORIES = [
    { key: 'underweight', min: 0, max: 18.5 },
    { key: 'normal', min: 18.5, max: 25 },
    { key: 'overweight', min: 25, max: 30 },
    { key: 'obesity', min: 30, max: Infinity }
  ];

  function parseNumber(value) {
    const text = String(value).trim().replace(',', '.');
    return /^(?:\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : NaN;
  }

  function inRange(value, { min, max }) {
    return value >= min && value <= max ? value : null;
  }

  function normalizeHeight(value, units = 'metric', inches = '') {
    const height = parseNumber(value);
    if (units === 'imperial') {
      const extra = String(inches).trim() ? parseNumber(inches) : 0;
      if (!Number.isInteger(height) || extra >= 12) return null;
      return inRange((height * 12 + extra) * METERS_PER_INCH, HEIGHT_LIMITS);
    }
    return inRange(height > 3 ? height / 100 : height, HEIGHT_LIMITS);
  }

  function normalizeWeight(value, units = 'metric') {
    const weight = parseNumber(value);
    return inRange(units === 'imperial' ? weight * KG_PER_LB : weight, WEIGHT_LIMITS);
  }

  function normalizeAge(value) {
    const age = parseNumber(value);
    return Number.isInteger(age) && age > 0 && age < 130 ? age : null;
  }

  function toFeet(meters) {
    const total = Math.round(meters / METERS_PER_INCH * 100) / 100;
    return { feet: Math.floor(total / 12), inches: Number((total % 12).toFixed(2)) };
  }

  function toPounds(kg) {
    return kg / KG_PER_LB;
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function calculateBmi(weightKg, heightMeters) {
    return round(weightKg / heightMeters ** 2);
  }

  function calculateHealthyWeightRange(heightMeters) {
    return {
      min: round(HEALTHY_BMI_RANGE.min * heightMeters ** 2),
      max: round(HEALTHY_BMI_RANGE.max * heightMeters ** 2)
    };
  }

  function getCategory(bmi, lang = 'ru') {
    const category = BMI_CATEGORIES.find(({ min, max }) => bmi >= min && bmi < max);
    return category && { ...category, ...advice[lang][category.key] };
  }

  function calculateWeightChangePreview(weightKg, heightMeters) {
    const delta = Math.max(1, Math.round(weightKg * 0.05));
    const estimate = weight => ({ weight: round(weight), bmi: calculateBmi(weight, heightMeters) });
    return {
      delta,
      lower: estimate(Math.max(WEIGHT_LIMITS.min, weightKg - delta)),
      higher: estimate(Math.min(WEIGHT_LIMITS.max, weightKg + delta))
    };
  }

  function getNutritionTips(categoryKey, goal = '', activity = '', lang = 'ru') {
    const copy = advice[lang];
    const tips = [...copy[categoryKey].nutrition];
    if (goal === 'gain' && categoryKey !== 'obesity') tips.push(copy.gainTip);
    if (goal === 'lose' && categoryKey !== 'underweight') tips.push(copy.loseTip);
    if (activity === 'high') tips.push(copy.exerciseTip);
    return tips;
  }

  function buildResult({ height, weight, inches, units, age = '', gender, goal, activity }, lang = 'ru') {
    const copy = advice[lang];
    const heightMeters = normalizeHeight(height, units, inches);
    const weightKg = normalizeWeight(weight, units);
    const years = normalizeAge(age);
    const imperial = units === 'imperial';
    if (!heightMeters) return { error: copy.errors[imperial ? 'feet' : 'height'], field: 'height' };
    if (!weightKg) return { error: copy.errors[imperial ? 'pounds' : 'weight'], field: 'weight' };
    if (String(age).trim() && !years) return { error: copy.errors.age, field: 'age' };

    const bmi = calculateBmi(weightKg, heightMeters);
    const measurement = { heightMeters, weightKg, bmi };
    // Never derive an adult interpretation for children, even in exports or hidden UI.
    if (years && years < 18) {
      return {
        ...measurement, isChildOrTeen: true, category: null,
        healthyWeightRange: null, weightChangePreview: null,
        nutritionTips: [], personalNotes: [years < 2 ? copy.infant : copy.child]
      };
    }

    const category = getCategory(bmi, lang);
    const personalNotes = [];
    if (years >= 60) personalNotes.push(copy.senior);
    if (['female', 'male'].includes(gender)) personalNotes.push(copy[gender]);
    if (['maintain', 'gain', 'lose', 'learn'].includes(goal)) personalNotes.push(copy[goal]);
    if (['low', 'medium', 'high'].includes(activity)) personalNotes.push(copy[activity]);

    return {
      ...measurement, isChildOrTeen: false, category, personalNotes,
      healthyWeightRange: calculateHealthyWeightRange(heightMeters),
      weightChangePreview: calculateWeightChangePreview(weightKg, heightMeters),
      nutritionTips: getNutritionTips(category.key, goal, activity, lang)
    };
  }

  const api = {
    BMI_CATEGORIES, HEALTHY_BMI_RANGE, HEIGHT_LIMITS, WEIGHT_LIMITS,
    buildResult, calculateBmi, calculateHealthyWeightRange, calculateWeightChangePreview,
    getCategory, getNutritionTips, normalizeAge, normalizeHeight, normalizeWeight, toFeet, toPounds
  };
  root.BMICalculator = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
