/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
require("../fixtures/load-typescript.cjs");
const cache = require("../../components/dmv/dmvStorage.ts");

test("A → B → A: favorites, mistakes and resume are isolated, including guest and legacy keys", () => {
  const data = new Map();
  global.window = {localStorage: {getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k)}};
  try {
    const a = cache.toggleFavoriteInStates(cache.recordAnswerInStates({}, "a-only", false), "a-only");
    data.set(cache.DMV_QUESTION_STATES_KEY, JSON.stringify(a));
    assert.deepEqual(cache.readQuestionStates("A"), {});
    cache.saveQuestionStates("A", a);
    cache.savePracticeSession("A", {questionIds:["a-only"], selectedById:{}, currentIndex:0});
    for (const owner of ["B", "guest"]) {
      assert.deepEqual(cache.readQuestionStates(owner), {});
      assert.equal(cache.readPracticeSession(owner), null);
      cache.clearPracticeSession(owner);
    }
    cache.saveQuestionStates("B", cache.recordAnswerInStates({}, "b-only", true));
    assert.deepEqual(cache.readQuestionStates("A"), a);
    assert.deepEqual(cache.readPracticeSession("A").questionIds, ["a-only"]);
  } finally { delete global.window; }
});

test("stale A tab cannot send or delete learning data under session B", async () => {
  const Module = require("node:module");
  const original = Module._load;
  let routes;
  try {
    Module._load = function(id, ...args) {
      if (id === "next/server") return {NextResponse: Response};
      if (id === "@/lib/supabase/server") return {createSupabaseServerClient: async () => ({
        auth:{ getUser: async () => ({data:{user:{id:"B"}}}) },
        from() { throw Error("unexpected database access"); }
      })};
      return original.call(this,id,...args);
    };
    routes = ["state","attempts"].map(name => require("../../app/api/dmv/"+name+"/route.ts"));
  } finally { Module._load = original; }
  for (const route of routes) for (const method of ["GET","POST","DELETE"]) {
    const req = new Request("https://example.test", {method,headers:{"x-dmv-owner":"A"},
      ...(method === "POST" ? {body:JSON.stringify({states:[]})} : {})});
    assert.equal((await route[method](req)).status,409);
  }
});
