import { sounds, scenarioPlan, parseScenario, parseStepList, examples } from './scenarios.js';
import { formatTime } from './time.js';
import { t, english, title, dialog, button, esc, icon, options, $, $$ } from './ui.js';

export function library(state) {
  const active = state.timers.scenario;
  const cards = (list, source) =>
    list
      .map((item, i) => {
        const total = scenarioPlan(item).reduce((n, step) => n + step.seconds, 0);
        return `<article class="panel report routine" data-source="${source}" data-index="${i}">
      <div class="row"><h2>${icon(source === 'examples' && !i ? 'book' : 'scenarios')}${esc(item.name)}</h2>
      ${button('share', 'share', title('share'))}</div>
      <div class="timeline">${item.steps
        .map((step, j) => {
          const times = j >= item.from - 1 && j < item.to ? item.repeats : 1;
          return `<span style="background:${step.color};flex:${step.seconds * times}"></span>`;
        })
        .join('')}</div>
      <div class="routine-steps">${item.steps
        .map(
          (step, j) =>
            `<div class="list-row"><i style="background:${step.color}"></i><span>${esc(step.name)}</span>
        ${item.repeats > 1 && j >= item.from - 1 && j < item.to ? `<small>×${item.repeats}</small>` : ''}${formatTime(step.seconds)}</div>`
        )
        .join('')}</div>
      <div class="routine-actions">${button('run', 'play', title('start'), 'primary', '', true)}
        <b>${formatTime(total)}</b>
        ${button('edit-routine', 'edit', title('edit'))}
        ${source === 'saved' ? button('delete-routine', 'trash', title('delete')) : ''}</div>
    </article>`;
      })
      .join('');
  return `<div class="row page-heading"><h1>${title('scenarios')}</h1>
    ${button('create', 'plus', t('Создать сценарий', 'New routine'), 'primary', '', true)}</div>
    ${active ? `<button class="chip" data-action="runner">${icon('timer')}${esc(active.config.name)} · ${title(active.status)}</button>` : ''}
    ${
      state.scenarios.length
        ? `<h3 class="section-title">${t('Мои сценарии', 'My routines')}</h3>
      <div class="cards">${cards(state.scenarios, 'saved')}</div>`
        : ''
    }
    <h3 class="section-title">${t('Готовые сценарии', 'Templates')}</h3>
    <div class="cards">${cards(examples(english), 'examples')}</div>`;
}

function row(step) {
  return `<div class="step">
    <input type="color" aria-label="${t('Цвет', 'Color')}" value="${step.color}" name="color">
    <input maxlength="60" required name="step" aria-label="${title('name')}" placeholder="${title('name')}" value="${esc(step.name)}">
    <label><input type="number" min="0" max="1440" name="min" required value="${Math.floor(step.seconds / 60)}">${title('min')}</label>
    <label><input type="number" min="0" max="59" name="sec" required value="${step.seconds % 60}">${t('с', 's')}</label>
    <select name="sound" aria-label="${title('sound')}">${options(sounds, step.sound)}</select>
    <div class="row">${button('step-up', 'up', t('Выше', 'Move up'))}${button('step-down', 'down', t('Ниже', 'Move down'))}
      ${button('remove-step', 'close', title('delete'))}</div>
  </div>`;
}

export function editor(item, index = -1) {
  const example = { name: '', seconds: 60, color: '#65ebc6', sound: 'soft' };
  const draft = item || { name: '', steps: [example], from: 1, to: 1, repeats: 1 };
  dialog(
    t('Конструктор сценариев', 'Routine builder'),
    `
    <input type="hidden" name="index" value="${index}">
    <label>${title('name')}<input name="name" maxlength="60" value="${esc(draft.name)}" required autofocus></label>
    <details><summary>${t('Быстрый ввод последовательности','Quick sequence input')}</summary>
      <label>${t('Этап — ММ:СС (один на строку)', 'Step — MM:SS (one per line)')}
      <textarea id="sequenceText" rows="4" maxlength="2600" placeholder="Focus — 25:00&#10;Break — 05:00"></textarea></label>
      ${button('import-steps','plus',t('Заменить этапы из списка','Replace steps from list'),'chip','',true)}
    </details>
    <div id="steps">${draft.steps.map(row).join('')}</div>
    ${button('add-step', 'plus', t('Добавить этап', 'Add step'), 'chip', '', true)}
    <p>${t('Повторить блок этапов', 'Repeat a block of steps')}</p><div class="fields">
    ${['from', 'to', 'repeats'].map((k) => `<label>${title(k)}<input type="number" required name="${k}" min="1" max="${k === 'repeats' ? 50 : draft.steps.length}" value="${draft[k]}"></label>`).join('')}</div>
    <div class="error" role="alert"></div>`,
    'routine',
    title('save'),
    'builder'
  );
}

export function changeSteps(action, target) {
  const step = target.closest('.step');
  const steps = $('#steps');
  if (action === 'import-steps') {
    try {
      const parsed = parseStepList($('#sequenceText').value);
      if (!confirm(t('Заменить этапы в редакторе?', 'Replace steps in the editor?'))) return;
      steps.innerHTML = parsed.map(row).join('');
      $('[name=from]').value=1;
      $('[name=to]').value=parsed.length;
      $('#steps').closest('form').querySelector('.error').textContent='';
    } catch { $('#steps').closest('form').querySelector('.error').textContent=t('Проверьте строки: название — ММ:СС или ЧЧ:ММ:СС.','Check lines: name — MM:SS or HH:MM:SS.');return; }
  }
  if (action === 'add-step' && steps.children.length < 30) {
    steps.insertAdjacentHTML('beforeend', row({ name: '', seconds: 60, color: '#77b6ff', sound: 'soft' }));
  }
  if (action === 'remove-step' && steps.children.length > 1) step.remove();
  if (action === 'step-up' && step.previousElementSibling) step.previousElementSibling.before(step);
  if (action === 'step-down' && step.nextElementSibling) step.nextElementSibling.after(step);
  for (const input of $$('[name=from],[name=to]')) {
    if (+input.value > steps.children.length || (input.name === 'to' && input.value === input.max))
      input.value = steps.children.length;
    input.max = steps.children.length;
  }
}

export function readRoutine(form) {
  const steps = $$('.step').map((el) => {
    const value = (name) => el.querySelector(`[name="${name}"]`).value;
    return {
      name: value('step'),
      color: value('color'),
      sound: value('sound'),
      seconds: 60 * value('min') + Number(value('sec'))
    };
  });
  return parseScenario({ name: form.name, from: +form.from, to: +form.to, repeats: +form.repeats, steps });
}
