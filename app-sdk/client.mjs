import {requestFor,validateReply} from "./protocol.mjs";
const identifier=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
export function insideShell(host=window){return host.parent!==host;}
export async function openApps(apps,{host=window,timeout=3000}={}){
 const request=requestFor(apps,identifier()),origin=host.location.origin;
 if(!insideShell(host)||!origin||origin==="null")return {code:"standalone",opened:[]};
 // No hello, no storage reads and no retries; invoke only after a user-confirmed plan.
 return await new Promise(resolve=>{
  let timer;
  function finish(result){host.removeEventListener("message",listener);clearTimeout(timer);resolve(result);}
  function listener(event){
   if(event.origin!==origin||event.source!==host.parent||!validateReply(event.data,request))return;
   finish({code:event.data.code,opened:event.data.opened});
  }
  host.addEventListener("message",listener);timer=setTimeout(()=>finish({code:"timeout",opened:[]}),timeout);
  try{host.parent.postMessage(request,origin)}catch{finish({code:"unavailable",opened:[]});}
 });
}
