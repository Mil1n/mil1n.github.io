import {normalize,blank,githubIssue} from './model.mjs';
export const LOCAL='local';
const validName=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(s)&&!['__proto__','prototype','constructor','.','..'].includes(s.toLowerCase());
// The app's own board ID stays stable if the repository is renamed.
export const boardKey=n=>validName(n)?'repo:'+(n.toLowerCase()==='dev-center'?'my-project':n.toLowerCase()):LOCAL;
const validKey=k=>k===LOCAL||(typeof k==='string'&&k.startsWith('repo:')&&validName(k.slice(5)));
export const types=['feature','bug','release','idea'];
export const stages=['todo','doing','done'];
const str=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const num=v=>Number.isSafeInteger(v)&&v>=0?v:0;
export function board(v){
 const old=normalize(v), source=new Map((Array.isArray(v?.tasks)?v.tasks:[]).filter(t=>t&&typeof t.id==='string').map(t=>[t.id,t]));
 return {...old,tasks:old.tasks.map(t=>{const s=source.get(t.id),stage=t.done?'done':s?.stage==='doing'?'doing':'todo';return {...t,kind:types.includes(s?.kind)?s.kind:'feature',stage,done:stage==='done'}})};
}
export function normalizeCenter(v,legacy=null){
 const result={version:2,selected:LOCAL,boards:{[LOCAL]:board(legacy)},favorites:[],statusCache:{}};
 if(v?.version!==2||!v.boards||typeof v.boards!=='object'||Array.isArray(v.boards))return result;
 for(const [k,b] of Object.entries(v.boards).slice(0,200))if(validKey(k))result.boards[k]=board(b);
 if(validKey(v.selected))result.selected=v.selected;
 result.favorites=Array.isArray(v.favorites)?[...new Set(v.favorites.filter(validKey))].slice(0,200):[];
 return result;
}
export function getBoard(state,key){return state.boards[key]??blank()}
export function withBoard(state,key){if(!validKey(key))throw Error('Invalid board');if(!Object.hasOwn(state.boards,key)){if(Object.keys(state.boards).length>=200)throw Error('Слишком много досок');state.boards[key]=board(null)}return state.boards[key]}
export function repoRows(raw,strict=false){
 if(!Array.isArray(raw))throw Error('Некорректный список');
 const names=new Set();return raw.filter(x=>x&&validName(x.name)&&(!strict||(x.private===false&&x.owner?.login?.toLowerCase()==='mil1n'&&(x.visibility??'public')==='public')))
 .slice(0,200).flatMap(x=>{const k=boardKey(x.name);if(names.has(k))return [];names.add(k);return [{name:x.name,key:k,description:str(x.description,300),language:str(x.language,60)||'—',stars:num(x.stargazers_count??x.stars),forks:num(x.forks_count??x.forks),issues:num(x.open_issues_count??x.issues),pushed:validDate(x.pushed_at??x.pushed)?(x.pushed_at??x.pushed):'',branch:typeof x.default_branch==='string'?str(x.default_branch,100):str(x.branch,100),archived:x.archived===true,fork:x.fork===true,hasIssues:x.has_issues!==false}]});
}
function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v))}
export function publicSnapshot(v){if(!v||!validDate(v.checkedAt)||!Array.isArray(v.repos))throw Error('Нет снимка');return {checkedAt:v.checkedAt,repos:repoRows(v.repos)}}
export function currentStats(state,repos,today){
 const ts=Object.values(state.boards).flatMap(b=>b.tasks);
 return {repos:repos.length,stars:repos.reduce((n,r)=>n+r.stars,0),open:ts.filter(t=>!t.done).length,done:ts.filter(t=>t.done).length,overdue:ts.filter(t=>!t.done&&t.due&&t.due<today).length,recent:repos.filter(r=>r.pushed&&Date.parse(today+'T00:00:00Z')-Date.parse(r.pushed)<7*86400000&&Date.parse(r.pushed)<=Date.parse(today+'T23:59:59Z')).length};
}
export function tasksByView(b,{query='',kind='all',stage='all',today='',sort='priority'}={}){
 const rank={high:0,normal:1,low:2};
 return b.tasks.filter(t=>(!query||t.text.toLowerCase().includes(query.toLowerCase()))&&(kind==='all'||t.kind===kind)&&(stage==='all'||stage==='overdue'&&!t.done&&t.due&&t.due<today||t.stage===stage)).sort((a,b)=>sort==='date'?(a.due||'9999').localeCompare(b.due||'9999'):rank[a.priority]-rank[b.priority]);
}
export function taskFields(v){
 const text=str(v.text,160).trim(),issue=githubIssue(v.issue);if(!text)throw Error('Введите задачу');if(v.issue&&!issue)throw Error('Нужна HTTPS-ссылка на GitHub issue');
 const stage=stages.includes(v.stage)?v.stage:'todo';return {text,issue,priority:['high','normal','low'].includes(v.priority)?v.priority:'normal',due:/^\d{4}-\d{2}-\d{2}$/.test(v.due??'')?v.due:'',kind:types.includes(v.kind)?v.kind:'feature',stage,done:stage==='done'};
}
export function nextStage(task){const stage=task.stage==='todo'?'doing':task.stage==='doing'?'done':'todo';return {...task,stage,done:stage==='done'}}
export function validateImport(raw){
 if(raw?.version===2&&raw.boards&&typeof raw.boards==='object'&&!Array.isArray(raw.boards)&&Object.keys(raw.boards).length<=200&&Object.entries(raw.boards).every(([k,b])=>validKey(k)&&typeof b?.name==='string'&&Array.isArray(b.tasks)))return normalizeCenter(raw);
 if(typeof raw?.name==='string'&&Array.isArray(raw.tasks))return normalizeCenter(null,raw);
 throw Error('Неверный формат');
}
export function workflowSummary(raw){
 if(!Array.isArray(raw?.workflow_runs))throw Error('Некорректный ответ');
 return raw.workflow_runs.slice(0,6).map(r=>({name:str(r.name,100),status:str(r.status,30),conclusion:str(r.conclusion,30),date:validDate(r.updated_at)?r.updated_at:'',id:num(r.id)}));
}
export function releaseSummary(raw){
 if(!raw||typeof raw.tag_name!=='string')throw Error('Некорректный релиз');return {tag:str(raw.tag_name,100),name:str(raw.name,120),date:validDate(raw.published_at)?raw.published_at:'',prerelease:raw.prerelease===true};
}
