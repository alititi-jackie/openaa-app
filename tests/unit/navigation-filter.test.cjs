/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
require("../fixtures/load-typescript.cjs");
const { emptyFilter, filtered, matches, urlKey } = require("../../features/navigation/adminFilter.ts");

test("search matches category, title or URL and respects visibility", () => {
  const match = (query, state = "") => matches({ ...emptyFilter, query, state }, "买菜", "https://Example.org/shop", false, "购物");
  assert.ok(match("购物"));
  assert.ok(match(" 买菜 ", "hidden"));
  assert.ok(match("EXAMPLE"));
  assert.ok(!match("买菜", "shown"));
  assert.ok(!match("视频"));
  assert.ok(!filtered({ ...emptyFilter, query: " " }));
  for (const filter of [{ category: "shop" }, { state: "hidden" }, { query: "x" }])
    assert.ok(filtered({ ...emptyFilter, ...filter }));
});

test("duplicate URL warning normalizes hosts but keeps distinct destinations", () => {
  assert.equal(urlKey("EXAMPLE.org"), urlKey("https://example.org/"));
  assert.equal(urlKey("/dmv"), urlKey("https://openaa.com/dmv"));
  assert.notEqual(urlKey("example.org/shop"), urlKey("example.org/support"));
  assert.notEqual(urlKey("example.org/?q=1"), urlKey("example.org/?q=2"));
});
