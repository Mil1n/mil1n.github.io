import {CATEGORY,empty,validate,parseAmount,formatMoney,asInput,localDate,isDate,monthlyTotals,remaining,paid,payment,exportCSV} from './core.mjs';
const $=id=>document.getElementById(id);
const KEY='mil1n.finance.v1', LANG='mil1n.finance.lang';
let lang='ru',data=empty(),storageOK=true,statusKey='';
const strings={
 ru:{tagline:'Личный финансовый журнал',local:'ЛОКАЛЬНО',title:'Твои деньги. Твои правила.',intro:'Доходы, расходы и цели в одном месте. Без подключения банков.',month:'Месяц',income:'Доходы',expense:'Расходы',balance:'Баланс месяца',remaining:'Остаток рассрочек',transactions:'Операции',addRecord:'+ Операция',add:'+ Добавить',chart:'Расходы по категориям',budgets:'Бюджеты',budgetHint:'Месячный лимит каждой категории. Прогресс выбранного месяца.',goals:'Цели',goalHint:'Накопления отмечаются вручную и не изменяют баланс.',installments:'Рассрочки',installmentHint:'Отметь платёж вручную. Он добавится в расходы, не отправляя деньги.',backup:'Резервная копия',privacy:'Данные хранятся только в этом браузере, не зашифрованы и не синхронизируются. Экспортируй резервную копию для переноса или восстановления. Не вводи данные банковской карты.',export:'Экспорт JSON',csv:'CSV за месяц',import:'Импорт JSON',clear:'Очистить всё',footer:'Личный журнал, не финансовый совет.',save:'Сохранить',cancel:'Отмена',edit:'Изменить',del:'Удалить',empty:'Пока ничего нет',emptyMonth:'Нет операций в выбранном месяце',emptyChart:'Нет расходов за этот месяц',type:'Тип',category:'Категория',amount:'Сумма, ₽',date:'Дата',note:'Примечание',name:'Название',limit:'Месячный лимит, ₽',target:'Целевая сумма, ₽',saved:'Накоплено, ₽',total:'Полная сумма, ₽',monthly:'Ежемесячный платёж, ₽',initialPaid:'Оплачено ранее, ₽ (до начала учёта)',dueDay:'День платежа (1–31)',pay:'Отметить платёж',paid:'Оплачено',left:'Осталось',payment:'Платёж',due:'День',of:'из',over:'Превышен лимит',done:'Закрыта',linked:'Платёж по рассрочке',linkedHint:'Изменение суммы влияет на остаток рассрочки.',remove:'Подтвердить удаление',confirmRemove:'Удалить выбранную запись? Отменить действие нельзя.',removeInstallment:'Удалить рассрочку? Учтённые расходы останутся, но связь будет удалена.',confirmClear:'Удалить все операции, бюджеты, цели и рассрочки в этом браузере? Сделай резервную копию заранее.',confirm:'Подтвердить',importTitle:'Проверенный импорт',replace:'Заменить текущие данные резервной копией? Текущие записи будут удалены.',importInvalid:'Не удалось прочитать файл. Используй корректную резервную копию Finance (до 5 МБ).',bad:'Проверь поля: сумма, дата, уникальность категории и остаток должны быть допустимыми.',stored:'Данные сохранены',storageError:'Локальное хранилище недоступно или повреждено. Изменения не сохранены; проверь браузер или импортируй копию.',salary:'Зарплата',business:'Работа / бизнес',otherIncome:'Другие доходы',food:'Еда',housing:'Жильё',transport:'Транспорт',shopping:'Покупки',health:'Здоровье',entertainment:'Развлечения',otherExpense:'Прочее',installmentsCategory:'Рассрочки',record:'Операция',budget:'Бюджет',goal:'Цель',installment:'Рассрочка'},
 en:{tagline:'Personal finance journal',local:'LOCAL ONLY',title:'Your money. Your rules.',intro:'Income, expenses and goals in one place. No bank connections.',month:'Month',income:'Income',expense:'Expenses',balance:'Monthly balance',remaining:'Installments remaining',transactions:'Transactions',addRecord:'+ Transaction',add:'+ Add',chart:'Spending by category',budgets:'Budgets',budgetHint:'Monthly category limits. Progress for the selected month.',goals:'Goals',goalHint:'Savings are marked manually and do not change your balance.',installments:'Installments',installmentHint:'Record a payment manually. It becomes an expense without sending money.',backup:'Backup',privacy:'Data stays in this browser, unencrypted and unsynchronized. Export a backup to transfer or restore it. Do not enter bank card details.',export:'Export JSON',csv:'Month CSV',import:'Import JSON',clear:'Clear all',footer:'Personal journal, not financial advice.',save:'Save',cancel:'Cancel',edit:'Edit',del:'Delete',empty:'Nothing here yet',emptyMonth:'No transactions this month',emptyChart:'No expenses this month',type:'Type',category:'Category',amount:'Amount, ₽',date:'Date',note:'Note',name:'Name',limit:'Monthly limit, ₽',target:'Target, ₽',saved:'Saved, ₽',total:'Total amount, ₽',monthly:'Monthly payment, ₽',initialPaid:'Previously paid, ₽ (before tracking)',dueDay:'Payment day (1–31)',pay:'Record payment',paid:'Paid',left:'Remaining',payment:'Payment',due:'Day',of:'of',over:'Limit exceeded',done:'Completed',linked:'Installment payment',linkedHint:'Changing the amount affects the installment balance.',remove:'Confirm deletion',confirmRemove:'Delete this entry? This cannot be undone.',removeInstallment:'Delete installment? Recorded expenses stay, but their links are removed.',confirmClear:'Delete all transactions, budgets, goals and installments from this browser? Export a backup first.',confirm:'Confirm',importTitle:'Validated import',replace:'Replace current data with this backup? Current entries will be removed.',importInvalid:'Unable to read the file. Use a valid Finance backup (up to 5 MB).',bad:'Check the amount, date, category uniqueness and remaining balance.',stored:'Data saved',storageError:'Local storage is unavailable or damaged. Changes were not saved; check the browser or import a backup.',salary:'Salary',business:'Work / business',otherIncome:'Other income',food:'Food',housing:'Housing',transport:'Transport',shopping:'Shopping',health:'Health',entertainment:'Entertainment',otherExpense:'Other',installmentsCategory:'Installments',record:'Transaction',budget:'Budget',goal:'Goal',installment:'Installment'}
};
const t=k=>strings[lang][k]??k, category=c=>t(c==='installments'?'installmentsCategory':c), money=n=>formatMoney(n,lang);
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
try{const saved=localStorage.getItem(KEY);if(saved)data=validate(JSON.parse(saved));lang=(localStorage.getItem(LANG)??localStorage.getItem('mil1n-os:language'))==='en'?'en':'ru'}catch{storageOK=false}
$('month').value=localDate().slice(0,7);
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e};
function announce(key){statusKey=key;$('status').textContent=t(key)}
function store(next,replace=false){
  if(!storageOK&&!replace){announce('storageError');throw new Error('storage')}
  const valid=validate(next);
  try{localStorage.setItem(KEY,JSON.stringify(valid))}catch{announce('storageError');throw new Error('storage')}
  data=valid;storageOK=true;render();announce('stored');
}
const button=(text,handler,danger=false)=>{const b=el('button',danger?'danger':'',text);b.type='button';b.onclick=handler;return b};
function actions(...buttons){const d=el('div','actions');d.append(...buttons);return d}
function row(title,subtitle,amount,cls='',buttons=[]){
  const d=el('div','row'),detail=el('div','detail'),h=el('strong','',title);
  detail.append(h,el('p','sub',subtitle)); d.append(detail);
  if(amount)d.append(el('span','amount '+cls,amount));
  if(buttons.length)d.append(actions(...buttons));return {d,detail};
}
function progress(value,max,over=false){const p=el('progress',over?'over':'');p.max=Math.max(1,max);p.value=Math.min(value,max);p.setAttribute('aria-label',money(value)+' '+t('of')+' '+money(max));return p}
function renderList(id,items,fn,emptyKey='empty'){const d=$(id);d.replaceChildren();if(!items.length)d.append(el('div','empty',t(emptyKey)));else for(const item of items)d.append(fn(item))}
function render(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(x=>x.textContent=t(x.dataset.t));
  $('lang').textContent=lang==='ru'?'EN':'RU';
  $('status').textContent=statusKey?t(statusKey):'';
  $('close').setAttribute('aria-label',t('cancel'));
  const totals=monthlyTotals(data,$('month').value);
  for(const key of ['income','expense','balance'])$(''+key).textContent=money(totals[key]);
  $('balance').className=totals.balance>=0?'positive':'negative';
  $('remaining').textContent=money(data.installments.reduce((n,i)=>n+remaining(data,i),0));
  renderList('records',totals.records.slice().sort((a,b)=>b.date.localeCompare(a.date)),r=>row(category(r.category),[r.date,r.note,r.installmentId?t('linked'):''].filter(Boolean).join(' · '),(r.type==='income'?'+':'−')+money(r.amount),r.type==='income'?'positive':'negative',[button(t('edit'),()=>editRecord(r)),button(t('del'),()=>remove('records',r),true)]).d,'emptyMonth');
  renderList('chart',Object.entries(totals.byCategory).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]),([c,n])=>{const d=el('div','bar');d.append(el('span','',category(c)),el('strong','',money(n)),progress(n,totals.expense));return d},'emptyChart');
  renderList('budgets',data.budgets,b=>{const spent=totals.byCategory[b.category],r=row(category(b.category),money(spent)+' '+t('of')+' '+money(b.limit)+(spent>b.limit?' · '+t('over'):''),'','',[button(t('edit'),()=>editBudget(b)),button(t('del'),()=>remove('budgets',b),true)]);r.detail.append(progress(spent,b.limit,spent>b.limit));return r.d});
  renderList('goals',data.goals,g=>{const r=row(g.name,money(g.saved)+' '+t('of')+' '+money(g.target),'','',[button(t('edit'),()=>editGoal(g)),button(t('del'),()=>remove('goals',g),true)]);r.detail.append(progress(g.saved,g.target));return r.d});
  renderList('installments',data.installments,i=>{const left=remaining(data,i);const r=row(i.name,t('paid')+': '+money(paid(data,i))+' '+t('of')+' '+money(i.total)+' · '+t('monthly')+': '+money(i.monthly)+' · '+t('due')+' '+i.dueDay+' · '+(left?t('left')+': '+money(left):t('done')),'','',[...(left?[button(t('pay'),()=>editPayment(i))]:[]),button(t('edit'),()=>editInstallment(i)),button(t('del'),()=>remove('installments',i),true)]);r.detail.append(progress(paid(data,i),i.total));return r.d});
}
const modal=$('dialog'),fields=$('fields');let commit=null;
function open(title,callback,submit='save'){
  $('modalTitle').textContent=title;fields.replaceChildren();$('formError').textContent='';$('submit').textContent=t(submit);commit=callback;modal.showModal();
}
function field(name,label,value='',type='text',opts={}){
  const l=el('label','',t(label)),input=el(type==='select'?'select':'input');input.name=name;input.id='field-'+name;l.htmlFor=input.id;
  if(type==='select'){for(const [v,caption] of opts.options??[]) {const o=el('option','',caption);o.value=v;input.append(o)}}else{input.type=type;if(type==='text'){input.maxLength=opts.maxLength??120;if(opts.decimal)input.inputMode='decimal'}if(opts.min!==undefined)input.min=opts.min;if(opts.max!==undefined)input.max=opts.max}
  input.value=value;input.required=opts.required!==false;input.disabled=Boolean(opts.disabled);l.append(input);fields.append(l);return input;
}
const amt=(name,label,value=0,zero=false)=>field(name,label,value||zero?asInput(value):'','text',{decimal:true,maxLength:20});
const value=name=>$('field-'+name).value;
const amount=(name,zero=false)=>parseAmount(value(name),{zero});
function upsert(key,item){const exists=data[key].some(x=>x.id===item.id);store({...data,[key]:exists?data[key].map(x=>x.id===item.id?item:x):[...data[key],item]})}
function editRecord(r){
  open(t(r?'edit':'addRecord'),()=>{const linked=r?.installmentId;upsert('records',{id:r?.id??uid(),type:value('type'),category:value('category'),amount:amount('amount'),date:value('date'),note:value('note').trim(),...(linked?{installmentId:linked}:{})})});
  const type=field('type','type',r?.type??'expense','select',{options:[['expense',t('expense')],['income',t('income')]],disabled:!!r?.installmentId});
  const options=()=>CATEGORY[type.value].map(c=>[c,category(c)]);
  const cat=field('category','category',r?.category??'food','select',{options:options(),disabled:!!r?.installmentId});
  type.onchange=()=>{cat.replaceChildren(...options().map(([v,c])=>{const o=el('option','',c);o.value=v;return o}))};
  const today=localDate(),month=$('month').value;
  field('date','date',r?.date??(today.slice(0,7)===month?today:month+'-01'),'date',{min:'1900-01-01',max:'2199-12-31'});
  amt('amount','amount',r?.amount??0);field('note','note',r?.note??'','text',{required:false,maxLength:200});
  if(r?.installmentId)fields.append(el('p','sub',t('linkedHint')));
}
function editBudget(b){
  open(t(b?'edit':'budget'),()=>upsert('budgets',{id:b?.id??uid(),category:value('category'),limit:amount('limit')}));
  const options=CATEGORY.expense.filter(c=>c===b?.category||!data.budgets.some(x=>x.category===c)).map(c=>[c,category(c)]);
  field('category','category',b?.category??options[0]?.[0]??'','select',{options});amt('limit','limit',b?.limit??0);
}
function editGoal(g){
  open(t(g?'edit':'goal'),()=>upsert('goals',{id:g?.id??uid(),name:value('name').trim(),target:amount('target'),saved:amount('saved',true)}));
  field('name','name',g?.name??'');amt('target','target',g?.target??0);amt('saved','saved',g?.saved??0,true);
}
function editInstallment(i){
  open(t(i?'edit':'installment'),()=>upsert('installments',{id:i?.id??uid(),name:value('name').trim(),total:amount('total'),monthly:amount('monthly'),initialPaid:amount('initialPaid',true),dueDay:Number(value('dueDay'))}));
  field('name','name',i?.name??'');amt('total','total',i?.total??0);amt('monthly','monthly',i?.monthly??0);amt('initialPaid','initialPaid',i?.initialPaid??0,true);field('dueDay','dueDay',i?.dueDay??1,'number',{min:1,max:31});
}
function editPayment(i){
  open(t('payment'),()=>store(payment(data,i.id,amount('amount'),value('date'),uid())));
  fields.append(el('p','sub',i.name+' · '+t('left')+': '+money(remaining(data,i))));
  amt('amount','amount',Math.min(i.monthly,remaining(data,i)));field('date','date',localDate(),'date',{min:'1900-01-01',max:'2199-12-31'});
}
function confirmAction(title,text,callback){open(title,callback,'confirm');fields.append(el('p','',text))}
function remove(key,item){confirmAction(t('remove'),t(key==='installments'?'removeInstallment':'confirmRemove'),()=>{const next={...data,[key]:data[key].filter(x=>x.id!==item.id)};if(key==='installments')next.records=data.records.map(r=>{if(r.installmentId!==item.id)return r;const {installmentId,...rest}=r;return rest});store(next)})}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('modalForm').onsubmit=e=>{e.preventDefault();try{commit?.();modal.close()}catch(err){$('formError').textContent=t(err.message==='storage'?'storageError':'bad')}};
$('cancel').onclick=$('close').onclick=()=>modal.close();
$('lang').onclick=()=>{lang=lang==='ru'?'en':'ru';try{localStorage.setItem(LANG,lang)}catch{}render()};
$('month').onchange=()=>{if(!/^\d{4}-\d{2}$/.test($('month').value)||!isDate($('month').value+'-01'))$('month').value=localDate().slice(0,7);render()};
$('addRecord').onclick=()=>editRecord();$('addBudget').onclick=()=>editBudget();$('addGoal').onclick=()=>editGoal();$('addInstallment').onclick=()=>editInstallment();
$('export').onclick=()=>download('mil1n-finance-'+localDate()+'.json',JSON.stringify(data,null,2),'application/json');
$('csv').onclick=()=>download('mil1n-finance-'+$('month').value+'.csv',exportCSV(monthlyTotals(data,$('month').value).records),'text/csv;charset=utf-8');
$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;try{if(f.size>5_000_000)throw Error();const imported=validate(JSON.parse(await f.text()));
  confirmAction(t('importTitle'),t('replace'),()=>store(imported,true));for(const [k,label] of [['records','transactions'],['budgets','budgets'],['goals','goals'],['installments','installments']])fields.append(el('p','sub',t(label)+': '+imported[k].length));
}catch{announce('importInvalid')}};
$('clear').onclick=()=>confirmAction(t('remove'),t('confirmClear'),()=>store(empty(),true));
render();if(!storageOK)announce('storageError');
