export const CATEGORY = Object.freeze({
  income: ['salary','business','otherIncome'],
  expense: ['food','housing','transport','shopping','health','entertainment','installments','otherExpense']
});
export const MAX_AMOUNT = 1_000_000_000_000, MAX_ITEMS = 5000;
export const empty = () => ({version:1,currency:'RUB',records:[],budgets:[],goals:[],installments:[]});
const validId = x => typeof x==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x);
const validText = (x,max=120) => typeof x==='string' && x.length<=max && x.trim().length>0;
const validAmount = (x,zero=false) => Number.isSafeInteger(x)&&x>=(zero?0:1)&&x<=MAX_AMOUNT;
export function isDate(d){
  if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<'1900-01-01'||d>'2199-12-31')return false;
  const n=Date.parse(d+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d;
}
export function localDate(date=new Date()){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function parseAmount(raw,{zero=false}={}){
  const value=String(raw).trim().replace(/ /g,'').replace(',','.');
  if(!/^\d{1,11}(\.\d{1,2})?$/.test(value))throw new Error('amount');
  const [whole,fraction='']=value.split('.');
  const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!validAmount(n,zero))throw new Error('amount');return n;
}
export const asInput = n => (n/100).toFixed(2);
export function formatMoney(n,lang='ru'){
  return new Intl.NumberFormat(lang==='en'?'en-US':'ru-RU',{style:'currency',currency:'RUB'}).format(n/100);
}
const require = (condition) => {if(!condition)throw new Error('invalid')};
export function validate(data){
  require(data && data.version===1 && data.currency==='RUB');
  const result=empty(), ids=new Set();
  for(const key of ['records','budgets','goals','installments']){
    require(Array.isArray(data[key])&&data[key].length<=MAX_ITEMS);
    for(const obj of data[key]){
      require(obj&&validId(obj.id)&&!ids.has(obj.id));ids.add(obj.id);
      if(key==='records'){
        require(Object.hasOwn(CATEGORY,obj.type)&&CATEGORY[obj.type].includes(obj.category)&&isDate(obj.date)&&validAmount(obj.amount)&&typeof obj.note==='string'&&obj.note.length<=200);
        const row={id:obj.id,type:obj.type,category:obj.category,date:obj.date,amount:obj.amount,note:obj.note};
        if(obj.installmentId!==undefined){require(validId(obj.installmentId)&&obj.type==='expense'&&obj.category==='installments');row.installmentId=obj.installmentId}
        result.records.push(row);
      }else if(key==='budgets'){
        require(CATEGORY.expense.includes(obj.category)&&validAmount(obj.limit)&&!result.budgets.some(x=>x.category===obj.category));result.budgets.push({id:obj.id,category:obj.category,limit:obj.limit});
      }else if(key==='goals'){
        require(validText(obj.name)&&validAmount(obj.target)&&validAmount(obj.saved,true)&&obj.saved<=obj.target);
        result.goals.push({id:obj.id,name:obj.name,target:obj.target,saved:obj.saved});
      }else{
        require(validText(obj.name)&&validAmount(obj.total)&&validAmount(obj.monthly)&&obj.monthly<=obj.total&&validAmount(obj.initialPaid,true)&&obj.initialPaid<=obj.total&&Number.isInteger(obj.dueDay)&&obj.dueDay>=1&&obj.dueDay<=31);
        result.installments.push({id:obj.id,name:obj.name,total:obj.total,monthly:obj.monthly,initialPaid:obj.initialPaid,dueDay:obj.dueDay});
      }
    }
  }
  const byId=new Map(result.installments.map(x=>[x.id,x]));
  for(const r of result.records)if(r.installmentId)require(byId.has(r.installmentId));
  for(const inst of result.installments)require(remaining(result,inst)>=0);
  return result;
}
export function monthlyTotals(data,month){
  const records=data.records.filter(r=>r.date.slice(0,7)===month);
  let income=0,expense=0;const byCategory=Object.fromEntries(CATEGORY.expense.map(c=>[c,0]));
  for(const r of records){if(r.type==='income')income+=r.amount;else{expense+=r.amount;byCategory[r.category]+=r.amount}}
  return {income,expense,balance:income-expense,byCategory,records};
}
export function paid(data,inst){return inst.initialPaid+data.records.reduce((n,r)=>n+(r.installmentId===inst.id?r.amount:0),0)}
export const remaining=(data,inst)=>inst.total-paid(data,inst);
export function payment(data,id,amount,date,newId){
  const inst=data.installments.find(i=>i.id===id);
  if(!inst||!validAmount(amount)||amount>remaining(data,inst)||!isDate(date))throw new Error('invalid');
  return validate({...data,records:[...data.records,{id:newId,type:'expense',category:'installments',date,amount,note:inst.name,installmentId:id}]});
}
export function csvCell(value){
  let x=String(value??'');
  if(/^[\s\uFEFF]*[=+\-@]/.test(x)||/^[\t\r\n]/.test(x))x="'"+x;
  return '"'+x.replaceAll('"','""')+'"';
}
export function exportCSV(records){
  return '\uFEFF'+[['date','type','category','amount_RUB','note','installment_id'],...records.map(r=>[r.date,r.type,r.category,asInput(r.amount),r.note,r.installmentId||''])].map(row=>row.map(csvCell).join(',')).join('\r\n');
}
