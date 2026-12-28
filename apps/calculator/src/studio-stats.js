// MIL1N Math Studio — local numeric data laboratory, dependency-free.
const MAX_ROWS = 5000;
const MAX_TEXT = 250000;
const finiteOrNull = n => Number.isFinite(n) ? n : null;

function numeric(text, delimiter) {
  let s = String(text).trim();
  if (delimiter !== ',' && /^[-+]?(?:\d+,\d*|,\d+)(?:[eE][-+]?\d+)?$/.test(s)) s = s.replace(',', '.');
  if (!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

// Minimal RFC-style CSV parser: doubled quote escaping, CRLF and quoted fields.
function delimited(text, delimiter) {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  const cell = () => { row.push(field.trim()); field = ''; closed = false; };
  const line = () => { cell(); if (row.length>1 || row.some(s => s !== '')) rows.push(row); row = []; };
  for (let i=0; i<text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i+1] === '"') {field += '"'; i++;}
        else {quoted = false; closed = true;}
      } else field += c;
      continue;
    }
    if (c === delimiter) { cell(); continue; }
    if (c === '\r' || c === '\n') { if (c === '\r' && text[i+1] === '\n') i++; line(); continue; }
    if (c === '"' && !field.trim() && !closed) { quoted = true; field = ''; continue; }
    if (c === '"' || (closed && !/\s/.test(c))) throw Error('Некорректные кавычки в CSV.');
    if (!closed) field += c;
  }
  if (quoted) throw Error('Незакрытые кавычки в CSV.');
  line();
  return rows;
}

export function parseNumericData(input, options={}) {
  if (typeof input !== 'string' || input.length > MAX_TEXT) throw Error('Размер данных не более 250 000 символов.');
  const text = input.replace(/^\uFEFF/, '').trim();
  if (!text) throw Error('Введите данные: одна или две колонки чисел.');
  let delimiter=options.delimiter || 'auto';
  if (delimiter==='auto') delimiter=text.includes(';')?';':text.includes('\t')?'\t':text.includes(',')?',':'space';
  if (![';',',','\t','space'].includes(delimiter)) throw Error('Неизвестный разделитель.');
  const rows = delimiter==='space' ? text.split(/\r?\n/).filter(s=>s.trim()).map(s=>s.trim().split(/\s+/)) : delimited(text,delimiter);
  const names = options.header ? rows.shift() : null;
  if (!rows.length) throw Error('Нет числовых строк.');
  if (rows.length > MAX_ROWS) throw Error('Не более 5000 строк.');
  const count = rows[0].length;
  if (count < 1 || count > 2 || (names && names.length !== count)) throw Error('Нужны одна или две колонки (в каждой строке).');
  const data = rows.map((row,i)=>{
    const rowNo=i+1+(options.header?1:0);
    if(row.length!==count)throw Error('Строка '+rowNo+': разное число колонок.');
    return row.map((field,j)=>{const n=numeric(field,delimiter);if(n===null)throw Error('Строка '+rowNo+', колонка '+(j+1)+': требуется конечное число.');return n;});
  });
  return {data,names:names?names.map((s,i)=>s.slice(0,100)||['X','Y'][i]):['X','Y'].slice(0,count),delimiter};
}

function quantile(sorted,p) {
  const index=(sorted.length-1)*p, lo=Math.floor(index), weight=index-lo;
  return finiteOrNull(sorted[lo]*(1-weight)+sorted[Math.min(lo+1,sorted.length-1)]*weight);
}
function scaleFor(values) {return values.reduce((m,n)=>Math.max(m,Math.abs(n)),0)||1;}

export function summarize(values) {
  if (!Array.isArray(values) || !values.length || values.some(n=>!Number.isFinite(n))) throw Error('Требуется непустая выборка конечных чисел.');
  const scale=scaleFor(values);
  let mean=0,m2=0,n=0;
  // Welford on scaled data keeps differences finite even near Number.MAX_VALUE.
  for(const raw of values) {const x=raw/scale;n++;const delta=x-mean;mean+=delta/n;m2+=delta*(x-mean);}
  const sorted=[...values].sort((a,b)=>a-b);
  const stdPopulation=Math.sqrt(Math.max(0,m2/n))*scale;
  const stdSample=n>1?Math.sqrt(Math.max(0,m2/(n-1)))*scale:null;
  return {n,sum:finiteOrNull(mean*scale*n),mean:finiteOrNull(mean*scale),median:quantile(sorted,.5),min:sorted[0],max:sorted[n-1],range:finiteOrNull(sorted[n-1]-sorted[0]),q1:quantile(sorted,.25),q3:quantile(sorted,.75),populationVariance:finiteOrNull(stdPopulation**2),sampleVariance:stdSample===null?null:finiteOrNull(stdSample**2),populationStd:finiteOrNull(stdPopulation),sampleStd:stdSample===null?null:finiteOrNull(stdSample)};
}

export function pearson(rows) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.some(r=>r.length!==2||r.some(n=>!Number.isFinite(n)))) return null;
  const sx=scaleFor(rows.map(r=>r[0])), sy=scaleFor(rows.map(r=>r[1]));
  let n=0,mx=0,my=0,xx=0,yy=0,xy=0;
  for(const [a,b] of rows){const x=a/sx,y=b/sy;n++;const dx=x-mx,dy=y-my;mx+=dx/n;my+=dy/n;xx+=dx*(x-mx);yy+=dy*(y-my);xy+=dx*(y-my);}
  if(!(xx>0&&yy>0))return null;
  const r=xy/Math.sqrt(xx)/Math.sqrt(yy);
  return Number.isFinite(r)?Math.max(-1,Math.min(1,r)):null;
}

export function histogram(values, bins=10) {
  if(!Array.isArray(values)||!values.length||values.some(n=>!Number.isFinite(n)))throw Error('Нет данных для гистограммы.');
  if(!Number.isInteger(bins)||bins<1||bins>30)throw Error('Число интервалов от 1 до 30.');
  const sorted=[...values].sort((a,b)=>a-b),min=sorted[0],max=sorted.at(-1);
  if(min===max)return [{from:min,to:max,count:values.length}];
  const scale=scaleFor(values), low=min/scale, high=max/scale, delta=(high-low)/bins;
  if(!(delta>0))return [{from:min,to:max,count:values.length}];
  const result=Array.from({length:bins},(_,i)=>({from:i===0?min:(low+delta*i)*scale,to:i===bins-1?max:(low+delta*(i+1))*scale,count:0}));
  for(const value of values){const index=Math.max(0,Math.min(bins-1,Math.floor((value/scale-low)/delta)));result[index].count++;}
  return result;
}

const labels = {
  n:'Число наблюдений',sum:'Сумма',mean:'Среднее',median:'Медиана',min:'Минимум',max:'Максимум',range:'Размах',
  q1:'Q1 (25%)',q3:'Q3 (75%)',populationVariance:'Дисперсия генеральная (÷ n)',sampleVariance:'Дисперсия выборочная (÷ n−1)',
  populationStd:'Ст. отклонение генеральное',sampleStd:'Ст. отклонение выборочное'
};
const fmt = n => n===null||!Number.isFinite(n)?'—':n!==0&&(Math.abs(n)>=1e9||Math.abs(n)<1e-5)?n.toExponential(6):new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:9,useGrouping:false}).format(n);
function node(tag,text,className) {
  const el=document.createElement(tag);if(text!==undefined&&text!==null)el.textContent=text;if(className)el.className=className;return el;
}
function control(label,el) {const wrap=node('label',null,'stats-label');wrap.append(node('span',label),el);return wrap;}
function select(items) {const el=node('select');for(const [value,title] of items){const o=node('option',title);o.value=value;el.append(o);}return el;}
function button(text,handler,primary=false) {const b=node('button',text,primary?'stats-primary':'');b.type='button';b.addEventListener('click',handler);return b;}
function csvCell(value) {const s=String(value); const safe=/^[\s]*[=+@-]/.test(s) && typeof value!=='number'?"'"+s:s; return '"'+safe.replace(/"/g,'""')+'"';}
export function csvData(parsed) {
  return '\uFEFF'+[parsed.names.map(csvCell).join(';'),...parsed.data.map(r=>r.map(csvCell).join(';'))].join('\r\n')+'\r\n';
}
function download(filename,text,type='text/plain;charset=utf-8') {
  const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');
  a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function table(headers,rows) {
  const wrap=node('div',null,'stats-table-wrap'),t=node('table'),head=node('thead'),tr=node('tr');
  for(const name of headers){const th=node('th',String(name));th.scope='col';tr.append(th);}head.append(tr);t.append(head);
  const body=node('tbody');for(const row of rows){const r=node('tr');for(const value of row)r.append(node('td',String(value)));body.append(r);}t.append(body);wrap.append(t);return wrap;
}
const SVG_NS='http://www.w3.org/2000/svg';
function svg(name,attrs,text) {const e=document.createElementNS(SVG_NS,name);for(const [k,v] of Object.entries(attrs||{}))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;}
function chartBase(title,desc) {
  const root=svg('svg',{viewBox:'0 0 640 300',role:'img','aria-label':title,class:'stats-chart'});
  root.append(svg('title',{},title),svg('desc',{},desc),svg('line',{x1:62,y1:250,x2:610,y2:250,stroke:'currentColor','stroke-width':1}),svg('line',{x1:62,y1:20,x2:62,y2:250,stroke:'currentColor','stroke-width':1}));
  return root;
}
function histChart(values,bins,name) {
  const data=histogram(values,bins);
  const root=chartBase('Гистограмма '+name,data.map(d=>fmt(d.from)+'…'+fmt(d.to)+': '+d.count).join('; '));
  const max=Math.max(...data.map(d=>d.count),1),step=548/data.length;
  for(let i=0;i<5;i++){const y=250-220*i/4;root.append(svg('line',{x1:62,x2:610,y1:y,y2:y,stroke:'currentColor',opacity:.12}),svg('text',{x:55,y:y+4,'text-anchor':'end',fill:'currentColor','font-size':11},fmt(max*i/4)));}
  data.forEach((d,i)=>{const height=d.count/max*220,b=svg('rect',{x:64+i*step,y:250-height,width:Math.max(1,step-4),height,rx:2,fill:'#51c8b7'});b.append(svg('title',{},fmt(d.from)+' … '+fmt(d.to)+': '+d.count));root.append(b);});
  root.append(svg('text',{x:62,y:270,fill:'currentColor','font-size':11},fmt(data[0].from)),svg('text',{x:610,y:270,'text-anchor':'end',fill:'currentColor','font-size':11},fmt(data.at(-1).to)));
  return root;
}
function scatterChart(rows,names) {
  const xs=rows.map(r=>r[0]),ys=rows.map(r=>r[1]),sx=scaleFor(xs),sy=scaleFor(ys);
  const x0=Math.min(...xs)/sx,x1=Math.max(...xs)/sx,y0=Math.min(...ys)/sy,y1=Math.max(...ys)/sy;
  const r=chartBase('Диаграмма рассеяния '+names.join(' / '),'Парных наблюдений: '+rows.length+'; корреляция: '+fmt(pearson(rows)));
  for(let i=0;i<5;i++){const x=62+548*i/4,y=250-220*i/4;r.append(svg('line',{x1:x,x2:x,y1:20,y2:250,stroke:'currentColor',opacity:.1}),svg('line',{x1:62,x2:610,y1:y,y2:y,stroke:'currentColor',opacity:.1}));}
  const px=x=>62+(x1===x0?.5:(x/sx-x0)/(x1-x0))*548,py=y=>250-(y1===y0?.5:(y/sy-y0)/(y1-y0))*220;
  // Draw at most 1000 evenly spaced points; all pairs still enter calculations.
  const every=Math.max(1,Math.ceil(rows.length/1000));
  rows.forEach(([x,y],i)=>{if(i%every)return;const c=svg('circle',{cx:px(x),cy:py(y),r:3.5,fill:'#51c8b7',opacity:.72});c.append(svg('title',{},names[0]+': '+fmt(x)+'; '+names[1]+': '+fmt(y)));r.append(c);});
  r.append(svg('text',{x:62,y:270,fill:'currentColor','font-size':11},fmt(x0*sx)),svg('text',{x:610,y:270,'text-anchor':'end',fill:'currentColor','font-size':11},fmt(x1*sx)),svg('text',{x:55,y:253,'text-anchor':'end',fill:'currentColor','font-size':10},fmt(y0*sy)),svg('text',{x:55,y:32,'text-anchor':'end',fill:'currentColor','font-size':10},fmt(y1*sy)),svg('text',{x:336,y:293,'text-anchor':'middle',fill:'currentColor','font-size':12},names[0].slice(0,35)));
  return r;
}

export function mountStats(container,ctx={}) {
  const panel=node('section',null,'studio-stats');
  const style=node('style');
  style.textContent='.studio-stats{display:grid;gap:12px;min-width:0}.studio-stats .stats-subtle{opacity:.75;font-size:.86rem;line-height:1.55}.studio-stats .stats-row{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.studio-stats .stats-row>*{min-width:0}.studio-stats .stats-label{display:grid;gap:5px;font-size:.88rem;min-width:130px;flex:1}.studio-stats textarea{width:100%;box-sizing:border-box;resize:vertical;min-height:130px;font-family:monospace}.studio-stats button,.studio-stats select,.studio-stats input,.studio-stats textarea{font:inherit;color:inherit;padding:9px;border-radius:8px;border:1px solid currentColor;background:transparent}.studio-stats button{cursor:pointer}.studio-stats button:disabled{opacity:.45;cursor:default}.studio-stats button.stats-primary{background:#51c8b7;color:#09241e;font-weight:700;border-color:#51c8b7}.studio-stats .stats-table-wrap{overflow:auto;max-height:320px;border:1px solid #9995;border-radius:10px}.studio-stats table{border-collapse:collapse;min-width:100%;font-size:.87rem}.studio-stats th,.studio-stats td{padding:9px;text-align:right;border-bottom:1px solid #9994;white-space:nowrap}.studio-stats th:first-child,.studio-stats td:first-child{text-align:left}.studio-stats th{position:sticky;top:0;background:var(--panel,#182637);color:var(--text,#e8f0fa)}.studio-stats .stats-chart{width:100%;max-width:680px;height:auto;display:block}.studio-stats .stats-error{color:#df6b68}.studio-stats .stats-card{border:1px solid #9995;border-radius:12px;padding:12px;display:grid;gap:8px;min-width:0}.studio-stats .stats-card h3{margin:0}.studio-stats .stats-row .stats-file{max-width:100%;width:100%}.studio-stats .stats-hint{margin:0;line-height:1.45;font-size:.85rem;opacity:.8}';
  panel.append(style,node('h2','Статистическая лаборатория'),node('p','Вставьте числовую таблицу: 1 колонка — выборка, 2 колонки — парные наблюдения. Для десятичной запятой используйте «;», табуляцию или пробел. Всё считается локально, без отправки данных.','stats-subtle'));
  const input=node('textarea');input.rows=7;input.spellcheck=false;input.placeholder='X;Y\n12;4\n15;7\n19;8';
  const delimiter=select([['auto','Автоматически'],[';','Точка с запятой ;'],[',','Запятая ,'],['\t','Табуляция'],['space','Пробелы']]);
  const hasHeader=node('input');hasHeader.type='checkbox';const headerLabel=node('label',null,'stats-label');const headerRow=node('span');headerRow.append(hasHeader,document.createTextNode(' Первая строка — заголовки'));headerLabel.append(headerRow);
  const fields=node('div',null,'stats-row');fields.append(control('Разделитель',delimiter),headerLabel);
  const file=node('input',null,'stats-file');file.type='file';file.accept='.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values';
  const status=node('p','Готово к вводу.','stats-hint');status.setAttribute('role','status');
  const results=node('div',null,'stats-card');results.hidden=true;let parsed=null, summaries=[];
  const actions=node('div',null,'stats-row');
  const calculate=button('Рассчитать',()=>run(true),true);
  const sample=button('Пример',()=>{input.value='X;Y\n12;4\n15;7\n19;8\n23;13\n27;15\n32;19';delimiter.value=';';hasHeader.checked=true;run();});
  const exportRows=button('Скачать данные CSV',()=>{if(parsed)download('math-studio-data.csv',csvData(parsed),'text/csv;charset=utf-8');});
  const exportStats=button('Скачать сводку JSON',()=>{if(parsed)download('math-studio-statistics.json',JSON.stringify({columns:parsed.names,summary:summaries,pearson:parsed.names.length===2?pearson(parsed.data):null},null,2),'application/json;charset=utf-8');});
  exportRows.disabled=exportStats.disabled=true;
  const clear=button('Очистить',()=>{input.value='';parsed=null;summaries=[];results.replaceChildren();results.hidden=true;exportRows.disabled=exportStats.disabled=true;status.textContent='Готово к вводу.';status.className='stats-hint';});
  actions.append(calculate,sample,clear,exportRows,exportStats);
  panel.append(control('Данные',input),fields,control('Открыть файл CSV / TSV / TXT (до 250 КБ)',file),actions,status,results);
  container.replaceChildren(panel);

  const invalidate=()=>{exportRows.disabled=exportStats.disabled=true;results.hidden=true;status.className='stats-hint';status.textContent='Данные изменились. Нажмите «Рассчитать».';};
  for(const el of [input,delimiter,hasHeader])el.addEventListener('input',invalidate);
  file.addEventListener('change',async()=>{const f=file.files?.[0];file.value='';if(!f)return;if(f.size>MAX_TEXT){status.className='stats-error';status.textContent='Файл больше 250 КБ.';return;}try{input.value=await f.text();invalidate();status.textContent='Файл загружен. Уточните разделитель и заголовки, рассчитайте.';}catch{status.className='stats-error';status.textContent='Не удалось прочитать файл.';}});
  function run(record=false){
    try{
      parsed=parseNumericData(input.value,{delimiter:delimiter.value,header:hasHeader.checked});
      summaries=parsed.names.map((_,j)=>summarize(parsed.data.map(r=>r[j])));
      results.replaceChildren(node('h3','Числовая сводка'));
      const metrics=Object.entries(labels).map(([key,title])=>[title,...summaries.map(s=>fmt(s[key]))]);
      results.append(table(['Показатель',...parsed.names],metrics),node('p','Q1 и Q3 получены линейной интерполяцией (тип 7). Генеральная дисперсия делит на n, выборочная — на n−1; при n=1 выборочная не определена. «—» означает неопределённое значение или выход за диапазон чисел.','stats-hint'));
      if(parsed.names.length===2){const r=pearson(parsed.data);results.append(node('h3','Корреляция Пирсона: '+fmt(r)),node('p',r===null?'Нужны не менее двух пар с ненулевой изменчивостью обеих величин.':'r от −1 до +1 показывает направление и силу линейной связи; корреляция не доказывает причинность.','stats-hint'));}
      const chartType=select([['hist0','Гистограмма '+parsed.names[0]],...(parsed.names.length===2?[['hist1','Гистограмма '+parsed.names[1]],['scatter','Диаграмма рассеяния']]:[])]);
      const bins=node('input');bins.type='number';bins.min='1';bins.max='30';bins.value='10';bins.step='1';const chartBox=node('div');
      const chartControls=node('div',null,'stats-row');chartControls.append(control('График',chartType),control('Интервалы (1–30)',bins));
      const draw=()=>{const scatter=chartType.value==='scatter';bins.disabled=scatter;const value=Math.max(1,Math.min(30,Number.parseInt(bins.value,10)||10));const j=chartType.value==='hist1'?1:0;chartBox.replaceChildren(scatter?scatterChart(parsed.data,parsed.names):histChart(parsed.data.map(r=>r[j]),value,parsed.names[j]));};
      chartType.addEventListener('change',draw);bins.addEventListener('change',draw);results.append(node('h3','Визуализация'),chartControls,chartBox);draw();
      results.append(node('h3','Таблица данных · первые '+Math.min(100,parsed.data.length)+' из '+parsed.data.length),table(['№',...parsed.names],parsed.data.slice(0,100).map((r,i)=>[i+1,...r.map(fmt)])));
      results.hidden=false;status.className='stats-hint';status.textContent='Рассчитано: '+parsed.data.length+' строк, '+parsed.names.length+' колонка(и).';exportRows.disabled=exportStats.disabled=false;
      if(record && typeof ctx?.record==='function') {try{ctx.record({label:'Статистика',input:parsed.data.length+' строк · '+parsed.names.length+' колонка(и)',result:summaries.map((s,i)=>parsed.names[i]+': среднее '+fmt(s.mean)+', σ '+fmt(s.populationStd)).join(' · ')+(parsed.names.length===2?' · r = '+fmt(pearson(parsed.data)):'')});}catch{}}
    } catch (error) {parsed=null;summaries=[];results.hidden=true;exportRows.disabled=exportStats.disabled=true;status.className='stats-error';status.textContent=error instanceof Error?error.message:'Ошибка данных.';}
  }
  return () => { if(panel.parentNode===container)container.removeChild(panel); };
}
