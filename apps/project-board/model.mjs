export const blank = () => ({name:'',notes:'',tasks:[]});
export function githubIssue(value) {
  if(typeof value !== 'string'||!value.trim()) return '';
  try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='github.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/issues\/\d+$/.test(u.pathname) ? u.href : '';}catch{return '';}
}
export function normalize(value) {
  if (!value || typeof value !== 'object') return blank();
  const ids=new Set();
  return {name:typeof value.name==='string'?value.name.slice(0,100):'',notes:typeof value.notes==='string'?value.notes.slice(0,10000):'',tasks:Array.isArray(value.tasks)?value.tasks.filter(t=>{if(!t||typeof t.id!=='string'||typeof t.text!=='string'||typeof t.done!=='boolean'||ids.has(t.id))return false;ids.add(t.id);return true;}).slice(0,200).map(t=>({id:t.id,text:t.text.slice(0,160),done:t.done,priority:['low','normal','high'].includes(t.priority)?t.priority:'normal',due:typeof t.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t.due)?t.due:'',issue:githubIssue(t.issue)})):[]};
}
export function completion(tasks) { const done=tasks.filter(t=>t.done).length;return {done,total:tasks.length,percent:tasks.length?Math.round(done/tasks.length*100):0}; }
export function arrange(tasks,{query='',filter='all',sort='priority',today=''}={}) {
  const ranks={high:0,normal:1,low:2};
  return tasks.filter(t=>(!query||t.text.toLowerCase().includes(query.toLowerCase()))&&(filter==='all'||filter==='open'&&!t.done||filter==='done'&&t.done||filter==='overdue'&&!t.done&&t.due&&t.due<today)).sort((a,b)=>sort==='date'?(a.due||'9999').localeCompare(b.due||'9999'):ranks[a.priority]-ranks[b.priority]);
}
