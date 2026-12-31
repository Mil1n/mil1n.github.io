// App-facing, explicit handoff. No direct storage access, lists or file IDs.
const CHANNEL='mil1n-drive-handoff-v1';
const outcomes=new Set(['ok','cancelled','invalid','changed','error','busy','unavailable','replay']);
export function hasDriveHost(host=window){
 try{return host.parent!==host&&host.parent.location.origin===host.location.origin&&/^\/desktop\/(index\.html)?$/.test(host.parent.location.pathname)}catch{return false}
}
export function requestDrive(action,{name,blob}={},host=window){
 return new Promise(resolve=>{
  if(!hasDriveHost(host))return resolve({code:'unavailable'});
  const origin=host.location.origin,parent=host.parent;
  const requestId=host.crypto.randomUUID?.()||'req-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  let done=false;const finish=data=>{if(done)return;done=true;clearTimeout(timer);host.removeEventListener('message',receive);resolve(data)};
  const receive=event=>{const d=event.data;if(event.source!==parent||event.origin!==origin||d?.channel!==CHANNEL||d.requestId!==requestId||!outcomes.has(d.code))return;finish({code:d.code,file:d.file})};
  const timer=setTimeout(()=>finish({code:'unavailable'}),100000);
  host.addEventListener('message',receive);
  try{parent.postMessage({channel:CHANNEL,requestId,action,...(action==='save-copy'?{name,blob}:{})},origin)}catch{finish({code:'unavailable'})}
 })
}
