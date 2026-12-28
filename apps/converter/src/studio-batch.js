import { unitDefinitions, convertUnitValue } from './units.js';
import { t } from './i18n.js';

export const BATCH_LIMITS = Object.freeze({bytes: 100_000, rows: 500, columns: 30});
export const numericCategories = Object.keys(unitDefinitions).filter(key => !['color','radix','timezone'].includes(key));
const locales = ['ru','en','uk'];
const phrases = {
  title:['Пакетная конвертация','Batch conversion','Пакетне перетворення'],
  help:['Вставьте числа по одному в строке или таблицу CSV/TSV. Выберите столбец и единицы. Неоднозначные запятые: для CSV с запятой укажите разделитель вручную. До 500 строк и 100 КБ.','Paste one number per line or a CSV/TSV table. Select a column and units. For comma-separated CSV, choose the separator explicitly. Up to 500 rows and 100 KB.','Вставте числа по одному в рядку або таблицю CSV/TSV. Оберіть стовпець та одиниці. Для CSV із комами оберіть роздільник вручну. До 500 рядків і 100 КБ.'],
  data:['Исходные данные','Input data','Вихідні дані'],
  file:['Загрузить CSV / TSV / TXT','Load CSV / TSV / TXT','Завантажити CSV / TSV / TXT'],
  replace:['Заменить текущий текст содержимым файла?','Replace the current text with the file contents?','Замінити поточний текст вмістом файлу?'],
  delimiter:['Разделитель','Delimiter','Роздільник'],
  auto:['Авто (табуляция или точка с запятой)','Auto (tab or semicolon)','Авто (табуляція або крапка з комою)'],
  line:['Одно число на строку','One number per line','Одне число на рядок'],
  semicolon:['Точка с запятой ;','Semicolon ;','Крапка з комою ;'],
  comma:['Запятая , (десятичные запятые в кавычках)','Comma , (quote decimal commas)','Кома , (десяткові коми в лапках)'],
  tab:['Табуляция (TSV)','Tab (TSV)','Табуляція (TSV)'],
  header:['Первая строка — заголовок','First row is a header','Перший рядок — заголовок'],
  column:['Номер числового столбца','Numeric column number','Номер числового стовпця'],
  category:['Категория','Category','Категорія'],
  from:['Из','From','З'],
  to:['В','To','В'],
  preview:['Рассчитать таблицу','Calculate table','Обчислити таблицю'],
  export:['Скачать CSV','Download CSV','Завантажити CSV'],
  row:['Строка','Row','Рядок'],
  input:['Исходное значение','Original value','Вихідне значення'],
  result:['Результат','Result','Результат'],
  error:['Ошибка','Error','Помилка'],
  ok:['Готово','Valid','Готово'],
  failed:['Ошибок','Errors','Помилок'],
  tooLarge:['Файл или текст превышает 100 КБ.','File or text exceeds 100 KB.','Файл або текст перевищує 100 КБ.'],
  tooMany:['Не более 500 строк и 30 столбцов, плюс заголовок.','Maximum 500 rows and 30 columns, plus header.','Не більше 500 рядків та 30 стовпців, плюс заголовок.'],
  invalidCSV:['Неверные кавычки CSV. Проверьте разделитель и экранирование.','Invalid CSV quotes. Check delimiter and escaping.','Неправильні лапки CSV. Перевірте роздільник та екранування.'],
  empty:['Добавьте хотя бы одну строку данных.','Add at least one data row.','Додайте хоча б один рядок даних.'],
  missing:['Столбец отсутствует в строке','Column missing from row','Стовпець відсутній у рядку'],
  invalidColumn:['Укажите столбец от 1 до 30','Enter a column from 1 to 30','Вкажіть стовпець від 1 до 30'],
  badNumber:['Требуется число без единиц, например 12,5 или 1.2e3.','Enter a number without units, e.g. 12.5 or 1.2e3.','Потрібне число без одиниць, наприклад 12,5 або 1.2e3.'],
  unsupported:['Выберите числовую категорию и единицы.','Choose a numeric category and units.','Оберіть числову категорію та одиниці.'],
  readError:['Не удалось прочитать файл как UTF-8.','Could not read the file as UTF-8.','Не вдалося прочитати файл як UTF-8.'],
  exportNotice:['CSV сохраняет исходные столбцы и добавляет результат и ошибку. Потенциальные формулы экранируются. Данные не отправляются в сеть.','CSV preserves source columns and adds result and error. Potential formulas are escaped. No data leaves this tool.','CSV зберігає вихідні стовпці та додає результат і помилку. Потенційні формули екрануються. Дані не передаються в мережу.'],
  unnamed:['Столбец','Column','Стовпець']
};
function label(lang,key){return phrases[key]?.[Math.max(0,locales.indexOf(lang))]||t(lang,key);}
const error = key => {throw new RangeError(key);};
function checkSize(raw){if(typeof raw !== 'string'||new TextEncoder().encode(raw).length>BATCH_LIMITS.bytes)error('tooLarge');}

// Auto deliberately does not infer a comma CSV: 1,25 could be a decimal
// value or two columns. Semicolon and tab detection ignores quoted fields.
function detectDelimiter(raw){
  let quoted=false, tabs=0, semicolons=0;
  for(let i=0;i<raw.length;i++){
    const c=raw[i];
    if(c==='"'){if(quoted&&raw[i+1]==='"'){i++;continue;}quoted=!quoted;}
    else if(!quoted){if(c==='\t')tabs++;if(c===';')semicolons++;}
  }
  return tabs?'\t':semicolons?';':null;
}

export function parseBatch(raw,{separator='auto',header=false}={}){
  checkSize(raw);
  raw=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  if(!['auto','line','semicolon','comma','tab'].includes(separator))error('invalidCSV');
  const delimiter=separator==='auto'?detectDelimiter(raw):{line:null,semicolon:';',comma:',',tab:'\t'}[separator];
  const rows=[];
  let row=[],field='',quoted=false,afterQuote=false;
  function endField(){
    row.push(field);field='';afterQuote=false;
    if(row.length>BATCH_LIMITS.columns)error('tooMany');
  }
  function endRow(){
    endField();
    if(row.some(value=>value.trim()!==''))rows.push(row);
    row=[];
    if(rows.length>BATCH_LIMITS.rows+(header?1:0))error('tooMany');
  }
  for(let i=0;i<raw.length;i++){
    const c=raw[i];
    if(quoted){
      if(c==='"'){
        if(raw[i+1]==='"'){field+='"';i++;}
        else{quoted=false;afterQuote=true;}
      }else field+=c;
      continue;
    }
    if(afterQuote){
      if(c===delimiter){endField();continue;}
      if(c==='\n'){endRow();continue;}
      if(c===' '||c==='\t'&&delimiter!=='\t')continue;
      error('invalidCSV');
    }
    if(c===delimiter){endField();continue;}
    if(c==='\n'){endRow();continue;}
    if(c==='"'){
      if(field.trim())error('invalidCSV');
      field='';quoted=true;
    }else field+=c;
  }
  if(quoted)error('invalidCSV');
  if(field||row.length||afterQuote)endRow();
  const names=header?rows.shift():null;
  if(!rows.length)error('empty');
  const width=Math.max(names?.length||0,...rows.map(row=>row.length));
  return {headers:names,rows,width,separator:delimiter};
}

export function parseBatchNumber(raw){
  if(typeof raw!=='string')error('badNumber');
  let s=raw.trim().replace(/^−/,'-');
  // Space-grouped digits are accepted only in groups of three.
  if(/[ \u00a0\u202f]/.test(s)){
    if(!/^[+-]?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(s))error('badNumber');
    s=s.replace(/[ \u00a0\u202f]/g,'');
  }
  if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(s))error('badNumber');
  const n=Number(s.replace(',','.'));
  if(!Number.isFinite(n))error('badNumber');
  return n;
}
export function convertBatch(parsed,{category,from,to,column=1}){
  if(!numericCategories.includes(category)||!Object.hasOwn(unitDefinitions[category].units,from)||!Object.hasOwn(unitDefinitions[category].units,to))error('unsupported');
  if(!Number.isInteger(column)||column<1||column>BATCH_LIMITS.columns)error('invalidColumn');
  if(!parsed||!Array.isArray(parsed.rows)||parsed.rows.length>BATCH_LIMITS.rows)error('tooMany');
  return {parsed,category,from,to,column,records:parsed.rows.map((row,index)=>{
    const original=row[column-1]??'';
    try{
      if(column>row.length)error('missing');
      const value=parseBatchNumber(original), result=convertUnitValue(category,value,from,to);
      if(!Number.isFinite(result))error('badNumber');
      return {row:index+1+(parsed.headers?1:0),original,value,result,error:''};
    }catch(e){return {row:index+1+(parsed.headers?1:0),original,result:null,error:e.message};}
  })};
}

// Quote every field. Prefix text that spreadsheet programs could execute, even
// after leading whitespace or control characters. Plain finite numeric cells
// (including legitimate negatives) remain numbers.
export function spreadsheetCell(value){
  if(typeof value==='number'&&Number.isFinite(value))return '"'+String(value)+'"';
  let s=String(value??'');
  if(/^\s*[+-](?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(s)&&Number.isFinite(Number(s))) {
    // Canonicalise signed numbers instead of retaining formula-like signs or hidden whitespace.
    s=String(Number(s));
  } else if(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s)) s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}

export function batchCsv(batch,lang='ru'){
  const {parsed,records,category,to}=batch;
  const header=Array.from({length:parsed.width},(_,i)=>parsed.headers?.[i]||label(lang,'unnamed')+' '+(i+1));
  header.push(label(lang,'result')+' ('+unitDefinitions[category].units[to].label+')',label(lang,'error'));
  const lines=[header,...records.map((record,i)=>[
    ...Array.from({length:parsed.width},(_,j)=>parsed.rows[i][j]??''),
    record.result??'',record.error?label(lang,record.error):''
  ])];
  return '\uFEFF'+lines.map(row=>row.map(spreadsheetCell).join(',')).join('\r\n')+'\r\n';
}

export function mountBatch(container,ctx={}){
  const getLang=()=>{const l=typeof ctx.getLanguage==='function'?ctx.getLanguage():ctx.lang;return locales.includes(l)?l:'ru';};
  const text=key=>label(getLang(),key);
  const el=(tag,content='',attrs={})=>{
    const node=document.createElement(tag);node.textContent=content;
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    return node;
  };
  const title=el('h3',text('title')),hint=el('p',text('help')),form=el('form','',{class:'studio-form batch-form'});
  const data=el('textarea','',{name:'data',rows:'7',maxlength:String(BATCH_LIMITS.bytes),spellcheck:'false'});
  data.value='12,5\n20\n30';
  const file=el('input','',{type:'file',accept:'.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values'});
  const separator=el('select','',{name:'separator'}),header=el('input','',{type:'checkbox',name:'header'});
  const column=el('input','',{name:'column',type:'number',min:'1',max:'30',step:'1',value:'1',required:''});
  const cat=el('select','',{name:'category'}),from=el('select','',{name:'from'}),to=el('select','',{name:'to'});
  const fields={};function field(key,node){const wrapper=el('label');const caption=el('span',text(key));wrapper.append(caption,node);form.append(wrapper);fields[key]=caption;return wrapper;}
  field('data',data);field('file',file);field('delimiter',separator);field('header',header);field('column',column);field('category',cat);field('from',from);field('to',to);
  const submit=el('button',text('preview'),{type:'submit'}),download=el('button',text('export'),{type:'button',disabled:''});
  form.append(submit,download);
  const notice=el('p',text('exportNotice')),status=el('p','',{role:'status','aria-live':'polite'}),wrapper=el('div','',{class:'batch-preview'});
  wrapper.style.overflowX='auto';wrapper.style.maxWidth='100%';
  container.replaceChildren(title,hint,form,notice,status,wrapper);
  let current=null,currentError='',loadRevision=0;
  function options(select,items,previous){
    select.replaceChildren(...items.map(([value,caption])=>el('option',caption,{value})));
    if(items.some(([v])=>v===previous))select.value=previous;
  }
  function fillUnits(keep=false){
    const choices=Object.entries(unitDefinitions[cat.value].units).map(([k,v])=>[k,v.label]);
    const oldFrom=keep?from.value:choices[0][0],oldTo=keep?to.value:choices[1][0];
    options(from,choices,oldFrom);options(to,choices,oldTo);
  }
  function clear(){current=null;currentError='';wrapper.replaceChildren();status.textContent='';download.disabled=true;}
  function showError(key){clear();currentError=key;status.textContent=text(key);}
  function render(){
    wrapper.replaceChildren();
    if(!current){if(currentError)status.textContent=text(currentError);return;}
    const valid=current.records.filter(r=>!r.error).length;
    status.textContent=text('ok')+': '+valid+' / '+current.records.length+' · '+text('failed')+': '+(current.records.length-valid);
    const table=el('table');const head=el('thead'),row=el('tr');
    const unit=unitDefinitions[current.category].units[current.to].label;
    for(const caption of [text('row'),text('input'),text('result')+' ('+unit+')',text('error')])row.append(el('th',caption,{scope:'col'}));
    head.append(row);table.append(head);
    const tbody=el('tbody');
    for(const r of current.records){
      const tr=el('tr');
      tr.append(el('th',String(r.row),{scope:'row'}),el('td',r.original),el('td',r.result==null?'—':String(Number(r.result.toPrecision(14)))),el('td',r.error?text(r.error):'—'));
      tbody.append(tr);
    }
    table.append(tbody);wrapper.append(table);
    download.disabled=false;
  }
  function translate(){
    title.textContent=text('title');hint.textContent=text('help');notice.textContent=text('exportNotice');
    Object.entries(fields).forEach(([key,node])=>node.textContent=text(key));
    submit.textContent=text('preview');download.textContent=text('export');
    options(separator,['auto','line','semicolon','comma','tab'].map(k=>[k,text(k)]),separator.value||'auto');
    options(cat,numericCategories.map(k=>[k,unitDefinitions[k].names[getLang()]]),cat.value||'length');
    fillUnits(!!from.value);
    render();
  }
  translate();
  cat.addEventListener('change',()=>{fillUnits();clear();});
  form.addEventListener('input',event=>{if(event.target!==file){loadRevision++;clear();}});
  file.addEventListener('change',async()=>{
    const chosen=file.files?.[0];file.value='';
    if(!chosen)return;
    const rev=++loadRevision;
    if(chosen.size>BATCH_LIMITS.bytes){showError('tooLarge');return;}
    if(data.value.trim()&&!window.confirm(text('replace')))return;
    try{
      const contents=new TextDecoder('utf-8',{fatal:true}).decode(await chosen.arrayBuffer());
      if(rev!==loadRevision)return;
      checkSize(contents);data.value=contents;clear();
    }catch(e){if(rev===loadRevision)showError(e.message==='tooLarge'?'tooLarge':'readError');}
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    try{
      current=convertBatch(parseBatch(data.value,{separator:separator.value,header:header.checked}),{category:cat.value,from:from.value,to:to.value,column:Number(column.value)});
      currentError='';render();
    }catch(e){showError(e.message);}
  });
  download.addEventListener('click',()=>{
    if(!current)return;
    const url=URL.createObjectURL(new Blob([batchCsv(current,getLang())],{type:'text/csv;charset=utf-8'}));
    const a=el('a','',{href:url,download:'mil1n-batch.csv'});document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  // Parent can call this callback when application locale changes.
  return translate;
}
