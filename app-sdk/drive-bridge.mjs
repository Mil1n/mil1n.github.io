// Explicit, local-only document handoff. Same-origin applications are trusted,
// not isolated by a security sandbox; this is a narrow cooperative capability.
export const DRIVE_CHANNEL='mil1n-drive-handoff-v1';
const DOC='MIL1N-Documents',PDF='MIL1N-PDF-Studio';
const paths={ [DOC]:'/apps/documents/',[PDF]:'/apps/pdf-studio/' };
const mdLimit=400000,pdfLimit=16*1024*1024;
const requestId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(v);
const keys=(obj,expected)=>obj&&typeof obj==='object'&&Object.keys(obj).sort().join(',')===expected.split(',').sort().join(',');
export function validDriveSender(sender){return !!sender&&Object.hasOwn(paths,sender.id)&&(sender.path===paths[sender.id]||sender.path===paths[sender.id]+'index.html')}
function validFileName(name,ext){return typeof name==='string'&&name.length<=100&&!name.startsWith('.')&&name.trim()===name&&!/[\\/\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name)&&name.toLowerCase().endsWith('.'+ext)&&name.length>ext.length+1;}
function validBlob(blob,mime,limit){return blob instanceof Blob&&blob.type===mime&&blob.size>0&&blob.size<=limit}
export function validDriveRequest(sender,d){
 if(!validDriveSender(sender)||d?.channel!==DRIVE_CHANNEL||!requestId(d.requestId))return false;
 if(d.action==='open-pdf')return sender.id===PDF&&keys(d,'action,channel,requestId');
 if(d.action!=='save-copy'||!keys(d,'action,channel,requestId,name,blob'))return false;
 return (sender.id===DOC&&validFileName(d.name,'md')&&validBlob(d.blob,'text/markdown',mdLimit))||(validFileName(d.name,'pdf')&&validBlob(d.blob,'application/pdf',pdfLimit));
}
async function pdfHeader(blob){return (await blob.slice(0,5).text())==='%PDF-'}
async function validContent(sender,blob){if(blob.type==='application/pdf')return pdfHeader(blob);try{const bytes=await blob.arrayBuffer();const str=new TextDecoder('utf-8',{fatal:true}).decode(bytes);return !str.includes(String.fromCharCode(0));}catch{return false}}
function validPdfMetadata(file){
 return !!file&&typeof file.id==='string'&&file.id.length<=160&&file.id.length>0&&validFileName(file.name,'pdf')&&file.mime==='application/pdf'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=pdfLimit;
}
// Confirmation and selection live in the parent, not the requesting iframe.
export function driveDialog(host,{action,name,files=[],locale='ru'}){
 const doc=host.document,en=locale==='en',t=(ru,enText)=>en?enText:ru;
 return new Promise(resolve=>{
  let settled=false;const dialog=doc.createElement('dialog');dialog.className='drive-handoff-dialog';
  const node=(tag,text)=>{const el=doc.createElement(tag);el.textContent=text;return el};
  const title=node('h2',action==='open-pdf'?t('Открыть PDF из Drive','Open PDF from Drive'):t('Сохранить копию в Drive','Save a copy to Drive'));
  dialog.append(title,node('p',action==='open-pdf'?t('Выбери один локальный PDF. Только выбранный файл будет передан в PDF Studio.','Choose one local PDF. Only the selected file is sent to PDF Studio.'):t('Новый локальный файл, оригинал не изменится:','New local file; the original is unchanged:')));
  const form=doc.createElement('form');form.method='dialog';
  let picker;
  if(action==='open-pdf'){
   if(!files.length){dialog.append(node('p',t('Нет подходящих PDF до 16 МиБ. Сначала добавь PDF в Drive 2.0.','No eligible PDFs up to 16 MiB. Add a PDF to Drive 2.0 first.')))}
   else{
    picker=doc.createElement('select');picker.size=Math.min(7,files.length+1);picker.setAttribute('aria-label',t('Файлы PDF','PDF files'));
    const placeholder=node('option',t('Выбери файл…','Choose a file…'));placeholder.value='';placeholder.disabled=true;placeholder.selected=true;picker.append(placeholder);
    files.forEach((f,i)=>{const o=node('option',f.name+' · '+(f.size/1024/1024).toFixed(2)+' MiB');o.value=String(i);picker.append(o)});dialog.append(picker)
   }
  }else dialog.append(node('strong',name));
  const cancel=node('button',t('Отмена','Cancel'));cancel.type='button';
  const confirm=node('button',action==='open-pdf'?t('Открыть выбранный','Open selected'):t('Создать копию','Create copy'));confirm.type='button';confirm.disabled=action==='open-pdf';
  form.append(cancel,confirm);dialog.append(form);
  function finish(value){if(settled)return;settled=true;clearTimeout(timer);dialog.close();dialog.remove();resolve(value)}
  cancel.addEventListener('click',e=>{if(e.isTrusted)finish(null)});confirm.addEventListener('click',e=>{if(!e.isTrusted||confirm.disabled)return;finish(action==='open-pdf'?files[Number(picker.value)]:true)});
  picker?.addEventListener('change',()=>{confirm.disabled=picker.value===''});
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null)});dialog.addEventListener('close',()=>finish(null));form.addEventListener('submit',e=>e.preventDefault());
  const timer=setTimeout(()=>finish(null),90000);
  try{doc.body.append(dialog);dialog.showModal();cancel.focus()}catch{finish(null)}
 })
}
export function installDriveBridge({host=window,origin=host.location.origin,senderFor,driveFor,authorize=()=>true,choose=options=>driveDialog(host,options),now=()=>performance.now()}={}){
 if(typeof senderFor!=='function'||typeof driveFor!=='function'||typeof authorize!=='function'||!origin||origin==='null')throw Error('bridge-config');
 const seen=new WeakMap();let pending=false,live=true;
 const getSender=source=>{try{return senderFor(source)}catch{return null}};
 const allowed=sender=>{try{return authorize(sender)===true}catch{return false}};
 const same=(source,sender)=>{const next=getSender(source);return live&&validDriveSender(next)&&next.id===sender.id&&next.path===sender.path};
 const reply=(source,sender,id,code,file)=>{if(!same(source,sender))return;try{source.postMessage({channel:DRIVE_CHANNEL,requestId:id,code,...(file?{file}:{})},origin)}catch{}};
 const onMessage=async event=>{
  const {source,data}=event;if(!live||event.origin!==origin||!source||source===host||typeof source.postMessage!=='function'||data?.channel!==DRIVE_CHANNEL)return;
  const sender=getSender(source);if(!validDriveRequest(sender,data))return;
  const send=(code,file)=>reply(source,sender,data.requestId,code,file);
  if(!allowed(sender))return send('unavailable');
  let state=seen.get(source);if(!state){state={ids:[],times:[]};seen.set(source,state)}
  if(state.ids.includes(data.requestId))return send('replay');
  state.ids.push(data.requestId);if(state.ids.length>32)state.ids.shift();
  const tick=now();state.times=state.times.filter(t=>tick-t<10000);
  if(pending||state.times.length>=4)return send('busy');
  state.times.push(tick);pending=true;
  try{
   const api=driveFor();if(!api||typeof api.importFiles!=='function'||typeof api.list!=='function'||typeof api.read!=='function')return send('unavailable');
   const locale=host.document.documentElement.lang;
   if(data.action==='save-copy'){
    if(!await validContent(sender,data.blob))return send('invalid');
    if(!same(source,sender))return;
    if(!allowed(sender))return send('unavailable');
    if(await choose({action:data.action,name:data.name,locale})!==true)return send('cancelled');
    if(!same(source,sender))return;
    if(!allowed(sender))return send('unavailable');
    const saved=await api.importFiles([{name:data.name,blob:data.blob}]);
    if(!Array.isArray(saved)||saved.length!==1||typeof saved[0]?.name!=='string')return send('error');
    return send('ok',{name:saved[0].name});
   }
   const listed=await api.list({kind:'pdf'});
   // The app never gets the metadata list; selection takes place in the desktop.
   if(!Array.isArray(listed))return send('error');
   const files=listed.filter(validPdfMetadata).slice(0,300).map(({id,name,size,rev})=>({id,name,size,rev}));
   if(!same(source,sender))return;
   if(!allowed(sender))return send('unavailable');
   const selected=await choose({action:data.action,files,locale});if(!selected)return send('cancelled');
   if(!files.includes(selected)||!same(source,sender))return send('invalid');
   if(!allowed(sender))return send('unavailable');
   const file=await api.read(selected.id);
   if(!validPdfMetadata(file)||file.id!==selected.id||file.name!==selected.name||file.size!==selected.size||file.rev!==selected.rev||!validBlob(file.blob,'application/pdf',pdfLimit)||file.blob.size!==file.size||!await pdfHeader(file.blob))return send('changed');
   if(!allowed(sender))return send('unavailable');
   send('ok',{name:file.name,blob:file.blob});
  }catch{send('error')}finally{pending=false}
 };
 host.addEventListener('message',onMessage);
 return ()=>{live=false;host.removeEventListener('message',onMessage)};
}
