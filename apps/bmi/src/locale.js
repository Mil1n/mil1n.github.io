const translations = {
  ru: {
    calculator: 'Калькулятор', history: 'История', about: 'Об ИМТ', language: 'Язык',
    theme: 'Тема', system: 'Как в системе', light: 'Светлая тема', dark: 'Тёмная тема',
    studioTitle: 'Личный дневник измерений', studioIntro: 'Измерения, привычки, тренды и приватный архив.',
    title: 'Калькулятор ИМТ', subtitle: 'Рассчитайте индекс массы тела и следите за его изменениями.',
    data: 'Ваши данные', reset: 'Сбросить', units: 'Единицы измерения',
    metric: 'Метрическая (см, кг)', imperial: 'США (ft, lb)',
    height: 'Рост', weight: 'Вес', cm: 'см', kg: 'кг', inches: 'Дюймы',
    metricHelp: 'Укажите рост в сантиметрах или метрах.', feetHelp: 'Укажите рост в футах и дюймах.',
    age: 'Возраст', years: 'лет', optional: 'необязательно', gender: 'Пол',
    none: 'Не указывать', female: 'Женский', male: 'Мужской',
    more: 'Дополнительные параметры', goal: 'Цель', maintain: 'Поддерживать вес',
    gain: 'Набрать вес', lose: 'Снизить вес', learn: 'Узнать ИМТ',
    activity: 'Активность', low: 'Низкая', medium: 'Умеренная', high: 'Высокая',
    calculate: 'Рассчитать ИМТ', result: 'Ваш результат', bmi: 'ИМТ',
    emptyResult: 'Введите рост и вес, чтобы увидеть результат',
    ageHelp: 'Если возраст не указан, используются диапазоны для взрослых от 18 лет.',
    child: 'До 18 лет', childHelp: 'Для оценки ИМТ до 18 лет нужны возрастные таблицы.',
    range: 'Диапазон веса при ИМТ 18,5–24,9', comparison: 'К прошлому измерению',
    interpret: 'Как понять результат', habits: 'Образ жизни', nutrition: 'Питание',
    preview: 'Как меняется ИМТ', previewHelp: 'Примеры расчёта при том же росте. Это не цели по изменению веса.',
    caution: 'ИМТ не учитывает состав тела и не заменяет консультацию врача.',
    formula: 'ИМТ = вес (кг) / рост² (м²)',
    explanation: 'Индекс массы тела показывает соотношение веса и роста. Шкала рассчитана на взрослых. Во время беременности и при развитой мускулатуре она может давать неверное представление о здоровье.',
    journal:'Дневник самочувствия',journalHint:'Личные заметки о настроении и сне; без медицинских выводов. Записи хранятся только в браузере.',journalMood:'Настроение',moodGood:'Хорошее',moodOkay:'Обычное',moodLow:'Пониженное',journalSleep:'Сон, часов (необязательно)',journalNote:'Заметка (необязательно)',journalSave:'Сохранить день',journalDownload:'Скачать журнал JSON',journalDelete:'Удалить запись',
    measurements: 'История измерений', period: 'Период', week: 'Неделя', month: 'Месяц', year: 'Год', all: 'Всё время',
    empty: 'Пока нет измерений', emptyHint: 'Здесь появятся ваши расчёты и график ИМТ.',
    noPeriod: 'За этот период измерений нет', otherPeriod: 'Выберите другой период или посмотрите всю историю.',
    chartHint: 'График появится после второго измерения за выбранный период.',
    backup: 'Скачать JSON', importHistory: 'Импорт JSON', confirmImport: 'Объединить измерения? Существующие записи сохраняются; при достижении лимита остаются 1000 последних.', importError: 'Не удалось прочитать файл измерений.', csv: 'Скачать CSV', clear: 'Очистить историю', remove: 'Удалить измерение',
    confirmRemove: 'Удалить это измерение из истории?', confirmClear: 'Удалить все измерения за всё время? Восстановить их будет нельзя.',
    private: 'Данные хранятся только в этом браузере',
    memory: 'Постоянное хранилище недоступно. Новые записи исчезнут после перезагрузки.',
    install: 'Установить приложение', close: 'Закрыть',
    installHelp: 'В меню браузера выберите «Установить приложение» или «Добавить на главный экран». На iPhone или iPad откройте страницу в Safari и нажмите «Поделиться» → «На экран Домой».',
    offline: 'Для установки и работы офлайн нужен HTTPS или localhost. Перед первым использованием без сети дождитесь загрузки приложения.',
    report: 'Отчёт об ИМТ', recent: 'Последние измерения', date: 'Дата', category: 'Категория',
    pdfBusy: 'Создаётся PDF…', pdfError: 'Не удалось создать отчёт. Попробуйте ещё раз.'
  },
  en: {
    calculator: 'Calculator', history: 'History', about: 'About BMI', language: 'Language',
    theme: 'Theme', system: 'Use system theme', light: 'Light theme', dark: 'Dark theme',
    studioTitle: 'Personal measurement diary', studioIntro: 'Measurements, habits, trends and private archive.',
    title: 'BMI calculator', subtitle: 'Calculate your body mass index and track changes over time.',
    data: 'Your details', reset: 'Reset', units: 'Measurement units',
    metric: 'Metric (cm, kg)', imperial: 'US (ft, lb)',
    height: 'Height', weight: 'Weight', cm: 'cm', kg: 'kg', inches: 'Inches',
    metricHelp: 'Enter height in centimeters or meters.', feetHelp: 'Enter height in feet and inches.',
    age: 'Age', years: 'years', optional: 'optional', gender: 'Sex',
    none: 'Prefer not to say', female: 'Female', male: 'Male',
    more: 'Additional options', goal: 'Goal', maintain: 'Maintain weight',
    gain: 'Gain weight', lose: 'Lose weight', learn: 'Check BMI',
    activity: 'Activity level', low: 'Low', medium: 'Moderate', high: 'High',
    calculate: 'Calculate BMI', result: 'Your result', bmi: 'BMI',
    emptyResult: 'Enter your height and weight to see your result',
    ageHelp: 'If age is left blank, the adult ranges (18+) apply.',
    child: 'Under 18', childHelp: 'People under 18 need age-specific growth charts.',
    range: 'Weight range for BMI 18.5–24.9', comparison: 'Since last measurement',
    interpret: 'Understanding your result', habits: 'Lifestyle', nutrition: 'Nutrition',
    preview: 'How BMI changes', previewHelp: 'Examples at the same height. These are not weight goals.',
    caution: 'BMI cannot measure body composition or replace professional medical advice.',
    formula: 'BMI = weight (kg) / height² (m²)',
    explanation: 'Body mass index describes weight relative to height. The scale is for adults. During pregnancy and for people with high muscle mass, it may give a misleading picture of health.',
    journal:'Wellness journal',journalHint:'Personal notes about mood and sleep; no medical assessment. Stored in this browser only.',journalMood:'Mood',moodGood:'Good',moodOkay:'Okay',moodLow:'Low',journalSleep:'Sleep, hours (optional)',journalNote:'Note (optional)',journalSave:'Save day',journalDownload:'Download journal JSON',journalDelete:'Delete entry',
    measurements: 'Measurement history', period: 'Period', week: 'Week', month: 'Month', year: 'Year', all: 'All time',
    empty: 'No measurements yet', emptyHint: 'Your calculations and BMI chart will appear here.',
    noPeriod: 'No measurements in this period', otherPeriod: 'Try another period or view your full history.',
    chartHint: 'The chart needs two measurements in the selected period.',
    backup: 'Download JSON', importHistory: 'Import JSON', confirmImport: 'Merge measurements? Existing records are preserved; the latest 1000 are kept at the limit.', importError: 'Could not read the measurement file.', csv: 'Download CSV', clear: 'Clear history', remove: 'Delete measurement',
    confirmRemove: 'Delete this measurement from your history?', confirmClear: 'Delete all measurements for all time? This cannot be undone.',
    private: 'Your data stays in this browser',
    memory: 'Storage is unavailable. New entries will disappear when you reload this page.',
    install: 'Install app', close: 'Close',
    installHelp: 'Choose “Install app” or “Add to Home Screen” in your browser menu. On iPhone or iPad, open the page in Safari and choose Share → Add to Home Screen.',
    offline: 'Installation and offline use require HTTPS or localhost. Let the app finish loading online before you go offline.',
    report: 'BMI report', recent: 'Recent measurements', date: 'Date', category: 'Category',
    pdfBusy: 'Creating PDF…', pdfError: 'Could not create the report. Please try again.'
  }
};

function createFormat(lang, units) {
  const t = translations[lang];
  const imperial = units === 'imperial';
  const unit = imperial ? 'lb' : t.kg;
  const number = new Intl.NumberFormat(lang, {
    minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false
  }).format;
  const decimal = value => String(+value.toFixed(2)).replace('.', lang === 'ru' ? ',' : '.');
  const weight = kg => decimal(imperial ? BMICalculator.toPounds(kg) : kg) + ' ' + unit;
  const height = cm => {
    if (!imperial) return decimal(cm) + ' ' + t.cm;
    const { feet, inches } = BMICalculator.toFeet(cm / 100);
    return feet + ' ft ' + decimal(inches) + ' in';
  };
  const range = ({ min, max }) => {
    const display = kg => number(imperial ? BMICalculator.toPounds(kg) : kg);
    return display(min) + '–' + display(max) + ' ' + unit;
  };
  const date = value => BMIHistory.formatHistoryDate(value, lang);
  const category = item => BMIHistory.categoryLabel(item, lang);
  const comparison = (current, previous) => {
    const signed = n => (n >= 0.05 ? '+' : '') + number(Math.abs(n) < 0.05 ? 0 : n);
    const kg = current.weight - previous.weight;
    return t.bmi + ' ' + signed(current.bmi - previous.bmi) + ' · ' +
      signed(imperial ? BMICalculator.toPounds(kg) : kg) + ' ' + unit;
  };
  return { t, lang, units, number, decimal, weight, height, range, date, category, comparison };
}
