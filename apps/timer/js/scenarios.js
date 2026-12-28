export const sounds = ['classic', 'soft', 'alert', 'silent'];
export const isColor = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
export const inRange = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
export const isName = (v, max = 60) => typeof v === 'string' && v.trim() && v.length <= max;

export function parseScenario(raw) {
  const { name, steps, from, to, repeats } = raw;
  if (
    !isName(name) ||
    !Array.isArray(steps) ||
    !inRange(steps.length, 1, 30) ||
    !inRange(from, 1, steps.length) ||
    !inRange(to, from, steps.length) ||
    !inRange(repeats, 1, 50)
  )
    throw new Error('Invalid scenario');
  return {
    name: name.trim(),
    from,
    to,
    repeats,
    steps: steps.map(({ name, seconds, color, sound }) => {
      if (!isName(name) || !inRange(seconds, 1, 86400) || !isColor(color) || !sounds.includes(sound))
        throw new Error('Invalid step');
      return { name: name.trim(), seconds, color, sound };
    })
  };
}

export function scenarioPlan(raw) {
  const { steps, from, to, repeats } = parseScenario(raw);
  const phases = steps.slice(0, from - 1);
  for (let round = 1; round <= repeats; round++) {
    for (const step of steps.slice(from - 1, to)) phases.push({ ...step, round });
  }
  return phases.concat(steps.slice(to)).map((step) => ({ ...step, kind: 'step' }));
}

export function encodeScenario(scenario) {
  const bytes = new TextEncoder().encode(JSON.stringify(parseScenario(scenario)));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export function decodeScenario(encoded) {
  if (!/^[\w-]{1,20000}$/.test(encoded)) throw new Error('Invalid link');
  const bytes = Uint8Array.from(atob(encoded.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
    c.charCodeAt(0)
  );
  return parseScenario(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
}

// Plain-text sequence builder: one named step per line, MM:SS or HH:MM:SS.
export function parseStepList(raw) {
  const lines=String(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if (!inRange(lines.length,1,30)) throw new Error('Invalid steps');
  const colors=['#65ebc6','#7ab2ff','#ffd172','#c2a2ff'];
  return lines.map((line,i)=>{
    const m=/^(.{1,60})\s+[-—]\s+(\d{1,4}):(\d{2})(?::(\d{2}))?$/.exec(line);
    if(!m || Number(m[3])>=60 || (m[4]!==undefined && Number(m[4])>=60)) throw new Error('Invalid step '+(i+1));
    const seconds=m[4]===undefined ? 60*Number(m[2])+Number(m[3]) : 3600*Number(m[2])+60*Number(m[3])+Number(m[4]);
    if(!inRange(seconds,1,86400)) throw new Error('Invalid duration '+(i+1));
    return {name:m[1].trim(),seconds,color:colors[i%colors.length],sound:'soft'};
  });
}

export function examples(english) {
  const step = (ru, en, seconds, color, sound = 'soft') => ({
    name: english ? en : ru,
    seconds,
    color,
    sound
  });
  return [
    {
      name: english ? 'Exam prep' : 'Подготовка к экзамену',
      from: 1,
      to: 5,
      repeats: 1,
      steps: [
        step('Учёба', 'Study', 2700, '#65ebc6'),
        step('Перерыв', 'Break', 600, '#7ab2ff'),
        step('Задачи', 'Practice', 1800, '#65ebc6'),
        step('Перерыв', 'Break', 300, '#7ab2ff'),
        step('Повторение', 'Review', 900, '#c2a2ff')
      ]
    },
    {
      name: english ? 'Home workout' : 'Домашняя тренировка',
      from: 2,
      to: 3,
      repeats: 8,
      steps: [
        step('Разминка', 'Warm-up', 300, '#ffd172'),
        step('Работа', 'Work', 40, '#ff817d', 'alert'),
        step('Отдых', 'Rest', 20, '#7ab2ff'),
        step('Заминка', 'Cool-down', 300, '#65ebc6')
      ]
    }
  ];
}
