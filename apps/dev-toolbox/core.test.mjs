import test from 'node:test';
import assert from 'node:assert/strict';
import {jsonTool,textDiff,diffText,base64Encode,base64Decode,urlEncode,urlDecode,uuid,sha256,checkRegex} from './core.mjs';
test('JSON formatting, validation and recursive sort preserves own proto key',()=>{
 const input='{"z":2,"a":{"z":0,"b":1},"__proto__":{"polluted":true}}';
 assert.equal(jsonTool(input,'validate'),'');
 const sorted=jsonTool(input,'sort');
 assert.deepEqual(Object.keys(JSON.parse(sorted)),['__proto__','a','z']);
 assert.deepEqual(Object.keys(JSON.parse(sorted).a),['b','z']);
 assert.equal({}.polluted,undefined);
 assert.equal(jsonTool(' [true, null] ','compact'),'[true,null]');
 assert.throws(()=>jsonTool('f'));
 assert.throws(()=>jsonTool('9007199254740993'),/precision/);
 assert.equal(jsonTool('9007199254740993','validate'),'');
});
test('diff line counts and unescaped data preserved for renderer',()=>{
 const rows=textDiff('one\r\n<svg>\nend','one\n<script>\nend\nextra');
 assert.deepEqual(rows.map(x=>x.kind),['same','remove','add','same','add']);
 assert.equal(diffText(rows),'  one\n- <svg>\n+ <script>\n  end\n+ extra');
 assert.throws(()=>textDiff('x\n'.repeat(300),''),/lines/);
});
test('base64 UTF-8 roundtrip and strict invalid rejection',()=>{
 const text='MIL1N привет 🌍';assert.equal(base64Decode(base64Encode(text)),text);
 assert.equal(base64Encode('abc'),'YWJj');
 assert.throws(()=>base64Decode('!abc'),/base64/);
 assert.throws(()=>base64Decode('YR=='),/base64/);
 assert.throws(()=>base64Decode('/w=='));
});
test('URL component round trip & no execution',()=>{
 const value='a+b?сайт#🙂';assert.equal(urlDecode(urlEncode(value)),value);
 assert.throws(()=>urlDecode('%GG'));
});
test('SHA-256 known digest and UUID version',async()=>{
 assert.equal(await sha256('abc'),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
 assert.match(uuid(),/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
});
test('Regex helper handles groups, zero-length unicode and match cap',()=>{
 assert.deepEqual(checkRegex('(a)(b)?','g','a ab').matches.map(x=>x.groups),[['a',null],['a','b']]);
 assert.equal(checkRegex('(?=.)','gu','😀a').matches.length,2);
 assert.equal(checkRegex('x','g','x'.repeat(201)).matches.length,200);
 assert.equal(checkRegex('x','','xx').matches.length,1);
 assert.throws(()=>checkRegex('x','gg','x'),/flags/);
 assert.throws(()=>checkRegex('x'.repeat(513),'g','x'),/size/);
});
