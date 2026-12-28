// Local PDF operations. Inputs are supplied by the user; no filesystem/network access.
export const LIMITS=Object.freeze({files:12,fileBytes:35*1024*1024,totalBytes:60*1024*1024,pages:500,outputs:12,outputBytes:80*1024*1024,imagePixels:16_000_000,totalImagePixels:48_000_000});
export class StudioError extends Error{constructor(code){super(code);this.code=code;}}
const fail=code=>{throw new StudioError(code)};
const bytesOf=value=>value instanceof Uint8Array?value:value instanceof ArrayBuffer?new Uint8Array(value):fail('invalid');
export function validateBatch(files){
 if(!Array.isArray(files)||files.length===0)fail('empty');
 if(files.length>LIMITS.files)fail('fileCount');
 let total=0;for(const f of files){const n=f?.bytes instanceof Uint8Array||f?.bytes instanceof ArrayBuffer?bytesOf(f.bytes).byteLength:f?.size;
 if(!Number.isSafeInteger(n)||n<1)fail('invalid');if(n>LIMITS.fileBytes)fail('fileSize');total+=n}
 if(total>LIMITS.totalBytes)fail('totalSize');return total
}
export function identifyFile(input){
 const b=bytesOf(input);
 if(b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46&&b[4]===0x2d)return 'pdf';
 if(b.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'png';
 if(b.length>4&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'jpeg';
 fail('unsupported')
}
export function imageDimensions(input,type=identifyFile(input)){
 const b=bytesOf(input),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);let width=0,height=0;
 if(type==='png'){
  if(b.length<33||dv.getUint32(8)!==13||dv.getUint32(12)!==0x49484452)fail('invalid');
  width=dv.getUint32(16);height=dv.getUint32(20)
 }else if(type==='jpeg'){
  let i=2;while(i+3<b.length){
   if(b[i++]!==0xff)fail('invalid');while(i<b.length&&b[i]===0xff)i++;
   const mark=b[i++];if(mark===0xd9||mark===0xda)break;
   if(mark===0x01||mark>=0xd0&&mark<=0xd7)continue;
   if(i+1>=b.length)fail('invalid');const len=dv.getUint16(i);if(len<2||i+len>b.length)fail('invalid');
   if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(mark)){
    if(len<8)fail('invalid');height=dv.getUint16(i+3);width=dv.getUint16(i+5);break
   }i+=len
  }
 }else fail('unsupported');
 if(!width||!height)fail('invalid');if(width>16384||height>16384||width*height>LIMITS.imagePixels)fail('imagePixels');return{width,height}
}
export function parsePages(value,count){
 if(!Number.isInteger(count)||count<1||count>LIMITS.pages)fail('pageLimit');
 const raw=String(value??'').trim();
 if(raw===''||raw==='*')return Array.from({length:count},(_,i)=>i);
 if(raw.length>3500)fail('range');
 const seen=new Set(),out=[];
 for(const token of raw.split(',')){
  const m=token.trim().match(/^(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?$/);
  if(!m)fail('range');const a=Number(m[1]),b=m[2]?Number(m[2]):a;
  if(a<1||b<a||b>count)fail('range');
  for(let n=a;n<=b;n++){if(seen.has(n))fail('duplicate');seen.add(n);out.push(n-1)}
 }return out
}
export function parseSplits(value,count){
 const raw=String(value??'').trim();if(!raw||raw.length>3500)fail('range');
 const groups=raw.split(';');if(groups.length<2||groups.length>LIMITS.outputs||groups.some(x=>!x.trim()))fail('splitRange');
 const lists=groups.map(s=>parsePages(s,count));
 if(lists.flat().length>LIMITS.pages)fail('pageLimit');
 return lists
}
function boundedText(f){try{return String(f()??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,200)}catch{return ''}}
async function loadPdf(lib,data){
 try{
  const doc=await lib.PDFDocument.load(data,{ignoreEncryption:false,updateMetadata:false,throwOnInvalidObject:true});
  if(doc.isEncrypted)fail('encrypted');const pages=doc.getPageCount();if(pages<1)fail('invalid');if(pages>LIMITS.pages)fail('pageLimit');return doc
 }catch(e){if(e instanceof StudioError)throw e;if(/encrypt/i.test(String(e?.message)))fail('encrypted');fail('invalidPdf')}
}
export async function inspectFile(lib,input){
 validateBatch([{bytes:input}]);const data=bytesOf(input),type=identifyFile(data);
 if(type!=='pdf')return {type,bytes:data.byteLength,...imageDimensions(data,type)};
 const doc=await loadPdf(lib,data),first=doc.getPage(0),{width,height}=first.getSize();
 const pages=doc.getPageCount();
 return{type,bytes:data.byteLength,pages,width,height,rotation:first.getRotation().angle,title:boundedText(()=>doc.getTitle()),author:boundedText(()=>doc.getAuthor())}
}
const slugName=name=>String(name||'document').replace(/\.[^.]*$/,'').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'_').replace(/^\.+/,'').trim().slice(0,100)||'document';
// Fresh output documents do not import a source catalog. Strip interactive page hooks and annotations.
function stripInteractive(lib,page){for(const key of ['Annots','AA','PresSteps'])page.node.delete(lib.PDFName.of(key));return page}
async function copyDocument(lib,doc,indices,rotations=new Map()){
 const output=await lib.PDFDocument.create();
 const copies=await output.copyPages(doc,indices);
 for(let i=0;i<copies.length;i++){
  const p=copies[i],turn=rotations.get(indices[i]);if(turn!==undefined)p.setRotation(lib.degrees(((p.getRotation().angle+turn)%360+360)%360));output.addPage(stripInteractive(lib,p))
 }
 return output
}
async function encode(doc,name){
 doc.setProducer('MIL1N PDF Studio / pdf-lib');
 const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});
 if(bytes.byteLength>LIMITS.outputBytes)fail('outputSize');
 return{name,bytes,pages:doc.getPageCount()}
}
export async function operate(lib,mode,files,options={}){
 validateBatch(files);let totalPages=0,totalPixels=0;
 const docs=[];
 for(const f of files){
  const data=bytesOf(f.bytes),type=identifyFile(data);
  if(mode==='images'){
   if(type==='pdf')fail('wrongType');
   const {width,height}=imageDimensions(data,type);totalPixels+=width*height;if(totalPixels>LIMITS.totalImagePixels)fail('imagePixels');
   docs.push({data,type,width,height,name:f.name});
  }else{
   if(type!=='pdf')fail('wrongType');
   const doc=await loadPdf(lib,data);totalPages+=doc.getPageCount();if(totalPages>LIMITS.pages)fail('pageLimit');
   docs.push({doc,name:f.name})
  }
 }
 if(mode==='merge'){
  if(docs.length<2)fail('needTwo');
  const output=await lib.PDFDocument.create();
  for(const {doc} of docs){for(const p of await output.copyPages(doc,doc.getPageIndices()))output.addPage(stripInteractive(lib,p))}
  return [await encode(output,'MIL1N-merged.pdf')]
 }
 if(mode==='images'){
  const output=await lib.PDFDocument.create();const orientation=options.orientation||'auto';
  if(!['auto','portrait','landscape'].includes(orientation))fail('invalid');
  for(const {data,type,width,height} of docs){
   const image=type==='png'?await output.embedPng(data):await output.embedJpg(data);
   const portrait=orientation==='portrait'||orientation==='auto'&&width<=height;
   const page=output.addPage(portrait?[595.28,841.89]:[841.89,595.28]),size=page.getSize();
   const fit=Math.min((size.width-48)/image.width,(size.height-48)/image.height);
   const w=image.width*fit,h=image.height*fit;
   page.drawImage(image,{x:(size.width-w)/2,y:(size.height-h)/2,width:w,height:h})
  }return[await encode(output,'MIL1N-images.pdf')]
 }
 if(docs.length!==1)fail('needOne');
 const {doc,name}=docs[0],count=doc.getPageCount(),base=slugName(name);
 if(mode==='extract')return[await encode(await copyDocument(lib,doc,parsePages(options.range,count)),base+'-pages.pdf')];
 if(mode==='rotate'){
  const turn=Number(options.turn);if(![90,180,270].includes(turn))fail('invalid');
  const indices=parsePages(options.range,count),turns=new Map(indices.map(n=>[n,turn]));
  return[await encode(await copyDocument(lib,doc,doc.getPageIndices(),turns),base+'-rotated.pdf')]
 }
 if(mode==='split'){
  const groups=parseSplits(options.range,count),results=[];let total=0;
  for(let i=0;i<groups.length;i++){
   const r=await encode(await copyDocument(lib,doc,groups[i]),base+'-part-'+String(i+1).padStart(2,'0')+'.pdf');total+=r.bytes.byteLength;if(total>LIMITS.outputBytes)fail('outputSize');results.push(r)
  }return results
 }
 fail('unknown')
}
