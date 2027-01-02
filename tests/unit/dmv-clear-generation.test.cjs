/* eslint-disable @typescript-eslint/no-require-imports */
require("../fixtures/load-typescript.cjs");
const assert = require("node:assert/strict");
const test = require("node:test");
const { readClearGeneration, saveClearGeneration, practiceSessionAfterClear, hasNewerClearGeneration } = require("../../components/dmv/dmvStorage.ts");
test("clear generation is isolated by owner and pre-clear resume is rejected", () => {
  const data = new Map();
  global.window = {localStorage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}};
  try {
    assert.equal(readClearGeneration("A"), null);
    saveClearGeneration("A",0);
    assert.equal(readClearGeneration("A"),0);
    assert.equal(readClearGeneration("B"),null);
    saveClearGeneration("A",500);
    assert.equal(readClearGeneration("A"),500);
    const session = {savedAt:400,questionIds:["1"],currentIndex:1,selectedById:{"1":0}};
    assert.equal(practiceSessionAfterClear(session,500),null);
    assert.equal(practiceSessionAfterClear(session,0),session);
    assert.equal(practiceSessionAfterClear({...session,savedAt:600},500).savedAt,600);
  } finally {delete global.window;}
});

test("a shared-browser tab cannot adopt a newer generation implicitly or regress it with a stale GET", () => {
  const data = new Map();
  global.window = {localStorage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}};
  try {
    saveClearGeneration("A",100);
    const oldTabGeneration = readClearGeneration("A");
    assert.equal(hasNewerClearGeneration("A",oldTabGeneration),false);
    saveClearGeneration("A",500);
    assert.equal(hasNewerClearGeneration("A",oldTabGeneration),true);
    assert.equal(hasNewerClearGeneration("A",500),false);
    assert.equal(hasNewerClearGeneration("B",null),false);
    saveClearGeneration("A",100);
    assert.equal(readClearGeneration("A"),500);
    assert.equal(hasNewerClearGeneration("A",oldTabGeneration),true);
  } finally {delete global.window;}
});
