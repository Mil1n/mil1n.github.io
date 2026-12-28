export const LIMITS=Object.freeze({rows:60,cols:16,cells:960,cell:400,text:220000,importBytes:4*1024*1024,zipBytes:12*1024*1024,zipEntries:100,depth:36,steps:12000});
const err=code=>{throw Object.assign(new Error(code),{code})};
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
export const colName=i=>String.fromCharCode(65+i);
export const address=(row,col)=>colName(col)+(row+1);
export function parseAddress(s){const m=String(s).toUpperCase().match(/^\$?([A-P])\$?([1-9]\d?)$/);if(!m)return null;const col=m[1].charCodeAt(0)-65,row=Number(m[2])-1;return row<LIMITS.rows?{row,col,key:address(row,col)}:null}
export const emptyWorkbook=()=>({version:1,rows:24,cols:10,cells:{}});
export function validateWorkbook(v){
 if(!isObj(v)||v.version!==1||!Number.isInteger(v.rows)||!Number.isInteger(v.cols)||v.rows<1||v.cols<1||v.rows>LIMITS.rows||v.cols>LIMITS.cols||!isObj(v.cells))err('invalid');
 const cells={};let sum=0;for(const [k,val] of Object.entries(v.cells)){
  const a=parseAddress(k);if(!a||a.key!==k||a.row>=v.rows||a.col>=v.cols||typeof val!=='string'||val.length>LIMITS.cell)err('invalid');
  sum+=val.length;if(sum>LIMITS.text)err('limit');if(val!=='')cells[k]=val
 }if(Object.keys(cells).length>LIMITS.cells)err('limit');return{version:1,rows:v.rows,cols:v.cols,cells}
}
export function setCell(book,key,value){const a=parseAddress(key);if(!a||a.row>=book.rows||a.col>=book.cols)err('ref');const cells={...book.cells};value=String(value);if(value==='')delete cells[a.key];else cells[a.key]=value;return validateWorkbook({...book,cells})}
const isError=x=>typeof x==='string'&&/^#(?:REF!|CYCLE!|DIV\/0!|VALUE!|NAME\?|LIMIT!|NUM!)$/.test(x);
const numeric=x=>{if(typeof x==='number')return x;if(x===''||x===undefined)return 0;if(isError(x))err(x);if(typeof x==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x.trim())){const n=Number(x);if(Number.isFinite(n))return n}err('#VALUE!')};
const finite=n=>{if(!Number.isFinite(n)||Math.abs(n)>1e100)err('#NUM!');return n};
const functions=new Set(['SUM','AVERAGE','MIN','MAX','COUNT','ROUND','ABS']);
function lex(s){
 if(s.length>LIMITS.cell)err('#LIMIT!');const out=[];let i=0;
 while(i<s.length){const c=s[i];if(/\s/.test(c)){i++;continue}
  const rest=s.slice(i),num=rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);
  if(num){out.push({kind:'number',value:finite(Number(num[0]))});i+=num[0].length;continue}
  const id=rest.match(/^\$?[A-Za-z]+\$?\d*/);
  if(id){const token=id[0].trim().toUpperCase();out.push({kind:'id',value:token});i+=id[0].length;continue}
  if('+-*/^(),:'.includes(c)){out.push({kind:c,value:c});i++;continue}err('#VALUE!')
 }out.push({kind:'eof'});return out
}
export function parseFormula(raw){
 if(typeof raw!=='string'||!raw.startsWith('='))err('#VALUE!');
 const tokens=lex(raw.slice(1));let at=0,depth=0;
 const peek=()=>tokens[at],take=k=>peek().kind===k?tokens[at++]:null,need=k=>{const x=take(k);if(!x)err('#VALUE!');return x};
 const nested=fn=>{if(++depth>LIMITS.depth)err('#LIMIT!');try{return fn()}finally{depth--}};
 function atom(){return nested(()=>{
  if(take('(')){const a=expr();need(')');return a}
  const num=take('number');if(num)return{type:'number',value:num.value};
  const id=take('id');if(!id)err('#VALUE!');
  if(take('(')){
   if(!functions.has(id.value))err('#NAME?');const args=[];
   if(!take(')')){do{args.push(expr());if(args.length>100)err('#LIMIT!')}while(take(','));need(')')}
   return{type:'call',name:id.value,args}
  }
  const a=parseAddress(id.value);if(!a)err('#REF!');
  if(take(':')){const b=parseAddress(need('id').value);if(!b)err('#REF!');return{type:'range',a,b}}
  return{type:'ref',key:a.key}
 })}
 function power(){let left=atom();if(take('^'))left={type:'binary',op:'^',left,right:nested(unary)};return left}
 function unary(){if(take('+'))return nested(unary);if(take('-'))return{type:'neg',value:nested(unary)};return power()}
 function mul(){let left=unary();while(peek().kind==='*'||peek().kind==='/'){const op=tokens[at++].kind;left={type:'binary',op,left,right:unary()}}return left}
 function expr(){let left=mul();while(peek().kind==='+'||peek().kind==='-'){const op=tokens[at++].kind;left={type:'binary',op,left,right:mul()}}return left}
 const tree=expr();need('eof');return tree
}
export function calculator(book){
 const memo=new Map(),parsing=new Map(),visiting=new Set();
 function cell(k,budget){
  if(memo.has(k))return memo.get(k);const a=parseAddress(k);
  if(!a||a.row>=book.rows||a.col>=book.cols)return '#REF!';
  if(visiting.has(k))return '#CYCLE!';
  if(visiting.size>=LIMITS.depth)return '#LIMIT!';
  const raw=book.cells[k]||'';if(!raw.startsWith('=')){
   const out=raw.startsWith("'")?raw.slice(1):raw.trim()!==''&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw.trim())?Number(raw):raw;
   memo.set(k,typeof out==='number'&&(!Number.isFinite(out)||Math.abs(out)>1e100)?'#NUM!':out);return memo.get(k)
  }
  visiting.add(k);let result;
  try{let tree=parsing.get(k);if(!tree){tree=parseFormula(raw);parsing.set(k,tree)}
   result=evaluate(tree,budget);if(Array.isArray(result))err('#VALUE!');if(typeof result==='number')finite(result)
  }catch(e){result=String(e.code||'#VALUE!').startsWith('#')?e.code:'#VALUE!'}finally{visiting.delete(k)}
  memo.set(k,result);return result
 }
 function evaluate(node,b){
  if(--b.left<0)err('#LIMIT!');
  if(node.type==='number')return node.value;
  if(node.type==='ref'){const value=cell(node.key,b);if(isError(value))err(value);return value}
  if(node.type==='range'){
   const values=[];for(let r=Math.min(node.a.row,node.b.row);r<=Math.max(node.a.row,node.b.row);r++)for(let c=Math.min(node.a.col,node.b.col);c<=Math.max(node.a.col,node.b.col);c++){
    if(--b.left<0)err('#LIMIT!');const v=cell(address(r,c),b);if(isError(v))err(v);values.push(v)
   }return values
  }
  if(node.type==='neg')return finite(-numeric(evaluate(node.value,b)));
  if(node.type==='binary'){
   const a=numeric(evaluate(node.left,b)),z=numeric(evaluate(node.right,b));if(node.op==='/'&&z===0)err('#DIV/0!');
   return finite(node.op==='+'?a+z:node.op==='-'?a-z:node.op==='*'?a*z:node.op==='/'?a/z:a**z)
  }
  if(node.type==='call'){
   const args=node.args.map(a=>evaluate(a,b)),all=args.flat();
   if(node.name==='ABS'||node.name==='ROUND'){
    if(args.length!==(node.name==='ABS'?1:2)||args.some(Array.isArray))err('#VALUE!');
    const x=numeric(args[0]);if(node.name==='ABS')return Math.abs(x);
    const places=numeric(args[1]);if(!Number.isInteger(places)||Math.abs(places)>12)err('#VALUE!');const factor=10**places;return finite(Math.sign(x)*Math.round(Math.abs(x)*factor)/factor)
   }
   const nums=all.filter(v=>typeof v==='number');if(node.name==='COUNT')return nums.length;
   if(node.name==='SUM')return finite(nums.reduce((a,v)=>a+v,0));
   if(!nums.length)return node.name==='AVERAGE'?'#DIV/0!':0;
   return finite(node.name==='AVERAGE'?nums.reduce((a,v)=>a+v,0)/nums.length:node.name==='MIN'?Math.min(...nums):Math.max(...nums))
  }err('#VALUE!')
 }
 return k=>cell(k,{left:LIMITS.steps})
}
export function displayValue(v){if(typeof v==='number')return String(Number(v.toPrecision(12)));return String(v??'')}
export function fromRows(rows,{literal=true}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>LIMITS.rows||rows.some(r=>!Array.isArray(r)||r.length>LIMITS.cols))err('limit');
 const cols=Math.max(1,...rows.map(r=>r.length)),cells={};
 for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
  const v=rows[r][c];if(v===null||v===undefined||v==='')continue;let raw=String(v);
  if(literal&&raw.startsWith('='))raw="'"+raw;if(raw.length>LIMITS.cell)err('limit');cells[address(r,c)]=raw
 }return validateWorkbook({version:1,rows:Math.max(1,rows.length),cols,cells})
}
export function parseCSV(text){
 if(typeof text!=='string'||text.length>LIMITS.importBytes)err('limit');if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
 const first=text.split(/\r?\n/,1)[0],sep=first.includes('\t')?'\t':first.includes(';')&&!first.includes(',')?';':',';
 const rows=[];let row=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false;if(row.length>LIMITS.cols)err('limit')};
 const finish=()=>{push();rows.push(row);row=[];if(rows.length>LIMITS.rows)err('limit')};
 for(let i=0;i<text.length;i++){
  const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c}
  else if(c===sep)push();else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;finish()}
  else if(c==='"'&&!field&&!closed)quoted=true;
  else if(closed||c==='"')err('invalid');else field+=c;
  if(field.length>LIMITS.cell)err('limit')
 }if(quoted)err('invalid');if(field||row.length||!rows.length||closed)finish();
 return fromRows(rows)
}
function csvCell(value){let s=displayValue(value);if(typeof value!=='number'&&(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
export function exportCSV(book){const calc=calculator(book);return '\ufeff'+Array.from({length:book.rows},(_,r)=>Array.from({length:book.cols},(_,c)=>csvCell(calc(address(r,c)))).join(',')).join('\r\n')}
export function workHoursTemplate(lang='ru'){
 const b={version:1,rows:35,cols:10,cells:{}},c=b.cells;
 const labels=lang==='en'?['Date','Start (h)','End (h)','Break (h)','Work hours','Rate','Pay','Notes','Hourly rate','']:['Дата','Начало (ч)','Конец (ч)','Перерыв (ч)','Часы работы','Ставка','Оплата','Заметки','Ставка/час',''];
 labels.forEach((v,i)=>{if(v)c[address(0,i)]=v});
 for(let r=2;r<=32;r++){c['E'+r]='=MAX(0,C'+r+'-B'+r+'-D'+r+')';c['F'+r]='=I2';c['G'+r]='=E'+r+'*F'+r}
 c.A33=lang==='en'?'Total':'Итого';c.E33='=SUM(E2:E32)';c.G33='=SUM(G2:G32)';c.A35=lang==='en'?'Use decimal hours (8.5 = 08:30). For overnight, add 24 to the end.':'Часы десятичные (8.5 = 08:30). Ночная смена: к окончанию прибавь 24.';
 return validateWorkbook(b)
}
