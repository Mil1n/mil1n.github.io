import test from 'node:test';
import assert from 'node:assert/strict';
import {installDriveBridge,validDriveRequest,DRIVE_CHANNEL as channel} from './drive-bridge.mjs';
const doc={id:'MIL1N-Documents',path:'/apps/documents/'},pdf={id:'MIL1N-PDF-Studio',path:'/apps/pdf-studio/index.html'};
const md=new Blob(['# Example'],{type:'text/markdown'}),draft=new Blob(['%PDF-1.7'],{type:'application/pdf'});
const request=(action,fields={},id='test-123456789012345')=>({channel,action,requestId:id,...fields});
test('capabilities reject wrong route, extra fields, malformed filenames, MIME and type mismatches',()=>{
 assert(validDriveRequest(doc,request('save-copy',{name:'Заметка.md',blob:md})));
 assert(validDriveRequest(pdf,request('open-pdf')));
 assert(validDriveRequest(doc,request('save-copy',{name:'Заметка.pdf',blob:draft})));
 assert(!validDriveRequest({...doc,path:'/apps/fake/'},request('save-copy',{name:'example.md',blob:md})));
 assert(!validDriveRequest(doc,request('open-pdf')));
 assert(!validDriveRequest(pdf,request('open-pdf',{id:'secret'})));
 assert(!validDriveRequest(doc,request('save-copy',{name:'../note.md',blob:md})));
 assert(!validDriveRequest(doc,request('save-copy',{name:'note.html',blob:md})));
 assert(!validDriveRequest(pdf,request('save-copy',{name:'note.pdf',blob:md})));
});
function fixture(sender,decision){
 let tick=1000,handler,identity=sender;
 const replies=[],reads=[],imports=[],choice=[];
 const meta={id:'one',name:'one.pdf',size:draft.size,mime:'application/pdf',rev:1};
 const source={postMessage:d=>replies.push(d)},api={
  list:async()=>[meta,{...meta,id:'two',name:'two.pdf'}, {...meta,id:'private',name:'vault.md',mime:'text/markdown'}],
  read:async id=>{reads.push(id);return {...meta,id,blob:draft}},
  importFiles:async list=>{imports.push(...list);return list}
 };
 const host={location:{origin:'https://test.local'},document:{documentElement:{lang:'en'}},addEventListener:(_,fn)=>handler=fn,removeEventListener:()=>{}};
 installDriveBridge({host,senderFor:s=>s===source?identity:null,driveFor:()=>api,now:()=>tick,choose:async opts=>{choice.push(opts);return decision(opts,()=>identity={...sender,path:'/departed/'})}});
 return {source,replies,reads,imports,choice,event:async(data,origin=host.location.origin,s=source)=>{tick+=1000;await handler({source:s,origin,data})}};
}
test('confirmation saves only an explicit new copy; rejects cross origin, spoofed frame, and replays',async()=>{
 const x=fixture(doc,()=>true),r=request('save-copy',{name:'note.md',blob:md});
 await x.event(r,'https://evil.local');await x.event(r,undefined,{});assert.equal(x.imports.length,0);
 await x.event(r);assert.equal(x.imports.length,1);assert.equal(x.replies[0].code,'ok');
 await x.event(r);assert.equal(x.imports.length,1);assert.equal(x.replies.at(-1).code,'replay');
 const denied=fixture(doc,()=>null);await denied.event(r);assert.equal(denied.imports.length,0);assert.equal(denied.replies[0].code,'cancelled');
});
test('only selected PDF is read; the metadata list does not reach the app',async()=>{
 const x=fixture(pdf,opts=>opts.files[0]);await x.event(request('open-pdf'));
 assert.deepEqual(x.reads,['one']);assert.deepEqual(x.choice[0].files.map(f=>f.id),['one','two']);assert.equal(x.replies[0].code,'ok');assert.deepEqual(Object.keys(x.replies[0].file),['name','blob']);
 const denied=fixture(pdf,()=>null);await denied.event(request('open-pdf'));assert.deepEqual(denied.reads,[]);
 const spoof=fixture(pdf,()=>({id:'private'}));await spoof.event(request('open-pdf'));assert.deepEqual(spoof.reads,[]);
});
test('after source navigates, no write or read occurs; corrupt PDF magic is rejected',async()=>{
 const x=fixture(pdf,(opts,leave)=>{leave();return true});await x.event(request('save-copy',{name:'copy.pdf',blob:draft}));assert.deepEqual(x.imports,[]);
 const invalid=fixture(pdf,()=>true);await invalid.event(request('save-copy',{name:'bad.pdf',blob:new Blob(['not pdf'],{type:'application/pdf'})}));assert.equal(invalid.replies[0].code,'invalid');assert.deepEqual(invalid.imports,[]);
});

test('Documents PDF must be a PDF with the correct magic; explicit confirmation still required',async()=>{
 const x=fixture(doc,()=>true);await x.event(request('save-copy',{name:'document.pdf',blob:draft}));assert.equal(x.imports.length,1);assert.equal(x.replies[0].code,'ok');
 const bad=fixture(doc,()=>true);await bad.event(request('save-copy',{name:'document.pdf',blob:new Blob(['not pdf'],{type:'application/pdf'})}));assert.equal(bad.replies[0].code,'invalid');assert.deepEqual(bad.imports,[]);
});
test('ATLAS policy denial replies to the exact trusted sender without listing or mutating; revocation before commit aborts',async()=>{
 let handler,allowed=false,writes=0,lists=0,dialogs=0;const replies=[];
 const source={postMessage:r=>replies.push(r)},host={location:{origin:'https://test.local'},document:{documentElement:{lang:'en'}},addEventListener:(_,fn)=>handler=fn,removeEventListener:()=>{}};
 installDriveBridge({host,senderFor:s=>s===source?doc:null,authorize:()=>allowed,driveFor:()=>({list:async()=>{lists++;return []},read:async()=>null,importFiles:async list=>{writes++;return list}}),choose:async()=>{dialogs++;allowed=false;return true},now:()=>1000});
 const event=async id=>handler({source,origin:host.location.origin,data:request('save-copy',{name:'note.md',blob:md},id)});
 await event('denied123456789012');assert.equal(replies.at(-1).code,'unavailable');assert.equal(dialogs,0);
 allowed=true;await event('revoked12345678901');assert.equal(replies.at(-1).code,'unavailable');assert.equal(dialogs,1);assert.equal(writes,0);assert.equal(lists,0);
});
