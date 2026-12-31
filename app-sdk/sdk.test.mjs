import {test} from "node:test";
import assert from "node:assert/strict";
import {requestFor,validateRequest,replyFor,validateReply,validSender,validTarget,targetApp,validApps} from "./protocol.mjs";
import {parseCommand,normalizeSaved,plan} from "./workflow.mjs";
import {installBridge} from "./bridge.mjs";
const id="0123456789abcdef0123456789abcdef";
const origin="https://mil1n.github.io";
test("strict typed protocol rejects arbitrary app ids, URLs, scripts, extra payload and duplicates",()=>{
 const req=requestFor(["Calculator","To-Do"],id);assert.equal(validateRequest(req),true);
 for(const wrong of [{...req,url:"https://example.test"},{...req,apps:["https://example.test"]},{...req,apps:["@assistant"]},{...req,apps:["Calculator","Calculator"]},{...req,apps:["__proto__"]},{...req,requestId:"short"},{...req,type:"execute"}])assert.equal(validateRequest(wrong),false);
 assert.equal(validApps([]),false);assert.equal(validApps(["MIL1N-Flow"]),false);assert.equal(validApps(["MIL1N-Command-Center"]),false);assert.equal(validApps(["Calculator","To-Do","Chat-Bot","MIL1N-Finance","MIL1N-PDF-Studio","MIL1N-Sync"]),false);
 assert.equal(validSender({id:"MIL1N-Flow",path:"/apps/flow/"}),true);
 assert.equal(validSender({id:"MIL1N-Flow",path:"/apps/flow/hijack.html"}),false);
 assert.equal(validSender({id:"Chat-Bot",path:"/apps/flow/"}),false);
 assert.equal(validTarget({repo:"Calculator",slug:"calculator"},"Calculator"),true);
 assert.equal(validTarget({repo:"Calculator",slug:"browser"},"Calculator"),false);
 assert.equal(validTarget({repo:"@drive",system:"drive"},"@drive"),true);
 assert.equal(validTarget({repo:"@drive",system:"office"},"@drive"),false);
 const answer=replyFor(id,"ok",req.apps);assert.equal(validateReply(answer,req),true);
 assert.equal(validateReply({...answer,opened:["Chat-Bot"]},req),false);
 assert.equal(validateReply({...answer,opened:["Calculator"]},req),false);
 assert.equal(validateReply({...answer,requestId:id+"x"},req),false);
 assert.equal(validateReply({...answer,secret:"data"},req),false);
});
test("RU/EN parser is deterministic and every unknown/unsafe part invalidates whole plan",()=>{
 const expected={apps:["To-Do","Calculator"],minutes:0};
 assert.deepEqual(parseCommand("открой задачи и калькулятор").plan,expected);
 assert.deepEqual(parseCommand("OPEN To-Do and Calculator").plan,expected);
 assert.equal(parseCommand("режим фокус").plan.minutes,25);
 assert.equal(parseCommand("сценарий учёба").preset,"study");
 assert.equal(parseCommand("workflow development").preset,"dev");
 assert.deepEqual(parseCommand("открой сейф, медиацентр и устройства").plan.apps,["MIL1N-Vault","MIL1N-Media-Center","MIL1N-Device-Hub"]);
 assert.deepEqual(parseCommand("открой таблицы, диагностика и лаборатория").plan.apps,["MIL1N-Sheets","MIL1N-Health-Center","MIL1N-Lab"]);
 assert.deepEqual(parseCommand("открой документы, презентации и конструктор приложений").plan.apps,["MIL1N-Documents","MIL1N-Slides","MIL1N-App-Builder"]);
 assert.deepEqual(parseCommand("open Photo Studio and Slides").plan.apps,["MIL1N-Photo-Studio","MIL1N-Slides"]);
 for(const bad of ["rm -rf /","open https://example.test","open calculator and rm -rf /","open calculator; alert(1)","открой задачи и отправь пароль","open","открой калькулятор и калькулятор","open calculator, timer, tasks, weather, Milo, finance","","a".repeat(241)])
  assert.equal(parseCommand(bad).plan,undefined,bad);
});
test("saved workflows normalize only validated actions and timer; no external fields",()=>{
 const base={id:"workflow123",name:"Draft",apps:["Calculator"],minutes:20};
 assert.deepEqual(normalizeSaved([{...base,url:"https://example.test"},base,{...base,id:"workflow456",apps:["not-an-app"]}]),[base]);
 assert.throws(()=>plan(["Calculator"],181));assert.throws(()=>plan(["javascript:alert(1)"],0));
 assert.deepEqual(plan(["@drive","To-Do"],0),{apps:["@drive","To-Do"],minutes:0});
});
test("bridge checks origins, registered source/path, target identity, limits and replay before launch",()=>{
 const listeners=new Map(),host={location:{origin},addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 const responses=[],opened=[];
 const good={postMessage:(data,targetOrigin)=>responses.push([data,targetOrigin])};
 const foreign={postMessage:()=>assert.fail("wrong sender got a response")};let path="/apps/flow/",tick=0;
 const allow={Calculator:{repo:"Calculator",slug:"calculator"},"To-Do":{repo:"To-Do",slug:"todo"}};
 const stop=installBridge({host,origin,now:()=>tick,senderFor:s=>s===good?{id:"MIL1N-Flow",path}:null,targetFor:n=>allow[n],openTarget:p=>{opened.push(p.repo);return true;}});
 const emit=(source=good,data=requestFor(["Calculator","To-Do"],id),from=origin)=>listeners.get("message")({origin:from,source,data});
 emit(foreign);emit(good,undefined,"https://other.example");path="/apps/browser/";emit();path="/apps/flow/";
 emit(good,{...requestFor(["Calculator"],id),payload:"anything"});assert.deepEqual(opened,[]);assert.deepEqual(responses,[]);
 emit();assert.deepEqual(opened,["Calculator","To-Do"]);assert.equal(responses.at(-1)[0].code,"ok");assert.equal(responses.at(-1)[1],origin);
 tick=900;emit();assert.equal(responses.at(-1)[0].code,"replay");
 tick=901;emit(good,requestFor(["Calculator"],id+"1"));assert.equal(responses.at(-1)[0].code,"ok");
 tick=950;emit(good,requestFor(["To-Do"],id+"2"));assert.equal(responses.at(-1)[0].code,"rate-limit");
 tick=1800;emit(good,requestFor(["Calculator","Chat-Bot"],id+"3"));assert.equal(responses.at(-1)[0].code,"unavailable");
 assert.deepEqual(opened,["Calculator","To-Do","Calculator"]);
 stop();assert.equal(listeners.size,0);
});
test("bridge reports partial launch without retries when shell hits limit",()=>{
 const host={location:{origin},addEventListener:(_,fn)=>host.emit=fn,removeEventListener:()=>{}};
 const received=[],source={postMessage:r=>received.push(r)};
 installBridge({host,origin,senderFor:s=>s===source?{id:"MIL1N-Command-Center",path:"/apps/command-center/index.html"}:null,targetFor:id=>({repo:id,slug:targetApp(id).slug}),openTarget:e=>e.repo==="Calculator"});
 host.emit({origin,source,data:requestFor(["Calculator","To-Do"],id)});
 assert.deepEqual(received,[replyFor(id,"partial",["Calculator"])]);
});
test("ATLAS cooperative launch policy denies approved sender with explicit unavailable result",()=>{
 const host={location:{origin},addEventListener:(_,fn)=>host.emit=fn,removeEventListener:()=>{}};
 const received=[],source={postMessage:r=>received.push(r)};let allowed=false,opened=0;
 installBridge({host,origin,senderFor:s=>s===source?{id:"MIL1N-Flow",path:"/apps/flow/"}:null,authorize:()=>allowed,targetFor:()=>({repo:"Calculator",slug:"calculator"}),openTarget:()=>{opened++;return true}});
 host.emit({origin,source,data:requestFor(["Calculator"],id)});assert.equal(opened,0);assert.equal(received.at(-1).code,"unavailable");
 allowed=true;host.emit({origin,source,data:requestFor(["Calculator"],id+"1")});assert.equal(opened,1);
});
