// Body Studio owns its own versioned state. Legacy calculator keys are read-only.
export const STUDIO_KEY='bmi-body-studio-v1';
export const PERSIST_KEY='bmi-body-studio-persist-v1';
export const MAX_STUDIO_BYTES=1_500_000;
export const METRICS=['weightKg','waistCm','hipsCm','chestCm'];
export const emptyState=()=>({version:1,measurements:[],habits:[],checks:[],legacy:{history:[],diary:[]}});
export const todayLocal=(now=new Date())=>[now.getFullYear().toString().padStart(4,'0'),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
export function validDate(value,today=todayLocal()){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'0001-01-01'||value>today)return false;
  const n=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===value;
}
const assert=value=>{if(!value)throw new RangeError('Invalid Body Studio state');};
const keys=(value,expected)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===expected.length&&expected.every(k=>Object.hasOwn(value,k));
const number=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const safeId=(value,max=64)=>typeof value==='string'&&value.length<=max&&/^[a-zA-Z0-9_-]+$/.test(value);
const round2=n=>Math.round(n*100)/100;
function measurement(row,today){
  assert(keys(row,['date',...METRICS])&&validDate(row.date,today));
  const result={date:row.date};let present=0;
  for(const key of METRICS){
    const value=row[key];
    assert(value===null||number(value,key==='weightKg'?2:10,key==='weightKg'?500:300));
    result[key]=value===null?null:round2(value);
    if(value!==null)present++;
  }
  assert(present>0);return result;
}
function habit(row,today){
  assert(keys(row,['id','name','createdOn'])&&safeId(row.id)&&validDate(row.createdOn,today));
  assert(typeof row.name==='string'&&row.name.trim()&&row.name.trim().length<=64&&!/[\x00-\x1f\x7f]/u.test(row.name));
  return {id:row.id,name:row.name.trim(),createdOn:row.createdOn};
}
function check(row,habits,today){
  assert(keys(row,['habitId','date','status'])&&habits.has(row.habitId)&&validDate(row.date,today)&&row.date>=habits.get(row.habitId).createdOn&&['done','skipped'].includes(row.status));
  return {habitId:row.habitId,date:row.date,status:row.status};
}
function legacyHistory(row,today){
  assert(keys(row,['id','createdAt','height','weight','bmi','isChildOrTeen'])&&safeId(row.id,128)&&typeof row.createdAt==='string'&&row.createdAt.length<=40);
  const ts=Date.parse(row.createdAt);
  assert(Number.isFinite(ts)&&validDate(todayLocal(new Date(ts)),today));
  assert(number(row.height,50,250)&&number(row.weight,2,500)&&[null,true,false].includes(row.isChildOrTeen));
  assert(typeof row.bmi==='number'&&Number.isFinite(row.bmi));
  return {id:row.id,createdAt:new Date(ts).toISOString(),height:row.height,weight:row.weight,bmi:Math.round(row.weight/(row.height/100)**2*10)/10,isChildOrTeen:row.isChildOrTeen};
}
function legacyDiary(row,today){
  assert(keys(row,['date','mood','sleep','note'])&&validDate(row.date,today)&&['good','okay','low'].includes(row.mood)&&
    (row.sleep===null||number(row.sleep,0,24))&&typeof row.note==='string'&&row.note.length<=400);
  return {date:row.date,mood:row.mood,sleep:row.sleep,note:row.note};
}
function unique(rows,selector){const set=new Set();for(const row of rows){const key=selector(row);assert(!set.has(key));set.add(key);}return rows;}
const array=(value,limit)=>{assert(Array.isArray(value)&&value.length<=limit);return value;};
export function validateState(input,today=todayLocal()){
  assert(validDate(today,today)&&keys(input,['version','measurements','habits','checks','legacy'])&&input.version===1&&keys(input.legacy,['history','diary']));
  const measurements=unique(array(input.measurements,1000).map(row=>measurement(row,today)),r=>r.date).sort((a,b)=>b.date.localeCompare(a.date));
  const habits=unique(array(input.habits,24).map(row=>habit(row,today)),r=>r.id);
  const habitMap=new Map(habits.map(item=>[item.id,item]));
  const checks=unique(array(input.checks,2000).map(row=>check(row,habitMap,today)),r=>r.habitId+'|'+r.date);
  const history=unique(array(input.legacy.history,1000).map(row=>legacyHistory(row,today)),r=>r.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const diary=unique(array(input.legacy.diary,365).map(row=>legacyDiary(row,today)),r=>r.date).sort((a,b)=>b.date.localeCompare(a.date));
  const result={version:1,measurements,habits,checks,legacy:{history,diary}};
  assert(new TextEncoder().encode(JSON.stringify(result)).byteLength<=MAX_STUDIO_BYTES);return result;
}
export function parseStudio(raw,today=todayLocal()){
  assert(typeof raw==='string'&&raw.length<=MAX_STUDIO_BYTES&&new TextEncoder().encode(raw).byteLength<=MAX_STUDIO_BYTES);
  return validateState(JSON.parse(raw),today);
}
// Old records are only read on explicit user action. Invalid or duplicate legacy
// entries are skipped; the original localStorage values remain untouched.
export function copyLegacy(storage,today=todayLocal()){
  let skipped=0,unavailable=false;
  function get(key,limit,normalize,id){
    let raw,rows;
    try{raw=storage.getItem(key);if(!raw)return [];
      if(raw.length>MAX_STUDIO_BYTES){unavailable=true;return [];}
      rows=JSON.parse(raw);if(!Array.isArray(rows)){unavailable=true;return [];}
    }catch{unavailable=true;return [];}
    const valid=[],seen=new Set();skipped+=Math.max(0,rows.length-limit);
    for(const entry of rows.slice(0,limit)){
      try{const row=normalize(entry,today);if(seen.has(id(row)))throw Error('duplicate');seen.add(id(row));valid.push(row);}catch{skipped++;}
    }
    return valid;
  }
  const history=get('bmi-calculator-history',1000,(r,t)=>legacyHistory({id:r?.id,createdAt:r?.createdAt,height:r?.height,weight:r?.weight,bmi:r?.bmi,isChildOrTeen:typeof r?.isChildOrTeen==='boolean'?r.isChildOrTeen:null},t),r=>r.id);
  const diary=get('bmi-wellness-journal-v1',365,(r,t)=>legacyDiary({date:r?.date,mood:r?.mood,sleep:r?.sleep??null,note:r?.note},t),r=>r.date);
  return {legacy:{history,diary},skipped,unavailable};
}
