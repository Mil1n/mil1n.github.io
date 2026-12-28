// The existing Monitor's schema is the source of truth; no generic URL requests.
import {endpointURL,tokenValid,parseSnapshot} from '../server-monitor/model.mjs';
export function validateConnection(raw,token,pageHostname){if(!tokenValid(token))throw Error('token');return endpointURL(raw,pageHostname)}
export async function fetchHealth(url,token,signal,fetcher=fetch){
 const checked=validateConnection(url,token,typeof location==='undefined'?'':location.hostname);
 if(checked!==url)throw Error('endpoint');
 const response=await fetcher(checked,{method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal});
 if(response.status===401||response.status===403)throw Error('auth');
 if(!response.ok||response.redirected)throw Error('network');
 if(!response.headers.get('content-type')?.includes('application/json')||!response.body)throw Error('metric');
 if(Number(response.headers.get('content-length'))>65536){await response.body.cancel();throw Error('metric')}
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>65536){await reader.cancel();throw Error('metric')}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();return parseSnapshot(JSON.parse(raw))}
 catch{throw Error('metric')}finally{reader.releaseLock()}
}
