// Use the UMD package unmodified in a worker. All work is bounded and local.
importScripts('vendor/pdf-lib.min.js');
onmessage=async({data})=>{
 try{
  const core=await import('./core.mjs');
  if(data.kind==='inspect'){
   const result=await core.inspectFile(PDFLib,data.bytes);postMessage({ok:true,result});
  }else if(data.kind==='operate'){
   const result=await core.operate(PDFLib,data.mode,data.files,data.options);postMessage({ok:true,result},result.map(r=>r.bytes.buffer));
  }else postMessage({ok:false,code:'unknown'});
 }catch(e){postMessage({ok:false,code:e?.code||'invalid'});}
};
