// Run with: node tests/learn.test.mjs
import assert from "node:assert/strict";
import { confidenceLevel, safeHex, searchUrl, trimHistory } from "../learn.js";

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok -", name); };

test("confidence levels", () => {
  assert.equal(confidenceLevel(0.9), "high");
  assert.equal(confidenceLevel(0.75), "high");
  assert.equal(confidenceLevel(0.6), "mid");
  assert.equal(confidenceLevel(0.2), "low");
  assert.equal(confidenceLevel(undefined), "low");
  assert.equal(confidenceLevel("abc"), "low");
});
test("only real hex colors are used as CSS", () => {
  assert.equal(safeHex("#1a2B3c"), "#1a2B3c");
  assert.equal(safeHex("red; background:url(x)"), "");
  assert.equal(safeHex("#fff"), "");
  assert.equal(safeHex(null), "");
});
test("search links are encoded", () => {
  assert.equal(searchUrl("garlic press", true), "https://www.google.com/search?tbm=isch&q=garlic%20press");
  assert.ok(!searchUrl("a&b=c").includes("a&b"));
});
test("history keeps the newest entries", () => {
  assert.deepEqual(trimHistory([1, 2, 3, 4], 2), [1, 2]);
  assert.deepEqual(trimHistory([1, 2], 0), [1]);
});
console.log(`\n${passed} learn tests passed`);
