import test from 'node:test';
import assert from 'node:assert/strict';
import {FORMAT,MAX_COUNT,validateOffice,validateSnapshot,capture,restoreSnapshot,validateCapacity} from './nexus-recovery-core.mjs';
const schema=new Map([['docs',x=>validateOffice('mil1n-documents-v1',x)],['count',x=>{if(!Number.isSafeInteger(x)||x<0)throw Error('invalid');return x}]]);
const doc={version:1,lang:'ru',selected:'doc1',items:[{id:'doc1',title:'Пример',content:'<script>still text</script>',updated:10}]};
function store(initial={}){const values=new Map(Object.entries(initial).map(([k,v])=>[k,JSON.stringify(v)]));return {getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}}
const snap=(entries,id='test-1')=>({format:FORMAT,id,at:1,label:'Checkpoint',entries});
test('strict office validation retains text and rejects unsupported shape, duplicate IDs and invalid selection',()=>{
 assert.deepEqual(validateOffice('mil1n-documents-v1',doc),doc);
 for(const d of [{...doc,selected:'unknown'},{...doc,items:[...doc.items,...doc.items]},{...doc,items:[{...doc.items[0],unexpected:'secret'}]}])
  assert.throws(()=>validateOffice('mil1n-documents-v1',d));
});
test('capture skips missing groups unless rollback explicitly captures absence',async()=>{
 const s=store({docs:doc,secret:'never-read'});const a=await capture(['docs','count'],schema,s,{label:'Point',id:'point'});assert.deepEqual(a.entries,[{key:'docs',present:true,value:doc}]);
 const b=await capture(['docs','count'],schema,s,{label:'Rollback',id:'rollback',includeAbsent:true});assert.equal(b.entries[1].present,false);
 await assert.rejects(capture(['secret'],schema,s,{label:'bad',id:'bad'}),/unknown-data/);
});
test('validate rejects unknown keys, duplicate entries and malicious absent data',async()=>{
 for(const entries of [[{key:'password',present:true,value:'x'}],[{key:'count',present:true,value:1},{key:'count',present:true,value:2}],[{key:'count',present:false,value:1}]])
  await assert.rejects(validateSnapshot(snap(entries),schema));
});
test('restore only selected keys and save pre-restore point before any writes',async()=>{
 const s=store({docs:doc,count:5,secret:'untouched'}),copy=snap([{key:'count',present:true,value:2},{key:'docs',present:false}]);let seen;
 const rollback=await restoreSnapshot(copy,['count'],schema,s,async r=>{assert.equal(s.getItem('count'),'5');seen=r;},{label:'Before',id:'rollback'});
 assert.equal(s.getItem('count'),'2');assert.equal(s.getItem('docs'),JSON.stringify(doc));assert.equal(s.getItem('secret'),'"untouched"');assert.deepEqual(rollback,seen);assert.equal(seen.entries[0].value,5);
});
test('checkpoint storage failure prevents all writes; concurrent update detected',async()=>{
 const s=store({count:5}),copy=snap([{key:'count',present:true,value:2}]);
 await assert.rejects(restoreSnapshot(copy,['count'],schema,s,async()=>{throw Error('quota')},{label:'Before',id:'rollback'}),/quota/);assert.equal(s.getItem('count'),'5');
 await assert.rejects(restoreSnapshot(copy,['count'],schema,s,async()=>{s.setItem('count','8')},{label:'Before',id:'rollback'}),/stale-data/);assert.equal(s.getItem('count'),'8');
});
test('a later write failure rolls back only writes already made',async()=>{
 const s=store({count:5,docs:doc}),original=s.setItem;s.setItem=(k,v)=>{if(k==='docs')throw Error('quota');original(k,v)};
 const copy=snap([{key:'count',present:true,value:2},{key:'docs',present:true,value:{...doc,items:[{...doc.items[0],title:'new'}]}}]);
 await assert.rejects(restoreSnapshot(copy,['count','docs'],schema,s,async()=>{},{label:'Before',id:'rollback'}),/quota/);
 assert.equal(s.getItem('count'),'5');assert.equal(s.getItem('docs'),JSON.stringify(doc));
});
test('storage has explicit quota and duplicate ID bounds; no silent eviction',()=>{
 const x=snap([{key:'count',present:true,value:2}]);assert.throws(()=>validateCapacity(Array(MAX_COUNT).fill(x),x),/recovery-capacity/);assert.throws(()=>validateCapacity([x],x),/duplicate-snapshot/);
 assert.equal(validateCapacity([],x),x);
});
