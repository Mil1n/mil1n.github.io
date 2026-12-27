import { $, el, action, icon, download, toast } from './dom.js';
import { read, save, addHistory, toggleFavorite, buildHistoryCsv, buildHistoryJson } from './history.js';
import { defaults, parameters, fillTemplate, serializeTemplates, importTemplatesData } from './templates.js';
import { calculate, fmt } from './math.js';
import { isVariable } from './parser.js';

function item(title, detail, onClick) {
  const button = el('button', '', 'item');
  const label = el('span');
  label.append(el('strong', title));
  if (detail) label.append(el('small', detail));
  button.append(label);
  button.onclick = onClick;
  return button;
}

function entry(...children) {
  const row = el('div', '', 'entry');
  row.append(...children);
  return row;
}

const sample = { процент: '15', число: '320', км: '10', метры: '500', цена: '1200', скидка: '15' };
const titles = {
  history: 'История и избранное', templates: 'Шаблоны', settings: 'Настройки',
  variables: 'Переменные', help: 'Ввод и горячие клавиши', export: 'Действия с расчётом'
};

export function panel(id, title = titles[id]) {
  const drawer = $('drawer');
  $('panelTitle').textContent = title;
  $('panelError').textContent = '';
  drawer.querySelectorAll('section').forEach(section => { section.hidden = section.id !== id + 'Panel'; });
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
  drawer.querySelector('section:not([hidden]) input:not([hidden])')?.focus();
}

export function setupLibrary({ load, insert, options, changed }) {
  const drawer = $('drawer');
  const variables = options().variables;
  const history = read('history', []);
  const favorites = read('favorites', []);
  let templates = read('templates', defaults);
  let starred = false;

  function favoriteState() {
    const raw = $('expr').value.trim();
    $('favoriteBtn').setAttribute('aria-pressed', favorites.includes(raw));
    $('favoriteBtn').title = favorites.includes(raw) ? 'Убрать из избранного' : 'В избранное';
  }
  function toggle(expr) {
    toggleFavorite(favorites, expr);
    save('favorites', favorites);
    favoriteState();
    renderHistory();
  }
  function renderHistory() {
    $('recentTab').setAttribute('aria-pressed', !starred);
    $('favoritesTab').setAttribute('aria-pressed', starred);
    $('historyTools').hidden = starred;
    const search = $('historySearch').value.toLowerCase();
    const rows = [];
    const items = starred ? favorites.map(expr => ({ expr })) : history;
    items.forEach(({ expr, result }, index) => {
      if (!(expr + ' ' + (result || '')).toLowerCase().includes(search)) return;
      const star = action(favorites.includes(expr) ? 'Убрать из избранного' : 'В избранное', 'star', () => toggle(expr));
      star.classList.toggle('marked', favorites.includes(expr));
      const row = entry(item(expr, result, () => load(expr, false)), star);
      if (!starred) row.append(action('Удалить запись', 'trash', () => {
        history.splice(index, 1);
        save('history', history);
        renderHistory();
      }));
      rows.push(row);
    });
    const empty = search ? 'Ничего не найдено.' : starred ? 'Нажмите звезду рядом с результатом.' : 'Здесь появятся расчёты после нажатия =.';
    $('history').replaceChildren(...(rows.length ? rows : [el('p', empty, 'hint')]));
  }
  $('favoriteBtn').onclick = () => {
    const expr = $('expr').value.trim();
    if (!expr) {
      showFavorites(true);
      panel('history');
      return;
    }
    toggle(expr);
    toast(favorites.includes(expr) ? 'Добавлено в избранное' : 'Удалено из избранного');
  };
  function showFavorites(value) {
    starred = value;
    $('historySearch').value = '';
    renderHistory();
  }
  $('recentTab').onclick = () => showFavorites(false);
  $('favoritesTab').onclick = () => showFavorites(true);
  $('historySearch').oninput = renderHistory;
  $('clearHistoryBtn').onclick = () => {
    if (!history.length || !confirm('Удалить историю? Избранное сохранится.')) return;
    history.length = 0;
    save('history', history);
    renderHistory();
  };
  $('exportBtn').onclick = () => download('calculator-history.csv', buildHistoryCsv(history), 'text/csv');
  $('exportJsonBtn').onclick = () => download('calculator-history.json', buildHistoryJson(history), 'application/json');

  function renderVariables() {
    const rows = Object.entries(variables).map(([name, value]) => entry(
      item(name, fmt(value), () => { drawer.close(); insert(name); }),
      action('Удалить ' + name, 'trash', () => { delete variables[name]; updateVariables(); })
    ));
    $('variables').replaceChildren(...rows);
    $('varCount').textContent = rows.length || '';
  }
  function updateVariables(fromCalculator = false) {
    save('variables', variables);
    renderVariables();
    changed(fromCalculator);
  }
  $('variableForm').onsubmit = event => {
    event.preventDefault();
    try {
      const name = $('varName').value.trim().toLowerCase();
      if (!isVariable(name)) throw new Error('Выберите свободное имя, например a или price.');
      const row = calculate(name + '=' + $('varValue').value, options());
      variables[name] = row.result;
      $('panelError').textContent = '';
      $('variableForm').reset();
      updateVariables();
    } catch (error) { $('panelError').textContent = error.message; }
  };

  function useTemplate(template) {
    const keys = parameters(template.expr);
    if (!keys.length) return load(template.expr, true);
    $('templateFormula').textContent = template.expr;
    const fields = keys.map(key => {
      const label = el('label', key);
      const input = el('input');
      input.inputMode = 'decimal';
      if (Object.hasOwn(sample, key)) input.placeholder = sample[key];
      input.required = true;
      label.append(input);
      return label;
    });
    $('params').replaceChildren(...fields);
    panel('fill', template.name);
    $('fillForm').onsubmit = event => {
      event.preventDefault();
      try {
        const values = Object.fromEntries(keys.map((key, i) => [key, fields[i].firstElementChild.value]));
        const expr = fillTemplate(template.expr, values);
        calculate(expr, options());
        load(expr, true);
      } catch (error) { $('panelError').textContent = error.message; }
    };
  }
  function edit(index) {
    const current = templates[index];
    $('templateName').value = current?.name ?? '';
    $('templateExpr').value = current?.expr ?? $('expr').value.trim();
    $('templateCategory').value = current?.category ?? 'Мои';
    panel('edit', current ? 'Изменить шаблон' : 'Новый шаблон');
    $('templateForm').onsubmit = event => {
      event.preventDefault();
      const name = $('templateName').value.trim(), expr = $('templateExpr').value.trim();
      if (!name || !expr) return;
      try {
        parameters(expr);
        const template = { name, expr, category: $('templateCategory').value || 'Мои' };
        if (current) templates[index] = template;
        else templates.unshift(template);
        saveTemplates();
        panel('templates');
      } catch (error) { $('panelError').textContent = error.message; }
    };
  }
  function renderTemplates() {
    const tiles = templates.slice(0, 3).map(t => {
      const short = t.expr.replace(/\{([^}]+)\}/g, (field, key) =>
        Object.hasOwn(sample, key) ? sample[key] : field
      ).replaceAll('^2', '²').replaceAll('*', '×').replace(' to ', ' → ');
      const button = item(t.name, short, () => useTemplate(t));
      const tile = el('span', '', 'tile');
      if (t.category === 'Учёба') {
        tile.classList.add('study');
        tile.textContent = 'x²';
      } else if (t.category === 'Единицы') {
        tile.classList.add('units');
        tile.append(icon('exchange'));
      } else {
        tile.append(icon(t.category === 'Финансы' ? 'percent' : 'grid'));
      }
      button.prepend(tile);
      button.append(icon('chevron'));
      return entry(button);
    });
    $('quickTemplates').replaceChildren(...(tiles.length ? tiles : [item('Создать шаблон', '', () => edit())]));
    $('templates').replaceChildren(...templates.map((t, index) => entry(
      item(t.name, t.category + ' · ' + t.expr, () => useTemplate(t)),
      action('Изменить ' + t.name, 'edit', () => edit(index)),
      action('Удалить ' + t.name, 'trash', () => { templates.splice(index, 1); saveTemplates(); })
    )));
  }
  function saveTemplates() {
    save('templates', templates);
    renderTemplates();
  }

  $('newTemplate').onclick = $('saveTemplateBtn').onclick = () => edit();
  $('exportTemplatesBtn').onclick = () => download('calculator-templates.json', serializeTemplates(templates), 'application/json');
  $('importTemplatesBtn').onclick = () => $('importTemplatesFile').click();
  $('importTemplatesFile').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const incoming = importTemplatesData(await file.text());
      if (!confirm('Заменить текущие шаблоны? В файле: ' + incoming.length)) return;
      templates = incoming;
      saveTemplates();
      $('panelError').textContent = '';
    } catch (error) { $('panelError').textContent = error.message; }
    finally { event.target.value = ''; }
  };

  for (const button of document.querySelectorAll('[data-panel]')) {
    button.onclick = () => {
      if (button.dataset.panel === 'history') showFavorites(false);
      panel(button.dataset.panel);
    };
  }
  $('close').onclick = () => drawer.close();
  drawer.onclick = event => {
    if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) drawer.close();
  };
  for (const expr of ['15% от 320 + √144', '10 km + 500 m to km', 'x³ = 8', '2x + 3 = 7', 'comb(10; 3)', 'a = 150']) {
    $('examples').append(item(expr, '', () => load(expr, true)));
  }
  renderTemplates();
  renderHistory();
  renderVariables();
  return {
    favoriteState,
    record(expr, row) {
      if (row.assignment) {
        variables[row.assignment] = row.result;
        updateVariables(true);
      }
      addHistory(history, expr, row.rendered);
      save('history', history);
      renderHistory();
    }
  };
}
