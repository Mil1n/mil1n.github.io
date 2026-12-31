export const KEY='mil1n-desktop:atlas-projects-v1';
export const MAX_BYTES=768*1024;
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,k)=>plain(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const check=v=>{if(!v)throw Error('invalid')};
const str=(v,max,min=0)=>{check(typeof v==='string'&&v.length<=max&&v.trim().length>=min);return v};
const id=v=>{check(typeof v==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v));return v};
const arr=(v,max)=>{check(Array.isArray(v)&&v.length<=max);return v};
const unique=(v,k)=>{check(new Set(v.map(k)).size===v.length);return v};
const day=v=>{check(v===''||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&v>='1900-01-01'&&v<='2199-12-31'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v);return v};
const time=v=>{check(Number.isSafeInteger(v)&&v>=0&&v<=8640000000000000);return v};
export const empty=()=>({version:1,projects:[]});
export const statuses=['todo','doing','done'];
export const projectStatuses=['active','paused','done'];
export const actions=['created','edited','task-added','task-edited','task-removed','linked','unlinked','apps-changed','workspace-linked'];
const nameKey=v=>v.normalize('NFKC').trim().toLowerCase();
export function validateProject(v){
 check(keys(v,['id','name','status','deadline','notes','tasks','files','apps','workspaceId','activity','createdAt','updatedAt']));
 check(projectStatuses.includes(v.status));
 const tasks=unique(arr(v.tasks,100).map(t=>{check(keys(t,['id','title','status','deadline','notes'])&&statuses.includes(t.status));return {id:id(t.id),title:str(t.title,160,1),status:t.status,deadline:day(t.deadline),notes:str(t.notes,1000)}}),t=>t.id);
 const files=unique(arr(v.files,40).map(f=>{check(keys(f,['id','name']));return {id:id(f.id),name:str(f.name,100,1)}}),f=>f.id);
 const apps=unique(arr(v.apps,12).map(x=>{check(typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x));return x}),x=>x);
 const activity=arr(v.activity,100).map(a=>{check(keys(a,['at','kind','label'])&&actions.includes(a.kind));return {at:time(a.at),kind:a.kind,label:str(a.label,160)}});
 check(v.workspaceId===''||typeof v.workspaceId==='string'&&/^(personal|study|dev|gaming|custom-[a-z0-9-]{1,52})$/.test(v.workspaceId));
 return {id:id(v.id),name:str(v.name,24,1).trim(),status:v.status,deadline:day(v.deadline),notes:str(v.notes,8000),tasks,files,apps,workspaceId:v.workspaceId,activity,createdAt:time(v.createdAt),updatedAt:time(v.updatedAt)}
}
export function normalize(v){
 check(keys(v,['version','projects'])&&v.version===1);
 const projects=unique(unique(arr(v.projects,30).map(validateProject),p=>p.id),p=>nameKey(p.name));
 const result={version:1,projects};check(new TextEncoder().encode(JSON.stringify(result)).length<=MAX_BYTES);
 return result;
}
export function createProject(name,now=Date.now(),uid=crypto.randomUUID()){
 return validateProject({id:uid,name,status:'active',deadline:'',notes:'',tasks:[],files:[],apps:[],workspaceId:'',activity:[{at:now,kind:'created',label:name}],createdAt:now,updatedAt:now});
}
export function withActivity(project,patch,kind,label='',at=Date.now()){
 return validateProject({...project,...patch,updatedAt:at,activity:[{at,kind,label},...project.activity].slice(0,100)});
}
export const backup=v=>({format:'mil1n-atlas-projects',version:1,projects:normalize(v).projects});
export function merge(current,incoming){
 check(keys(incoming,['format','version','projects'])&&incoming.format==='mil1n-atlas-projects'&&incoming.version===1);
 const map=new Map(normalize(current).projects.map(p=>[p.id,p]));
 for(const p of normalize({version:1,projects:incoming.projects}).projects){
  if(map.has(p.id)){check(JSON.stringify(map.get(p.id))===JSON.stringify(p));continue}
  map.set(p.id,p);
 }
 return normalize({version:1,projects:[...map.values()]});
}
export function summarize(p,today){return {tasks:p.tasks.length,done:p.tasks.filter(t=>t.status==='done').length,overdue:p.tasks.filter(t=>t.status!=='done'&&t.deadline&&t.deadline<today).length,files:p.files.length}}
