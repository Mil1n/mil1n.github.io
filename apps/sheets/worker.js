importScripts('./vendor/xlsx.mini.min.js');
onmessage=async({data})=>{
 try{const x=await import('./xlsx-core.mjs');
  if(data.kind==='read'){const result=await x.readXlsx(XLSX,data.bytes);postMessage({ok:true,result})}
  else if(data.kind==='write'){const result=x.writeXlsx(XLSX,data.book);postMessage({ok:true,result},[result.buffer])}
 }catch(e){postMessage({ok:false,code:e?.code||'xlsxInvalid'})}
};
