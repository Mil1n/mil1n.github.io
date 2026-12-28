import test from "node:test";
import assert from "node:assert/strict";
import {endpointURL,tokenValid,parseSnapshot,demoSnapshot,percentage} from "../../apps/server-monitor/model.mjs";

test("endpoint requires HTTPS, allows only intentional loopback HTTP from local UI",()=>{
 assert.equal(endpointURL("https://server.example.test"),"https://server.example.test/v1/metrics");
 assert.equal(endpointURL("https://server.example.test/monitor/"),"https://server.example.test/monitor/v1/metrics");
 assert.equal(endpointURL("https://server.example.test/monitor/v1/metrics"),"https://server.example.test/monitor/v1/metrics");
 assert.equal(endpointURL("http://127.0.0.1:8766","127.0.0.1"),"http://127.0.0.1:8766/v1/metrics");
 for(const bad of ["http://example.test","http://127.0.0.1:8766","javascript:alert(1)","https://u:pass@example.test","https://example.test?token=x","https://example.test#x","https://example.test/%2F"])assert.throws(()=>endpointURL(bad,"mil1n.github.io"));
 assert.equal(tokenValid("a".repeat(32)),true);
 assert.equal(tokenValid("short"),false);
});

test("strict aggregate data validation; demo samples are valid, malformed fields rejected",()=>{
 const value=demoSnapshot(1,new Date("2026-01-01T00:00:00Z"));
 assert.deepEqual(parseSnapshot(value),value);
 assert.equal(percentage({totalBytes:100,usedBytes:30}),30);
 for(const invalid of [{...value,cpu:{percent:150,cores:4}},{...value,temperatureC:999},{...value,memory:{totalBytes:1,usedBytes:2,availableBytes:0,availableEstimated:false}},{...value,docker:{status:"available",running:2,healthy:3,unhealthy:0}}, {...value,sampledAt:"<img src=x>"}]) assert.throws(()=>parseSnapshot(invalid));
 const unavailable={version:1,sampledAt:value.sampledAt,cpu:{percent:null,cores:null},memory:null,swap:null,disk:null,temperatureC:null,uptimeSeconds:null,docker:{status:"unavailable",running:null,healthy:null,unhealthy:null}};
 assert.deepEqual(parseSnapshot(unavailable),unavailable);
});
