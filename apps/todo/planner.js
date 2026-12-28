// Calendar days and deadlines are local. Only timestamps of events are stored in UTC.

// Export deadlines as calendar events (floating local times, not an external calendar connection).
export function calendarFile(tasks, now = new Date()) {
  const escape = value => String(value ?? '').replaceAll('\\', '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&');
  const fold = line => {
    let result = '', bytes = 0;
    for (const char of line) {
      const n = new TextEncoder().encode(char).length;
      if (bytes + n > 75) { result += '\r\n '; bytes = 1; }
      result += char; bytes += n;
    }
    return result;
  };
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mil1n//To-Do//RU','CALSCALE:GREGORIAN'];
  for (const task of tasks) {
    if (task.completed || !validDay(task.deadline)) continue;
    const date = task.deadline.replaceAll('-', '');
    const time = typeof task.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.time) ? task.time.replace(':','') + '00' : '';
    const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
    const id = encodeURIComponent(String(task.id));
    lines.push('BEGIN:VEVENT','UID:'+id+'@mil1n-todo', 'DTSTAMP:'+stamp, 'SUMMARY:'+escape(task.title),
      time ? 'DTSTART:'+date+'T'+time : 'DTSTART;VALUE=DATE:'+date,
      'DURATION:'+(time?'PT15M':'P1D'), 'END:VEVENT');
  }
  return [...lines,'END:VCALENDAR',''].map(fold).join('\r\n');
}
export function dayKey(date = new Date()) {
  const part = n => String(n).padStart(2, '0');
  return [String(date.getFullYear()).padStart(4, '0'), part(date.getMonth() + 1), part(date.getDate())].join('-');
}

export const asDate = day => new Date(day + 'T12:00:00');

export function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && dayKey(asDate(day)) === day;
}

export function shiftDay(day, count) {
  const date = asDate(day);
  date.setDate(date.getDate() + count);
  return dayKey(date);
}

export function shiftMonth(day, count, preferredDay = asDate(day).getDate()) {
  const date = asDate(day);
  date.setMonth(date.getMonth() + count + 1, 0);
  date.setDate(Math.min(preferredDay, date.getDate()));
  return dayKey(date);
}

export function monthGrid(day) {
  const first = day.slice(0, 7) + '-01';
  const offset = (asDate(first).getDay() + 6) % 7;
  const last = asDate(shiftDay(shiftMonth(first, 1), -1)).getDate();
  const length = Math.ceil((offset + last) / 7) * 7;
  return Array.from({ length }, (_, i) => shiftDay(first, i - offset));
}

export function parseInput(text, today = dayKey()) {
  const fields = {};
  const title = [];
  for (const word of text.trim().split(/\s+/)) {
    const token = word.toLowerCase();
    const relative = ['сегодня', 'завтра', 'послезавтра'].indexOf(token);
    const date = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(token);
    if (!fields.deadline && relative >= 0) {
      fields.deadline = shiftDay(today, relative);
    } else if (!fields.deadline && date) {
      const [, d, m, year] = date;
      const suffix = '-' + m.padStart(2, '0') + '-' + d.padStart(2, '0');
      let value = (year || today.slice(0, 4)) + suffix;
      if (!year && value < today) value = (Number(today.slice(0, 4)) + 1) + suffix;
      if (validDay(value)) fields.deadline = value;
      else title.push(word);
    } else if (!fields.deadline && validDay(token)) {
      fields.deadline = token;
    } else if (!fields.time && /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(token)) {
      fields.time = token.padStart(5, '0');
      if (title.at(-1)?.toLowerCase() === 'в') title.pop();
    } else if (!fields.category && /^#[\p{L}\d_-]{1,32}$/u.test(word)) {
      fields.category = word.slice(1);
    } else if (!fields.priority && ['!важно', '!срочно', '!низкий', '!средний'].includes(token)) {
      fields.priority = token === '!низкий' ? 'low' : token === '!средний' ? 'medium' : 'high';
    } else {
      title.push(word);
    }
  }
  return title.length ? { title: title.join(' '), ...fields } : { title: text.trim() };
}

export function resolveDue(fields, now = new Date()) {
  if (fields.deadline || !fields.time) return fields.deadline || '';
  const today = dayKey(now);
  return new Date(today + 'T' + fields.time) < now ? shiftDay(today, 1) : today;
}

export function reminderAt(task, minutes = 0) {
  if (task.completed || !validDay(task.deadline)) return null;
  const instant = new Date(task.deadline + 'T' + (task.time || '09:00')).getTime();
  return Number.isFinite(instant) ? instant - minutes * 60000 : null;
}

export function dueReminders(tasks, notified, now = Date.now(), minutes = 0) {
  return tasks.filter(task => {
    const due = reminderAt(task, minutes);
    return due !== null && due <= now && now - due < 86400000 && notified[task.id] !== due;
  });
}

export function newTimer(mode = 'focus', taskId = '') {
  return { mode, taskId, remaining: (mode === 'focus' ? 25 : 5) * 60, ends: 0 };
}

export function secondsLeft(timer, now = Date.now()) {
  return timer.ends ? Math.max(0, Math.ceil((timer.ends - now) / 1000)) : timer.remaining;
}

export function toggleTimer(timer, now = Date.now()) {
  if (timer.ends) return { ...timer, ends: 0, remaining: secondsLeft(timer, now) };
  return { ...timer, ends: now + timer.remaining * 1000 };
}

export function clockText(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(part => String(part).padStart(2, '0')).join(':');
}

// Plan only within the explicitly supplied time budget; deadlines are not changed.
export function planDay(tasks, today, start, minutes, estimates = {}) {
  if (!validDay(today) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !Number.isInteger(minutes) || minutes<15 || minutes>720) throw new RangeError('Некорректный диапазон времени');
  const begin=Number(start.slice(0,2))*60+Number(start.slice(3)), end=Math.min(1440,begin+minutes);
  const priority={high:3,medium:2,low:1};
  const due=t=>t.deadline && t.deadline<=today ? (t.deadline===today && t.time ? Number(t.time.slice(0,2))*60+Number(t.time.slice(3)) : 1440) : 1440;
  const list=tasks.filter(t=>!t.completed).sort((a,b)=>
    Number(!!(b.deadline&&b.deadline<=today))-Number(!!(a.deadline&&a.deadline<=today)) ||
    (a.deadline||'9999').localeCompare(b.deadline||'9999') || due(a)-due(b) ||
    (priority[b.priority]||0)-(priority[a.priority]||0) || Number(!!b.pinned)-Number(!!a.pinned) || (a.order||0)-(b.order||0));
  let cursor=begin;const blocks=[],omitted=[];
  for(const task of list) {
    const n=Object.hasOwn(estimates,task.id)?Number(estimates[task.id]):25;
    const duration=Number.isInteger(n)&&n>=5&&n<=720?n:25;
    if(cursor+duration>end || (task.deadline===today&&task.time && cursor+duration>due(task))) {omitted.push(task);continue;}
    blocks.push({task,start:cursor,end:cursor+duration});cursor+=duration;
  }
  return {blocks,omitted,remaining:end-cursor};
}
