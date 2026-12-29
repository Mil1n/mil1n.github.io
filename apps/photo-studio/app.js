import {tr,initLanguage} from './i18n.mjs';
const $=id=>document.getElementById(id);
const canvas=$('canvas'), ctx=canvas.getContext('2d',{alpha:true});
const MAX=16_000_000, SIDE=8192, LIMIT=15*1024*1024;
let bitmap=null, rect=null, angle=0, flipped=false, outW=0,outH=0, token=0, pending=0;
let statusText='',statusError=false; const status=(text,error=false)=>{statusText=text;statusError=error;$('status').textContent=tr(text);$('status').classList.toggle('error',error)};
const validSize=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=SIDE&&h<=SIDE&&w*h<=MAX;
function dimensions(data){
 const b=new Uint8Array(data),v=new DataView(data);const str=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 if(b.length>=24&&b[0]===137&&str(1,3)==='PNG'&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10&&str(12,4)==='IHDR')return [v.getUint32(16),v.getUint32(20),'image/png'];
 if(b.length>=30&&str(0,4)==='RIFF'&&str(8,4)==='WEBP'){
   const t=str(12,4);if(t==='VP8X')return [1+b[24]+(b[25]<<8)+(b[26]<<16),1+b[27]+(b[28]<<8)+(b[29]<<16),'image/webp'];
   if(t==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42)return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383,'image/webp'];
   if(t==='VP8L'&&b[20]===47){const bits=v.getUint32(21,true);return [1+(bits&16383),1+((bits>>>14)&16383),'image/webp']}
 }
 if(b[0]===255&&b[1]===216){let i=2;while(i+8<b.length){if(b[i++]!==255)break;while(b[i]===255&&i<b.length)i++;const m=b[i++];if(m===218||m===217)break;if(m===1||m>=208&&m<=215)continue;if(i+2>b.length)break;const n=v.getUint16(i);if(n<2||i+n>b.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)&&n>=7)return [v.getUint16(i+5),v.getUint16(i+3),'image/jpeg'];i+=n}}
 throw Error('Неподдерживаемый или повреждённый растровый файл');
}
function resetCrop(){rect=[0,0,bitmap.width,bitmap.height];syncCrop()}
function syncCrop(){['x','y','cw','ch'].forEach((id,i)=>{$(id).value=rect[i]})}
function standardSize(){[outW,outH]=angle%180?[rect[3],rect[2]]:[rect[2],rect[3]];$('w').value=outW;$('h').value=outH}
function resetFilters(){['brightness','contrast','saturation'].forEach(id=>{$(id).value=100;$(id+'Val').value='100%'})}
function reset(){angle=0;flipped=false;resetCrop();standardSize();resetFilters();render()}
function render(){
 if(!bitmap)return;cancelAnimationFrame(pending);pending=requestAnimationFrame(()=>{
 canvas.width=outW;canvas.height=outH;ctx.clearRect(0,0,outW,outH);
 ctx.save();ctx.translate(outW/2,outH/2);ctx.rotate(angle*Math.PI/180);if(flipped)ctx.scale(-1,1);
 ctx.filter='brightness('+Number($('brightness').value)+'%) contrast('+Number($('contrast').value)+'%) saturate('+Number($('saturation').value)+'%)';
 const [w,h]=angle%180?[outH,outW]:[outW,outH];
 ctx.drawImage(bitmap,...rect,-w/2,-h/2,w,h);ctx.restore();
 $('meta').textContent=bitmap.width+'×'+bitmap.height+' → '+outW+'×'+outH+' px';
 $('empty').hidden=true;canvas.hidden=false;$('tools').disabled=false;$('export').disabled=false;
 });
}
$('file').addEventListener('change',async()=>{
 const file=$('file').files[0],id=++token;if(!file)return;
 try{
  if(file.size>LIMIT||file.size<24)throw Error('Размер файла должен быть от 24 байт до 15 МБ.');
  const bytes=await file.arrayBuffer();const [w,h,type]=dimensions(bytes);
  if(!validSize(w,h))throw Error('Изображение превышает допустимое разрешение.');
  const next=await createImageBitmap(new Blob([bytes],{type}));if(id!==token){next.close();return}
  if(!validSize(next.width,next.height)){next.close();throw Error('Размер декодированного изображения слишком велик.')}
  bitmap?.close();bitmap=next;reset();status('Изображение открыто локально.');
 }catch(e){if(id===token)status(e.message||'Не удалось открыть изображение',true)}
});
$('crop').onclick=()=>{const r=['x','y','cw','ch'].map(id=>Number($(id).value));if(!r.every(Number.isInteger)||r[0]<0||r[1]<0||r[2]<1||r[3]<1||r[0]+r[2]>bitmap.width||r[1]+r[3]>bitmap.height){status('Кадр должен находиться внутри исходного изображения.',true);return}rect=r;standardSize();render();status('Кадр применён.')};
$('full').onclick=()=>{resetCrop();standardSize();render()};$('left').onclick=()=>{angle=(angle+270)%360;standardSize();render()};$('right').onclick=()=>{angle=(angle+90)%360;standardSize();render()};$('flip').onclick=()=>{flipped=!flipped;render()};$('resize').onclick=()=>{const w=Number($('w').value),h=Number($('h').value);if(!validSize(w,h)){status('Допустимо не более 16 Мп и 8192 px по стороне.',true);return}outW=w;outH=h;render();status('Размер применён.')};
for(const [id,other,ratio] of [['w','h',()=>outH/outW],['h','w',()=>outW/outH]])$(id).oninput=()=>{if($('lock').checked&&outW&&outH)$(other).value=Math.max(1,Math.round(Number($(id).value)*ratio()))};
for(const id of ['brightness','contrast','saturation'])$(id).oninput=()=>{$(id+'Val').value=$(id).value+'%';render()};
$('mono').onclick=()=>{$('saturation').value=0;$('saturation').dispatchEvent(new Event('input'))};$('reset').onclick=()=>{reset();status('Настройки сброшены.')};
$('export').onclick=async()=>{if(!bitmap)return;try{
 await new Promise(resolve=>requestAnimationFrame(resolve));const type=$('format').value;let output=canvas;
 if(type==='image/jpeg'){output=document.createElement('canvas');output.width=canvas.width;output.height=canvas.height;const c=output.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,output.width,output.height);c.drawImage(canvas,0,0)}
 const blob=await new Promise(r=>output.toBlob(r,type,Number($('quality').value)));if(!blob||blob.type!==type)throw Error('Этот браузер не поддерживает выбранный формат экспорта.');
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='mil1n-photo.'+({'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[type]);a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Изображение экспортировано.');
 }catch(e){status(e.message,true)}};

initLanguage(()=>{status(statusText,statusError);if(!bitmap)$('meta').textContent=tr('Нет изображения')});
