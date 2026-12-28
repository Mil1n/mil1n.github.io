// Custom affine conversions, independent of the built-in converter and network.
export const CUSTOM_KEY = 'mil1n.convert-studio.custom.v1';
const LIMIT = 30, UNIT_LIMIT = 40, PAIR_LIMIT = 100, SIZE = 300_000;
const bad = () => { throw new Error('invalid'); };
const str = (v, max=80) => typeof v === 'string' && v.trim().length && v.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(v) ? v.trim().normalize('NFC') : bad();
const key = v => str(v).normalize('NFKC').toLowerCase();
const id = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v) ? v : bad();
const numeric = v => typeof v==='number' && Number.isFinite(v) && Math.abs(v)<=1e100 ? v : bad();
const unique = (list, select) => {const seen = new Set(); for(const v of list){const k=select(v); if(seen.has(k))bad(); seen.add(k);} };
const array = (v,max) => Array.isArray(v)&&v.length<=max ? v : bad();
export const emptyCustom = () => ({version:1,categories:[],pairs:[]});
export function validateCustom(data){
  if(data?.version!==1)bad();
  const categories=array(data.categories,LIMIT).map(c=>{
    const units=array(c.units,UNIT_LIMIT).map(u=>{
      const scale=numeric(u.scale),offset=numeric(u.offset);if(scale<=0 || scale<1e-100)bad();
      return {id:id(u.id),name:str(u.name),scale,offset};
    });
    if(!units.length || units[0].scale!==1 || units[0].offset!==0)bad();
    unique(units,u=>u.id);unique(units,u=>key(u.name));
    return {id:id(c.id),name:str(c.name),units};
  });
  unique(categories,c=>c.id);unique(categories,c=>key(c.name));
  const pairs=array(data.pairs,PAIR_LIMIT).map(p=>{
    const c=categories.find(c=>c.id===p.category); if(!c||!c.units.some(u=>u.id===p.from)||!c.units.some(u=>u.id===p.to)||p.from===p.to)bad();
    return {id:id(p.id),name:str(p.name),category:c.id,from:p.from,to:p.to,amount:numeric(p.amount)};
  });
  unique(pairs,p=>p.id);unique(pairs,p=>key(p.name));
  return {version:1,categories,pairs};
}
export function convertCustom(category, amount, from, to){
  const a=category?.units?.find(u=>u.id===from), b=category?.units?.find(u=>u.id===to);if(!a||!b)bad();
  numeric(amount); if(a.id===b.id)return amount;
  const result=(amount*a.scale+a.offset-b.offset)/b.scale;
  if(!Number.isFinite(result))bad();return result;
}
export function loadCustom(storage=globalThis.localStorage){try{const raw=storage?.getItem(CUSTOM_KEY);return raw&&raw.length<=SIZE?validateCustom(JSON.parse(raw)):emptyCustom();}catch{return emptyCustom();}}
export function saveCustom(data,storage=globalThis.localStorage){try{const s=JSON.stringify(validateCustom(data));if(s.length>SIZE||!storage)return false;storage.setItem(CUSTOM_KEY,s);return true;}catch{return false;}}
export function mergeCustom(existing, incoming){
  const base=validateCustom(existing), add=validateCustom(incoming);
  for(const category of add.categories){
    const match=base.categories.find(c=>c.id===category.id || key(c.name)===key(category.name));
    if(!match){base.categories.push(category);continue;}
    if(match.id!==category.id || key(match.name)!==key(category.name))bad();
    for(const unit of category.units){
      const found=match.units.find(u=>u.id===unit.id || key(u.name)===key(unit.name));
      if(!found){match.units.push(unit);continue;}
      if(found.id!==unit.id || key(found.name)!==key(unit.name)|| found.scale!==unit.scale||found.offset!==unit.offset)bad();
    }
  }
  for(const pair of add.pairs){
    const match=base.pairs.find(p=>p.id===pair.id||key(p.name)===key(pair.name));
    if(!match)base.pairs.push(pair);else if(JSON.stringify(match)!==JSON.stringify(pair))bad();
  }
  return validateCustom(base);
}
const dict={
 ru:['Свои единицы','Категории и избранные преобразования хранятся только в этом браузере.','Категория','Новая категория','Название базовой единицы','Создать','Единицы','Название единицы','Масштаб','Смещение','База = значение × масштаб + смещение. Например, °C из °F: масштаб 5/9 (0,555555555555556), смещение −17,7777777777778.','Добавить единицу','Из','В','Значение','Результат','Поменять местами','Имя пресета','Сохранить пару','Избранные пары','Удалить','Экспорт JSON','Импорт JSON','Нет категорий. Создайте свою!','Недопустимые или конфликтующие данные. Проверьте имена и числа.','Сохранено','Не удалось сохранить данные в браузере. Экспортируйте JSON.','Удалить выбранное и связанные пары?','Импортировано без замены существующих данных.','Базовая единица','Выбрать','Формат: число, десятичная точка или запятая.','Нет сохранённых пар','Безопасное локальное хранилище не является облачной синхронизацией.'],
 en:['Custom units','Categories and favorite conversions stay in this browser.','Category','New category','Base unit name','Create','Units','Unit name','Scale','Offset','Base = value × scale + offset. Example °C from °F: scale 0.555555555555556, offset −17.7777777777778.','Add unit','From','To','Amount','Result','Swap','Preset name','Save pair','Favorite pairs','Delete','Export JSON','Import JSON','No categories. Create your own!','Invalid or conflicting data. Check names and numbers.','Saved','Browser storage failed. Export JSON to keep your data.','Delete selection and associated pairs?','Imported without replacing existing data.','Base unit','Select','Enter a number using decimal point or comma.','No saved pairs','Local storage is not cloud sync.'],
 uk:['Власні одиниці','Категорії та обрані перетворення зберігаються лише в цьому браузері.','Категорія','Нова категорія','Назва базової одиниці','Створити','Одиниці','Назва одиниці','Масштаб','Зсув','База = значення × масштаб + зсув. Приклад °C з °F: масштаб 0,555555555555556, зсув −17,7777777777778.','Додати одиницю','З','У','Значення','Результат','Поміняти місцями','Назва пресета','Зберегти пару','Обрані пари','Видалити','Експорт JSON','Імпорт JSON','Немає категорій. Створіть власну!','Некоректні або конфліктні дані. Перевірте імена та числа.','Збережено','Не вдалося зберегти дані в браузері. Експортуйте JSON.','Видалити вибране та пов’язані пари?','Імпорт без заміни наявних даних завершено.','Базова одиниця','Вибрати','Формат: число, десяткова крапка або кома.','Немає збережених пар','Локальне сховище не є хмарною синхронізацією.']};
const newId=()=>globalThis.crypto?.randomUUID?.()||('local-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
const parse=s=>{const n=String(s).trim().replace(',','.'); if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(n))bad();return numeric(Number(n));};
export function mountCustom(container,ctx={}){
 let storage;try{storage=ctx.storage??globalThis.localStorage;}catch{}let data=loadCustom(storage),category='',from='',to='',amount='1',disposed=false; const drafts={};
 const d=container.ownerDocument, w=d.defaultView;
 const lang=()=>{const l=typeof ctx.lang==='function'?ctx.lang():ctx.lang;return dict[l]?l:'ru';}; const t=i=>dict[lang()][i];
 const node=(tag,text='',cls='')=>{const e=d.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 const panel=node('section','','custom-studio');
 const css=node('style',`.custom-studio{display:grid;gap:12px;min-width:0}.custom-studio .custom-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px;align-items:end}.custom-studio section{border:1px solid currentColor;border-color:color-mix(in srgb,currentColor 20%,transparent);border-radius:12px;padding:12px;min-width:0;display:grid;gap:9px}.custom-studio h2,.custom-studio h3,.custom-studio p{margin:0}.custom-studio label{display:grid;gap:4px;min-width:0}.custom-studio input,.custom-studio select,.custom-studio button{max-width:100%;min-width:0;min-height:44px;font:inherit;color:inherit;box-sizing:border-box}.custom-studio input,.custom-studio select{padding:7px;border:1px solid currentColor;border-radius:8px;background:transparent}.custom-studio option{color:CanvasText;background:Canvas}.custom-studio button{cursor:pointer;border:1px solid currentColor;border-radius:8px;padding:8px 12px;background:transparent}.custom-studio .custom-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;overflow-wrap:anywhere}.custom-studio .custom-value{font-size:clamp(1.2rem,4vw,2rem);font-weight:bold;overflow-wrap:anywhere}.custom-studio .custom-muted{font-size:.875em;opacity:.8}.custom-studio [role=status]{min-height:1.2em;overflow-wrap:anywhere}`);
 container.append(css,panel);
 const button=(label,fn)=>{const e=node('button',label);e.type='button';e.addEventListener('click',fn);return e;};
 const label=(title,el)=>{el.setAttribute('aria-label',title);const e=node('label');e.append(node('span',title),el);return e;};
 const input=(key,title,def='',mode='text')=>{const e=node('input');e.value=drafts[key]??def;e.inputMode=mode;e.maxLength=80;e.autocomplete='off';e.addEventListener('input',()=>{drafts[key]=e.value;});return [label(title,e),e];};
 const select=(title,options,value,fn)=>{const e=node('select');for(const opt of options){const o=node('option',opt.name);o.value=opt.id;e.append(o);}e.value=value;e.onchange=()=>fn(e.value);return label(title,e);};
 const section=(title)=>{const e=node('section');e.append(node('h3',title));return e;};
 const grid=(...children)=>{const e=node('div','','custom-grid');e.append(...children);return e;};
 let statusText='', status;
 const report=(i)=>{statusText=t(i);if(status)status.textContent=statusText;};
 function update(next){data=validateCustom(next);report(saveCustom(data,storage)?25:26);render();}
 function safe(fn){try{fn();}catch{report(24);}}
 function render(){if(disposed)return;panel.replaceChildren();panel.append(node('h2',t(0)),node('p',t(1),'custom-muted'));status=node('p',statusText);status.setAttribute('role','status');panel.append(status);
  const selected=data.categories.find(c=>c.id===category)||data.categories[0];category=selected?.id||'';
  const add=section(t(3)), [name,n]=input('categoryName',t(3)),[base,b]=input('baseName',t(4));
  add.append(grid(name,base,button(t(5),()=>safe(()=>{const c={id:newId(),name:str(n.value),units:[{id:newId(),name:str(b.value),scale:1,offset:0}]};const next=validateCustom({...data,categories:[...data.categories,c]});category=c.id;from=to='';delete drafts.categoryName;delete drafts.baseName;update(next);} ))));panel.append(add);
  if(selected){const s=section(t(2));s.append(grid(select(t(2),data.categories,category,v=>{category=v;from=to='';render();}),button(t(20)+' · '+selected.name,()=>{if(w.confirm(t(27)))update({...data,categories:data.categories.filter(c=>c.id!==category),pairs:data.pairs.filter(p=>p.category!==category)});})));panel.append(s);
    const units=section(t(6));for(const [i,u] of selected.units.entries()){const row=node('div','','custom-line');row.append(node('span',u.name+' · '+(i===0?t(29):'× '+u.scale+' + '+u.offset)));if(i!==0)row.append(button(t(20)+' · '+u.name,()=>{if(w.confirm(t(27)))update({...data,categories:data.categories.map(c=>c.id===category?{...c,units:c.units.filter(x=>x.id!==u.id)}:c),pairs:data.pairs.filter(p=>!(p.category===category&&(p.from===u.id||p.to===u.id)))});}));units.append(row);}
    const [un,ue]=input('unitName',t(7)),[sc,se]=input('unitScale',t(8),'1','decimal'),[of,oe]=input('unitOffset',t(9),'0','decimal');units.append(node('p',t(10),'custom-muted'),grid(un,sc,of,button(t(11),()=>safe(()=>{const u={id:newId(),name:str(ue.value),scale:parse(se.value),offset:parse(oe.value)};const next=validateCustom({...data,categories:data.categories.map(c=>c.id===category?{...c,units:[...c.units,u]}:c)});delete drafts.unitName;delete drafts.unitScale;delete drafts.unitOffset;to=u.id;update(next);} ))));panel.append(units);
    const a=selected.units;from=a.some(u=>u.id===from)?from:a[0].id;to=a.some(u=>u.id===to)?to:(a[1]||a[0]).id;
    const conversion=section(t(15));const field=node('input');field.value=amount;field.inputMode='decimal';field.maxLength=80;const result=node('output','','custom-value');result.setAttribute('aria-live','polite');
    const calc=()=>{try{const value=convertCustom(selected,parse(amount),from,to);result.textContent=new Intl.NumberFormat(lang(),{maximumSignificantDigits:15}).format(value)+' '+a.find(u=>u.id===to).name;}catch{result.textContent='—';}};
    field.oninput=()=>{amount=field.value;calc();};conversion.append(grid(select(t(12),a,from,v=>{from=v;calc();}),select(t(13),a,to,v=>{to=v;calc();}),label(t(14),field),button(t(16),()=>{[from,to]=[to,from];render();})),result,node('p',t(31),'custom-muted'));
    const [pn,pe]=input('presetName',t(17));conversion.append(grid(pn,button(t(18),()=>safe(()=>{const next=validateCustom({...data,pairs:[...data.pairs,{id:newId(),name:str(pe.value),category,from,to,amount:parse(amount)}]});delete drafts.presetName;update(next);} ))));panel.append(conversion);calc();
  }else panel.append(node('p',t(23)));
  const favorites=section(t(19));for(const p of data.pairs){const c=data.categories.find(c=>c.id===p.category);const row=node('div','','custom-line');row.append(node('span',p.name+' · '+c.name+' · '+c.units.find(u=>u.id===p.from).name+' → '+c.units.find(u=>u.id===p.to).name),button(t(30)+' · '+p.name,()=>{category=p.category;from=p.from;to=p.to;amount=String(p.amount);render();}),button(t(20)+' · '+p.name,()=>{if(w.confirm(t(27)))update({...data,pairs:data.pairs.filter(x=>x.id!==p.id)});}));favorites.append(row);}if(!data.pairs.length)favorites.append(node('p',t(32),'custom-muted'));panel.append(favorites);
  const share=node('div','','custom-grid');const file=node('input');file.type='file';file.accept='application/json,.json';file.hidden=true; file.setAttribute('aria-label',t(22));file.onchange=async()=>{try{const f=file.files[0];if(!f)return;if(f.size>SIZE)bad();const next=mergeCustom(data,JSON.parse(await f.text()));data=next;report(saveCustom(data,storage)?28:26);render();}catch{report(24);}finally{file.value='';}};
  share.append(button(t(21),()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=node('a');a.href=url;a.download='custom-conversions.json';d.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}),button(t(22),()=>file.click()),file);panel.append(share,node('p',t(33),'custom-muted'));
 }
 render();return {refresh:render,dispose(){disposed=true;panel.remove();css.remove();}};
}
