(function (root) {
  const advice = {
    ru: {
      underweight: {
        title: 'Недостаточный вес',
        tone: 'ИМТ ниже референсного диапазона для взрослых. Если вес снизился без видимой причины, обсудите это с врачом.',
        tips: ['Старайтесь есть регулярно, особенно в дни с высокой нагрузкой.', 'Дайте себе время для отдыха и восстановления между тренировками.'],
        nutrition: ['Добавляйте к привычным блюдам орехи, авокадо или сыр.', 'Если большие порции даются с трудом, попробуйте перекусы между основными приёмами пищи.']
      },
      normal: {
        title: 'Норма',
        tone: 'ИМТ находится в обычном диапазоне для взрослых. При оценке здоровья также важны состав тела и самочувствие.',
        tips: ['Сохраните привычки, которые помогают вам чувствовать себя хорошо.', 'Чередуйте прогулки, растяжку и любимые виды спорта.'],
        nutrition: ['Старайтесь сочетать овощи или фрукты с белковыми продуктами и цельными злаками.', 'Выберите режим питания, который удобно соблюдать в течение дня.']
      },
      overweight: {
        title: 'Избыточный вес',
        tone: 'ИМТ выше обычного диапазона для взрослых. На показатель могут влиять мышечная масса и особенности телосложения.',
        tips: ['Выбирайте движение, которое вам в радость, например плавание или прогулки.', 'Обратите внимание на качество сна и уровень стресса. Они могут влиять на аппетит.'],
        nutrition: ['Попробуйте чаще выбирать воду вместо сладких напитков.', 'Начните с небольших изменений, например добавьте овощи к обеду.']
      },
      obesity: {
        title: 'Ожирение',
        tone: 'Такой ИМТ может быть связан с повышенным риском для здоровья. Обсудите результат с врачом для индивидуальной оценки.',
        tips: ['Начните с комфортной повседневной активности и постепенно меняйте нагрузку.', 'Обсудите со специалистом, какие изменения подойдут именно вам.'],
        nutrition: ['Регулярно включайте в рацион источники белка и клетчатки.', 'Избегайте резких ограничений в питании без консультации со специалистом.']
      },
      child: 'У детей и подростков ИМТ оценивают по возрастно-половым таблицам. Обсудите результат и динамику роста с педиатром.',
      infant: 'До двух лет педиатр оценивает рост ребёнка по соотношению массы и длины тела. Обсудите измерения с педиатром.',
      senior: 'С возрастом особенно важно следить за мышечной силой и равновесием.',
      female: 'В течение менструального цикла вес может временно меняться.',
      male: 'У мужчин с развитой мускулатурой ИМТ может завышать оценку доли жира.',
      maintain: 'Для поддержания веса полезно отслеживать режим сна, питания и движения.',
      gain: 'Если вы хотите набрать вес, обсудите со специалистом питание и силовые нагрузки.',
      lose: 'Если вы хотите снизить вес, обсудите со специалистом подходящую для вас цель.',
      learn: 'Один расчёт даёт меньше информации, чем наблюдение за самочувствием в динамике.',
      low: 'При низкой активности начните с коротких прогулок или разминки.',
      medium: 'При умеренной активности чередуйте кардио, силовые нагрузки и дни восстановления.',
      high: 'При высокой активности уделяйте достаточно времени отдыху между тренировками.',
      gainTip: 'Увеличивайте порции постепенно и следите за самочувствием.',
      loseTip: 'Не исключайте целые группы продуктов без медицинских показаний.',
      exerciseTip: 'При высокой активности учитывайте потребность в воде и углеводах во время тренировок.',
      errors: {
        height: 'Проверьте рост. Введите от 50 до 250 см или от 0,5 до 2,5 м.',
        feet: 'Проверьте рост. Укажите целые футы и от 0 до 11,99 дюйма. Допустимый рост от 50 до 250 см.',
        weight: 'Проверьте вес. Введите от 2 до 500 кг.',
        pounds: 'Проверьте вес. Введите от 4,41 до 1102,31 фунта.',
        age: 'Проверьте возраст. Укажите целое число от 1 до 129 или оставьте поле пустым.'
      }
    },
    en: {
      underweight: {
        title: 'Underweight',
        tone: 'Your BMI is below the adult reference range. Talk to a clinician if you have lost weight unexpectedly.',
        tips: ['Try to eat regularly, especially on active days.', 'Allow yourself time to rest and recover between workouts.'],
        nutrition: ['Try adding nuts, avocado or cheese to meals.', 'If large portions are difficult, try snacks between meals.']
      },
      normal: {
        title: 'Normal weight',
        tone: 'Your BMI is within the usual adult range. Body composition and how you feel also matter for your health.',
        tips: ['Keep up the habits that help you feel well.', 'Mix walking and stretching with sports you enjoy.'],
        nutrition: ['Combine vegetables or fruit with protein and whole grains.', 'Choose a meal routine you can comfortably follow throughout the day.']
      },
      overweight: {
        title: 'Overweight',
        tone: 'Your BMI is above the usual adult range. Muscle mass and body build can affect this number.',
        tips: ['Choose movement you enjoy, like swimming or walking.', 'Notice how sleep and stress affect your appetite.'],
        nutrition: ['Try choosing water more often instead of sugary drinks.', 'Start small, for example by adding vegetables to lunch.']
      },
      obesity: {
        title: 'Obesity',
        tone: 'This BMI may be linked to increased health risks. Discuss your result with a clinician for an individual assessment.',
        tips: ['Start with comfortable everyday movement and adjust gradually.', 'Ask a clinician which changes are right for you.'],
        nutrition: ['Regularly include sources of protein and fiber.', 'Avoid drastic dietary restrictions without professional advice.']
      },
      child: 'Children and teens need age- and sex-specific growth charts. Discuss the result and growth trends with a pediatrician.',
      infant: 'For children under two, pediatricians assess weight relative to length. Discuss these measurements with a pediatrician.',
      senior: 'Muscle strength and balance become especially important as you age.',
      female: 'Weight may fluctuate temporarily during the menstrual cycle.',
      male: 'For men with substantial muscle mass, BMI can overestimate body fat.',
      maintain: 'Tracking sleep, meals and movement can help with weight maintenance.',
      gain: 'If you want to gain weight, discuss nutrition and strength training with a clinician.',
      lose: 'If you want to lose weight, discuss a suitable goal with a clinician.',
      learn: 'Tracking how you feel over time tells you more than a single calculation.',
      low: 'If you are less active, try short walks or gentle stretches.',
      medium: 'For moderate activity, mix cardio and strength training with recovery days.',
      high: 'If you are very active, allow enough rest between workouts.',
      gainTip: 'Increase portions gradually and pay attention to how you feel.',
      loseTip: 'Avoid cutting out entire food groups without medical advice.',
      exerciseTip: 'High activity increases the need for fluids and carbohydrates during workouts.',
      errors: {
        height: 'Check your height. Enter 50 to 250 cm or 0.5 to 2.5 m.',
        feet: 'Enter whole feet and 0 to 11.99 inches. Total height must be between 50 and 250 cm.',
        weight: 'Check your weight. Enter 2 to 500 kg.',
        pounds: 'Check your weight. Enter 4.41 to 1102.31 lb.',
        age: 'Enter a whole number from 1 to 129 or leave age blank.'
      }
    }
  };

  root.BMIAdvice = advice;
  if (typeof module !== 'undefined') module.exports = advice;
})(globalThis);
