// Versioned metadata for the same workspace as existing tasks. Never a second task list.
import { validDay } from './planner.js';

export const STUDIO_VERSION=1;
export const emptyStudio=()=>({version:STUDIO_VERSION,doing:[],blocks:[],projects:[],templates:[]});
export const hasStudioData=value=>!!value&&['doing','blocks','projects','templates'].some(key=>Array.isArray(value[key])&&value[key].length>0);
const fail=()=>{throw new RangeError('Некорректные данные Task Studio.');};
const check=value=>{if(!value)fail();};
const keys=(value,expected)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===expected.length&&expected.every(k=>Object.hasOwn(value,k));
const arr=(value,limit)=>{check(Array.isArray(value)&&value.length<=limit);return value;};
const id=value=>{check(typeof value==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(value));return value;};
const ref=value=>{check(typeof value==='string'&&value.length>0&&value.length<=1024);return value;};
const text=(value,max,empty=false)=>{check(typeof value==='string'&&value.length<=max&&(empty||value.trim().length>0));return value.trim();};
const unique=(items,key=x=>x)=>{const seen=new Set();for(const item of items){const k=key(item);check(!seen.has(k));seen.add(k);}return items;};
const known=(taskIds,items,limit)=>unique(arr(items,limit).map(ref)).filter(value=>taskIds.has(value));
const timeMinutes=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3)):null;
const validPriority=value=>['low','medium','high'].includes(value);

export function normalizeStudio(input,tasks){
  if(input===undefined)return emptyStudio();
  check(keys(input,['version','doing','blocks','projects','templates'])&&input.version===STUDIO_VERSION&&Array.isArray(tasks));
  const taskMap=new Map(tasks.map(t=>[t.id,t])),taskIds=new Set(taskMap.keys());
  const doing=known(taskIds,input.doing,10000).filter(taskId=>!taskMap.get(taskId).completed);
  const blocks=unique(arr(input.blocks,1000).map(row=>{
    check(keys(row,['id','taskId','date','start','minutes']));
    const start=timeMinutes(row.start);
    check(validDay(row.date)&&start!==null&&Number.isInteger(row.minutes)&&row.minutes>=5&&row.minutes<=720&&start+row.minutes<=1440);
    return {id:id(row.id),taskId:ref(row.taskId),date:row.date,start:row.start,minutes:row.minutes};
  }),item=>item.id).filter(row=>taskIds.has(row.taskId));
  const lastEnd=new Map();
  for(const block of [...blocks].sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))){
    const start=timeMinutes(block.start);
    check(start>=(lastEnd.get(block.date)??0));
    lastEnd.set(block.date,start+block.minutes);
  }
  const projects=unique(arr(input.projects,30).map(project=>{
    check(keys(project,['id','name','taskIds','milestones']));
    const refs=known(taskIds,project.taskIds,500),members=new Set(refs);
    const milestones=unique(arr(project.milestones,20).map(row=>{
      check(keys(row,['id','title','done','taskIds'])&&typeof row.done==='boolean');
      const linked=known(taskIds,row.taskIds,500);
      check(linked.every(taskId=>members.has(taskId)));
      return {id:id(row.id),title:text(row.title,80),done:row.done,taskIds:linked};
    }),item=>item.id);
    return {id:id(project.id),name:text(project.name,80),taskIds:refs,milestones};
  }),item=>item.id);
  const templates=unique(arr(input.templates,20).map(template=>{
    check(keys(template,['id','name','items']));
    const items=arr(template.items,20).map(row=>{
      check(keys(row,['title','category','priority','notes','subtasks'])&&validPriority(row.priority));
      return {title:text(row.title,160),category:text(row.category,32),priority:row.priority,
        notes:text(row.notes,1000,true),subtasks:arr(row.subtasks,20).map(value=>text(value,160))};
    });
    check(items.length>0);
    return {id:id(template.id),name:text(template.name,80),items};
  }),item=>item.id);
  const output={version:STUDIO_VERSION,doing,blocks,projects,templates};
  // Keep the extension bounded independently of the pre-existing 4 MB workspace.
  check(new TextEncoder().encode(JSON.stringify(output)).byteLength<=1024*1024);
  return output;
}
