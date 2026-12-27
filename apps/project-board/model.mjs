export const blank = () => ({name:'',notes:'',tasks:[]});
export function normalize(value) {
  if (!value || typeof value !== 'object') return blank();
  return {name:typeof value.name==='string'?value.name.slice(0,100):'',notes:typeof value.notes==='string'?value.notes.slice(0,10000):'',tasks:Array.isArray(value.tasks)?value.tasks.filter(t=>t&&typeof t.id==='string'&&typeof t.text==='string'&&typeof t.done==='boolean').slice(0,200).map(t=>({id:t.id,text:t.text.slice(0,160),done:t.done})):[]};
}
export function completion(tasks) { const done=tasks.filter(t=>t.done).length;return {done,total:tasks.length,percent:tasks.length?Math.round(done/tasks.length*100):0}; }
