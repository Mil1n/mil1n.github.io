import {checkRegex} from './core.mjs';
self.onmessage=({data})=>{
 try{self.postMessage({ok:true,...checkRegex(data.pattern,data.flags,data.text)})}
 catch(error){self.postMessage({ok:false,error:String(error.message).slice(0,200)})}
};
