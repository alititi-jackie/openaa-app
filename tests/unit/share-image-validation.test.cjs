/* eslint-disable @typescript-eslint/no-require-imports */
require("../fixtures/load-typescript.cjs");
const test = require("node:test");
const assert = require("node:assert/strict");
const { shareLink } = require("../../lib/utils/shareLink.ts");
const { validateImageFile } = require("../../lib/utils/validateImageFile.ts");
test("cancelled native share never copies; unavailable share falls back", async () => {
  let copies = 0;
  const clipboard = { writeText: async () => { copies++; } };
  const data = { url: "https://openaa.com" };
  assert.equal(await shareLink(data, { share: async () => { throw { name: "AbortError" }; }, clipboard }), "cancelled");
  assert.equal(copies, 0);
  assert.equal(await shareLink(data, { clipboard }), "copied");
  assert.equal(copies, 1);
  assert.equal(await shareLink(data, { share: async () => {}, clipboard }), "shared");
  assert.equal(copies, 1);
  assert.equal(await shareLink(data, { share: async () => { throw new Error("unsupported"); }, clipboard }), "copied");
  assert.equal(copies, 2);
  assert.equal(await shareLink(data, { clipboard: { writeText: async () => { throw new Error("denied"); } } }), "failed");
});
test("image type must match its header and size limit", async () => {
  const png = [137, 80, 78, 71, 13, 10, 26, 10];
  const file = (bytes, type) => new Blob([Uint8Array.from(bytes)], { type });
  assert.deepEqual(await validateImageFile(file(png, "image/png")), { ok: true, extension: "png" });
  assert.deepEqual(await validateImageFile(file([255,216,255,224], "image/jpeg")), { ok: true, extension: "jpg" });
  assert.deepEqual(await validateImageFile(file([82,73,70,70,0,0,0,0,87,69,66,80,86,80,56,32], "image/webp")), { ok: true, extension: "webp" });
  assert.deepEqual(await validateImageFile(file([60,115,99,114,105,112,116,62], "image/png")), { ok: false });
  assert.deepEqual(await validateImageFile(file(png, "image/jpeg")), { ok: false });
  assert.deepEqual(await validateImageFile(file([137, 80], "image/png")), { ok: false });
  assert.deepEqual(await validateImageFile(file(png, "image/png"), 4), { ok: false });
});
