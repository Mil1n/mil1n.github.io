import {APP_TARGETS,MAX_APPS,targetApp,validApps} from "./protocol.mjs";
export const PRESETS=Object.freeze([
 Object.freeze({id:"focus",ru:"Фокус",en:"Deep work",aliases:Object.freeze(["работа","фокус","глубокая работа","deep work","focus","work"]),apps:Object.freeze(["To-Do","Ultimate-Timer","Radio-Online"]),minutes:25}),
 Object.freeze({id:"dev",ru:"Разработка",en:"Development",aliases:Object.freeze(["разработка","код","development","dev","coding"]),apps:Object.freeze(["my-project","MIL1N-Dev-Toolbox","Chat-Bot","@studio"]),minutes:0}),
 Object.freeze({id:"study",ru:"Учёба",en:"Study",aliases:Object.freeze(["учеба","учёба","обучение","study","learning"]),apps:Object.freeze(["MIL1N-PDF-Studio","Calculator","Chat-Bot","@drive"]),minutes:30}),
 Object.freeze({id:"planning",ru:"Планирование",en:"Planning",aliases:Object.freeze(["планирование","план дня","planning","daily planning"]),apps:Object.freeze(["To-Do","Habit-Tracker","MIL1N-Finance","@widgets"]),minutes:0}),
 Object.freeze({id:"creative",ru:"Творчество",en:"Creative studio",aliases:Object.freeze(["творчество","дизайн","creative studio","design"]),apps:Object.freeze(["MIL1N-Image-Studio","MIL1N-PDF-Studio","@studio"]),minutes:0})
]);
const normal=s=>typeof s==="string"?s.trim().toLowerCase().replace(/ё/g,"е").replace(/\s+/gu," ").replace(/[.!?]+$/u,""):"";
const names=new Map();
for(const a of APP_TARGETS)for(const key of [a.id,a.slug,a.ru,a.en,...a.aliases])if(key){const k=normal(key);if(!names.has(k))names.set(k,a.id);}
export function validMinutes(value){return Number.isInteger(value)&&value>=0&&value<=180;}
export function plan(apps,minutes=0){
 if(!validApps(apps)||!validMinutes(minutes))throw Error("invalid-plan");
 return {apps:[...apps],minutes};
}
export function parseCommand(raw){
 if(typeof raw!=="string"||raw.length>240)return {error:"too-long"};
 const s=normal(raw);if(!s)return {error:"empty"};
 // Exact preset or explicitly requested workflow. No language model.
 const presetName=s.replace(/^(?:сценарий|режим|workflow|plan|рабочий сценарий)\s+/u,"");
 const preset=PRESETS.find(p=>p.aliases.some(a=>normal(a)===presetName));
 if(preset)return {plan:plan(preset.apps,preset.minutes),preset:preset.id};
 const open=s.match(/^(?:открой(?:те)?|запусти(?:те)?|open|launch)\s+(.+)$/u);
 if(!open)return {error:"unsupported"};
 const chunks=open[1].split(/\s*(?:[,;＋+]|\s+и\s+|\s+and\s+)\s*/u);
 if(chunks.length>MAX_APPS)return {error:"too-many"};
 const apps=[];
 for(const rawPart of chunks){
  const part=normal(rawPart);const id=names.get(part);
  // Reject whole instruction on any unknown/extra action; never partially launch.
  if(!id||!targetApp(id))return {error:"unknown"};
  if(apps.includes(id))return {error:"duplicate"};
  apps.push(id);
 }
 return {plan:plan(apps),preset:null};
}
export function normalizeSaved(value){
 if(!Array.isArray(value))return [];
 const output=[],seen=new Set();
 for(const x of value.slice(0,20)){
  if(!x||typeof x!=="object"||typeof x.id!=="string"||!/^[a-z0-9-]{8,80}$/.test(x.id)||seen.has(x.id)||typeof x.name!=="string"||!x.name.trim()||x.name.length>48||!validApps(x.apps)||!validMinutes(x.minutes))continue;
  seen.add(x.id);output.push({id:x.id,name:x.name.trim(),apps:[...x.apps],minutes:x.minutes});
 }
 return output;
}
