export const LIMITS=Object.freeze({count:30,total:2*1024**3,image:30*1024**2,audio:250*1024**2,video:1024**3});
const groups={image:['png','jpg','jpeg','webp','gif','bmp','avif'],audio:['mp3','wav','ogg','oga','m4a','aac','flac','opus','weba'],video:['mp4','webm','mov','m4v','ogv','mkv']};
const fail=code=>{throw Object.assign(new Error(code),{code})};
export function classify(file){
 if(typeof file?.name!=='string')fail('type');
 const ext=file.name.toLowerCase().split('.').pop(),kind=Object.keys(groups).find(k=>groups[k].includes(ext));
 if(!kind)fail('type');
 const mime=String(file.type||'').toLowerCase();
 if(mime&&mime!=='application/octet-stream'&&!(mime.startsWith(kind+'/')||ext==='ogg'&&mime==='application/ogg'||ext==='mkv'&&mime==='application/x-matroska'))fail('type');
 if(!Number.isSafeInteger(file.size)||file.size<1)fail('empty');
 if(file.size>LIMITS[kind])fail('size');
 return kind
}
export function validateBatch(existing,selected){
 if(existing.length+selected.length>LIMITS.count)fail('count');
 const out=selected.map(file=>({file,kind:classify(file)}));
 if([...existing.map(x=>x.file),...selected].reduce((n,f)=>n+f.size,0)>LIMITS.total)fail('total');
 return out
}
export function filterItems(items,{query='',kind='all',sort='added'}={}){
 const q=String(query).toLocaleLowerCase().trim();
 const result=items.filter(x=>(kind==='all'||x.kind===kind)&&x.file.name.toLocaleLowerCase().includes(q));
 if(sort==='name')result.sort((a,b)=>a.file.name.localeCompare(b.file.name));if(sort==='size')result.sort((a,b)=>b.file.size-a.file.size);return result
}
export function formatTime(s){if(!Number.isFinite(s)||s<0)return '—';const n=Math.floor(s),h=Math.floor(n/3600),m=Math.floor(n%3600/60),sec=n%60;return(h?h+':':'')+(h?String(m).padStart(2,'0'):m)+':'+String(sec).padStart(2,'0')}
export function formatSize(n){if(n<1024)return n+' B';if(n<1024**2)return (n/1024).toFixed(1)+' KiB';return (n/1024**2).toFixed(1)+' MiB'}
