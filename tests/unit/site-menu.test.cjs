/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { defaults, parseSites } = require("../../features/site-menu/model.ts");
test("site menu preserves explicit empty lists, order and open mode", () => {
  assert.deepEqual(parseSites([]), []);
  assert.deepEqual(parseSites([...defaults].reverse()), defaults);
  assert.deepEqual(
    defaults.filter((x) => x.enabled).map((x) => x.id),
    ["main", "go", "en", "dmv", "tools", "number"],
  );
});
test("reject invalid URLs, duplicate IDs and invalid modes", () => {
  const row = defaults[0];
  for (const url of ["javascript:alert(1)", "//example.org", "https://openaa.com@evil.org", "data:text/html,hi"])
    assert.equal(parseSites([{ ...row, url }]), null);
  assert.equal(parseSites([row, row]), null);
  assert.equal(parseSites([{ ...row, mode: "popup" }]), null);
});
