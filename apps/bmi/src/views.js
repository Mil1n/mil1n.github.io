const icon = id => `<svg aria-hidden="true"><use href="assets/icons.svg#${id}"/></svg>`;

function categoryLegend(lang) {
  const ranges = lang === 'ru' ? ['< 18,5', '18,5–24,9', '25–29,9', '≥ 30'] : ['< 18.5', '18.5–24.9', '25–29.9', '≥ 30'];
  return `<ul class="legend">${BMICalculator.BMI_CATEGORIES.map(({ key }, i) => `
    <li class="${key}"><span>${BMIAdvice[lang][key].title}</span><b>${ranges[i]}</b></li>`).join('')}</ul>`;
}

// Equal arcs represent the four categories. Interpolate within each one.
function gauge(result, fmt) {
  const bounds = [12, 18.5, 25, 30, 40];
  const point = (fraction, radius) => [
    182 - radius * Math.cos(Math.PI * fraction),
    169 - radius * Math.sin(Math.PI * fraction)
  ];
  const arcs = BMICalculator.BMI_CATEGORIES.map(({ key }, index) => {
    const start = point(index / 4 + 0.027, 132);
    const end = point((index + 1) / 4 - 0.027, 132);
    return `<path class="${key}" d="M${start} A132 132 0 0 1 ${end}"/>`;
  }).join('');
  const labels = bounds.map((value, i) => {
    const [x, y] = point(i / 4, 161);
    const text = i === 0 ? '≤12' : i === 4 ? '40+' : fmt.decimal(value);
    return `<text x="${x}" y="${y + 5}">${text}</text>`;
  }).join('');
  let marker = '';
  if (result) {
    const i = BMICalculator.BMI_CATEGORIES.findIndex(c => c.key === result.category.key);
    const position = (result.bmi - bounds[i]) / (bounds[i + 1] - bounds[i]);
    const [cx, cy] = point((i + Math.min(0.9, Math.max(0.1, position))) / 4, 132);
    marker = `<circle class="marker" cx="${cx}" cy="${cy}" r="11"/>`;
  }
  return `<div class="gauge">
    <svg viewBox="0 0 364 186" aria-hidden="true">${arcs}${labels}${marker}</svg>
    <div class="reading">
      <strong class="result-hero__value${result?.bmi >= 100 ? ' wide' : ''}">${result ? fmt.number(result.bmi) : '—'}</strong>
      ${result ? `<span class="badge ${result.category.key}">${result.category.title}</span>` : fmt.t.bmi}
    </div>
  </div>`;
}

function resultView(result, current, previous, fmt, minor) {
  const { t } = fmt;
  const change = previous ? `<p class="difference">${t.comparison} <b>${fmt.comparison(current, previous)}</b></p>` : '';
  if (minor) {
    return `<div class="minor">
      <span class="badge">${t.child}</span>
      <strong class="result-hero__value${result?.bmi >= 100 ? ' wide' : ''}">${result ? fmt.number(result.bmi) : '—'}</strong>
      <b>${t.bmi}</b>
      <p>${result ? result.personalNotes[0] : t.childHelp}</p>
      ${change}
    </div>`;
  }
  return `${gauge(result, fmt)}
    ${result ? `<p class="range">${t.range} <b>${fmt.range(result.healthyWeightRange)}</b></p>${change}`
      : `<p class="prompt">${t.emptyResult}</p>`}
    ${categoryLegend(fmt.lang)}`;
}

function adviceView(result, fmt, hasAge) {
  const { t } = fmt;
  const details = (title, body) => `<details><summary>${title}${icon('chevron')}</summary>${body}</details>`;
  const list = items => `<ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>`;
  const { lower, higher } = result.weightChangePreview;
  const examples = [lower, higher].map(row =>
    `<span>${fmt.weight(row.weight)} → <b>${t.bmi} ${fmt.number(row.bmi)}</b></span>`
  ).join('');
  return `<p>${result.category.tone}</p>
    ${hasAge ? '' : `<p>${t.ageHelp}</p>`}
    ${result.personalNotes.length ? list(result.personalNotes) : ''}
    ${details(t.habits, list(result.category.tips))}
    ${details(t.nutrition, list(result.nutritionTips))}
    ${details(t.preview, `<p>${t.previewHelp}</p><div class="examples">${examples}</div>`)}
    <p class="note">${t.caution}</p>`;
}

function chartView(history, fmt) {
  if (history.length < 2) return `<p class="note">${fmt.t.chartHint}</p>`;
  const items = [...history].reverse();
  const values = items.map(i => i.bmi);
  const min = Math.min(...values) - 0.2;
  const max = Math.max(...values) + 0.2;
  const start = Date.parse(items[0].createdAt);
  const span = Date.parse(items.at(-1).createdAt) - start;
  const label = span < 60000
    ? time => new Date(time).toLocaleTimeString(fmt.lang)
    : fmt.date;
  const points = items.map(({ createdAt, bmi }, i) => {
    const fraction = span ? (Date.parse(createdAt) - start) / span : i / (items.length - 1);
    return [100 * fraction, 100 * (max - bmi) / (max - min)];
  });
  const path = points.map(pair => pair.join(',')).join(' ');
  const ticks = [max, (min + max) / 2, min].map(v => `<span>${fmt.number(v)}</span>`).join('');
  return `<div class="chart" role="img" aria-label="${fmt.t.bmi} · ${label(start)} – ${label(start + span)}">
    <div class="ticks">${ticks}</div>
    <div class="plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="tint" x2="0" y2="1">
          <stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/>
        </linearGradient></defs>
        <polygon points="0,100 ${path} 100,100" fill="url(#tint)"/>
        <polyline points="${path}" fill="none" stroke="currentColor" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      </svg>
      ${points.map(([x, y], i) => `<i style="left:${x}%;top:${y}%" title="${label(items[i].createdAt)} · ${fmt.number(items[i].bmi)}"></i>`).join('')}
    </div>
    <div class="dates"><span>${label(start)}</span><span>${label(start + span)}</span></div>
  </div>`;
}

function historyView(items, hasHistory, fmt) {
  const { t } = fmt;
  if (!items.length) {
    return `<div class="empty">${icon('chart')}<b>${hasHistory ? t.noPeriod : t.empty}</b>
      <p>${hasHistory ? t.otherPeriod : t.emptyHint}</p></div>`;
  }
  return `${chartView(items, fmt)}
    <ol class="records">${items.map((item, index) => `
      <li>
        <time>${fmt.date(item.createdAt)}</time>
        <b>${t.bmi} ${fmt.number(item.bmi)}</b>
        <span>${fmt.category(item)}</span>
        <span>${fmt.height(item.height)} · ${fmt.weight(item.weight)}</span>
        <button class="link delete" data-delete="${index}" aria-label="${t.remove} · ${fmt.date(item.createdAt)}" title="${t.remove}">${icon('trash')}</button>
      </li>`).join('')}</ol>`;
}
