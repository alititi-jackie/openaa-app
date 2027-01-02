/* eslint-disable @typescript-eslint/no-require-imports */
require("../fixtures/load-typescript.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const Module = require("node:module");
const orig = Module._load;
let allowed = true;
let failure = false;
const calls = [];
let reorder;
try {
  Module._load = function(id,...args) {
    if (id === "next/cache") return {revalidatePath:()=>{}};
    if (id === "@/lib/supabase/server") return {
      getCurrentUser:async()=>({id:"A"}),
      createSupabaseServerClient:async()=>({
        from(){throw new Error("unexpected redundant query");},
        rpc:async(name,args)=>{calls.push([name,args]);return {error:failure?{message:"db error"}:null};}
      })
    };
    if (id === "@/lib/permissions/admin") return {hasAdminModulePermission:async()=>allowed};
    if (id === "@/lib/permissions/adminAuditLog") return {writeAdminAuditLog:async()=>true};
    return orig.call(this,id,...args);
  };
  ({reorder}=require("../../features/navigation/reorder.ts"));
} finally {Module._load=orig;}
test("navigation reorder uses only the atomic RPC and rejects query failures",async()=>{
  allowed=false;
  assert.equal((await reorder("categories",null,["a","b"],["b","a"])).ok,false);
  assert.equal(calls.length,0);
  allowed=true;failure=true;
  assert.equal((await reorder("categories",null,["a","b"],["b","a"])).ok,false);
  assert.equal(calls.length,1);
  failure=false;
  assert.equal((await reorder("categories",null,["a","b"],["b","a"])).ok,true);
  assert.equal(calls.length,2);
  assert.equal(calls[0][0],"reorder_admin_navigation");
});
