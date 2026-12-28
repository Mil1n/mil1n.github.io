export const MAX_INPUT = 100000;
export const MAX_DIFF_LINES = 300;
export const MAX_PATTERN = 512;
export const MAX_REGEX_TEXT = 20000;
export const REGEX_LIMIT = 200;
export function bounded(value,max=MAX_INPUT){
 if(typeof value !== 'string'||value.length>max)throw new Error('size');
 return value;
}
function sorted(value,depth=0){
 if(depth>128)throw new Error('depth');
 if(Array.isArray(value))return value.map(item=>sorted(item,depth+1));
 if(value!==null&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,sorted(value[key],depth+1)]));
 return value;
}
export function jsonTool(input,mode='format'){
 const value=JSON.parse(bounded(input),(key,value)=>{
  if(mode!=='validate'&&typeof value==='number'&&(!Number.isFinite(value)||(Number.isInteger(value)&&!Number.isSafeInteger(value))))throw new Error('precision');
  return value;
 });
 if(mode==='validate')return '';
 if(mode==='sort')return JSON.stringify(sorted(value),null,2);
 if(mode==='compact')return JSON.stringify(value);
 return JSON.stringify(value,null,2);
}
export function textDiff(left,right){
 const a=bounded(left).replace(/\r\n?/g,'\n').split('\n'),b=bounded(right).replace(/\r\n?/g,'\n').split('\n');
 if(a.length>MAX_DIFF_LINES||b.length>MAX_DIFF_LINES)throw new Error('lines');
 const width=b.length+1,dp=new Uint16Array((a.length+1)*width);
 for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
  dp[i*width+j]=a[i]===b[j]?dp[(i+1)*width+j+1]+1:Math.max(dp[(i+1)*width+j],dp[i*width+j+1]);
 let i=0,j=0;const rows=[];
 while(i<a.length||j<b.length){
  if(i<a.length&&j<b.length&&a[i]===b[j]){rows.push({kind:'same',left:i+1,right:j+1,text:a[i]});i++;j++}
  else if(i<a.length&&(j===b.length||dp[(i+1)*width+j]>=dp[i*width+j+1])){rows.push({kind:'remove',left:i+1,right:null,text:a[i++]})}
  else{rows.push({kind:'add',left:null,right:j+1,text:b[j++]})}
 }
 return rows;
}
export function diffText(rows){return rows.map(row=>(row.kind==='same'?'  ':row.kind==='add'?'+ ':'- ')+row.text).join('\n')}
export function base64Encode(input){
 const bytes=new TextEncoder().encode(bounded(input));let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(raw);
}
export function base64Decode(input){
 const raw=bounded(input).replace(/[\t\n\r ]/g,'');
 if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw))throw new Error('base64');
 const decoded=atob(raw);
 if(btoa(decoded)!==raw)throw new Error('base64');
 return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(decoded,c=>c.charCodeAt(0)));
}
export function urlEncode(input){return encodeURIComponent(bounded(input))}
export function urlDecode(input){return decodeURIComponent(bounded(input))}
export function uuid(){return globalThis.crypto.randomUUID()}
export async function sha256(input){
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(bounded(input)));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
export function checkRegex(pattern,flags,text){
 bounded(pattern,MAX_PATTERN);bounded(text,MAX_REGEX_TEXT);
 if(!/^[gimsuy]*$/.test(flags)||new Set(flags).size!==flags.length)throw new Error('flags');
 // This helper must run in a disposable, time-limited Worker for user input.
 const regex=new RegExp(pattern,flags.includes('g')?flags:flags+'g');
 const matches=[];let match;
 while(matches.length<REGEX_LIMIT&&(match=regex.exec(text))!==null){
  matches.push({index:match.index,value:match[0],groups:match.slice(1).map(x=>x??null)});
  if(match[0]===''){
   const i=regex.lastIndex;
   regex.lastIndex=i+(regex.unicode&&text.codePointAt(i)>0xffff?2:1);
  }
  if(!flags.includes('g'))break;
 }
 return {matches,capped:matches.length===REGEX_LIMIT};
}
