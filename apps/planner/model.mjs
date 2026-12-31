export const KEY='mil1n-planner-v1';
export const MAX_ITEMS=1000, MAX_BYTES=1024*1024;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,ks)=>plain(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const assert=(v)=>{if(!v)throw Error('invalid')};
export const dayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const date=v=>new Date(v+'T12:00:00');
export const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<='2199-12-31'&&dayKey(date(v))===v;
export function shiftDay(v,n){const d=date(v);d.setDate(d.getDate()+n);return dayKey(d)}
export const weekStart=v=>shiftDay(v,-((date(v).getDay()+6)%7));
export function shiftMonth(v,n){const d=date(v);const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return dayKey(d)}
export function daysFor(v,mode){const start=weekStart(mode==='month'?v.slice(0,7)+'-01':v);return Array.from({length:mode==='month'?42:7},(_,i)=>shiftDay(start,i))}
export const minute=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):null;
const text=(v,max,allowEmpty=false)=>typeof v==='string'&&v.length<=max&&(allowEmpty||v.trim().length>0);
export const empty=()=>({version:1,items:[],sources:{todo:false,habits:false}});
export function validateItem(v){
 assert(exact(v,['id','kind','title','date','start','duration','category','notes','done']));
 assert(typeof v.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v.id)&&['event','task','block'].includes(v.kind));
 assert(text(v.title,160)&&validDay(v.date)&&text(v.notes,2000,true)&&['personal','work','study','health','other'].includes(v.category)&&typeof v.done==='boolean');
 assert(Number.isInteger(v.duration)&&v.duration>=0&&v.duration<=1440);
 const m=minute(v.start);
 assert((v.start===''&&v.duration===0&&v.kind!=='block')||(m!==null&&(v.kind==='task'?v.duration===0:v.duration>=5)&&m+v.duration<=1440));
 return {...v,id:v.id,title:v.title.trim()};
}
export function normalize(v){
 assert(exact(v,['version','items','sources'])&&v.version===1&&Array.isArray(v.items)&&v.items.length<=MAX_ITEMS);
 assert(exact(v.sources,['todo','habits'])&&typeof v.sources.todo==='boolean'&&typeof v.sources.habits==='boolean');
 const items=v.items.map(validateItem);assert(new Set(items.map(x=>x.id)).size===items.length);
 const out={version:1,items,sources:{todo:v.sources.todo,habits:v.sources.habits}};
 assert(new TextEncoder().encode(JSON.stringify(out)).length<=MAX_BYTES);
 return out;
}
export function makeItem(data){return validateItem({...data,id:data.id||crypto.randomUUID()})}
export function mergeBackup(current,backup){
 const base=normalize(current);assert(exact(backup,['format','version','items'])&&backup.format==='mil1n-planner'&&backup.version===1);
 const incoming=normalize({version:1,items:backup.items,sources:{todo:false,habits:false}}).items;
 const map=new Map(base.items.map(x=>[x.id,x]));
 for(const item of incoming){if(map.has(item.id)){
   const old=map.get(item.id);assert(Object.keys(item).every(k=>item[k]===old[k]));
 }else map.set(item.id,item)}
 return normalize({...base,items:[...map.values()]});
}
export const backup=v=>({format:'mil1n-planner',version:1,items:normalize(v).items});
export function overlap(items,item){if(item.kind==='task'||item.start==='')return false;
 const a=minute(item.start);return items.some(x=>x.id!==item.id&&x.date===item.date&&x.kind!=='task'&&x.start!==''&&minute(x.start)<a+item.duration&&a<minute(x.start)+x.duration)}
export const metrics=(items,start,end,today=dayKey())=>{
 const rows=items.filter(x=>x.date>=start&&x.date<=end);
 const tasks=rows.filter(x=>x.kind==='task');
 return {total:rows.length,done:tasks.filter(x=>x.done).length,tasks:tasks.length,overdue:items.filter(x=>x.kind==='task'&&!x.done&&x.date<today).length,minutes:rows.filter(x=>x.kind==='block').reduce((n,x)=>n+x.duration,0),completedMinutes:rows.filter(x=>x.kind==='block'&&x.done).reduce((n,x)=>n+x.duration,0)};
};
const escapeICS=v=>v.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
const compact=v=>v.replaceAll('-','');
const stamp=(d,m)=>m===1440?compact(shiftDay(d,1))+'T000000':compact(d)+'T'+String(Math.floor(m/60)).padStart(2,'0')+String(m%60).padStart(2,'0')+'00';
function fold(s){let out='',line='',len=0;for(const c of s){const b=new TextEncoder().encode(c).length;if(len+b>75){out+=line+'\r\n';line=' ';len=1}line+=c;len+=b}return out+line}
export function ics(items,now=new Date()){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MIL1N//NEXUS Planner//EN','CALSCALE:GREGORIAN'];
 for(const v of items.map(validateItem)){
 const isTask=v.kind==='task',component=isTask?'VTODO':'VEVENT';
 lines.push('BEGIN:'+component,'UID:'+v.id+'@planner.mil1n','DTSTAMP:'+now.toISOString().replace(/[-:]|\.\d{3}/g,''),'SUMMARY:'+escapeICS(v.title));
 if(v.notes)lines.push('DESCRIPTION:'+escapeICS(v.notes));
 if(isTask){lines.push(v.start?'DUE:'+stamp(v.date,minute(v.start)):'DUE;VALUE=DATE:'+compact(v.date),'STATUS:'+(v.done?'COMPLETED':'NEEDS-ACTION'))}
 else if(v.start){lines.push('DTSTART:'+stamp(v.date,minute(v.start)),'DTEND:'+stamp(v.date,minute(v.start)+v.duration))}
 else lines.push('DTSTART;VALUE=DATE:'+compact(v.date),'DTEND;VALUE=DATE:'+compact(shiftDay(v.date,1)));
 lines.push('END:'+component)}
 lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
// Read-only source projections. We deliberately avoid ToDo account/session keys and
// only expose fields that the existing guest workspace renders. Never import these into backup.
const parse=(get,key)=>{const s=get(key);if(!s)return null;if(s.length>4*MAX_BYTES)throw Error('size');return JSON.parse(s)};
const sourceTitle=v=>typeof v==='string'&&v.trim()?v.trim().slice(0,160):null;
export function todoRead(get){
 try{
 let data=parse(get,'todo.v4.local');
 if(data===null){for(const k of ['todo.tasks.v3','todo.tasks.v2','todo.tasks.v1']){const old=parse(get,k);if(old!==null){data={tasks:old};break}}}
 if(data===null)return {state:'empty',items:[]};
 if(!plain(data)||!Array.isArray(data.tasks)||data.tasks.length>10000)throw Error();
 const items=[], taskMap=new Map();
 for(const t of data.tasks){if(!plain(t)||typeof t.id!=='string'||!sourceTitle(t.title)||typeof t.completed!=='boolean')continue;
 taskMap.set(t.id,t);if(validDay(t.deadline))items.push({source:'todo',kind:'task',title:sourceTitle(t.title),date:t.deadline,start:minute(t.time)!==null?t.time:'',duration:0,done:t.completed});
 if(validDay(t.planned)&&t.planned!==t.deadline)items.push({source:'todo',kind:'planned',title:sourceTitle(t.title),date:t.planned,start:'',duration:0,done:t.completed});
 }
 for(const b of Array.isArray(data.studio?.blocks)?data.studio.blocks.slice(0,1000):[]){const t=taskMap.get(b?.taskId),m=minute(b?.start);if(t&&validDay(b.date)&&m!==null&&Number.isInteger(b.minutes)&&b.minutes>=5&&m+b.minutes<=1440)items.push({source:'todo',kind:'block',title:sourceTitle(t.title),date:b.date,start:b.start,duration:b.minutes,done:t.completed})}
 return {state:'ready',items};
 }catch{return {state:'error',items:[]}}
}
export function habitRead(get,days){
 try{
 const raw=parse(get,'better-state-v3');const data=raw===null?parse(get,'better-data'):raw.data;
 if(data===null||data===undefined&&raw===null)return {state:'empty',items:[]};
 if(!plain(data)||![2,3,4].includes(data.version)||!Array.isArray(data.habits)||data.habits.length>1000)throw Error();
 const items=[];for(const h of data.habits){
 if(!plain(h)||!sourceTitle(h.title)||!Array.isArray(h.entries)||!plain(h.schedule)||!validDay(h.schedule.startDate))continue;
 const s=h.schedule;if(!['daily','weekdays','interval','weekly'].includes(s.type))continue;
 const entries=new Map(h.entries.slice(0,10000).filter(e=>validDay(e?.date)).map(e=>[e.date,e]));
 for(const d of days){
 // Weekly targets are flexible, not assigned to a specific date. Only display actual daily entries for those.
 if(d<s.startDate||(h.archived&&(!validDay(h.archivedOn)||d>=h.archivedOn)))continue;
 const e=entries.get(d),paused=Array.isArray(h.pauses)&&h.pauses.some(p=>validDay(p?.startDate)&&validDay(p?.endDate)&&d>=p.startDate&&d<=p.endDate);
 if(paused&&!e?.completed)continue;
 if(s.type==='weekly'&&!e)continue;
 if(s.type==='weekdays'&&(!Array.isArray(s.days)||!s.days.includes(date(d).getDay())))continue;
 if(s.type==='interval'&&(!Number.isInteger(s.interval)||s.interval<1||(Date.parse(d)-Date.parse(s.startDate))/86400000%s.interval!==0))continue;
 items.push({source:'habits',kind:'habit',title:sourceTitle(h.title),date:d,start:'',duration:0,done:e?.completed===true,frozen:e?.frozen===true});
 }
 }return {state:'ready',items};
 }catch{return {state:'error',items:[]}}
}
