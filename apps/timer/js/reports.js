import { analytics, records } from './statistics.js';
import { shiftDay, dayKey, formatTime } from './time.js';
import { t, title, button, icon, esc, duration, clock, locale } from './ui.js';

function chart(data, period) {
  const max = Math.max(...data.buckets.map((b) => b.seconds), 1);
  const fmt = new Intl.DateTimeFormat(
    locale(),
    period === 'week' ? { weekday: 'short' } : period === 'year' ? { month: 'short' } : { day: 'numeric' }
  );
  return `<section class="panel report chart-panel"><div class="row"><h2>${icon('stats')}${t('Активность', 'Activity')}</h2>
    <div class="legend"><i></i>${title('focus')} <i></i>${t('Всего', 'Total')}</div></div>
    <div class="chart ${period}">${data.buckets
      .map((b, i) => {
        const label = b.date.toLocaleDateString(
          locale(),
          period === 'year' ? { year: 'numeric', month: 'long' } : undefined
        );
        const info = `${label} · ${duration(b.seconds)} · ${title('sessions')} ${b.count}`;
        return `<button data-action="bar-info" title="${info}" aria-label="${info}">
        <div class="column"><span style="height:${(100 * b.seconds) / max}%"><i style="height:${(100 * b.focus) / (b.seconds || 1)}%"></i></span></div>
        <small>${period === 'month' && i % 5 ? '' : fmt.format(b.date)}</small></button>`;
      })
      .join('')}</div>
  </section>`;
}

function calendar(days, now) {
  const start = shiftDay(now, -364 - ((now.getDay() + 6) % 7));
  const entries = [];
  for (let i = 0; i < 371; i++) {
    const date = shiftDay(start, i);
    const day = dayKey(date);
    if (day > dayKey(now)) break;
    const value = days.get(day) || 0;
    const info = date.toLocaleDateString(locale()) + ' · ' + duration(value);
    entries.push(`<button data-action="date" data-day="${day}" title="${info}" aria-label="${info}"
      style="--level:${!value ? 0 : value >= 7200 ? 100 : value >= 3600 ? 75 : value >= 1500 ? 50 : 26}%"></button>`);
  }
  return `<section class="panel report calendar"><div class="row"><h2>${icon('calendar')}${t('Календарь активности', 'Activity calendar')}</h2>
    <div class="legend">${t('Меньше', 'Less')}${[0, 26, 50, 75, 100].map((level) => `<i style="--level:${level}%"></i>`).join('')}${t('Больше', 'More')}</div></div>
    <div class="calendar-scroll"><div class="heat">${entries.join('')}</div></div>
    <div class="muted">${t('Выберите день, чтобы увидеть сессии', 'Choose a day to see sessions')}</div></section>`;
}

function ranking(name, values) {
  const max = Math.max(...values.values(), 1);
  return `<section class="panel report"><h2>${name}</h2>${
    values.size
      ? [...values]
          .sort((a, b) => b[1] - a[1])
          .map(
            ([
              label,
              sec
            ]) => `<div class="ranking"><div class="row"><span>${esc(label)}</span><b>${duration(sec)}</b></div>
      <meter min="0" max="${max}" value="${sec}"></meter></div>`
          )
          .join('')
      : `<p class="muted">${t('Выберите задачу перед запуском таймера', 'Select a task before starting a timer')}</p>`
  }</section>`;
}

export function reports(history, period) {
  const now = new Date();
  const data = analytics(history, period, now);
  const { days, streak, best, longest } = records(history, now);
  const cards = [
    [title('focus'), duration(data.focus)],
    [title('sessions'), data.count],
    [t('В среднем', 'Average'), duration(data.average)],
    [t('Общее время', 'Total time'), duration(data.seconds)]
  ];
  const periods = { week: t('7 дней', '7 days'), month: t('30 дней', '30 days'), year: t('Год', 'Year') };
  return `<div class="row page-heading"><h1>${title('stats')}</h1><div class="filters">
    ${Object.entries(periods)
      .map(
        ([id, label]) =>
          `<button class="chip" data-action="period" data-period="${id}" aria-pressed="${period === id}">${label}</button>`
      )
      .join('')}</div></div>
    <div class="metrics">${cards.map(([name, value]) => `<article class="panel report">${name}<strong>${value}</strong></article>`).join('')}</div>
    <div class="charts">${chart(data, period)}
      <section class="panel report"><h2>${icon('trophy')}${t('За всё время', 'All time')}</h2>
      ${[
        [t('Дней подряд', 'Day streak'), streak],
        [t('Лучшая серия', 'Best streak'), best],
        [t('Самая длинная сессия', 'Longest session'), duration(longest)]
      ]
        .map(([name, value]) => `<div class="list-row"><span>${name}</span><b>${value}</b></div>`)
        .join('')}</section>
    </div>${calendar(days, now)}
    <div class="rankings">${ranking(t('По задачам', 'By task'), data.tasks)}${ranking(t('По категориям', 'By category'), data.categories)}</div>`;
}

export function historyView(history, day) {
  const items = day ? history.filter((h) => h.day === day) : history;
  return `<div class="page-heading row"><h1>${title('history')}</h1><div class="row">
    ${button('export-csv', 'download', t('Экспорт CSV', 'Export CSV'), 'chip', '', true)}
    ${button('export', 'download', title('export'), 'chip', '', true)}
    ${button('import', 'upload', title('import'), 'chip', '', true)}
    ${button('clear', 'trash', title('clear'), 'icon danger')}</div></div>
    ${day ? button('all-history', 'close', day, 'chip', '', true) : ''}
    <div class="panel report history">${
      items
        .map(
          (item) => `<div class="list-row">
      ${icon(item.mode === 'scenario' ? 'scenarios' : item.mode === 'countdown' ? 'clock' : item.mode)}
      <span><b>${esc(item.name || title(item.mode))}</b>
      ${item.task ? `<small>${esc([item.task.name, item.task.category].filter(Boolean).join(' · '))}</small>` : ''}</span>
      <b>${formatTime(item.duration)}</b>
      <time>${new Date(item.at).toLocaleDateString(locale())} · ${clock(item.at)}</time>
    </div>`
        )
        .join('') ||
      `<div class="empty">${icon('history', 42)}${t('Завершённые сессии появятся здесь', 'Your completed sessions will appear here')}</div>`
    }</div>`;
}
