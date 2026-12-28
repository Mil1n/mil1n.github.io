export const KEY='mil1n-connect-devices-v1', MAX_DEVICES=50;
export const TYPES=['pc','raspberry','server','nas','other'], ROLES=['work','home','development','storage','monitoring','other'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeName=n=>typeof n==='string'&&n===n.trim()&&n.length>=1&&n.length<=60&&!/[\p{Cc}\p{Cf}]/u.test(n);
const safeId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,60}$/.test(id);
export function createDevice(input,id=crypto.randomUUID()){
 const name=typeof input?.name==='string'?input.name.trim():'';
 if(!safeName(name)||!safeId(id)||!TYPES.includes(input.type)||!ROLES.includes(input.role))throw Error('invalidDevice');
 return {id,name,type:input.type,role:input.role}
}
export function normalizeDevices(raw){
 if(!obj(raw)||raw.version!==1||!Array.isArray(raw.devices))return [];
 const output=[],seen=new Set();
 for(const x of raw.devices.slice(0,MAX_DEVICES)){try{if(!obj(x)||seen.has(x.id)||!safeId(x.id))continue;const d=createDevice(x,x.id);seen.add(d.id);output.push(d)}catch{}}
 return output
}
export function readDevices(storage){try{return normalizeDevices(JSON.parse(storage.getItem(KEY)))}catch{return []}}
export function saveDevices(storage,devices){if(!Array.isArray(devices)||devices.length>MAX_DEVICES)throw Error('limit');const clean=normalizeDevices({version:1,devices});if(clean.length!==devices.length)throw Error('invalidDevice');storage.setItem(KEY,JSON.stringify({version:1,devices:clean}));return clean}
export function modifyDevices(devices,input,id=null){if(id!==null&&!devices.some(d=>d.id===id))throw Error('notFound');if(id===null&&devices.length>=MAX_DEVICES)throw Error('limit');const device=createDevice(input,id??crypto.randomUUID());if(devices.some(d=>d.id!==device.id&&d.name.toLocaleLowerCase()===device.name.toLocaleLowerCase()))throw Error('duplicate');return id===null?[device,...devices]:devices.map(x=>x.id===id?device:x)}
export function filterDevices(devices,q,type='all'){const term=q.trim().toLocaleLowerCase();return devices.filter(d=>(type==='all'||d.type===type)&&(!term||d.name.toLocaleLowerCase().includes(term)))}
export const demoDevices=()=>[
 {id:'demo-pc',name:'Demo PC',type:'pc',role:'work'},
 {id:'demo-pi',name:'Demo Raspberry',type:'raspberry',role:'development'},
 {id:'demo-server',name:'Demo Server',type:'server',role:'monitoring'}
];
