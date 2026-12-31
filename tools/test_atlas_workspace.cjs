const {test}=require('node:test');
const assert=require('node:assert/strict');
const a=require('../desktop/atlas-workspace.js');
test('validates modes and app IDs, deduplicates, caps selection, rejects arbitrary URL',()=>{
 assert.equal(a.normalizePreset({mode:'tabs',name:'test',repos:['http://evil','a']}),null);
 assert.deepEqual(a.normalizePreset({mode:'tabs',name:'  Example ',repos:['a','a','b','c','d','e','@workspace-studio']}).repos,['a','b','c','d']);
 assert.equal(a.normalizePreset({mode:'rows',name:'test',repos:['a','b','c']}),null);
 assert.equal(a.normalizePreset({mode:'tabs',name:'t',repos:['a','__proto__']}),null);
});
test('tiling bounds and screen fallback',()=>{
 for(const [mode,n] of [['columns',2],['rows',2],['grid',2],['grid',3],['grid',4]]){
  const rs=a.tiles(mode,n,{w:1536,h:704});assert.equal(rs.length,n);
  for(const g of rs){assert(g.w>=280&&g.h>=200&&g.x+g.w<1536&&g.y+g.h<704);}
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const x=rs[i],y=rs[j];assert(x.x+x.w<=y.x||y.x+y.w<=x.x||x.y+x.h<=y.y||y.y+y.h<=x.y);}
 }
 assert.equal(a.tiles('rows',2,{w:1280,h:390}),null);assert.equal(a.tiles('grid',4,{w:390,h:844}),null);
});
test('manual geometry preserved if desktop size unchanged; clamps when smaller',()=>{
 const g={x:850,y:400,w:600,h:300};assert.deepEqual(a.fit(g,{w:1536,h:864},{w:1536,h:864}),g);
 const next=a.fit(g,{w:1536,h:864},{w:1280,h:550});assert(next.x+next.w<=1280&&next.y+next.h<=550);assert.equal(a.fit(g,null,{w:390,h:844}),null);
});
test('named layouts isolated; group and preset schema validated',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 const p={name:'A',mode:'tabs',repos:['Calculator','To-Do']};
 assert(a.writeSpace(storage,'personal',{presets:[p,p],group:p.repos}));assert(a.writeSpace(storage,'study',{}));
 const all=JSON.parse(map.get('mil1n-desktop:atlas-workspace-v1'));assert.equal(all.personal.presets.length,1);assert.deepEqual(all.personal.group,p.repos);assert.equal(all.study.presets.length,0);
});
