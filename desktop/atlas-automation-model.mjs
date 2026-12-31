// Fixed local action catalog. Intentionally omits apps with network, credentials,
// external navigation, command execution, purchases or automatic media playback.
export const TARGETS=Object.freeze({
 Calculator:'calculator','Ultimate-Timer':'timer','To-Do':'todo','Habit-Tracker':'habits',
 'MIL1N-Documents':'documents','MIL1N-Sheets':'sheets','MIL1N-Slides':'slides','MIL1N-PDF-Studio':'pdf-studio','MIL1N-Photo-Studio':'photo-studio'
});
export const LIMITS=Object.freeze({rules:12,actions:4,history:60,name:60,reminder:160,bytes:60000});
export const KEY='mil1n-desktop:atlas-automation-v1';
const keys=(obj,expected)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===expected.split(',').sort().join(',');
const token=(v,max=80)=>typeof v==='string'&&v.length>0&&v.length<=max&&/^[a-zA-Z0-9_-]+$/.test(v);
const text=(v,max)=>typeof v==='string'&&v.length<=max&&v.trim().length>0&&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>=0;
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const slot=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
export function validAction(a){
 if(a?.type==='open')return keys(a,'type,target')&&typeof a.target==='string'&&Object.hasOwn(TARGETS,a.target);
 if(a?.type==='focus')return keys(a,'type,target')&&token(a.target);
 return a?.type==='remind'&&keys(a,'type,text')&&text(a.text,LIMITS.reminder);
}
export function validRule(r){
 return keys(r,'id,name,actions,schedule,lastSlot,rev')&&token(r.id)&&text(r.name,LIMITS.name)&&integer(r.rev)&&r.rev>0&&Array.isArray(r.actions)&&r.actions.length>0&&r.actions.length<=LIMITS.actions&&r.actions.every(validAction)&&
  r.actions.filter(x=>x.type==='focus').length<=1&&r.actions.filter(x=>x.type==='remind').length<=1&&new Set(r.actions.filter(x=>x.type==='open').map(x=>x.target)).size===r.actions.filter(x=>x.type==='open').length&&
  keys(r.schedule,'enabled,days,time')&&typeof r.schedule.enabled==='boolean'&&typeof r.schedule.time==='string'&&time.test(r.schedule.time)&&Array.isArray(r.schedule.days)&&r.schedule.days.length>0&&r.schedule.days.length<=7&&new Set(r.schedule.days).size===r.schedule.days.length&&r.schedule.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6)&&
  (r.lastSlot===null||typeof r.lastSlot==='string'&&slot.test(r.lastSlot));
}
const historyValid=h=>keys(h,'id,ruleId,name,at,source,status,completed,total')&&token(h.id)&&token(h.ruleId)&&text(h.name,LIMITS.name)&&integer(h.at)&&['manual','scheduled'].includes(h.source)&&['running','complete','partial','blocked'].includes(h.status)&&integer(h.completed)&&integer(h.total)&&h.total<=LIMITS.actions&&h.completed<=h.total;
export function fresh(){return {version:1,rev:0,paused:false,rules:[],history:[]}}
export function parse(raw){
 if(raw===null)return fresh();
 if(typeof raw!=='string'||raw.length>LIMITS.bytes)throw Error('damaged');
 const x=JSON.parse(raw);
 if(!keys(x,'version,rev,paused,rules,history')||x.version!==1||!integer(x.rev)||typeof x.paused!=='boolean'||!Array.isArray(x.rules)||x.rules.length>LIMITS.rules||!x.rules.every(validRule)||new Set(x.rules.map(r=>r.id)).size!==x.rules.length||!Array.isArray(x.history)||x.history.length>LIMITS.history||!x.history.every(historyValid)||new Set(x.history.map(r=>r.id)).size!==x.history.length)throw Error('damaged');
 return x;
}
export function store(storage){
 return {
  read(){return parse(storage.getItem(KEY))},
  change(expected,mutate){const raw=storage.getItem(KEY),state=parse(raw);if(state.rev!==expected)throw Error('stale');const result=mutate(state);if(state.rev>=Number.MAX_SAFE_INTEGER-1)throw Error('damaged');state.rev++;const next=JSON.stringify(state);parse(next);if(storage.getItem(KEY)!==raw)throw Error('stale');storage.setItem(KEY,next);if(storage.getItem(KEY)!==next)throw Error('stale');return {state,result}}
 }
}
export function slotFor(date){
 const p=n=>String(n).padStart(2,'0');
 return date.getFullYear()+'-'+p(date.getMonth()+1)+'-'+p(date.getDate())+'T'+p(date.getHours())+':'+p(date.getMinutes());
}
// A rule fires only if the previous visible and focused observation crossed
// exactly the next minute, not from initialization, a skipped slot, hidden tab,
// sleep or a jump of the wall clock. Civil slot monotonicity blocks DST repeats.
export function observedSlot(previous,now,visible){
 if(!visible||!Number.isFinite(previous)||!Number.isFinite(now)||now<=previous||now-previous>12000)return null;
 const a=new Date(previous),b=new Date(now),key=slotFor(b);
 if(a.getTimezoneOffset()!==b.getTimezoneOffset()||a.getSeconds()<48||b.getSeconds()>11||slotFor(a)===key)return null;
 if(Math.floor(now/60000)-Math.floor(previous/60000)!==1)return null;
 return key;
}
export function due(rule,date,slotKey){
 return validRule(rule)&&rule.schedule.enabled&&typeof slotKey==='string'&&slot.test(slotKey)&&rule.schedule.days.includes(date.getDay())&&slotKey.slice(-5)===rule.schedule.time&&(!rule.lastSlot||slotKey>rule.lastSlot);
}
export function available(action,apps,spaces){
 if(!validAction(action))return false;
 if(action.type==='open')return apps.some(a=>a.repo===action.target&&a.slug===TARGETS[action.target]&&!a.system);
 if(action.type==='focus')return spaces.some(s=>s.id===action.target);
 return true
}
export function claim(state,ruleId,expectedRuleRev,{source,slotKey,now,jobId}){
 const r=state.rules.find(x=>x.id===ruleId);
 if(!r||r.rev!==expectedRuleRev)throw Error('stale');
 if(state.paused)throw Error('paused');
 if(source==='scheduled'){if(!due(r,new Date(now),slotKey))throw Error('missed');r.lastSlot=slotKey}
 else if(source!=='manual')throw Error('invalid');
 const h={id:jobId,ruleId:r.id,name:r.name,at:now,source,status:'running',completed:0,total:r.actions.length};if(!historyValid(h))throw Error('invalid');
 state.history.unshift(h);state.history=state.history.slice(0,LIMITS.history);
 return {rule:{...r,actions:r.actions.map(a=>({...a}))},jobId};
}
export function complete(state,jobId,count){
 const h=state.history.find(x=>x.id===jobId);if(!h||h.status!=='running'||!integer(count)||count>h.total)throw Error('invalid');
 h.completed=count;h.status=count===h.total?'complete':count?'partial':'blocked';
}
