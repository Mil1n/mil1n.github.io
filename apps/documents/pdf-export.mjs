// Fixed local Canvas-to-PDF export. Text is rasterized, not executable HTML;
// it supports installed Cyrillic fonts visually but is not searchable/selectable.
export const PDF_EXPORT_LIMITS=Object.freeze({pages:24,bytes:16*1024*1024,chars:100000});
const W=1190,H=1684,PAD=100,BOTTOM=1540,BODY='34px system-ui, sans-serif',TITLE='bold 54px system-ui, sans-serif',STEP=49;
function wrap(ctx,text,width){
 const lines=[];let current='';
 // Preserve line breaks and all characters, including unbroken long words.
 for(const literal of text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')){
  current='';
  for(const char of Array.from(literal)){
   if(current&&ctx.measureText(current+char).width>width){lines.push(current);current=char}else current+=char;
  }
  lines.push(current);
  if(lines.length>PDF_EXPORT_LIMITS.pages*40)throw Error('limit');
 }
 return lines;
}
export async function makeRasterPDF(title,content,{host=window,PDFDocument}={}){
 if(typeof title!=='string'||title.length>100||typeof content!=='string'||!content.length||content.length>PDF_EXPORT_LIMITS.chars||content.includes(String.fromCharCode(0)))throw Error('invalid');
 if(!PDFDocument){await import('/apps/pdf-studio/vendor/pdf-lib.min.js');PDFDocument=host.PDFLib?.PDFDocument}
 if(!PDFDocument)throw Error('unavailable');
 const canvas=host.document.createElement('canvas');canvas.width=W;canvas.height=H;
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('unavailable');
 ctx.font=TITLE;const headings=wrap(ctx,title||'MIL1N Documents',W-2*PAD);
 ctx.font=BODY;const lines=wrap(ctx,content,W-2*PAD);
 const firstTop=PAD+headings.length*65+36;const firstCount=Math.floor((BOTTOM-firstTop)/STEP);
 const pageCount=1+Math.ceil(Math.max(0,lines.length-firstCount)/Math.floor((BOTTOM-PAD)/STEP));
 if(firstCount<1||pageCount>PDF_EXPORT_LIMITS.pages)throw Error('limit');
 const doc=await PDFDocument.create();let index=0,encoded=0;
 try{
  for(let page=0;page<pageCount;page++){
   ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.textBaseline='top';
   if(!page){ctx.font=TITLE;ctx.fillStyle='#163a42';headings.forEach((line,i)=>ctx.fillText(line,PAD,PAD+i*65));ctx.fillStyle='#4b9b90';ctx.fillRect(PAD,firstTop-20,W-2*PAD,3)}
   ctx.font=BODY;ctx.fillStyle='#19282e';const top=page?PAD:firstTop;const count=Math.floor((BOTTOM-top)/STEP);
   for(let j=0;j<count&&index<lines.length;j++,index++)ctx.fillText(lines[index],PAD,top+j*STEP);
   ctx.font='25px system-ui, sans-serif';ctx.fillStyle='#607278';ctx.textAlign='right';ctx.fillText((page+1)+' / '+pageCount,W-PAD,H-86);ctx.textAlign='left';
   const image=await new Promise((ok,no)=>canvas.toBlob(blob=>blob?ok(blob):no(Error('invalid')),'image/png'));
   encoded+=image.size;if(encoded>PDF_EXPORT_LIMITS.bytes-512*1024)throw Error('limit');
   const embedded=await doc.embedPng(await image.arrayBuffer());const sheet=doc.addPage([595.28,841.89]);sheet.drawImage(embedded,{x:0,y:0,width:595.28,height:841.89});
  }
  if(index!==lines.length)throw Error('limit');
  const bytes=await doc.save();if(bytes.byteLength>PDF_EXPORT_LIMITS.bytes)throw Error('limit');
  return new Blob([bytes],{type:'application/pdf'});
 }finally{canvas.width=1;canvas.height=1}
}
