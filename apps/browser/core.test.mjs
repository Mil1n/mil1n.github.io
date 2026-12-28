import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAddress, shortcuts, fromShortcut, fromStored, sanitizeList, addRecent, SessionNavigation} from './core.mjs';
test('HTTPS address and hostname normalize, persistent origin excludes query/path/fragment',()=>{
 const parsed=parseAddress('https://Example.org/path?token=secret#fragment');
 assert.equal(parsed.url,'https://example.org/path?token=secret#fragment');
 assert.equal(parsed.stored,'https://example.org/');
 assert.equal(parseAddress('example.org/docs').url,'https://example.org/docs');
 assert.equal(parseAddress('example.org:443').url,'https://example.org/');
});
test('reject forbidden schemes, malformed or credential-bearing address',()=>{
 for(const x of ['javascript:alert(1)','data:text/html,test','file:///etc/passwd','http://example.org','https://user:pass@example.org','https://@example.org','user:pass@example.org','//example.org','../foo','https:///example.org','https://a.com\\@example.org','https://ex ample.org','email@example.org','https://bad\n.org','https://','https://example.org:99999'])assert.ok(parseAddress(x).error,x);
});
test('search explicit recognized engine, never retained',()=>{
 const d=parseAddress('прогноз погоды');assert.equal(d.kind,'search');assert.equal(d.stored,null);
 assert.equal(new URL(d.url).searchParams.get('q'),'прогноз погоды');
 assert.equal(new URL(parseAddress('CSS grid','google').url).hostname,'www.google.com');
});
test('only allowlisted local shortcut paths and valid stored origins',()=>{
 const app=fromShortcut(shortcuts[0],'https://test.github.io/apps/browser/');
 assert.equal(app.url,'https://test.github.io/apps/milo/');
 assert.equal(fromStored(app.stored,'https://test.github.io/apps/browser/').url,app.url);
 assert.equal(fromShortcut({path:'../private/'}),null);
 assert.equal(fromStored('app:../../'),null);
 assert.equal(fromStored('https://example.org/path'),null);
 assert.deepEqual(sanitizeList(['https://a.com/','https://a.com/','https://b.com/?q=test','javascript:alert(1)','app:milo']),['https://a.com/','app:milo']);
 assert.deepEqual(addRecent(['https://a.com/'],parseAddress('search query')),['https://a.com/']);
});
test('navigation moves selected destinations without opening pages',()=>{
 const n=new SessionNavigation();n.add(parseAddress('a.com'));n.add(parseAddress('b.com'));
 assert.equal(n.move(-1).label,'a.com');assert.ok(n.canForward);
 n.add(parseAddress('c.com'));assert.equal(n.canForward,false);assert.equal(n.current.label,'c.com');
 n.clear();assert.equal(n.current,null);
});
