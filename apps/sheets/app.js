import {LIMITS,emptyWorkbook,validateWorkbook,setCell,address,colName,parseAddress,calculator,displayValue,parseCSV,exportCSV,workHoursTemplate} from './core.mjs';
const $=id=>document.getElementById(id),KEY='mil1n-sheets:workbook-v1';
const tr={ru:{tagline:'Локальная табличная мастерская',headline:'Таблицы без границ.',subtitle:'Формулы, расчёты и графики. Всё в твоём браузере.',local:'Локальные данные',workbook:'Рабочая таблица',blank:'Новая',template:'Учёт часов',rowAdd:'＋ Строка',colAdd:'＋ Столбец',import:'Импорт',formula:'Формула или значение',formulaPlaceholder:'Введите значение или =SUM(A1:A5)',apply:'ОК',gridHelp:'Enter — следующая строка · Tab — следующая ячейка · = формула',chart:'График столбца',column:'Столбец',formulas:'Формулы',formulaHelp:'Начинай с «=». Ссылки A1, B2 и диапазоны A1:A10.',functions:'SUM, AVERAGE, MIN, MAX, COUNT, ROUND, ABS. Без макросов и выполнения кода.',limits:'До 60 строк × 16 столбцов, 400 символов на ячейку.',preview:'Проверка импорта',cancel:'Отмена',replaceCheck:'Я осознанно заменяю текущую таблицу.',replace:'Заменить таблицу',footer:'Автосохранение в этом браузере. XLSX: первая таблица; импортированные формулы не выполняются. Файлы не отправляются на сервер.',saved:'● СОХРАНЕНО',unsaved:'● НЕ СОХРАНЕНО',saveError:'Не удалось сохранить в браузере. Скачай резервную копию JSON.',invalid:'Некорректный файл или таблица.',limit:'Превышен допустимый размер таблицы, ячейки или файла.',ref:'Ячейка за пределами таблицы.',xlsxInvalid:'Некорректный или неподдерживаемый XLSX.',xlsxActive:'XLSX с макросами, внешними связями или активным содержимым не принимается.',timeout:'Обработка заняла слишком много времени.',workerError:'Модуль XLSX не загрузился. Обнови страницу.',busy:'Обработка файла…',importReady:'Проверь данные перед заменой текущей таблицы.',replaced:'Таблица обновлена.',exported:'Скачивание готово.',blankAsk:'Создать новую пустую таблицу вместо текущей?',templateAsk:'Заменить таблицу пустым шаблоном учёта часов?',templateHint:'Шаблон: введи ставку в I2, время в десятичных часах, например 8.5 = 08:30. Ночная смена: прибавь 24 к времени окончания.',cells:'ячеек',rows:'строк',cols:'столбцов',noNumbers:'В столбце нет числовых значений.',shown:'Показано чисел:',total:'Сумма',avg:'Среднее',firstSheet:'XLSX: только первая таблица.',cached:'Импортированные формулы: кэшированные значения или текст.',unknown:'Формат файла не поддерживается.',paste:'Вставлено значение/таблица.',restoreLabel:'Локальная резервная копия JSON.',csvLabel:'CSV: только значения, без выполнения формул.',sheetLabel:'Таблица',storageConflict:'Таблица изменена в другой вкладке. Скачай копию перед перезагрузкой.'},
en:{tagline:'Local spreadsheet workshop',headline:'Sheets without limits.',subtitle:'Formulas, calculations and charts. Right in your browser.',local:'Local data',workbook:'Workbook',blank:'New',template:'Work hours',rowAdd:'＋ Row',colAdd:'＋ Column',import:'Import',formula:'Formula or value',formulaPlaceholder:'Enter a value or =SUM(A1:A5)',apply:'OK',gridHelp:'Enter — next row · Tab — next cell · = formula',chart:'Column chart',column:'Column',formulas:'Formulas',formulaHelp:'Start with "=". References A1, B2 and ranges A1:A10.',functions:'SUM, AVERAGE, MIN, MAX, COUNT, ROUND, ABS. No macros or code execution.',limits:'Up to 60 rows × 16 columns, 400 characters per cell.',preview:'Import review',cancel:'Cancel',replaceCheck:'I understand this replaces the current workbook.',replace:'Replace workbook',footer:'Autosaved in this browser. XLSX: first sheet; imported formulas are not executed. Files are not sent to servers.',saved:'● SAVED',unsaved:'● UNSAVED',saveError:'Could not save in this browser. Download a JSON backup.',invalid:'Invalid file or workbook.',limit:'Workbook, cell or file size limit exceeded.',ref:'Cell is outside the workbook.',xlsxInvalid:'Invalid or unsupported XLSX.',xlsxActive:'XLSX with macros, external links or active content is not accepted.',timeout:'Processing took too long.',workerError:'XLSX module failed to load. Reload the page.',busy:'Processing file…',importReady:'Review the data before replacing the current workbook.',replaced:'Workbook updated.',exported:'Download ready.',blankAsk:'Replace the current workbook with a blank one?',templateAsk:'Replace the workbook with a blank work-hour template?',templateHint:'Template: enter a wage in I2 and decimal hours, e.g. 8.5 = 08:30. For overnight, add 24 to the end time.',cells:'cells',rows:'rows',cols:'columns',noNumbers:'No numerical values in this column.',shown:'Numbers shown:',total:'Sum',avg:'Average',firstSheet:'XLSX: first sheet only.',cached:'Imported formulas: cached values or literal text.',unknown:'Unsupported file format.',paste:'Pasted value/table.',restoreLabel:'Local JSON backup.',csvLabel:'CSV: values only, no formula execution.',sheetLabel:'Workbook',storageConflict:'Workbook changed in another tab. Download a backup before reloading.'}};
let lang='ru';try{if(localStorage.getItem('mil1n-os:language')==='en')lang='en'}catch{}
const t=k=>tr[lang][k]??k,el=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
let book=emptyWorkbook(),active='A1',chartCol=0,busy=false,pending=null,statusKey='',statusError=false,persisted=true,storageSnapshot=null;
try{storageSnapshot=localStorage.getItem(KEY);if(storageSnapshot)book=validateWorkbook(JSON.parse(storageSnapshot))}catch{persisted=false}
function status(k='',error=false){statusKey=k;statusError=error;$('status').textContent=t(k);$('status').dataset.error=String(error)}
function save(){
 try{const current=localStorage.getItem(KEY);if(current!==storageSnapshot){persisted=false;$('save-state').textContent=t('unsaved');status('storageConflict',true);return}
  const next=JSON.stringify(book);localStorage.setItem(KEY,next);storageSnapshot=next;persisted=true
 }catch{persisted=false;status('saveError',true)}
 $('save-state').textContent=t(persisted?'saved':'unsaved')
}
function setBook(value){book=validateWorkbook(value);active='A1';chartCol=0;save();renderGrid();drawChart()}
function commit(k,value){try{book=setCell(book,k,value);save();refreshCells();drawChart();return true}catch(e){status(e.code||'invalid',true);return false}}
function select(k){active=k;$('cell-address').textContent=k;$('formula').value=book.cells[k]||'';for(const x of $('grid').querySelectorAll('input'))x.classList.toggle('active',x.dataset.key===k)}
function styleCell(input,value,raw){input.classList.toggle('formula',raw.startsWith('='));input.classList.toggle('error',typeof value==='string'&&value.startsWith('#'))}
function refreshCells(){
 const calc=calculator(book);for(const input of $('grid').querySelectorAll('input')){const k=input.dataset.key,raw=book.cells[k]||'',value=calc(k);if(document.activeElement!==input)input.value=displayValue(value);styleCell(input,value,raw)}
 $('formula').value=book.cells[active]||'';$('cell-count').textContent=Object.keys(book.cells).length+' '+t('cells');$('size').textContent=book.rows+' × '+book.cols
}
function renderGrid(){
 const trh=el('tr');trh.append(el('th','','#'));
 for(let c=0;c<book.cols;c++){const th=el('th');th.scope='col';th.dataset.col=c;const b=el('button','',colName(c));b.type='button';b.setAttribute('aria-label',t('column')+' '+colName(c));b.onclick=()=>{$('chart-column').value=String(c);chartCol=c;drawChart()};th.append(b);trh.append(th)}
 $('grid').tHead.replaceChildren(trh);
 const rows=[];
 for(let r=0;r<book.rows;r++){
  const tr=el('tr'),th=el('th','',String(r+1));th.scope='row';tr.append(th);
  for(let c=0;c<book.cols;c++){const k=address(r,c),td=el('td'),input=el('input');input.type='text';input.dataset.key=k;input.maxLength=LIMITS.cell;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label',k);
   input.addEventListener('focus',()=>{select(k);input.value=book.cells[k]||''});
   input.addEventListener('input',()=>{if(active===k)$('formula').value=input.value});
   input.addEventListener('change',()=>commit(k,input.value));
   input.addEventListener('blur',()=>{const value=calculator(book)(k);input.value=displayValue(value);styleCell(input,value,book.cells[k]||'')});
   input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();const next=$('grid').querySelector('[data-key="'+address(Math.min(r+1,book.rows-1),c)+'"]');next?.focus()}else if(e.key==='Escape'){input.value=book.cells[k]||'';input.blur()}});
   input.addEventListener('paste',e=>{const text=e.clipboardData?.getData('text/plain');if(!text||!/[\t\n\r]/.test(text))return;e.preventDefault();try{const patch=parseCSV(text);if(r+patch.rows>LIMITS.rows||c+patch.cols>LIMITS.cols)throw Object.assign(Error(),{code:'limit'});const next={...book,rows:Math.max(book.rows,r+patch.rows),cols:Math.max(book.cols,c+patch.cols),cells:{...book.cells}};for(let pr=0;pr<patch.rows;pr++)for(let pc=0;pc<patch.cols;pc++){const dest=address(r+pr,c+pc),value=patch.cells[address(pr,pc)];if(value===undefined)delete next.cells[dest];else next.cells[dest]=value}book=validateWorkbook(next);save();renderGrid();drawChart();status('paste')}catch(e){status(e.code||'invalid',true)}});
   td.append(input);tr.append(td)
  }rows.push(tr)
 }$('grid').tBodies[0].replaceChildren(...rows);
 $('chart-column').replaceChildren(...Array.from({length:book.cols},(_,i)=>{const o=el('option','',colName(i));o.value=String(i);return o}));chartCol=Math.min(chartCol,book.cols-1);$('chart-column').value=String(chartCol);
 if(!parseAddress(active)||parseAddress(active).row>=book.rows||parseAddress(active).col>=book.cols)active='A1';select(active);refreshCells();
 $('row-add').disabled=book.rows>=LIMITS.rows||busy;$('col-add').disabled=book.cols>=LIMITS.cols||busy
}
function drawChart(){
 const canvas=$('chart'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,calc=calculator(book);
 const values=[];for(let r=0;r<book.rows;r++){const v=calc(address(r,chartCol));if(typeof v==='number'&&Number.isFinite(v))values.push({row:r+1,value:v})}
 ctx.fillStyle='#0c1928';ctx.fillRect(0,0,w,h);
 for(const th of $('grid').querySelectorAll('thead th[data-col]'))th.classList.toggle('selected',Number(th.dataset.col)===chartCol);
 if(!values.length){ctx.fillStyle='#9fb7c8';ctx.font='22px system-ui';ctx.textAlign='center';ctx.fillText('—',w/2,h/2);$('chart-summary').textContent=t('noNumbers');canvas.setAttribute('aria-label',t('noNumbers'));return}
 const show=values.slice(0,20),max=Math.max(0,...show.map(x=>x.value)),min=Math.min(0,...show.map(x=>x.value)),span=max-min||1;
 const top=30,bottom=h-46,plotH=bottom-top,left=65,right=w-20,zero=top+max/span*plotH,bar=(right-left)/show.length;
 ctx.strokeStyle='#395164';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(left,zero);ctx.lineTo(right,zero);ctx.stroke();
 ctx.fillStyle='#9fb7c8';ctx.font='16px ui-monospace';ctx.textAlign='right';ctx.fillText(displayValue(max),left-6,top+5);ctx.fillText(displayValue(min),left-6,bottom);ctx.textAlign='center';
 for(let i=0;i<show.length;i++){const {row,value}=show[i],height=Math.abs(value/span*plotH),x=left+i*bar+bar*.18,y=value>=0?zero-height:zero;ctx.fillStyle=value>=0?'#84dfab':'#eca3a6';ctx.fillRect(x,y,bar*.64,Math.max(1,height));ctx.fillStyle='#aac1d1';ctx.font='14px ui-monospace';ctx.fillText(String(row),x+bar*.32,h-18)}
 const sum=values.reduce((n,x)=>n+x.value,0),summary=t('shown')+' '+show.length+' / '+values.length+' · '+t('total')+' '+displayValue(sum)+' · '+t('avg')+' '+displayValue(sum/values.length);
 $('chart-summary').textContent=summary;canvas.setAttribute('aria-label',summary)
}
function download(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function workerRequest(data){return new Promise((resolve,reject)=>{let worker;try{worker=new Worker('./worker.js')}catch{reject('workerError');return}let complete=false;const finish=(error,result)=>{if(complete)return;complete=true;clearTimeout(timer);worker.terminate();error?reject(error):resolve(result)};const timer=setTimeout(()=>finish('timeout'),30000);worker.onmessage=e=>e.data?.ok?finish(null,e.data.result):finish(e.data?.code||'xlsxInvalid');worker.onerror=()=>finish('workerError');try{worker.postMessage(data)}catch{finish('workerError')}})}
function setBusy(next){busy=next;for(const id of ['blank','template','row-add','col-add','import','csv','xlsx','backup','confirm'])$(id).disabled=next;if(!next){$('row-add').disabled=book.rows>=LIMITS.rows;$('col-add').disabled=book.cols>=LIMITS.cols;$('confirm').disabled=!pending||!$('confirm-check').checked}}
function showPreview(value,label){pending=validateWorkbook(value);$('preview').hidden=false;$('confirm-check').checked=false;$('confirm').disabled=true;$('preview-info').textContent=pending.rows+' '+t('rows')+' · '+pending.cols+' '+t('cols')+' · '+Object.keys(pending.cells).length+' '+t('cells')+' · '+label;const rows=[];for(let r=0;r<Math.min(pending.rows,5);r++){const row=el('tr');for(let c=0;c<Math.min(pending.cols,6);c++)row.append(el('td','',pending.cells[address(r,c)]||''));rows.push(row)}$('preview-grid').replaceChildren(...rows);$('preview').scrollIntoView({block:'nearest'});status('importReady')}
function clearPreview(){pending=null;$('preview').hidden=true;$('confirm-check').checked=false;$('confirm').disabled=true;$('preview-grid').replaceChildren()}
$('formula-form').onsubmit=e=>{e.preventDefault();commit(active,$('formula').value);$('grid').querySelector('[data-key="'+active+'"]')?.focus()};
$('blank').onclick=()=>{if(!busy&&(!Object.keys(book.cells).length||confirm(t('blankAsk')))){clearPreview();setBook(emptyWorkbook());status('replaced')}};
$('template').onclick=()=>{if(!busy&&(!Object.keys(book.cells).length||confirm(t('templateAsk')))){clearPreview();setBook(workHoursTemplate(lang));status('templateHint')}};
$('row-add').onclick=()=>{if(!busy&&book.rows<LIMITS.rows){book=validateWorkbook({...book,rows:book.rows+1});save();renderGrid();drawChart()}};
$('col-add').onclick=()=>{if(!busy&&book.cols<LIMITS.cols){book=validateWorkbook({...book,cols:book.cols+1});save();renderGrid();drawChart()}};
$('chart-column').onchange=()=>{chartCol=Number($('chart-column').value);drawChart()};
$('csv').onclick=()=>{download(new Blob([exportCSV(book)],{type:'text/csv;charset=utf-8'}),'MIL1N-sheets.csv');status('exported')};
$('backup').onclick=()=>{download(new Blob([JSON.stringify(book,null,2)],{type:'application/json'}),'MIL1N-sheets-backup.json');status('exported')};
$('xlsx').onclick=async()=>{if(busy)return;setBusy(true);status('busy');try{const bytes=await workerRequest({kind:'write',book});download(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'MIL1N-sheets.xlsx');status('exported')}catch(e){status(typeof e==='string'?e:e.code||'xlsxInvalid',true)}finally{setBusy(false)}};
$('import').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file||busy)return;clearPreview();if(file.size<1||file.size>LIMITS.importBytes){status('limit',true);return}setBusy(true);status('busy');try{
 const ext=file.name.toLowerCase().split('.').pop();
 if(ext==='csv'||ext==='tsv')showPreview(parseCSV(await file.text()),t('csvLabel'));
 else if(ext==='json')showPreview(validateWorkbook(JSON.parse(await file.text())),t('restoreLabel'));
 else if(ext==='xlsx'){const {book:b,sheetCount,importedFormulas}=await workerRequest({kind:'read',bytes:new Uint8Array(await file.arrayBuffer())});showPreview(b,t('firstSheet')+' ('+sheetCount+') · '+t('cached')+' ('+importedFormulas+')')}
 else status('unknown',true)
 }catch(e){status(typeof e==='string'?e:e.code||'invalid',true)}finally{setBusy(false)}};
$('cancel').onclick=()=>{clearPreview();status('')};$('confirm-check').onchange=()=>{$('confirm').disabled=busy||!pending||!$('confirm-check').checked};
$('confirm').onclick=()=>{if(busy||!pending||!$('confirm-check').checked)return;const next=pending;clearPreview();setBook(next);status('replaced')};
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue!==storageSnapshot){persisted=false;$('save-state').textContent=t('unsaved');status('storageConflict',true)}});
function translate(){document.documentElement.lang=lang;$('lang').textContent=lang==='ru'?'EN':'RU';for(const e of document.querySelectorAll('[data-t]'))e.textContent=t(e.dataset.t);for(const e of document.querySelectorAll('[data-placeholder]'))e.placeholder=t(e.dataset.placeholder);$('save-state').textContent=t(persisted?'saved':'unsaved');renderGrid();drawChart();status(statusKey,statusError)}
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';try{localStorage.setItem('mil1n-os:language',lang)}catch{}translate()};
translate();
