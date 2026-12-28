import { $, el, action, download, toast } from './dom.js';
import { read, save, buildNotebookCsv, parseNotebookText } from './history.js';
import { notebookResults, state, notebookFunction, fmt } from './math.js';
import { finance } from './finance.js';

export function setupNotebook(options) {
  const lines = read('notebook', ['']);
  if (!lines.length) lines.push('');

  function refresh() {
    const results = notebookResults(lines, options());
    $('lines').querySelectorAll('output').forEach((out, index) => {
      const row = results[index];
      out.classList.toggle('error', Boolean(row?.error));
      out.textContent = row?.error || row?.rendered || '';
      out.title = row?.explanation || '';
    });
  }
  function update(focus) {
    save('notebook', lines);
    render();
    $('lines').children[focus].querySelector('input').focus();
  }
  function render() {
    $('lines').replaceChildren(...lines.map((line, index) => {
      const row = el('div', '', 'line');
      const input = el('input');
      input.value = line;
      input.placeholder = index === 0 ? 'a = 150' : 'a * 2';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.maxLength = 4096;
      input.setAttribute('aria-label', 'Строка ' + (index + 1));
      input.oninput = () => {
        lines[index] = input.value;
        save('notebook', lines);
        refresh();
      };
      input.onkeydown = event => {
        if (event.key === 'Enter') {
          lines.splice(index + 1, 0, '');
          update(index + 1);
        }
      };
      const remove = action('Удалить строку ' + (index + 1), 'close', () => {
        lines.splice(index, 1);
        if (!lines.length) lines.push('');
        update(Math.min(index, lines.length - 1));
      });
      row.append(el('span', String(index + 1).padStart(2, '0')), input, el('output'), remove);
      return row;
    }));
    refresh();
  }
  $('newLine').onclick = () => {
    lines.push('');
    update(lines.length - 1);
  };
  $('loadExample').onclick = () => {
    if (!lines.at(-1)) lines.pop();
    lines.push('price = 1500', 'discount = 15% от price', 'price - discount', 'ans * 3');
    update(lines.length - 4);
  };
  $('notebookCsv').onclick = () => download('calculator-notebook.csv', buildNotebookCsv(lines, notebookResults(lines, options())), 'text/csv;charset=utf-8');
  $('notebookText').onclick = () => download('calculator-notebook.txt', lines.join('\n'), 'text/plain;charset=utf-8');
  $('notebookImport').onclick = () => $('notebookFile').click();
  $('notebookFile').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 800000) throw new RangeError('Файл слишком большой.');
      const incoming = parseNotebookText(await file.text());
      if (lines.some(Boolean) && !confirm('Заменить текущий блокнот? Скачайте резервную копию перед заменой.')) return;
      lines.splice(0, lines.length, ...incoming);
      update(0);
      toast('Блокнот загружен');
    } catch (error) { toast(error.message); }
    finally { event.target.value = ''; }
  };
  $('notebookFunction').onsubmit = event => {
    event.preventDefault();
    const out = $('functionRows'); out.replaceChildren();
    try {
      const samples = notebookFunction(lines, $('notebookFormula').value, $('notebookStart').valueAsNumber, $('notebookEnd').valueAsNumber, $('notebookCount').valueAsNumber, options());
      const valid = samples.filter(p=>Number.isFinite(p.y));
      const plot = $('notebookPlot'); plot.replaceChildren();
      if (valid.length) {
        const lo = Math.min(...valid.map(p=>p.y)), hi = Math.max(...valid.map(p=>p.y));
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 360 160'); svg.setAttribute('role','img'); svg.setAttribute('aria-label','График таблицы функции');
        let d='', drawing=false;
        for (const [i,p] of samples.entries()) {
          if (!Number.isFinite(p.y)) {drawing=false;continue;}
          const y = hi===lo?80:150-140*(p.y-lo)/(hi-lo);
          if (!Number.isFinite(y)) {drawing=false;continue;}
          d += (drawing?'L':'M') + (10+340*i/(samples.length-1)) + ' ' + y + ' ';
          drawing=true;
        }
        const path = document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);path.setAttribute('stroke','var(--accent)');path.setAttribute('stroke-width','2.5');path.setAttribute('fill','none');svg.append(path);plot.append(svg);
      }
      out.append(...samples.map(({x,y})=>{const row=el('tr');row.append(el('td',fmt(x)),el('td',Number.isFinite(y)?fmt(y):'—'));return row}));
    } catch (error) { $('notebookPlot').replaceChildren(); out.append(el('tr',error.message,'error')); }
  };
  render();
  return refresh;
}

export function setupFinance(initial) {
  const modes = {
    loan: ['Аннуитетный кредит', 'Сумма кредита'],
    deposit: ['Вклад с ежемесячной капитализацией', 'Сумма вклада'],
    vat: ['Цена с НДС', 'Цена без НДС']
  };
  const form = $('finForm'), result = $('finResult');
  let kind;
  function select(key) {
    kind = key;
    form.reset();
    result.replaceChildren();
    $('finModes').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === key));
    [$('finTitle').textContent, $('amountLabel').textContent] = modes[key];
    $('rateLabel').textContent = key === 'vat' ? 'НДС, %' : 'Ставка, % годовых';
    $('termLabel').hidden = $('months').disabled = key === 'vat';
    if (key === 'vat') $('rate').value = '20';
  }
  $('finModes').onclick = e => { if (e.target.dataset.kind) select(e.target.dataset.kind); };
  form.oninput = () => result.replaceChildren();
  form.onsubmit = e => {
    e.preventDefault();
    try {
      const rows = finance(kind, $('amount').valueAsNumber, $('rate').valueAsNumber,
        kind === 'vat' ? 1 : $('months').valueAsNumber);
      const format = new Intl.NumberFormat(state.locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
      result.replaceChildren(...Object.entries(rows).map(([label, amount]) => el('p', label + ': ' + format.format(amount))));
    } catch (error) {
      result.replaceChildren(el('p', error.message, 'error'));
    }
  };
  select(initial);
}
