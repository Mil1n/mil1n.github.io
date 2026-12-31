import {CHANNEL,validateRequest,validSender,validTarget,replyFor} from "./protocol.mjs";

// A capability validation layer for trusted native same-origin MIL1N frames.
// The parent must derive sender identity from the actual current-window map,
// never the sender's claimed fields. Same-origin apps are not a sandbox.
export function installBridge({
 senderFor,targetFor,openTarget,authorize=()=>true,host=window,origin=host.location.origin,now=()=>performance.now()
}={}){
 if(typeof senderFor!=="function"||typeof targetFor!=="function"||typeof openTarget!=="function"||typeof authorize!=="function"||!origin||origin==="null")throw Error("bridge-config");
 const seen=new WeakMap();
 function send(source,id,code,opened=[]){
  try{source.postMessage(replyFor(id,code,opened),origin);}catch{}
 }
 function onMessage(event){
  const source=event.source,data=event.data;
  if(event.origin!==origin||!source||source===host||typeof source.postMessage!=="function"||data?.channel!==CHANNEL)return;
  // Verify iframe and real pathname before addressing even an invalid request.
  let sender;try{sender=senderFor(source)}catch{return}
  if(!validSender(sender)||!validateRequest(data))return;
  try{if(authorize(sender)!==true){send(source,data.requestId,"unavailable");return;}}catch{send(source,data.requestId,"unavailable");return;}
  let state=seen.get(source);
  if(!state){state={times:[],ids:[]};seen.set(source,state);}
  if(state.ids.includes(data.requestId)){send(source,data.requestId,"replay");return;}
  const tick=now();state.times=state.times.filter(t=>tick-t<10000);
  if(state.times.length>=4||state.times.length&&tick-state.times.at(-1)<750){send(source,data.requestId,"rate-limit");return;}
  state.times.push(tick);state.ids.push(data.requestId);if(state.ids.length>32)state.ids.shift();
  // Validate ALL targets before opening anything, including slug/system type.
  const entries=[];
  try{for(const id of data.apps){const entry=targetFor(id);if(!validTarget(entry,id)){send(source,data.requestId,"unavailable");return;}entries.push(entry);}}
  catch{send(source,data.requestId,"unavailable");return;}
  const opened=[];
  try{for(let i=0;i<entries.length;i++){
    if(openTarget(entries[i])!==true){send(source,data.requestId,opened.length?"partial":"unavailable",opened);return;}
    opened.push(data.apps[i]);
  }}catch{send(source,data.requestId,opened.length?"partial":"error",opened);return;}
  send(source,data.requestId,"ok",opened);
 }
 host.addEventListener("message",onMessage);
 return ()=>host.removeEventListener("message",onMessage);
}
