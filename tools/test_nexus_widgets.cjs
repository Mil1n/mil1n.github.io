const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../desktop/nexus-widgets.js');
const store=()=>{const data=new Map();return {getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)}};
test('widgets default off; normalize duplicates, bad sizes, unknown IDs and excessive notes',()=>{
 const d=api.normalize({rows:[{id:'clock',on:true,size:'bad'},{id:'clock',on:false},{id:'vault',on:true}],note:'a'.repeat(5000)});
 assert.equal(d.rows.length,7);assert.deepEqual(d.rows[0],{id:'clock',on:true,size:'small'});assert.equal(d.rows.filter(x=>x.on).length,1);assert.equal(d.note.length,2000);assert(d.legacy);assert.equal(api.normalize().rows.filter(x=>x.on).length,0);
});
test('workspace settings preserve distinct data and bad IDs cannot overwrite storage',()=>{
 const s=store();assert(api.saveSpace(s,'personal',{rows:[{id:'clock',on:true,size:'large'}],note:'a'}));assert(api.saveSpace(s,'gaming',{note:'b'}));assert(!api.saveSpace(s,'__proto__',{}));
 const obj=JSON.parse(s.getItem('mil1n-desktop:nexus-widgets-v1'));assert.equal(obj.personal.note,'a');assert.equal(obj.gaming.note,'b');assert(!obj.gaming.rows.some(x=>x.on));assert.equal(obj.personal.rows[0].size,'large');
});
test('movement is immutable and bounded',()=>{const rows=api.normalize().rows;assert.equal(api.move(rows,'clock',4)[4].id,'clock');assert.equal(rows[0].id,'clock');assert.equal(api.move(rows,'clock',99),rows);});
test('weather reads only selected local forecast and rejects stale or invalid payloads',()=>{
 const now=1000000000,key='weatherPulseForecast:Test|12|34',reads=[];
 const data={weatherPulseRecent:[{name:'Test',latitude:12,longitude:34}],[key]:{savedAt:now-60000,weather:{current:{temperature_2m:14}}}};
 const read=(k,d)=>{reads.push(k);return data[k]??d};
 assert.deepEqual(api.cachedWeather(read,now),{city:'Test',temperature:14,savedAt:now-60000,stale:false});assert.deepEqual(reads,['weatherPulseRecent',key]);
 data[key].savedAt=now-20*60000;assert(api.cachedWeather(read,now).stale);data[key].savedAt=now-80*3600000;assert.equal(api.cachedWeather(read,now),null);data.weatherPulseRecent={};assert.equal(api.cachedWeather(read,now),null);
});
