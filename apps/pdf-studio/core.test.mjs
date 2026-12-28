import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {identifyFile,validateBatch,imageDimensions,parsePages,parseSplits,inspectFile,operate,LIMITS} from './core.mjs';
import {PNG,JPEG,ENCRYPTED} from './test-fixtures.mjs';
const lib=createRequire(import.meta.url)('./vendor/pdf-lib.min.js');
async function pdf(sizes,rotation=0){const d=await lib.PDFDocument.create();for(const n of sizes){const p=d.addPage([n,300]);p.setRotation(lib.degrees(rotation));p.drawText('Synthetic local test',{x:10,y:20,size:12})}return d.save()}
const A=await pdf([111,222,333],90),B=await pdf([444,555]);
const file=(bytes,name='test.pdf')=>({bytes,name});
const getPages=async result=>(await lib.PDFDocument.load(result.bytes)).getPages();
const err=code=>e=>e?.code===code;
test('strict range and ordered sequence',()=>{assert.deepEqual(parsePages('3,1-2',4),[2,0,1]);assert.deepEqual(parsePages('',2),[0,1]);for(const x of ['0','5','4-2','1,,2','x','1-2,2'])assert.throws(()=>parsePages(x,4));assert.deepEqual(parseSplits('1-2;3,4',4),[[0,1],[2,3]])});
test('batch file and total bounds',()=>{assert.equal(validateBatch([{size:12},{size:10}]),22);assert.throws(()=>validateBatch(Array(13).fill({size:1})),err('fileCount'));assert.throws(()=>validateBatch([{size:LIMITS.fileBytes+1}]),err('fileSize'));assert.throws(()=>validateBatch([{size:LIMITS.fileBytes},{size:LIMITS.fileBytes}]),err('totalSize'))});
test('inspect actual PDF and image dimensions',async()=>{const info=await inspectFile(lib,A);assert.equal(info.pages,3);assert.equal(info.width,111);assert.equal(info.rotation,90);assert.equal(identifyFile(PNG),'png');assert.equal(identifyFile(JPEG),'jpeg');assert.deepEqual(imageDimensions(PNG),{width:16,height:10});assert.deepEqual(imageDimensions(JPEG),{width:16,height:10})});
test('merge preserves order and rotations, source immutable',async()=>{const before=A.slice();const [out]=await operate(lib,'merge',[file(B),file(A)]);assert.equal(out.pages,5);const p=await getPages(out);assert.deepEqual(p.map(x=>x.getWidth()),[444,555,111,222,333]);assert.deepEqual(p.map(x=>x.getRotation().angle),[0,0,90,90,90]);assert.deepEqual(A,before)});
test('extract sequence preserves order',async()=>{const [out]=await operate(lib,'extract',[file(A)],{range:'3,1'});assert.deepEqual((await getPages(out)).map(x=>x.getWidth()),[333,111])});
test('split creates independent files',async()=>{const outputs=await operate(lib,'split',[file(A,'input.pdf')],{range:'1;2-3'});assert.deepEqual(outputs.map(x=>x.pages),[1,2]);assert.equal(outputs[1].name,'input-part-02.pdf');assert.deepEqual((await getPages(outputs[1])).map(x=>x.getWidth()),[222,333])});
test('relative rotation wraps and preserves other pages',async()=>{const [out]=await operate(lib,'rotate',[file(A)],{range:'2',turn:270});assert.deepEqual((await getPages(out)).map(p=>p.getRotation().angle),[90,0,90])});
test('PNG & JPEG become fitted A4 pages in list order',async()=>{const [out]=await operate(lib,'images',[file(PNG,'x.png'),file(JPEG,'x.jpg')],{orientation:'auto'});const p=await getPages(out);assert.equal(p.length,2);assert(p.every(v=>v.getWidth()>v.getHeight()));const portrait=await operate(lib,'images',[file(PNG)],{orientation:'portrait'});assert((await getPages(portrait[0]))[0].getWidth()<600)});
test('rejects unsupported, invalid PDF and genuine password-protected PDF',async()=>{await assert.rejects(inspectFile(lib,new Uint8Array([0,2,7])),err('unsupported'));await assert.rejects(inspectFile(lib,new TextEncoder().encode('%PDF-broken')),err('invalidPdf'));await assert.rejects(inspectFile(lib,ENCRYPTED),err('encrypted'))});
test('reject invalid image dimension and mode mismatch',async()=>{const big=PNG.slice();new DataView(big.buffer).setUint32(16,100000);assert.throws(()=>imageDimensions(big),err('imagePixels'));await assert.rejects(operate(lib,'images',[file(A)]),err('wrongType'));await assert.rejects(operate(lib,'merge',[file(A)]),err('needTwo'));await assert.rejects(operate(lib,'rotate',[file(A)],{turn:45}),err('invalid'))});
test('new page copies remove annotations and page action hooks',async()=>{
 const src=await lib.PDFDocument.create(),p=src.addPage([200,300]);
 p.node.set(lib.PDFName.of('AA'),src.context.obj({O:{S:'JavaScript',JS:lib.PDFString.of('synthetic-noop')}}));
 p.node.set(lib.PDFName.of('Annots'),src.context.obj([{Type:'Annot',Subtype:'Link',Rect:[0,0,10,10],A:{S:'URI',URI:lib.PDFString.of('https://example.invalid')}}]));
 const input=await src.save();const [out]=await operate(lib,'extract',[file(input)],{range:'1'});
 const [page]=await getPages(out);assert(!page.node.has(lib.PDFName.of('AA')));assert(!page.node.has(lib.PDFName.of('Annots')));
});
