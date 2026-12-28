// Local developer utilities for Convert Studio. No network, persistence or eval.
const MAX_INPUT=262144,MAX_OUTPUT=1048576,MAX_ROWS=2000,MAX_COLUMNS=128,MAX_CELL=16384;
const denied=new Set(['__proto__','constructor','prototype']);
const err=code=>{throw new Error(code)};
const input=raw=>{if(typeof raw!=='string')err('invalid');if(raw.length>MAX_INPUT)err('limit');return raw};
function unicode(s){
  if(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(s))err('unicode');
  return s;
}
function output(s){if(s.length>MAX_OUTPUT)err('limit');return s}
function delimiter(d){if(![',',';','\t'].includes(d))err('delimiter');return d}
function header(s){if(!s||s.length>MAX_CELL||denied.has(s)||/[\u0000-\u001f\u007f]/.test(s))err('header');return s}
function cell(s){if(s.length>MAX_CELL||s.includes('\0'))err('cell');return unicode(s)}
// Prefix spreadsheet formula-looking text with apostrophe. This intentionally changes
// those text cells/headers; numeric JSON values such as -5 remain numeric.
// Leading whitespace, tabs/newlines and common invisible BOM are accounted for.
export function guardCsvFormula(value){
  const s=cell(String(value));
  return /^(?:[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F]*[=+\-@]|[\t\r\n])/.test(s)?"'"+s:s;
}
function csvCell(value,d,protect=true){
  let s=cell(value===null||value===undefined?'':String(value));
  if(protect)s=guardCsvFormula(s);
  return s.includes(d)||/["\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}
export function jsonToCsv(raw,d=','){
  delimiter(d);let parsed;
  try{parsed=JSON.parse(input(raw))}catch(e){if(e.message==='limit')throw e;err('json')}
  if(!Array.isArray(parsed)||parsed.length>MAX_ROWS)err('shape');
  if(!parsed.length)return '';
  const keys=[],seen=new Set();
  for(const row of parsed){
    if(row===null||typeof row!=='object'||Array.isArray(row))err('shape');
    for(const [k,v] of Object.entries(row)){
      header(k);
      if(!seen.has(k)){if(keys.length>=MAX_COLUMNS)err('shape');keys.push(k);seen.add(k)}
      if(v!==null&&!['string','number','boolean'].includes(typeof v))err('shape');
      if(typeof v==='number'&&(!Number.isFinite(v)||(Number.isInteger(v)&&!Number.isSafeInteger(v))))err('number');
      if(typeof v==='string')cell(v);
    }
  }
  if(!keys.length)err('header');
  const lines=[keys.map(k=>csvCell(k,d)).join(d)];let size=lines[0].length;
  // Escaped header collisions (e.g. "=x" and "'=x") are ambiguous.
  if(new Set(keys.map(k=>guardCsvFormula(k))).size!==keys.length)err('header');
  for(const row of parsed){
    const line=keys.map(k=>Object.hasOwn(row,k)?csvCell(row[k],d,typeof row[k]==='string'):csvCell('',d,false)).join(d);
    size+=line.length+2;if(size>MAX_OUTPUT)err('limit');lines.push(line);
  }
  return output(lines.join('\r\n'));
}
export function parseCsv(raw,d=','){
  delimiter(d);let s=unicode(input(raw));
  // Strip only initial file BOM; embedded BOM in cells is data.
  if(s.charCodeAt(0)===0xfeff)s=s.slice(1);
  if(!s.length)return [];
  const rows=[];let row=[],field='',state='start',ended=false;
  const push=()=>{if(row.length>=MAX_COLUMNS)err('shape');row.push(cell(field));field='';state='start'};
  const finish=()=>{push();if(rows.length>=MAX_ROWS+1)err('shape');rows.push(row);row=[];ended=true};
  for(let i=0;i<s.length;i++){
    const c=s[i];ended=false;
    if(state==='quote'){
      if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else state='closed'}
      else field+=c;
    }else if(c===d){push()}
    else if(c==='\r'||c==='\n'){
      if(c==='\r'&&s[i+1]==='\n')i++;
      finish();
    }else if(state==='closed'){err('csv')}
    else if(c==='"'){if(state!=='start')err('csv');state='quote'}
    else{field+=c;state='text'}
    if(field.length>MAX_CELL)err('cell');
  }
  if(state==='quote')err('csv');
  if(!ended)finish();
  return rows;
}
export function csvToJson(raw,d=','){
  const rows=parseCsv(raw,d);
  if(!rows.length)return '[]';
  const keys=rows.shift().map(header);
  if(!keys.length||new Set(keys).size!==keys.length)err('header');
  if(rows.some(r=>r.length!==keys.length))err('shape');
  // Strings remain strings. No automatic type guessing or inherited keys.
  const data=rows.map(row=>Object.fromEntries(keys.map((k,i)=>[k,row[i]])));
  return output(JSON.stringify(data,null,2));
}
export function urlEncode(raw){
  try{return output(encodeURIComponent(unicode(input(raw))))}catch(e){if(e instanceof URIError)err('unicode');throw e}
}
export function urlDecode(raw){
  try{return output(unicode(decodeURIComponent(input(raw))))}catch(e){if(e instanceof URIError)err('url');throw e}
}
const bytesToB64=bytes=>{
  let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(binary);
};
export function utf8ToBase64(raw){return output(bytesToB64(new TextEncoder().encode(unicode(input(raw)))))}
export function base64ToUtf8(raw){
  const s=input(raw);
  if(s.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))err('base64');
  let bytes;
  try{bytes=Uint8Array.from(atob(s),x=>x.charCodeAt(0))}catch{err('base64')}
  if(bytesToB64(bytes)!==s)err('base64');
  try{return output(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes))}catch(e){if(e.message==='limit')throw e;err('unicode')}
}
const maxDate=8640000000000000n;
function checkedMs(n){if(n< -maxDate||n>maxDate)err('time');return Number(n)}
function isoDate(raw){
  const m=raw.match(/^([+-]\d{6}|\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/);
  if(!m||m[1]==='-000000')err('iso');
  const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]),hour=Number(m[4]),minute=Number(m[5]),sec=Number(m[6]||0),ms=Number((m[7]||'').padEnd(3,'0')),zone=m[8];
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  if(month<1||month>12||day<1||day>days[month-1]||hour>23||minute>59||sec>59)err('iso');
  let offset=0;
  if(zone!=='Z'){
    const zh=Number(zone.slice(1,3)),zm=Number(zone.slice(4,6));if(zh>23||zm>59)err('iso');
    offset=(zone[0]==='-'?-1:1)*(zh*60+zm);
  }
  const date=new Date(0);date.setUTCFullYear(year,month-1,day);date.setUTCHours(hour,minute,sec,ms);
  const result=date.getTime()-offset*60000;
  if(!Number.isFinite(result)||Math.abs(result)>Number(maxDate))err('time');
  return result;
}
export function timestamp(raw,format){
  const s=input(raw).trim();if(s.length>80)err('time');
  let ms;
  if(format==='iso')ms=isoDate(s);
  else if(format==='ms'){
    if(!/^[+-]?\d+$/.test(s))err('time');
    ms=checkedMs(BigInt(s));
  }else if(format==='seconds'){
    const m=s.match(/^([+-]?)(\d+)(?:\.(\d{1,3}))?$/);if(!m)err('time');
    const n=BigInt(m[2])*1000n+BigInt((m[3]||'').padEnd(3,'0'));
    ms=checkedMs(m[1]==='-'?-n:n);
  }else err('invalid');
  const n=BigInt(ms),abs=n<0n?-n:n,part=abs%1000n;
  const seconds=(n<0n?'-':'')+(abs/1000n).toString()+(part?'.'+part.toString().padStart(3,'0').replace(/0+$/,''):'');
  return {iso:new Date(ms).toISOString(),seconds,milliseconds:n.toString()};
}
const finite=(x,min,max)=>{const n=Number(x);if(!Number.isFinite(n)||n<min||n>max)err('color');return n};
const round=x=>Number(x.toFixed(2));
function rgbFromHsl(h,s,l){
  h=((h%360)+360)%360;s/=100;l/=100;
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  const group=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return group.map(v=>Math.max(0,Math.min(255,Math.round((v+m)*255))));
}
function hslFromRgb(rgb){
  const [r,g,b]=rgb.map(v=>v/255),hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
  let h=0,s=0;
  if(d){s=d/(1-Math.abs(2*l-1));h=hi===r?(g-b)/d+(g<b?6:0):hi===g?(b-r)/d+2:(r-g)/d+4;h*=60}
  return [round(h),round(s*100),round(l*100)];
}
export function parseColor(raw){
  const s=input(raw).trim();if(s.length>128)err('color');let rgb,m;
  if((m=s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i))){
    let digits=m[1];if(digits.length===3)digits=digits.split('').map(c=>c+c).join('');
    rgb=[0,2,4].map(i=>parseInt(digits.slice(i,i+2),16));
  }else if((m=s.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i)))rgb=m.slice(1).map(x=>finite(x,0,255));
  else if((m=s.match(/^hsl\(\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%\s*\)$/i))){
    const h=Number(m[1]);if(!Number.isFinite(h)||Math.abs(h)>1e6)err('color');
    rgb=rgbFromHsl(h,finite(m[2],0,100),finite(m[3],0,100));
  }else err('color');
  const hsl=hslFromRgb(rgb);
  return {hex:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase(),rgb:'rgb('+rgb.join(', ')+')',hsl:'hsl('+hsl[0]+', '+hsl[1]+'%, '+hsl[2]+'%)'};
}
export function colorPalette(raw){
  const lines=input(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(!lines.length||lines.length>32)err('colorLimit');
  return lines.map(parseColor);
}

const strings={
  title:['Инструменты разработчика','Developer toolkit','Інструменти розробника'],
  note:['Всё работает локально; введённые данные не отправляются и не сохраняются. Не вставляйте секреты без необходимости.','Everything works locally; input is neither sent nor saved. Avoid entering secrets unnecessarily.','Усе працює локально; введені дані не надсилаються й не зберігаються. Не вводьте секрети без потреби.'],
  data:['JSON ↔ CSV','JSON ↔ CSV','JSON ↔ CSV'],
  dataNote:['Только массив плоских объектов. CSV → JSON сохраняет значения строками; null и отсутствующие поля экспортируются пустыми. Апостроф защищает формульные строки в CSV.','Flat object arrays only. CSV → JSON keeps strings; null and missing fields export as empty. Formula-like CSV text is prefixed with an apostrophe.','Лише масив пласких об’єктів. CSV → JSON зберігає рядки; null і відсутні поля експортуються порожніми. Апостроф захищає формульні рядки в CSV.'],
  url:['URL-компонент','URL component','URL-компонент'],
  urlNote:['Кодирование компонента URL, не целого адреса. Символ + при декодировании остаётся плюсом.','Encodes a URL component, not a whole address. A + stays a plus when decoded.','Кодування компонента URL, не всієї адреси. Символ + при декодуванні лишається плюсом.'],
  b64:['UTF-8 Base64','UTF-8 Base64','UTF-8 Base64'],
  b64Note:['Стандартный Base64 с обязательным корректным заполнением; пробелы, некорректный UTF-8 и неканонические данные отклоняются.','Standard Base64 with correct padding; whitespace, invalid UTF-8 and noncanonical data are rejected.','Стандартний Base64 з правильним доповненням; пробіли, некоректний UTF-8 і неканонічні дані відхиляються.'],
  timeTitle:['Время · UTC','Time · UTC','Час · UTC'],
  timeNote:['ISO требует Z или смещение ±чч:мм. Unix-секунды допускают до 3 десятичных знаков, миллисекунды — целые. Единица выбирается явно.','ISO requires Z or an explicit ±hh:mm offset. Unix seconds allow up to 3 decimals; milliseconds are integers. Choose the unit explicitly.','ISO вимагає Z або зміщення ±гг:хх. Unix-секунди допускають до 3 десяткових знаків, мілісекунди — цілі. Одиницю обирайте явно.'],
  palette:['Цветовая палитра','Color palette','Палітра кольорів'],
  paletteNote:['До 32 цветов, по одному на строку: #HEX (3/6 знаков), rgb(r,g,b), hsl(h,s%,l%). Альфа-канал не поддерживается.','Up to 32 colors, one per line: #HEX (3/6 digits), rgb(r,g,b), hsl(h,s%,l%). Alpha is not supported.','До 32 кольорів, один на рядок: #HEX (3/6 знаків), rgb(r,g,b), hsl(h,s%,l%). Альфа-канал не підтримується.'],
  mode:['Направление','Direction','Напрямок'],separator:['Разделитель','Delimiter','Роздільник'],
  comma:['Запятая (,)','Comma (,)','Кома (,)'],semi:['Точка с запятой (;)','Semicolon (;)','Крапка з комою (;)'],tab:['Табуляция','Tab','Табуляція'],
  encode:['Кодировать','Encode','Кодувати'],decode:['Декодировать','Decode','Декодувати'],
  iso:['ISO с зоной','ISO with timezone','ISO із зоною'],seconds:['Unix · секунды','Unix · seconds','Unix · секунди'],ms:['Unix · миллисекунды','Unix · milliseconds','Unix · мілісекунди'],
  source:['Входные данные','Input','Вхідні дані'],result:['Результат','Result','Результат'],convert:['Преобразовать','Convert','Перетворити'],copy:['Скопировать','Copy','Копіювати'],download:['Скачать','Download','Завантажити'],clear:['Очистить','Clear','Очистити'],ok:['Готово','Ready','Готово'],copied:['Скопировано','Copied','Скопійовано'],copyFail:['Буфер недоступен. Выделите текст вручную.','Clipboard unavailable. Select the text manually.','Буфер недоступний. Виділіть текст вручну.'],downloaded:['Файл подготовлен','File prepared','Файл підготовлено'],
  invalid:['Некорректные данные.','Invalid data.','Некоректні дані.'],limit:['Превышен допустимый размер данных.','Data exceeds the size limit.','Перевищено допустимий розмір даних.'],
  unicode:['Некорректная последовательность Unicode/UTF-8.','Invalid Unicode/UTF-8 sequence.','Некоректна послідовність Unicode/UTF-8.'],
  delimiter:['Недопустимый разделитель.','Invalid delimiter.','Недопустимий роздільник.'],
  header:['Недопустимый или повторяющийся заголовок.','Invalid or duplicate header.','Недопустимий або повторюваний заголовок.'],
  cell:['Недопустимое или слишком длинное значение ячейки.','Invalid or oversized cell value.','Недопустиме або задовге значення комірки.'],
  json:['Некорректный JSON.','Invalid JSON.','Некоректний JSON.'],
  shape:['Нужен массив плоских объектов или CSV с одинаковым числом столбцов (до 2000 строк × 128 столбцов).','Use flat objects or uniform CSV (up to 2000 rows × 128 columns).','Потрібні пласкі об’єкти або CSV з однаковою кількістю стовпців (до 2000 рядків × 128 стовпців).'],
  number:['Число вне точного диапазона. Передайте большое целое строкой.','Number outside the exact range. Use a string for large integers.','Число поза точним діапазоном. Передайте велике ціле рядком.'],
  csv:['Некорректные кавычки в CSV.','Invalid CSV quoting.','Некоректні лапки в CSV.'],
  urlError:['Некорректное percent-кодирование URL.','Invalid URL percent-encoding.','Некоректне percent-кодування URL.'],
  base64:['Некорректный или неканонический Base64.','Invalid or noncanonical Base64.','Некоректний або неканонічний Base64.'],
  isoError:['Нужны действительные дата, время и явная зона ISO (Z или ±чч:мм).','Use a valid ISO date/time with an explicit zone (Z or ±hh:mm).','Потрібні дійсні дата, час і явна зона ISO (Z або ±гг:хх).'],
  time:['Некорректная метка времени или вне диапазона.','Invalid or out-of-range timestamp.','Некоректна мітка часу або поза діапазоном.'],
  color:['Недопустимый цвет. Используйте HEX, RGB или HSL.','Invalid color. Use HEX, RGB or HSL.','Недопустимий колір. Використовуйте HEX, RGB або HSL.'],
  colorLimit:['В палитре должно быть от 1 до 32 цветов.','Palette must contain 1–32 colors.','Палітра має містити від 1 до 32 кольорів.']
};
function create(doc,tag,attrs={},children=[]){
  const el=doc.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){if(k==='text')el.textContent=v;else if(k==='class')el.className=v;else el.setAttribute(k,v)}
  el.append(...children);return el;
}
function select(doc,id,options){
  return create(doc,'select',{id},options.map(([value,text])=>create(doc,'option',{value,text})));
}
function field(doc,name,id,control){return create(doc,'label',{for:id},[create(doc,'span',{text:name}),control]);}
function button(doc,text,fn){const b=create(doc,'button',{type:'button',text});b.addEventListener('click',fn);return b}
function download(doc,filename,result,type){
  const url=URL.createObjectURL(new Blob([result],{type:type+';charset=utf-8'}));
  const a=create(doc,'a',{href:url,download:filename});doc.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountDeveloper(container,ctx={}){
  const doc=container.ownerDocument,lang=typeof ctx.lang==='function'?ctx.lang():ctx.lang;
  const index={ru:0,en:1,uk:2}[lang]??0,t=key=>(strings[key]||strings.invalid)[index];
  const root=create(doc,'section',{class:'studio-card'},[create(doc,'h2',{text:t('title')}),create(doc,'p',{text:t('note')})]);
  container.replaceChildren(root);
  function card(config){
    const pre='studio-dev-'+config.id,c=create(doc,'section',{class:'studio-card'},[create(doc,'h3',{text:t(config.title)}),create(doc,'p',{text:t(config.note)})]);
    const controls=create(doc,'div',{class:'studio-fields'}),source=create(doc,'textarea',{id:pre+'-source',rows:config.rows||5,maxlength:String(MAX_INPUT),spellcheck:'false',autocomplete:'off'});
    source.value=config.example||'';source.style.width='100%';source.style.boxSizing='border-box';
    const result=create(doc,'textarea',{id:pre+'-result',rows:5,readonly:'readonly',spellcheck:'false',wrap:'soft',autocomplete:'off'});
    result.style.width='100%';result.style.boxSizing='border-box';
    const status=create(doc,'p',{role:'status','aria-live':'polite'}),actions=create(doc,'div',{class:'studio-actions'});
    const refs={};
    for(const item of config.selects||[]){
      const el=select(doc,pre+'-'+item.name,item.options.map(([value,label])=>[value,item.literal?label:t(label)]));
      refs[item.name]=el;controls.append(field(doc,t(item.label),el.id,el));
    }
    let valid=false, rawResult='';
    const swatches=create(doc,'div',{class:'studio-fields'});
    function invalidate(){valid=false;rawResult='';result.value='';status.textContent='';swatches.replaceChildren();copy.disabled=exportBtn.disabled=true}
    const run=button(doc,t('convert'),()=>{
      invalidate();
      try{
        const r=config.run(source.value,refs);
        const value=typeof r==='string'?r:r.text;
        rawResult=value;result.value=value;valid=true;status.textContent=t('ok');copy.disabled=exportBtn.disabled=false;
        if(r.colors)for(const color of r.colors){
          const item=create(doc,'div',{class:'studio-card'},[create(doc,'strong',{text:color.hex}),create(doc,'p',{text:color.rgb}),create(doc,'p',{text:color.hsl})]);
          const sample=create(doc,'div',{role:'img','aria-label':color.hex});sample.style.height='52px';sample.style.backgroundColor=color.hex;sample.style.border='1px solid currentColor';sample.style.borderRadius='8px';item.prepend(sample);swatches.append(item);
        }
      }catch(e){status.textContent=t(({url:'urlError',iso:'isoError'})[e.message]||e.message)}
    });
    const copy=button(doc,t('copy'),async()=>{
      if(!valid)return;
      try{await doc.defaultView.navigator.clipboard.writeText(rawResult);status.textContent=t('copied')}catch{result.focus();result.select();status.textContent=t('copyFail')}
    });
    const exportBtn=button(doc,t('download'),()=>{
      if(!valid)return;
      const [name,type]=config.file(refs);
      download(doc,name,rawResult,type);status.textContent=t('downloaded');
    });
    const clear=button(doc,t('clear'),()=>{source.value='';invalidate();source.focus()});
    copy.disabled=exportBtn.disabled=true;
    source.addEventListener('input',invalidate);
    for(const ref of Object.values(refs))ref.addEventListener('change',invalidate);
    actions.append(run,copy,exportBtn,clear);
    c.append(controls,field(doc,t('source'),source.id,source),actions,status,field(doc,t('result'),result.id,result),swatches);root.append(c);
  }
  card({id:'data',title:'data',note:'dataNote',example:'[{"name":"Ada","value":12}]',
    selects:[{name:'mode',label:'mode',literal:true,options:[['json','JSON → CSV'],['csv','CSV → JSON']]},{name:'delimiter',label:'separator',options:[[',','comma'],[';','semi'],['\t','tab']]}],
    run:(raw,r)=>r.mode.value==='json'?jsonToCsv(raw,r.delimiter.value):csvToJson(raw,r.delimiter.value),file:r=>r.mode.value==='json'?['converted.csv','text/csv']:['converted.json','application/json']});
  const directions=[{name:'mode',label:'mode',options:[['encode','encode'],['decode','decode']]}];
  card({id:'url',title:'url',note:'urlNote',example:'Hello 🌍 + &=?',selects:directions,run:(raw,r)=>r.mode.value==='encode'?urlEncode(raw):urlDecode(raw),file:()=>['url-component.txt','text/plain']});
  card({id:'base64',title:'b64',note:'b64Note',example:'Привіт 🌍',selects:directions,run:(raw,r)=>r.mode.value==='encode'?utf8ToBase64(raw):base64ToUtf8(raw),file:()=>['base64.txt','text/plain']});
  card({id:'time',title:'timeTitle',note:'timeNote',example:'2026-01-01T12:00:00+03:00',rows:2,
    selects:[{name:'mode',label:'mode',options:[['iso','iso'],['seconds','seconds'],['ms','ms']]}],
    run:(raw,r)=>{const d=timestamp(raw,r.mode.value);return 'ISO (UTC): '+d.iso+'\n'+t('seconds')+': '+d.seconds+'\n'+t('ms')+': '+d.milliseconds},file:()=>['timestamp.txt','text/plain']});
  card({id:'palette',title:'palette',note:'paletteNote',example:'#6346EF\nrgb(20, 180, 160)\nhsl(42, 90%, 55%)',
    run:raw=>{const colors=colorPalette(raw);return {colors,text:JSON.stringify(colors,null,2)}},file:()=>['palette.json','application/json']});
}
