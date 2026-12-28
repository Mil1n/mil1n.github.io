import {LIMITS,fromRows,validateWorkbook,calculator,parseFormula,address} from './core.mjs';
const fail=code=>{throw Object.assign(new Error(code),{code})};
const decode=new TextDecoder('utf-8',{fatal:true});
export async function inspectZip(input){
 const b=input instanceof Uint8Array?input:new Uint8Array(input),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length<22||b.length>LIMITS.importBytes)fail('limit');
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===b.length){e=i;break}
 if(e<0||v.getUint16(e+4,true)!==0||v.getUint16(e+6,true)!==0)fail('xlsxInvalid');
 const count=v.getUint16(e+10,true),dirSize=v.getUint32(e+12,true),dir=v.getUint32(e+16,true);
 if(!count||count!==v.getUint16(e+8,true)||count>LIMITS.zipEntries||dir+dirSize!==e)fail('xlsxInvalid');
 let pos=dir,sum=0;const names=new Set(),spans=[];
 for(let i=0;i<count;i++){
  if(pos+46>e||v.getUint32(pos,true)!==0x02014b50)fail('xlsxInvalid');
  const flag=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),compressed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),local=v.getUint32(pos+42,true);
  if(flag&1||![0,8].includes(method)||compressed>LIMITS.importBytes||size>LIMITS.zipBytes||local+30>dir||pos+46+nl+extra+comment>e||!nl||v.getUint16(pos+34,true)!==0)fail('xlsxInvalid');
  let name;try{name=decode.decode(b.subarray(pos+46,pos+46+nl))}catch{fail('xlsxInvalid')}
  if(names.has(name)||name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||name.includes(':')||name.includes('\0'))fail('xlsxInvalid');
  if(/vbaProject|macrosheets|externalLinks|oleObject|activeX|embeddings/i.test(name))fail('xlsxActive');
  names.add(name);sum+=size;if(sum>LIMITS.zipBytes)fail('limit');
  if(v.getUint32(local,true)!==0x04034b50||v.getUint16(local+6,true)!==flag||v.getUint16(local+8,true)!==method)fail('xlsxInvalid');
  const lnl=v.getUint16(local+26,true),lex=v.getUint16(local+28,true),start=local+30+lnl+lex,end=start+compressed;
  if(start>dir||end>dir||lnl!==nl||b.subarray(local+30,local+30+lnl).some((n,j)=>n!==b[pos+46+j]))fail('xlsxInvalid');
  spans.push([local,end]);
  if(!(flag&8)&&(v.getUint32(local+18,true)!==compressed||v.getUint32(local+22,true)!==size))fail('xlsxInvalid');
  let actual=0;const parts=[];
  if(method===0){actual=compressed;if(actual!==size)fail('xlsxInvalid');if(/\.(xml|rels)$/i.test(name))parts.push(b.subarray(start,end))}
  else{
   let reader;try{reader=new Blob([b.subarray(start,end)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    for(;;){const {done,value}=await reader.read();if(done)break;actual+=value.byteLength;if(actual>size||actual>LIMITS.zipBytes){await reader.cancel();fail('limit')}if(/\.(xml|rels)$/i.test(name))parts.push(value)}
   }catch(e){if(e.code)throw e;fail('xlsxInvalid')}
   if(actual!==size)fail('xlsxInvalid')
  }
  if(parts.length){const xml=new Uint8Array(actual);let off=0;for(const p of parts){xml.set(p,off);off+=p.length}
   if(/<!DOCTYPE|<!ENTITY/i.test(new TextDecoder().decode(xml).replace(/\0/g,'')))fail('xlsxActive')}
  pos+=46+nl+extra+comment
 }
 spans.sort((a,b)=>a[0]-b[0]);for(let i=1;i<spans.length;i++)if(spans[i][0]<spans[i-1][1])fail('xlsxInvalid');
 if(pos!==e||!names.has('[Content_Types].xml')||!names.has('xl/workbook.xml'))fail('xlsxInvalid');return {entries:count,uncompressed:sum}
}
export async function readXlsx(XLSX,input){
 await inspectZip(input);
 const wb=XLSX.read(input,{type:'array',cellFormula:true,sheetStubs:true,sheets:0,cellHTML:false,cellStyles:false,cellNF:false,cellDates:false,bookVBA:false,sheetRows:LIMITS.rows+1});
 if(!wb.SheetNames.length)fail('xlsxInvalid');
 const ws=wb.Sheets[wb.SheetNames[0]],ref=ws?.['!fullref']||ws?.['!ref'];if(!ws||!ref)fail('xlsxInvalid');
 const range=XLSX.utils.decode_range(ref);if(range.e.r>=LIMITS.rows||range.e.c>=LIMITS.cols||range.s.r<0||range.s.c<0)fail('limit');
 const rows=Array.from({length:range.e.r+1},()=>Array(range.e.c+1).fill(''));let importedFormulas=0;
 for(let r=0;r<=range.e.r;r++)for(let c=0;c<=range.e.c;c++){
  const cell=ws[XLSX.utils.encode_cell({r,c})];if(!cell)continue;
  if(cell.f){importedFormulas++;if(cell.v!==undefined&&cell.v!==null&&!['e','z'].includes(cell.t))rows[r][c]=cell.v;else rows[r][c]='='+cell.f}
  else if(cell.t==='e')rows[r][c]=cell.w||'#VALUE!';
  else if(['n','s','b','str','d'].includes(cell.t))rows[r][c]=cell.v
 }
 return {book:fromRows(rows),sheetCount:wb.SheetNames.length,importedFormulas}
}
export function writeXlsx(XLSX,book){
 const b=validateWorkbook(book),calc=calculator(b),ws={};
 for(let r=0;r<b.rows;r++)for(let c=0;c<b.cols;c++){
  const key=address(r,c),raw=b.cells[key];if(raw===undefined)continue;const value=calc(key);
  if(raw.startsWith('=')){
   try{parseFormula(raw);if(typeof value==='number'&&Number.isFinite(value)){ws[key]={t:'n',v:value,f:raw.slice(1).toUpperCase()};continue}}catch{}
  }
  ws[key]=typeof value==='number'?{t:'n',v:value}:{t:'s',v:String(value??'')}
 }
 ws['!ref']='A1:'+address(b.rows-1,b.cols-1);
 const workbook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(workbook,ws,'MIL1N Sheets');
 return new Uint8Array(XLSX.write(workbook,{bookType:'xlsx',type:'array',compression:true}))
}
