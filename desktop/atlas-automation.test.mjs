import test from 'node:test';
import assert from 'node:assert/strict';
import {validAction,validRule,fresh,parse,store,KEY,slotFor,observedSlot,due,available,claim,complete} from './atlas-automation-model.mjs';
const date=new Date(2026,11,28,9,0,1),slot=slotFor(date);
const sample=()=>({id:'r-1',name:'Morning focus',actions:[{type:'focus',target:'work'},{type:'open',target:'MIL1N-Documents'},{type:'remind',text:'Write the first page'}],schedule:{enabled:true,days:[1],time:'09:00'},lastSlot:null,rev:1});
const memory=()=>{let raw=null;return {getItem:()=>raw,setItem:(key,v)=>{assert.equal(key,KEY);raw=v}}};
test('typed allowlist rejects URL, network app, native command, injection fields and duplicate actions',()=>{
 assert(validRule(sample()));for(const a of [{type:'open',target:'MIL1N-Vault'},{type:'open',target:'Radio-Online'},{type:'open',target:'Global-Converter'},{type:'open',target:'https://example.test'},{type:'exec',target:'shutdown'},{type:'open',target:['Calculator']},{type:'remind',text:'x',url:'https://example.test'}])assert(!validAction(a));
 const a=sample();a.actions.push({type:'open',target:'MIL1N-Documents'});assert(!validRule(a));
 const b=sample();b.schedule.time=['09:00'];assert(!validRule(b));
 assert(!available({type:'open',target:'Calculator'},[{repo:'Calculator',slug:'other'}],[]));assert(available({type:'open',target:'Calculator'},[{repo:'Calculator',slug:'calculator'}],[]))
});
test('continuous visible minute boundary only; no startup, hidden, sleep or clock jump catch-up',()=>{
 const justBefore=date.getTime()-2000;assert.equal(observedSlot(justBefore,date.getTime(),true),slot);
 assert.equal(observedSlot(null,date.getTime(),true),null);
 assert.equal(observedSlot(justBefore,date.getTime(),false),null);
 assert.equal(observedSlot(date.getTime()-120000,date.getTime(),true),null);
 assert.equal(observedSlot(date.getTime()-1,date.getTime(),true),null);
 assert(due(sample(),date,slot));const r=sample();r.lastSlot=slot;assert(!due(r,date,slot));r.lastSlot='2027-01-01T09:00';assert(!due(r,date,slot));r.lastSlot=null;r.schedule.enabled=false;assert(!due(r,date,slot))
});
test('scheduled claim before effects, duplicate slot cannot replay across state reload; history completion and global pause',()=>{
 const state=fresh();state.rules=[sample()];const meta={source:'scheduled',slotKey:slot,now:date.getTime(),jobId:'job-1'};
 claim(state,'r-1',1,meta);assert.equal(state.rules[0].lastSlot,slot);assert.equal(state.history[0].status,'running');
 const restored=parse(JSON.stringify(state));assert.throws(()=>claim(restored,'r-1',1,{...meta,jobId:'job-2'}),/missed/);
 complete(restored,'job-1',2);assert.equal(restored.history[0].status,'partial');restored.paused=true;assert.throws(()=>claim(restored,'r-1',1,{...meta,source:'manual',jobId:'job-3'}),/paused/)
});
test('stale tab cannot overwrite another saved scenario; malformed stored state remains untouched',()=>{
 const storage=memory(),a=store(storage),b=store(storage),old=b.read();a.change(0,s=>s.rules.push(sample()));assert.throws(()=>b.change(old.rev,s=>s.paused=true),/stale/);assert.equal(a.read().rules.length,1);
 storage.setItem(KEY,'{broken');assert.throws(()=>a.change(1,s=>s.paused=true));assert.equal(storage.getItem(KEY),'{broken')
});
