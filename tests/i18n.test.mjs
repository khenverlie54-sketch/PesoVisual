// Language and Find-it game checks. Run: node tests/i18n.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STR, tr, errorText } from "../i18n.js";
import { pickChallenges, CHALLENGES, cleanTarget, starsText } from "../game.js";
import { codeFor } from "../shared.js";

let n = 0;
const test = (name, fn) => { fn(); n++; console.log("ok -", name); };

test("English and Filipino have exactly the same keys", () => {
  const en = Object.keys(STR.en).sort(), fil = Object.keys(STR.fil).sort();
  assert.deepEqual(en.filter((k) => !(k in STR.fil)), []);
  assert.deepEqual(fil.filter((k) => !(k in STR.en)), []);
});
test("no Filipino text is left empty or identical English by mistake (only names may match)", () => {
  const allowed = new Set(["appName", "langFil", "version"]);
  for (const k of Object.keys(STR.en)) {
    assert.ok(STR.fil[k].trim(), k + " is empty in Filipino");
    if (!allowed.has(k) && STR.en[k].length > 25) assert.notEqual(STR.fil[k], STR.en[k], k + " was not translated");
  }
});
test("placeholders match in both languages", () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k of Object.keys(STR.en)) assert.equal(ph(STR.fil[k]), ph(STR.en[k]), k);
});
test("tr fills placeholders and falls back safely", () => {
  assert.equal(tr("en", "round", { n: 2, m: 5 }), "Round 2 of 5");
  assert.equal(tr("fil", "round", { n: 2, m: 5 }), "Ikot 2 sa 5");
  assert.equal(tr("fil", "doesNotExist"), "doesNotExist");
});
test("every data-i18n key used in index.html exists in both languages", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-i18n(?:-aria|-ph|-alt)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 40);
  for (const k of keys) { assert.ok(k in STR.en, "missing en " + k); assert.ok(k in STR.fil, "missing fil " + k); }
});
test("no old app name is left in the shipped files", () => {
  for (const f of ["index.html", "manifest.webmanifest", "logic.js", "app.js", "server/main.py", "i18n.js"]) {
    const t = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.ok(!/Ilanto|Peso ?Visual/i.test(t), f);
  }
});
test("error codes map to a message in both languages", () => {
  for (const c of ["no_key", "bad_key", "rate_groq", "rate", "timeout", "network", "bad_photo", "big_photo", "unreadable", "upstream"]) {
    assert.notEqual(errorText("en", c), STR.en.err_generic, c);
    assert.notEqual(errorText("fil", c), STR.fil.err_generic, c);
  }
  assert.equal(errorText("fil", "weird"), STR.fil.err_generic);
});
test("codeFor uses the server code, else the HTTP status", () => {
  assert.equal(codeFor(429, { code: "rate_groq" }), "rate_groq");
  assert.equal(codeFor(429, null), "rate");
  assert.equal(codeFor(413, null), "big_photo");
  assert.equal(codeFor(500, null), "upstream");
});
test("every challenge has both languages and a unique id", () => {
  const ids = new Set();
  for (const c of CHALLENGES) { assert.ok(c.en && c.fil && c.emoji && c.id); ids.add(c.id); }
  assert.equal(ids.size, CHALLENGES.length);
});
test("pickChallenges gives n different items, repeatable with a seed", () => {
  let x = 1; const rng = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const a = pickChallenges(5, rng);
  assert.equal(a.length, 5);
  assert.equal(new Set(a.map((c) => c.id)).size, 5);
  x = 1; assert.deepEqual(pickChallenges(5, rng).map((c) => c.id), a.map((c) => c.id));
  assert.equal(pickChallenges(999).length, CHALLENGES.length);
});
test("cleanTarget strips risky characters and limits length", () => {
  assert.equal(cleanTarget("  a  blue\n cup "), "a blue cup");
  assert.equal(cleanTarget("<b>{ignore}</b>"), "bignore/b");
  assert.equal(cleanTarget("x".repeat(100)).length, 40);
  assert.equal(cleanTarget(null), "");
});
test("starsText", () => { assert.equal(starsText(2, 5), "★★☆☆☆"); });
console.log(n + " tests passed");
