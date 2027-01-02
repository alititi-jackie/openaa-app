/* eslint-disable @typescript-eslint/no-require-imports */
require("../fixtures/load-typescript.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const Module = require("node:module");
const orig = Module._load;
let db;
let route;
try {
  Module._load = function(id, ...args) {
    if (id === "next/server") return {NextResponse:Response};
    if (id === "@/lib/supabase/server") return {createSupabaseServerClient:async()=>db};
    return orig.call(this,id,...args);
  };
  route = require("../../app/api/dmv/state/route.ts");
} finally { Module._load = orig; }
const auth = {getUser:async()=>({data:{user:{id:"A"}}})};
const req = (method, body) => new Request("https://example.test", {method,headers:{"x-dmv-owner":"A"},...(body===undefined?{}:{body:JSON.stringify(body)})});
test("GET read failure is not returned as empty authenticated data", async () => {
  db={auth, from(name) {
    const result = name === "dmv_question_states" ? {error:{message:"database unavailable"},data:null} : {error:null,data:null};
    const query = {select:()=>query,eq:()=>query,maybeSingle:()=>Promise.resolve(result),then:(resolve,reject)=>Promise.resolve(result).then(resolve,reject)};
    return query;
  }};
  const response=await route.GET(req("GET"));
  assert.equal(response.status,500);
  assert.equal((await response.json()).error,"state_read_failed");
});
test("invalid progress is rejected before any write; valid mixed save calls one RPC", async () => {
  const calls=[];
  db={auth,rpc:async(name,args)=>{calls.push([name,args]);return {error:null};}};
  const states=[{questionKey:"1",isWrong:true}];
  assert.equal((await route.POST(req("POST",{states,progress:{large:"x".repeat(17000)}}))).status,400);
  assert.equal(calls.length,0);
  assert.equal((await route.POST(req("POST",{states,progress:{current:1},lang:"en"}))).status,200);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],"save_dmv_study_state");
});
