// Standalone educational programmer/electronics modes for MIL1N Math Studio.
// No external dependencies, no eval, no device access.
const WIDTHS = [8, 16, 32, 64, 128];
const RADICES = [2, 8, 10, 16];
const OPS = ['CONVERT','AND','OR','XOR','NOT','ADD','SUB','MUL','SHL','SHR','LSR','ROL','ROR'];
const needWordWidth = width => {
  if (!WIDTHS.includes(width)) throw new RangeError('Разрядность: 8, 16, 32, 64 или 128 бит.');
  return BigInt(width);
};
export function wordMask(width) {
  return (1n << needWordWidth(width)) - 1n;
}
function asRaw(value, width) {
  const max = wordMask(width);
  if (typeof value !== 'bigint' || value < 0n || value > max) throw new RangeError('Значение не помещается в выбранную разрядность.');
  return value;
}
function asSigned(raw, width) {
  asRaw(raw, width);
  const modulus = 1n << BigInt(width);
  return raw >= modulus / 2n ? raw - modulus : raw;
}
export function parseWord(input, radix, width, signed = false) {
  const bits = needWordWidth(width), mod = 1n << bits;
  if (!RADICES.includes(radix)) throw new RangeError('Неизвестная система счисления.');
  if (typeof input !== 'string' || input.length > 512) throw new Error('Введи число длиной до 512 символов.');
  let value = input.trim();
  let sign = 1n;
  if (radix === 10 && /^[+-]/.test(value)) {
    if (value[0] === '-') sign = -1n;
    value = value.slice(1);
  }
  const prefix = {2:'0b',8:'0o',16:'0x'}[radix];
  if (prefix && value.toLowerCase().startsWith(prefix)) value = value.slice(2);
  const patterns = {2:/^[01]+(?:_[01]+)*$/,8:/^[0-7]+(?:_[0-7]+)*$/,10:/^[0-9]+(?:_[0-9]+)*$/,16:/^[0-9a-f]+(?:_[0-9a-f]+)*$/i};
  if (!patterns[radix].test(value)) throw new Error('Некорректные цифры для выбранной системы счисления.');
  let n = 0n;
  for (const char of value.replaceAll('_','').toLowerCase()) {
    n = n * BigInt(radix) + BigInt('0123456789abcdef'.indexOf(char));
    // Stop oversized intermediate values early.
    if (n > mod) throw new RangeError('Переполнение выбранной разрядности.');
  }
  n *= sign;
  if (radix === 10 && signed) {
    if (n < -mod/2n || n >= mod/2n) throw new RangeError('Число вне диапазона знакового целого.');
    return n < 0n ? mod+n : n;
  }
  if (n < 0n || n >= mod) throw new RangeError('Число вне диапазона беззнакового слова.');
  return n;
}
export function formatWord(raw, width, signed = false) {
  asRaw(raw, width);
  const signedValue=asSigned(raw,width);
  return {
    bin:raw.toString(2).padStart(width,'0'),
    oct:raw.toString(8).padStart(Math.ceil(width/3),'0'),
    dec:(signed?signedValue:raw).toString(10),
    hex:raw.toString(16).toUpperCase().padStart(Math.ceil(width/4),'0'),
    signed:signedValue.toString(10),
    unsigned:raw.toString(10),
  };
}
export function parseShiftCount(input) {
  if (typeof input !== 'string' || input.length > 80 || !/^[0-9]+(?:_[0-9]+)*$/.test(input.trim())) throw Error('Количество бит — неотрицательное целое в DEC.');
  return BigInt(input.trim().replaceAll('_',''));
}
export function wordOperation(op, a, b, width, signed = false) {
  const bits=needWordWidth(width), mask=wordMask(width);
  a=asRaw(a,width);
  if (!OPS.includes(op)) throw Error('Неизвестная операция.');
  if (op==='CONVERT') return a;
  if (op==='NOT') return (~a)&mask;
  if (['SHL','SHR','LSR','ROL','ROR'].includes(op)) {
    if (typeof b!=='bigint' || b<0n) throw Error('Количество бит — неотрицательное целое.');
    if (op==='ROL' || op==='ROR') {
      const n=b%bits;
      if (n===0n) return a;
      return op==='ROL'?((a<<n)|(a>>(bits-n)))&mask:((a>>n)|(a<<(bits-n)))&mask;
    }
    if (b>=bits) return op==='SHR'&&signed&&asSigned(a,width)<0n?mask:0n;
    if (op==='SHL') return (a<<b)&mask;
    return (((op==='SHR'&&signed)?asSigned(a,width):a)>>b)&mask;
  }
  b=asRaw(b,width);
  if (op==='AND') return a&b;
  if (op==='OR') return a|b;
  if (op==='XOR') return a^b;
  if (op==='ADD') return (a+b)&mask;
  if (op==='SUB') return (a-b)&mask;
  return (a*b)&mask;
}

// Educational DC magnitudes only (limited to 30 V and 10 A).
function nonnegative(value, label) {
  if (typeof value!=='number'||!Number.isFinite(value)||value<0) throw new RangeError(label+': введи конечное число не меньше нуля.');
  return value;
}
function positive(value,label) {
  nonnegative(value,label);
  if (value===0) throw new RangeError(label+': значение должно быть больше нуля.');
  return value;
}
function smallVoltage(v) {
  nonnegative(v,'Напряжение');
  if (v>30) throw new RangeError('Только учебные низковольтные примеры до 30 В.');
  return v;
}
function smallCurrent(v) {
  nonnegative(v,'Ток');
  if (v>10) throw new RangeError('Только учебные примеры тока до 10 А.');
  return v;
}
function finiteResult(value) {
  if (!Number.isFinite(value)) throw new RangeError('Результат слишком велик или не определён.');
  return value;
}
export function parseDecimal(input) {
  if (typeof input !== 'string' || input.length > 64) throw new Error('Введи конечное число.');
  const s=input.trim().replace(',','.');
  if(!/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)) throw Error('Некорректное число; доступны точка или запятая и запись 1e-3.');
  const n=Number(s);
  // Avoid silently turning a non-zero subnormal input into an exact short/zero.
  if(!Number.isFinite(n)||n<0||(n===0&&/[1-9]/.test(s.split(/[eE]/)[0])))throw RangeError('Число вне доступного диапазона.');
  return n;
}
export function solveOhm(mode,a,b) {
  let voltage,current,resistance;
  if (mode==='voltage') {
    current=smallCurrent(a);resistance=nonnegative(b,'Сопротивление');
    voltage=smallVoltage(finiteResult(current*resistance));
  } else if (mode==='current') {
    voltage=smallVoltage(a);resistance=positive(b,'Сопротивление');
    current=smallCurrent(finiteResult(voltage/resistance));
  } else if (mode==='resistance') {
    voltage=smallVoltage(a);current=smallCurrent(positive(b,'Ток'));
    resistance=finiteResult(voltage/current);
  } else throw Error('Неизвестная формула.');
  return {voltage,current,resistance,power:finiteResult(voltage*current)};
}
export function parseResistanceList(text) {
  if(typeof text!=='string'||text.length>2048)throw Error('Список ограничен 2048 символами.');
  // Semicolons or newlines separate values so decimal commas remain unambiguous.
  const terms=text.trim().split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
  if(!terms.length||terms.length>32)throw Error('Укажи от 1 до 32 резисторов.');
  return terms.map(term=>{
    const m=term.match(/^([+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?)\s*(Ом|ом|Ω|Ω|ohm|[кkK](?:Ом|ом|Ω|Ω|ohm)?|[МM](?:Ом|ом|Ω|Ω|ohm)?)?$/);
    if(!m)throw Error('Некорректное сопротивление: '+term);
    const unit=m[2]||'',factor=/^[кkK]/.test(unit)?1000:/^[МM]/.test(unit)?1000000:1;
    return finiteResult(parseDecimal(m[1])*factor);
  });
}
export function equivalentResistance(values, mode) {
  if(!Array.isArray(values)||values.length<1||values.length>32)throw Error('Укажи от 1 до 32 резисторов.');
  values.forEach(v=>nonnegative(v,'Сопротивление'));
  if(mode==='series')return finiteResult(values.reduce((sum,v)=>sum+v,0));
  if(mode!=='parallel')throw Error('Неизвестное соединение.');
  if(values.some(v=>v===0))return 0;
  // Scale by the smallest value to avoid overflow of 1/R for tiny resistances.
  const min=Math.min(...values);
  return finiteResult(min / values.reduce((sum,v)=>sum+min/v,0));
}
export function voltageDivider(vin,r1,r2) {
  smallVoltage(vin);positive(r1,'R1');positive(r2,'R2');
  const scale=Math.max(r1,r2), up=r1/scale, down=r2/scale, ratio=down/(up+down);
  return {voltage:finiteResult(vin*ratio),ratio};
}
export const resistorColors = Object.freeze([
  ['black','Чёрный','#111827',0],
  ['brown','Коричневый','#804215',1],
  ['red','Красный','#db3737',2],
  ['orange','Оранжевый','#f28727',3],
  ['yellow','Жёлтый','#facc15',4],
  ['green','Зелёный','#24a15b',5],
  ['blue','Синий','#2563eb',6],
  ['violet','Фиолетовый','#8b5cf6',7],
  ['gray','Серый','#6b7280',8],
  ['white','Белый','#f8fafc',9],
  ['gold','Золотой','#d9ac42',null],
  ['silver','Серебряный','#a8b7cc',null],
  ['none','Нет полосы','transparent',null]
]);
const digit=Object.fromEntries(resistorColors.filter(x=>x[3]!==null).map(x=>[x[0],x[3]]));
const tolerance={brown:1,red:2,green:0.5,blue:0.25,violet:0.1,gray:0.05,gold:5,silver:10,none:20};
export function decodeResistorBands(bands) {
  if(!Array.isArray(bands)||![4,5].includes(bands.length))throw Error('Выбери 4 или 5 полос.');
  const digits=bands.slice(0,-2);
  if(digits[0]==='black'||digits.some(c=>!Object.hasOwn(digit,c)))throw Error('Недопустимый цвет цифры.');
  const multiplier=bands[bands.length-2];
  const factor=Object.hasOwn(digit,multiplier)?10**digit[multiplier]:multiplier==='gold'?0.1:multiplier==='silver'?0.01:null;
  const tol=tolerance[bands.at(-1)];
  if(factor===null||!Object.hasOwn(tolerance,bands.at(-1)))throw Error('Недопустимый множитель или допуск.');
  const nominal=digits.reduce((v,c)=>v*10+digit[c],0)*factor;
  return {ohms:nominal,tolerance:tol,min:nominal*(1-tol/100),max:nominal*(1+tol/100)};
}
const fmt=new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:10,useGrouping:false});
function showNumber(n) { return n!==0 && (Math.abs(n)<1e-6||Math.abs(n)>=1e12)?n.toExponential(6).replace(/\.?0+e/,'e'):fmt.format(n); }
function showResistance(n) {
  if(n>=1e9)return showNumber(n/1e9)+' ГОм';
  if(n>=1e6)return showNumber(n/1e6)+' МОм';
  if(n>=1e3)return showNumber(n/1e3)+' кОм';
  return showNumber(n)+' Ом';
}
function showCurrent(n) { return n!==0&&n<1e-3?showNumber(n*1e6)+' мкА':n<1?showNumber(n*1e3)+' мА':showNumber(n)+' А'; }
function showVoltage(n) {return n!==0&&n<1?showNumber(n*1e3)+' мВ':showNumber(n)+' В';}
function node(doc,tag,props={},children=[]) {
  const el=doc.createElement(tag);
  for(const [k,v] of Object.entries(props)){
    if(k==='text')el.textContent=v;
    else if(k==='class')el.className=v;
    else if(k==='value')el.value=v;
    else el.setAttribute(k,v);
  }
  for(const child of children)el.append(child);
  return el;
}
function label(doc,title,id,control) {
  return node(doc,'label',{for:id},[node(doc,'span',{text:title}),control]);
}
function select(doc,id,options,initial) {
  const el=node(doc,'select',{id});
  for(const [value,text] of options)el.append(node(doc,'option',{value,text}));
  el.value=initial;
  return el;
}
function input(doc,id,value,attrs={}) {return node(doc,'input',{id,type:'text',value,...attrs});}
function card(doc,title,description) {
  return node(doc,'section',{class:'studio-card'},[
    node(doc,'h3',{text:title}),node(doc,'p',{text:description})
  ]);
}
function output(doc,id) {
  const el=node(doc,'pre',{id,class:'studio-output',role:'status','aria-live':'polite','aria-atomic':'true'});
  el.style.whiteSpace='pre-wrap';el.style.overflowWrap='anywhere';
  return el;
}
function action(doc,id,text,onClick) {
  const btn=node(doc,'button',{id,type:'button',text});
  btn.addEventListener('click',onClick);return btn;
}
function updateOutput(el,run,ctx,labelText,inputText) {
  try {
    const result=run();el.textContent=result;
    if(typeof ctx.record==='function')ctx.record({label:labelText,input:inputText,result});
    return result;
  } catch(e) {el.textContent='Ошибка: '+(e instanceof Error?e.message:String(e));return null;}
}
function mountProgrammer(parent,ctx,prefix){
  const doc=parent.ownerDocument,c=card(doc,'Программист','Точные целые BigInt: BIN / OCT / DEC / HEX, дополнительный код и операции с фиксированной шириной.');
  const id=name=>prefix+'-programmer-'+name;
  const width=select(doc,id('width'),WIDTHS.map(x=>[String(x),x+' бит']),'32');
  const sign=select(doc,id('sign'),[['unsigned','Без знака'],['signed','Со знаком (доп. код)']],'unsigned');
  const bases=[[2,'BIN · 2'],[8,'OCT · 8'],[10,'DEC · 10'],[16,'HEX · 16']].map(([a,b])=>[String(a),b]);
  const abase=select(doc,id('abase'),bases,'16'),bbase=select(doc,id('bbase'),bases,'16');
  const a=input(doc,id('a'),'FF',{maxlength:'512',spellcheck:'false',autocomplete:'off'});
  const b=input(doc,id('b'),'0F',{maxlength:'512',spellcheck:'false',autocomplete:'off'});
  const op=select(doc,id('op'),[
    ['CONVERT','Преобразование A'],['AND','AND · A & B'],['OR','OR · A | B'],['XOR','XOR · A ^ B'],['NOT','NOT · ~A'],
    ['ADD','Сложение (mod 2ⁿ)'],['SUB','Вычитание (mod 2ⁿ)'],['MUL','Умножение (mod 2ⁿ)'],
    ['SHL','SHL · A << B'],['SHR','SHR · A >> B по знаковости'],['LSR','LSR · логический вправо'],
    ['ROL','ROL · циклический влево'],['ROR','ROR · циклический вправо']
  ],'CONVERT');
  const blabel=label(doc,'B',id('b'),b),bbaseLabel=label(doc,'Система B',id('bbase'),bbase),hint=node(doc,'p',{text:''});
  const rows=node(doc,'div',{class:'studio-fields'},[
    label(doc,'Разрядность',id('width'),width),label(doc,'Интерпретация DEC',id('sign'),sign),
    label(doc,'Система A',id('abase'),abase),label(doc,'A',id('a'),a),
    label(doc,'Операция',id('op'),op),bbaseLabel,blabel
  ]);
  const result=output(doc,id('result'));
  function syncFields(){
    const unary=['CONVERT','NOT'].includes(op.value),shift=['SHL','SHR','LSR','ROL','ROR'].includes(op.value);
    b.disabled=unary;bbase.disabled=unary||shift;
    bbaseLabel.hidden=unary||shift;blabel.hidden=unary;
    blabel.firstElementChild.textContent=shift?'B · число бит (DEC)':'B';
    hint.textContent='DEC учитывает знаковость; BIN/OCT/HEX — битовый шаблон. '+(shift?'B — неотрицательное десятичное число бит. ':'')+'Результат ограничен выбранной шириной (переполнение отбрасывается).';
  }
  op.addEventListener('change',syncFields);syncFields();
  const calculate=(rec=true)=>updateOutput(result,()=>{
    const w=Number(width.value),s=sign.value==='signed',raw=parseWord(a.value,Number(abase.value),w,s);
    const unary=['CONVERT','NOT'].includes(op.value),shift=['SHL','SHR','LSR','ROL','ROR'].includes(op.value);
    const operand=unary?0n:shift?parseShiftCount(b.value):parseWord(b.value,Number(bbase.value),w,s);
    const f=formatWord(wordOperation(op.value,raw,operand,w,s),w,s);
    return 'BIN  '+f.bin+'\nOCT  '+f.oct+'\nDEC  '+f.dec+'\nHEX  '+f.hex+'\nСо знаком: '+f.signed+'\nБез знака: '+f.unsigned;
  },rec?ctx:{},'Программист · '+op.value,a.value+(['CONVERT','NOT'].includes(op.value)?'':' ; '+b.value));
  c.append(rows,hint,node(doc,'div',{class:'studio-actions'},[action(doc,id('calculate'),'Выполнить',()=>calculate())]),result);
  parent.append(c);calculate(false);
}
function unitFactor(unit){
  const factors={V:1,mV:1e-3,A:1,mA:1e-3,uA:1e-6,ohm:1,kohm:1e3,Mohm:1e6};
  if(!Object.hasOwn(factors,unit))throw Error('Неизвестная единица.');
  return factors[unit];
}
const unitOptions={
  voltage:[['V','В'],['mV','мВ']],
  current:[['A','А'],['mA','мА'],['uA','мкА']],
  resistance:[['ohm','Ом'],['kohm','кОм'],['Mohm','МОм']]
};
function typedQuantity(doc,prefix,title,kind,value,unit) {
  const field=input(doc,prefix+'-value',value,{inputmode:'decimal',maxlength:'64',autocomplete:'off'});
  const units=select(doc,prefix+'-unit',unitOptions[kind],unit);
  return {
    field,units,
    elements:[label(doc,title,prefix+'-value',field),label(doc,'Единица · '+title,prefix+'-unit',units)],
    read(){return finiteResult(parseDecimal(field.value)*unitFactor(units.value));},
    text(){return field.value+' '+units.selectedOptions[0].textContent;}
  };
}
function mountOhm(parent,ctx,prefix){
  const doc=parent.ownerDocument,c=card(doc,'Закон Ома','Учебный расчёт постоянного тока: U = I·R, I = U/R, R = U/I и P = U·I.');
  const id=x=>prefix+'-ohm-'+x;
  const mode=select(doc,id('mode'),[['voltage','Найти напряжение U'],['current','Найти ток I'],['resistance','Найти сопротивление R']],'current');
  const fields=node(doc,'div',{class:'studio-fields'}),result=output(doc,id('result'));
  let a,b;
  function refresh(){
    if(mode.value==='voltage'){a=typedQuantity(doc,id('a'),'Ток I','current','20','mA');b=typedQuantity(doc,id('b'),'Сопротивление R','resistance','220','ohm');}
    else if(mode.value==='resistance'){a=typedQuantity(doc,id('a'),'Напряжение U','voltage','5','V');b=typedQuantity(doc,id('b'),'Ток I','current','20','mA');}
    else{a=typedQuantity(doc,id('a'),'Напряжение U','voltage','5','V');b=typedQuantity(doc,id('b'),'Сопротивление R','resistance','220','ohm');}
    fields.replaceChildren(...a.elements,...b.elements);result.textContent='';
  }
  mode.addEventListener('change',refresh);refresh();
  const run=()=>updateOutput(result,()=>{
    const e=solveOhm(mode.value,a.read(),b.read());
    return 'U = '+showVoltage(e.voltage)+'\nI = '+showCurrent(e.current)+'\nR = '+showResistance(e.resistance)+'\nP = '+showNumber(e.power)+' Вт (идеальная цепь)';
  },ctx,'Закон Ома',a.text()+'; '+b.text());
  c.append(label(doc,'Что найти',id('mode'),mode),fields,node(doc,'div',{class:'studio-actions'},[action(doc,id('calc'),'Рассчитать',run)]),result);
  parent.append(c);
}
function mountNetwork(parent,ctx,prefix){
  const doc=parent.ownerDocument,c=card(doc,'Резисторные цепи','Эквивалентное сопротивление последовательного или параллельного соединения идеальных резисторов.');
  const id=x=>prefix+'-network-'+x,mode=select(doc,id('mode'),[['series','Последовательно'],['parallel','Параллельно']],'series');
  const list=node(doc,'textarea',{id:id('values'),rows:'4',maxlength:'2048',spellcheck:'false'});list.value='100 Ом; 220 Ом; 1 кОм';
  const result=output(doc,id('result'));
  c.append(node(doc,'div',{class:'studio-fields'},[label(doc,'Соединение',id('mode'),mode),label(doc,'Сопротивления (через ; или новую строку)',id('values'),list)]),
    node(doc,'p',{text:'Примеры: 100; 2,2 кОм; 1 МОм. Без единицы — Ом.'}),
    node(doc,'div',{class:'studio-actions'},[action(doc,id('calc'),'Рассчитать',()=>updateOutput(result,()=>{
      const values=parseResistanceList(list.value),equivalent=equivalentResistance(values,mode.value);
      return 'Резисторов: '+values.length+'\nRΣ = '+showResistance(equivalent)+(equivalent===0?'\n0 Ом — идеальный короткий путь в математической модели.':'');
    },ctx,'Резисторная цепь',list.value))]),result);
  parent.append(c);
}
function mountDivider(parent,ctx,prefix){
  const doc=parent.ownerDocument,c=card(doc,'Делитель напряжения','Идеальная модель без нагрузки: Uвых = Uвх × R2 / (R1 + R2). R1 — верхний, R2 — нижний резистор.');
  const id=x=>prefix+'-divider-'+x;
  const v=typedQuantity(doc,id('vin'),'Uвх','voltage','5','V'),r1=typedQuantity(doc,id('r1'),'R1','resistance','10','kohm'),r2=typedQuantity(doc,id('r2'),'R2','resistance','10','kohm');
  const result=output(doc,id('result'));
  c.append(node(doc,'div',{class:'studio-fields'},[...v.elements,...r1.elements,...r2.elements]),
    node(doc,'div',{class:'studio-actions'},[action(doc,id('calc'),'Рассчитать',()=>updateOutput(result,()=>{
      const d=voltageDivider(v.read(),r1.read(),r2.read());
      return 'Uвых = '+showVoltage(d.voltage)+'\nКоэффициент деления: '+showNumber(d.ratio);
    },ctx,'Делитель',v.text()+'; '+r1.text()+'; '+r2.text()))]),result);
  parent.append(c);
}
function mountColors(parent,ctx,prefix){
  const doc=parent.ownerDocument,c=card(doc,'Цветовая маркировка','Четыре и пять полос стандартной маркировки резисторов. Названия цветов доступны без изображения.');
  const id=x=>prefix+'-color-'+x,count=select(doc,id('count'),[['4','4 полосы'],['5','5 полос']],'4'),fields=node(doc,'div',{class:'studio-fields'}),visual=node(doc,'div',{role:'img','aria-label':'Выбранные цвета полос'}),result=output(doc,id('result'));
  visual.style.display='flex';visual.style.flexWrap='wrap';visual.style.gap='6px';visual.style.margin='10px 0';
  let picks=[];
  const opts=filter=>resistorColors.filter(filter).map(([v,n])=>[v,n]);
  function renderBands(){
    visual.replaceChildren();
    for(const pick of picks){
      const color=resistorColors.find(x=>x[0]===pick.value);
      const span=node(doc,'span',{title:color[1],text:color[1]});
      span.style.background=color[2];span.style.color=['white','yellow','gold','silver','none','orange'].includes(pick.value)?'#10131b':'white';
      if(pick.value==='none')span.style.color='inherit';
      span.style.border='1px solid #718096';span.style.padding='5px';span.style.borderRadius='4px';span.style.fontSize='12px';
      visual.append(span);
    }
    visual.setAttribute('aria-label','Полосы: '+picks.map(p=>resistorColors.find(x=>x[0]===p.value)[1]).join(', '));
  }
  function fresh(){
    const n=Number(count.value),defaults=n===4?['brown','black','red','gold']:['brown','black','black','red','brown'];
    picks=[];fields.replaceChildren();
    for(let i=0;i<n;i++){
      const isTolerance=i===n-1,isMultiplier=i===n-2;
      const options=isTolerance?opts(x=>Object.hasOwn(tolerance,x[0])):isMultiplier?opts(x=>x[0]!=='none'):opts(x=>x[3]!==null&&(i!==0||x[0]!=='black'));
      const p=select(doc,id('band-'+i),options,defaults[i]);
      p.addEventListener('change',renderBands);picks.push(p);
      fields.append(label(doc,isTolerance?'Допуск':isMultiplier?'Множитель':'Цифра '+(i+1),id('band-'+i),p));
    }
    result.textContent='';renderBands();
  }
  count.addEventListener('change',fresh);fresh();
  c.append(label(doc,'Количество полос',id('count'),count),fields,visual,node(doc,'div',{class:'studio-actions'},[action(doc,id('calc'),'Расшифровать',()=>updateOutput(result,()=>{
    const d=decodeResistorBands(picks.map(x=>x.value));
    return 'R = '+showResistance(d.ohms)+' ± '+showNumber(d.tolerance)+' %\nДиапазон: '+showResistance(d.min)+' — '+showResistance(d.max);
  },ctx,'Цветовая маркировка',picks.map(x=>x.selectedOptions[0].textContent).join(' · ')))]),result);
  parent.append(c);
}
export function mountEngineering(container,ctx={}) {
  if(!container||!container.ownerDocument||typeof container.replaceChildren!=='function')throw Error('Контейнер не найден.');
  const doc=container.ownerDocument;
  const prefix='studio-engineering'+(ctx.mode==='programmer'?'-p':ctx.mode==='electronics'?'-e':'');
  container.replaceChildren();
  if(ctx.mode!=='electronics')mountProgrammer(container,ctx,prefix);
  if(ctx.mode!=='programmer'){
    const note=node(doc,'p',{text:'Учебные примеры идеальных низковольтных цепей (до 30 В, до 10 А). Не предназначено для опасных, сетевых, силовых или специальных применений и не заменяет проверку характеристик компонентов.'});
    container.append(note);mountOhm(container,ctx,prefix);mountNetwork(container,ctx,prefix);mountDivider(container,ctx,prefix);mountColors(container,ctx,prefix);
  }
}
