import test from 'node:test';
import assert from 'node:assert/strict';
import {ENTRIES,normalizeSelection,publicBuilds,publicCacheName,publicPath,publicCacheRequest,sizeHeader,normalizeErrorCounts,cleanReport} from './model.mjs';
test('entry points are fixed, exact slug selection and no arbitrary URL',()=>{
 const list=ENTRIES.map(a=>a.slug);
 assert.equal(new Set(list).size,list.length);assert.ok(list.includes('sheets')&&list.includes('lab')&&list.includes('health-center'));
 assert.deepEqual(normalizeSelection(['calculator','calculator','../vault','https://example.com','lab']),['calculator','lab']);
 assert.equal(normalizeSelection(list).length,12);
 const b=publicBuilds([{slug:'../../private',kind:'local',title:'Private'},{slug:'radio',kind:'web',title:'Radio'}],{portalVersion:'3.4.0',apps:[{slug:'calculator',title:'Calculator',publishedSha:'a'.repeat(40),packageVersion:'4.0.0',publishedAt:'2026-12-28T00:00:00Z'},{slug:'milo',publishedSha:'garbage'}]}, {short_name:'MIL1N OS',display:'standalone'});
 assert.equal(b.apps.length,list.length);assert.equal(b.portalVersion,'3.4.0');assert.equal(b.apps.find(a=>a.slug==='calculator').sha,'a'.repeat(40));assert.ok(!b.apps.find(a=>a.slug==='milo').sha);
});
test('cache filter and metadata-only sizes',()=>{
 assert.ok(publicCacheName('mil1n-os-shell-v3.4.0')&&publicCacheName('mil1n-os-offline-v1'));assert.equal(publicCacheName('mil1n-user-private'),false);
 for(const p of ['/desktop/','/apps/sheets/app.mjs','/apps/lab/index.html','/versions.json'])assert.ok(publicPath(p),p);
 for(const p of ['/apps/unknown/index.html','/apps/milo/api/token.json','/apps/vault/private/a.json','/apps/vault/../a.js','/account.json','/apps/milo/user.json','/apps/milo/%2e%2e/x.js'])assert.equal(publicPath(p),false,p);
 const origin='https://mil1n.github.io';assert.equal(publicCacheRequest(new Request(origin+'/apps/radio/'),origin),'/apps/radio/');
 assert.equal(publicCacheRequest(new Request(origin+'/apps/radio/?token=foo'),origin),null);
 assert.equal(publicCacheRequest(new Request('https://else.test/apps/radio/'),origin),null);
 assert.equal(publicCacheRequest(new Request(origin+'/apps/radio/',{headers:{authorization:'Bearer token'}}),origin),null);
 assert.equal(sizeHeader(new Response('',{headers:{'content-length':'123'}})),123);assert.equal(sizeHeader(new Response('secret')),null);
});
test('sanitized export has aggregate counters only and public build metadata',()=>{
 assert.deepEqual(normalizeErrorCounts({windowError:2,resourceError:0,unhandledRejection:1,stack:'secret'}),{windowError:2,resourceError:0,unhandledRejection:1});
 assert.equal(normalizeErrorCounts({windowError:2,resourceError:-1,unhandledRejection:1}),null);
 const b=publicBuilds([],{},{}),r=cleanReport({builds:b,results:new Map([['calculator',{slug:'calculator',status:'http-ok',cached:true,ms:2,httpCode:200,at:'2026-12-28T00:00:00Z',private:'secret'}],['bad',{slug:'evil',status:'http-ok'}]]),cache:{available:true,publicCaches:2,entries:4,uniquePaths:2,knownBytes:100,unknownSizes:2,truncated:false,private:'secret',at:'2026-12-28T00:00:00Z'},online:true,worker:'root',generatedAt:'2026-12-28T00:00:00Z',errors:{windowError:1,unhandledRejection:0,resourceError:2,url:'secret'},metadata:{projects:'network',other:'secret'}});
 assert.equal(r.appChecks.length,1);assert.equal(r.cache.entries,4);assert.ok(!JSON.stringify(r).includes('secret'));assert.equal(r.desktopErrorCounts.windowError,1);
});
