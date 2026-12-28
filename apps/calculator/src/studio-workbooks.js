import { notebookResults, notebookFunction, fmt } from './math.js';
import { csvField } from './history.js';

export const WORKBOOK_STORAGE_KEY = 'mil1n.math-studio.workbooks.v1';
export const WORKBOOK_LIMITS = Object.freeze({ books: 20, rows: 200, formula: 4096, comment: 800, name: 80, file: 800000 });
const VERSION = 1;
const byteLength = value => new TextEncoder().encode(value).length;
let serial = 0;
const id = () => 'wb-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + (++serial).toString(36));
const blank = () => ({ formula: '', comment: '' });

function assert(condition, message) {
  if (!condition) throw new RangeError(message);
}
function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function text(value, max) { return typeof value === 'string' && value.length <= max; }

export function newWorkbook(name = 'Новый блокнот') {
  return { id: id(), name, rows: [blank()], graph: null };
}
export function emptyWorkbooks() {
  const book = newWorkbook('Мой блокнот');
  return { version: VERSION, activeId: book.id, books: [book] };
}

// Import and local storage both pass the same validator. Copy known fields only;
// no imported prototypes, executable content, or arbitrary DOM are used.
export function validateWorkbooks(source) {
  const data = typeof source === 'string'
    ? (assert(byteLength(source) <= WORKBOOK_LIMITS.file, 'Файл блокнотов слишком большой.'), JSON.parse(source))
    : source;
  assert(object(data) && data.version === VERSION && Array.isArray(data.books),
    'Неизвестный формат блокнотов. Нужен JSON Math Studio версии 1.');
  assert(data.books.length >= 1 && data.books.length <= WORKBOOK_LIMITS.books, 'Допустимо от 1 до 20 блокнотов.');
  const used = new Set();
  const books = data.books.map(book => {
    assert(object(book) && typeof book.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(book.id) && !used.has(book.id), 'Некорректный или повторяющийся ID блокнота.');
    used.add(book.id);
    assert(text(book.name, WORKBOOK_LIMITS.name) && book.name.trim(), 'Укажите название блокнота (до 80 символов).');
    assert(Array.isArray(book.rows) && book.rows.length >= 1 && book.rows.length <= WORKBOOK_LIMITS.rows, 'В блокноте допустимо 1–200 строк.');
    const rows = book.rows.map(row => {
      assert(object(row) && text(row.formula, WORKBOOK_LIMITS.formula) && text(row.comment, WORKBOOK_LIMITS.comment), 'Некорректная формула или комментарий.');
      return { formula: row.formula, comment: row.comment };
    });
    let graph = null;
    if (book.graph !== null && book.graph !== undefined) {
      const g = book.graph;
      assert(object(g) && text(g.expression, WORKBOOK_LIMITS.formula) && g.expression.trim()
        && Number.isFinite(g.start) && Number.isFinite(g.end) && g.end > g.start
        && Math.abs(g.start) <= 1e6 && Math.abs(g.end) <= 1e6, 'Некорректный диапазон графика.');
      graph = { expression: g.expression.trim(), start: g.start, end: g.end };
    }
    return { id: book.id, name: book.name.trim(), rows, graph };
  });
  const result = { version: VERSION, activeId: used.has(data.activeId) ? data.activeId : books[0].id, books };
  assert(byteLength(JSON.stringify(result)) <= WORKBOOK_LIMITS.file, 'Слишком большой объём блокнотов. Сократите данные.');
  return result;
}

export function mergeWorkbooks(existing, incoming) {
  const first = validateWorkbooks(existing), second = validateWorkbooks(incoming);
  assert(first.books.length + second.books.length <= WORKBOOK_LIMITS.books, 'Не хватает мест: максимум 20 блокнотов.');
  // Never overwrite an existing notebook, even when IDs or names collide.
  const used = new Set(first.books.map(book => book.id));
  const copies = second.books.map(book => {
    let next;
    do { next = id(); } while (used.has(next));
    used.add(next);
    return { ...book, id: next };
  });
  return validateWorkbooks({ version: VERSION, activeId: copies[0].id, books: [...first.books, ...copies] });
}

export function loadWorkbooks(storage) {
  try {
    const saved = storage?.getItem(WORKBOOK_STORAGE_KEY);
    if (saved != null) {
      try { return { data: validateWorkbooks(saved), persistent: true }; }
      catch { return { data: emptyWorkbooks(), persistent: false, error: 'Сохранённая копия блокнотов повреждена. Она не будет перезаписана; экспортируйте новые данные вручную.' }; }
    }
    return { data: emptyWorkbooks(), persistent: Boolean(storage) };
  } catch {
    return { data: emptyWorkbooks(), persistent: false, error: 'Хранилище недоступно. Скачайте JSON, чтобы сохранить работу.' };
  }
}

// Only a user-facing, explicit copy operation reads the former calculator notebook.
export function copyLegacyWorkbook(storage, existing) {
  const raw = storage.getItem('calc_notebook');
  const source = raw == null ? null : JSON.parse(raw);
  assert(Array.isArray(source) && source.length > 0 && source.length <= WORKBOOK_LIMITS.rows
    && source.every(value => text(value, WORKBOOK_LIMITS.formula)), 'Старый блокнот пуст или содержит больше 200 строк. Экспортируйте его отдельно.');
  const book = { ...newWorkbook('Копия старого блокнота'), rows: source.map(formula => ({ formula, comment: '' })) };
  return mergeWorkbooks(existing, { version: VERSION, activeId: book.id, books: [book] });
}

const workbookOptions = options => ({ angle: options?.angle, variables: {} });
export function workbookResults(book, options = {}) {
  return notebookResults(book.rows.map(row => row.formula), workbookOptions(options));
}
export function workbookGraph(book, options = {}, count = 101) {
  if (!book.graph) return [];
  const { expression, start, end } = book.graph;
  return notebookFunction(book.rows.map(row => row.formula), expression, start, end, count, workbookOptions(options));
}
export function buildWorkbookCsv(book, options = {}) {
  const results = workbookResults(book, options);
  return ['line,expression,comment,result,error', ...book.rows.map((row, i) => [
    i + 1, row.formula, row.comment, results[i]?.error ? '' : results[i]?.rendered || '', results[i]?.error || ''
  ].map(csvField).join(','))].join('\n');
}

const STYLE = `
.ms-workbooks { display:grid; gap:16px; width:100%; min-width:0; }
.ms-workbooks * { box-sizing:border-box; }
.ms-workbooks h2,.ms-workbooks h3 { margin:0; }
.ms-workbooks p { margin:4px 0; }
.ms-workbooks .wb-toolbar,.ms-workbooks .wb-graph-fields { display:flex; flex-wrap:wrap; gap:8px; align-items:end; }
.ms-workbooks .wb-toolbar label { flex:1 1 190px; }
.ms-workbooks .wb-field { display:grid; gap:4px; font-size:.88rem; color:var(--secondary,#667); }
.ms-workbooks input:not([type=file]),.ms-workbooks select,.ms-workbooks textarea { width:100%; min-width:0; padding:10px 12px; border:1px solid var(--line,#d9dce6); background:var(--panel,#fff); color:var(--ink,#192036); border-radius:10px; font:inherit; }
.ms-workbooks textarea { resize:vertical; min-height:42px; }
.ms-workbooks button { border:1px solid var(--line,#d9dce6); padding:8px 12px; min-height:40px; }
.ms-workbooks .wb-primary { background:var(--accent,#6243dc); color:var(--panel,#fff); }
.ms-workbooks .wb-rows { display:grid; gap:10px; }
.ms-workbooks .wb-row { display:grid; grid-template-columns: minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) auto; gap:10px; align-items:start; border:1px solid var(--line,#d9dce6); border-radius:14px; padding:12px; background:var(--soft,#f4f5fa); }
.ms-workbooks .wb-answer { padding:9px 0; overflow-wrap:anywhere; color:var(--accent,#6243dc); font-weight:700; font-variant-numeric:tabular-nums; min-height:42px; }
.ms-workbooks .wb-answer.error,.ms-workbooks .wb-status.error { color:var(--error,#b23d4c); }
.ms-workbooks .wb-actions { display:flex; gap:4px; flex-wrap:wrap; }
.ms-workbooks .wb-actions button { min-width:38px; padding:6px; }
.ms-workbooks .wb-graph { border:1px solid var(--line,#d9dce6); border-radius:14px; padding:14px; display:grid; gap:10px; }
.ms-workbooks .wb-graph-fields label { flex:1 1 100px; }
.ms-workbooks .wb-graph-fields label:first-child { flex-basis:100%; }
.ms-workbooks .wb-plot { overflow:hidden; min-height:36px; }
.ms-workbooks .wb-plot svg.chart { display:block; width:100%; height:auto; max-height:290px; }
.ms-workbooks .wb-status { color:var(--green,#078169); min-height:1.5em; overflow-wrap:anywhere; }
.ms-workbooks :focus-visible { outline:2px solid var(--accent,#6243dc); outline-offset:2px; }
@media(max-width:720px){.ms-workbooks .wb-row{grid-template-columns:1fr 1fr}.ms-workbooks .wb-row .wb-field:first-child,.ms-workbooks .wb-row .wb-field:nth-child(2){grid-column:1/-1}.ms-workbooks .wb-actions{justify-content:flex-end}}
@media(max-width:380px){.ms-workbooks .wb-row{grid-template-columns:1fr}.ms-workbooks .wb-row>*{grid-column:1/-1}.ms-workbooks .wb-actions{justify-content:flex-start}}
`;

function defaultStorage() { try { return globalThis.localStorage; } catch { return null; } }

export function mountWorkbooks(container, ctx = {}) {
  if (!container) throw new TypeError('Не найден контейнер блокнотов.');
  const doc = container.ownerDocument || document;
  const storage = Object.hasOwn(ctx, 'storage') ? ctx.storage : defaultStorage();
  const loaded = loadWorkbooks(storage);
  let data = loaded.data, persistent = loaded.persistent, graphTimer;
  const options = () => typeof ctx.options === 'function' ? ctx.options() : ctx.options || {};
  const view = (tag, value = '', className = '') => {
    const node = doc.createElement(tag); node.textContent = value; if (className) node.className = className; return node;
  };
  const button = (label, run, primary = false) => {
    const node = view('button', label, primary ? 'wb-primary' : ''); node.type = 'button'; node.addEventListener('click', run); return node;
  };
  const field = (label, node) => {const wrapper = view('label', '', 'wb-field');node.setAttribute('aria-label',label);wrapper.append(view('span', label),node);return wrapper;};
  const input = (value = '', limit = 80) => {
    const node = view('input'); node.type = 'text'; node.value = value; node.maxLength = limit;
    node.autocomplete = 'off'; node.spellcheck = false; return node;
  };
  const active = () => data.books.find(book => book.id === data.activeId) || data.books[0];
  const status = view('p', loaded.error || (persistent ? 'Изменения сохраняются в этом браузере.' : 'Изменения только в памяти. Скачайте JSON.'), 'wb-status');
  status.setAttribute('role','status');
  status.classList.toggle('error', !persistent || Boolean(loaded.error));
  function report(message, error = false) { status.textContent = message; status.classList.toggle('error', error); }
  function persist(message = 'Сохранено в этом браузере.') {
    if (!persistent) {
      report('Изменения только в памяти. Скачайте JSON, чтобы сохранить работу.', true);
      return;
    }
    try { storage.setItem(WORKBOOK_STORAGE_KEY, JSON.stringify(data)); report(message); }
    catch { report('Сохранить не удалось. Данные пока в памяти; скачайте JSON.', true); }
  }
  function change(mutator, message) {
    // All changes are validated before replacing the current in-memory state.
    try {
      const candidate = validateWorkbooks(data);
      mutator(candidate);
      data = validateWorkbooks(candidate);
      persist(message);
      return true;
    } catch (error) { report(error.message || 'Не удалось сохранить изменение.', true); return false; }
  }
  function exportFile(name, content, type) {
    if (typeof ctx.download === 'function') { ctx.download(name,content,type); return; }
    const a=doc.createElement('a'); const url=URL.createObjectURL(new Blob([content],{type}));
    a.href=url; a.download=name; a.click(); setTimeout(() => URL.revokeObjectURL(url),5000);
  }
  function stem(name) {return name.replace(/[^\p{L}\d _-]/gu,'').trim().slice(0,70) || 'math-studio';}
  function confirmAction(question) { return typeof globalThis.confirm === 'function' ? globalThis.confirm(question) : false; }
  const style = view('style',STYLE);
  const title = view('h2','Рабочие тетради');
  const hint = view('p','Создавайте отдельные блокноты. Переменные из строк выше (например a = 150) и ans доступны только внутри выбранного блокнота. Старый блокнот калькулятора не изменяется.','hint');
  const selector = view('select');
  selector.onchange = () => { if (change(copy => { copy.activeId = selector.value; })) render(); };
  const nameInput = input();
  nameInput.addEventListener('change', () => {
    if (change(copy => { copy.books.find(b=>b.id===copy.activeId).name = nameInput.value.trim(); })) renderSelector();
    else nameInput.value = active().name;
  });
  const addBook = button('＋ Тетрадь', () => {
    if (change(copy => { const book=newWorkbook('Блокнот '+(copy.books.length+1)); copy.books.push(book);copy.activeId=book.id; })) render(true);
  }, true);
  const duplicate = button('Копия', () => {
    if (change(copy => {
      const book=copy.books.find(b=>b.id===copy.activeId);
      const next = { ...book, id:id(), name:book.name.slice(0,72)+' · копия', rows:book.rows.map(r=>({...r})), graph:book.graph?{...book.graph}:null };
      copy.books.push(next); copy.activeId=next.id;
    })) render(true);
  });
  const removeBook = button('Удалить', () => {
    if (data.books.length === 1 || !confirmAction('Удалить только тетрадь «'+active().name+'»? Остальные сохранятся.')) return;
    if (change(copy => {
      const at=copy.books.findIndex(b=>b.id===copy.activeId);
      copy.books.splice(at,1);copy.activeId=copy.books[Math.min(at,copy.books.length-1)].id;
    })) render();
  });
  const toolbar = view('div','','wb-toolbar');
  toolbar.append(field('Тетрадь',selector),field('Название',nameInput),addBook,duplicate,removeBook);
  const rowsView = view('div','','wb-rows');
  const addRow = button('＋ Строка', () => appendRow(active().rows.length), true);
  const sample = button('Добавить пример', () => {
    const sampleRows=[{formula:'price = 1500',comment:'Базовая цена'},{formula:'discount = 15% от price',comment:'Скидка'},{formula:'price - discount',comment:'Итого'},{formula:'ans * 3',comment:'Три штуки'}];
    if (change(copy => {
      const rows=copy.books.find(b=>b.id===copy.activeId).rows;
      if(rows.length===1&&!rows[0].formula&&!rows[0].comment)rows.splice(0,1);
      rows.push(...sampleRows);
    })) renderRows();
  });
  const rowbar = view('div','','wb-toolbar');
  rowbar.append(addRow,sample);
  const files = view('div','','wb-toolbar');
  const importer = view('input'); importer.type='file';importer.accept='.json,application/json'; importer.hidden=true;
  const importButton = button('Импорт JSON (добавить)',()=>importer.click());
  importer.addEventListener('change', async () => {
    const file=importer.files?.[0]; if(!file)return;
    try {
      assert(file.size<=WORKBOOK_LIMITS.file,'Файл блокнотов слишком большой.');
      const incoming=validateWorkbooks(await file.text());
      data=mergeWorkbooks(data,incoming);persist('Тетради из файла добавлены. Старые тетради сохранены.');render();
    } catch(error) {report(error.message || 'Не удалось прочитать файл.',true);}
    finally {importer.value='';}
  });
  files.append(button('Экспорт всех JSON',()=>exportFile('mil1n-math-studio-workbooks.json',JSON.stringify(data),'application/json;charset=utf-8')),
    button('CSV этой тетради',()=>exportFile(stem(active().name)+'.csv',buildWorkbookCsv(active(),options()),'text/csv;charset=utf-8')),importButton,importer,
    button('Копировать старый блокнот',()=>{
      try { assert(storage,'Хранилище недоступно.');data=copyLegacyWorkbook(storage,data);persist('Создана отдельная копия старого блокнота.');render(); }
      catch (error) {report(error.message || 'Не удалось скопировать блокнот.',true);}
    }));
  const graphBox = view('section','','wb-graph');
  graphBox.append(view('h3','График этой тетради'),view('p','Функция использует значения строк сверху. Оставьте поле пустым, чтобы убрать график.','hint'));
  const graphForm = view('form','','wb-graph-fields'); graphForm.noValidate=false;
  const expression = input('',WORKBOOK_LIMITS.formula); expression.placeholder='price * x';
  const low = view('input'), high=view('input');
  for(const node of [low,high]) {node.type='number';node.step='any';node.min='-1000000';node.max='1000000';node.required=true;}
  graphForm.append(field('Функция от x',expression),field('От x',low),field('До x',high));
  const graphSave=view('button','Сохранить и построить','wb-primary');graphSave.type='submit';graphForm.append(graphSave);
  const graphClear=button('Убрать график',()=>{
    if(change(copy=>{copy.books.find(b=>b.id===copy.activeId).graph=null;}))renderGraph();
  });graphForm.append(graphClear);
  const plot=view('div','','wb-plot'); const graphStatus=view('p','','hint');graphStatus.setAttribute('role','status');
  graphBox.append(graphForm,plot,graphStatus);
  graphForm.addEventListener('submit', event => {
    event.preventDefault();
    const raw=expression.value.trim();
    const next=raw ? {expression:raw,start:low.valueAsNumber,end:high.valueAsNumber} : null;
    if(next){
      try { workbookGraph({...active(),graph:next},options(),21);}
      catch(error){graphStatus.textContent=error.message;return;}
    }
    if(change(copy=>{copy.books.find(b=>b.id===copy.activeId).graph=next;}))renderGraph();
  });
  container.classList.add('ms-workbooks');container.replaceChildren(style,title,hint,toolbar,rowsView,rowbar,files,graphBox,status);

  function renderSelector() {
    selector.replaceChildren(...data.books.map(book=>{
      const option=view('option',book.name);option.value=book.id;return option;
    }));
    selector.value=active().id;nameInput.value=active().name;
    removeBook.disabled=data.books.length<=1;
    addBook.disabled=duplicate.disabled=data.books.length>=WORKBOOK_LIMITS.books;
  }
  function appendRow(at) {
    if(change(copy=>{copy.books.find(b=>b.id===copy.activeId).rows.splice(at,0,blank());})){
      renderRows();rowsView.children[at]?.querySelector('input')?.focus();
    }
  }
  function rowUpdate(index, key, value, node) {
    if(change(copy => {copy.books.find(b=>b.id===copy.activeId).rows[index][key]=value;})) {
      if(key==='formula') { refreshRows(); scheduleGraph(); }
    } else node.value=active().rows[index][key];
  }
  function moveRow(index, delta) {
    if(change(copy=>{
      const rows=copy.books.find(b=>b.id===copy.activeId).rows;const next=index+delta;
      if(next<0||next>=rows.length)return;
      [rows[index],rows[next]]=[rows[next],rows[index]];
    })){renderRows();rowsView.children[index+delta]?.querySelector('input')?.focus();}
  }
  function renderRows() {
    const book=active();
    rowsView.replaceChildren(...book.rows.map((row,index)=>{
      const wrap=view('div','','wb-row');
      const formula=input(row.formula,WORKBOOK_LIMITS.formula);formula.placeholder=index===0?'a = 150':'a * 2';
      formula.addEventListener('input',()=>rowUpdate(index,'formula',formula.value,formula));
      formula.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();appendRow(index+1);}});
      const comment=view('textarea');comment.rows=1;comment.maxLength=WORKBOOK_LIMITS.comment;comment.value=row.comment;comment.placeholder='Заметка к строке';
      comment.addEventListener('input',()=>rowUpdate(index,'comment',comment.value,comment));
      const answer=view('output','','wb-answer');answer.setAttribute('aria-live','polite');
      const answers=field('Результат',answer);
      const actions=view('div','','wb-actions');
      const up=button('↑',()=>moveRow(index,-1));up.title='Поднять строку '+(index+1);up.setAttribute('aria-label',up.title);up.disabled=index===0;
      const down=button('↓',()=>moveRow(index,1));down.title='Опустить строку '+(index+1);down.setAttribute('aria-label',down.title);down.disabled=index===book.rows.length-1;
      const remove=button('×',()=>{
        if(change(copy=>{
          const rows=copy.books.find(b=>b.id===copy.activeId).rows;rows.splice(index,1);if(!rows.length)rows.push(blank());
        }))renderRows();
      });remove.title='Удалить строку '+(index+1);remove.setAttribute('aria-label',remove.title);
      actions.append(up,down,remove);
      wrap.append(field('Формула '+(index+1),formula),field('Комментарий',comment),answers,actions);
      return wrap;
    }));
    addRow.disabled=book.rows.length>=WORKBOOK_LIMITS.rows;
    sample.disabled=book.rows.length>WORKBOOK_LIMITS.rows-4;
    refreshRows();scheduleGraph();
  }
  function refreshRows() {
    const results=workbookResults(active(),options());
    Array.from(rowsView.children).forEach((wrap,index)=>{
      const out=wrap.querySelector('output');const row=results[index];
      out.textContent=row?.error || row?.rendered || '';
      out.title=row?.explanation || '';
      out.classList.toggle('error',Boolean(row?.error));
    });
  }
  function scheduleGraph(){clearTimeout(graphTimer);graphTimer=setTimeout(drawGraph,180);}
  function renderGraph(){
    const graph=active().graph;
    expression.value=graph?.expression || '';
    low.value=String(graph?.start ?? -5);high.value=String(graph?.end ?? 5);
    drawGraph();
  }
  function drawGraph() {
    clearTimeout(graphTimer);
    plot.replaceChildren();graphStatus.textContent='';
    if(!active().graph){graphStatus.textContent='График ещё не задан.';return;}
    try {
      const samples=workbookGraph(active(),options());
      const valid=samples.filter(p=>Number.isFinite(p.y));
      if(!valid.length){graphStatus.textContent='В выбранном диапазоне нет конечных значений.';return;}
      const maxAbs=Math.max(...valid.map(p=>Math.abs(p.y))) || 1;
      const normalized=valid.map(p=>p.y/maxAbs);const min=Math.min(...normalized),max=Math.max(...normalized);
      const W=640,H=230,P=24;
      const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('class','chart');svg.setAttribute('viewBox','0 0 '+W+' '+H);
      svg.setAttribute('role','img');svg.setAttribute('aria-label','График функции '+active().graph.expression);
      const add=(tag,attrs)=>{const n=doc.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n;};
      for(let i=0;i<5;i++){
        const y=P+(H-2*P)*i/4;add('line',{x1:P,x2:W-P,y1:y,y2:y,stroke:'var(--line,#d9dce6)','stroke-width':1});
        const x=P+(W-2*P)*i/4;add('line',{x1:x,x2:x,y1:P,y2:H-P,stroke:'var(--line,#d9dce6)','stroke-width':1});
      }
      let path='',drawing=false, previous;
      const project=y=>max===min?H/2:H-P-(H-2*P)*(y/maxAbs-min)/(max-min);
      samples.forEach((point,index)=>{
        if(!Number.isFinite(point.y)){drawing=false;previous=undefined;return;}
        const x=P+(W-2*P)*index/(samples.length-1),y=project(point.y);
        if(!Number.isFinite(y)){drawing=false;previous=undefined;return;}
        // Very large adjacent jumps often signal a discontinuity between samples.
        if(previous!==undefined && Math.abs(y-previous)>(H-2*P)*0.8)drawing=false;
        path+=(drawing?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)+' ';
        drawing=true;previous=y;
      });
      add('path',{d:path,stroke:'var(--accent,#6243dc)','stroke-width':2.5,fill:'none','stroke-linejoin':'round'});
      plot.append(svg);
      const yMin=Math.min(...valid.map(p=>p.y)),yMax=Math.max(...valid.map(p=>p.y));
      graphStatus.textContent='x: '+fmt(samples[0].x)+' … '+fmt(samples.at(-1).x)+' · y: '+fmt(yMin)+' … '+fmt(yMax)+' · '+valid.length+'/'+samples.length+' точек';
    } catch(error){graphStatus.textContent=error.message || 'Не удалось построить график.';}
  }
  function render(focus=false){renderSelector();renderRows();renderGraph();if(focus)nameInput.focus();}
  render();
  return function refresh(){refreshRows();drawGraph();};
}
