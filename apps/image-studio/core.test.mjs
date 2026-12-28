import {test} from "node:test";
import assert from "node:assert/strict";
import {generateScene,interpret,STYLES,THEMES,RATIOS,endpointUrl,validBearer,validatePng,collectImage} from "./core.mjs";

test("deterministic procedural art; prompt, seed and styles affect actual vector geometry",()=>{
 const options={prompt:"mountain forest",style:"auto",palette:"auto",ratio:"16:9",seed:321};
 const a=generateScene(options),b=generateScene(options);
 assert.deepEqual(a,b);assert.equal(a.style,"landscape");assert.equal(a.palette,"forest");
 assert.deepEqual([a.width,a.height],RATIOS["16:9"]);
 assert.notEqual(a.svg,generateScene({...options,seed:322}).svg);
 assert.notEqual(a.svg,generateScene({...options,prompt:"night mountains"}).svg);
 assert.notEqual(generateScene({prompt:"абстракция 1",seed:1}).svg,generateScene({prompt:"абстракция 2",seed:1}).svg);
 assert.equal(interpret("луна и звёзды").style,"space");assert.equal(interpret("аватар").style,"avatar");
 assert.equal(interpret("ocean waves").style,"waves");
});
test("all scene templates, aspect ratios and palettes produce bounded safe SVG",()=>{
 for(const style of STYLES)for(const palette of Object.keys(THEMES))for(const ratio of Object.keys(RATIOS)){
  const a=generateScene({prompt:"лес и закат",caption:"<script>alert(1)</script>",style,palette,ratio,seed:0xffffffff});
  assert.ok(a.svg.length<150000);assert.match(a.svg,/^<svg /);assert.doesNotMatch(a.svg,/<script[ >]|<foreignObject|NaN|Infinity|<image\b/);
  assert.deepEqual([a.width,a.height],RATIOS[ratio]);
 }
 const a=generateScene({caption:'<b>& "tag"',style:"poster",seed:2});
 assert.match(a.svg,/&lt;b&gt;&amp; &quot;tag&quot;/);
 assert.equal(generateScene({palette:"__proto__",style:1,ratio:"toString",seed:-1}).ratio,"1:1");
});
test("gateway URL exact path, loopback HTTP or explicit HTTPS; no provider credentials",()=>{
 assert.equal(endpointUrl("http://127.0.0.1:8767/v1/generate"),"http://127.0.0.1:8767/v1/generate");
 assert.equal(endpointUrl("https://private.example/v1/generate"),"https://private.example/v1/generate");
 for(const bad of ["http://not-loopback.test/v1/generate","https://user:pass@example.test/v1/generate","https://example.test/other","https://example.test/v1/generate?secret=x","javascript:alert(1)","https://example.test/v1/generate#x"])
  assert.throws(()=>endpointUrl(bad));
 assert.equal(validBearer("test_123456789012345678901234567890123"),true);
 assert.equal(validBearer("sk-test_123456789012345678901234567890123"),false);
 assert.equal(validBearer("secret\nheader"),false);
});
function header(width=1024,height=1024){
 const b=new Uint8Array(33);b.set([137,80,78,71,13,10,26,10]);b.set([73,72,68,82],12);
 const view=new DataView(b.buffer);view.setUint32(8,13);view.setUint32(16,width);view.setUint32(20,height);return b;
}
test("browser validates PNG header and size before decode; refuses non-PNG HTTP responses",async()=>{
 const good=header();assert.deepEqual(validatePng(good,"1024x1024"),{width:1024,height:1024});
 assert.throws(()=>validatePng(header(32768,32768)));assert.throws(()=>validatePng(good,"1536x1024"));assert.throws(()=>validatePng(new Uint8Array(32)));
 const response=new Response(good,{headers:{"Content-Type":"image/png"}});
 const result=await collectImage(response,"1024x1024");assert.equal(result.blob.type,"image/png");assert.equal(result.width,1024);
 await assert.rejects(collectImage(new Response("html",{headers:{"Content-Type":"text/html"}}),"1024x1024"));
 await assert.rejects(collectImage(new Response(good,{headers:{"Content-Type":"image/png","Content-Length":"999999999"}}),"1024x1024"));
});
