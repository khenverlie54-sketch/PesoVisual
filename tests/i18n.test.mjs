// Run with: node tests/i18n.test.mjs
// Keeps English and Filipino in step, so switching the language never leaves a word behind.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXT, t, errorText } from "../i18n.js";
import { STRINGS } from "../logic.js";

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok -", name); };
const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

test("English and Filipino have exactly the same keys", () => {
  const en = Object.keys(TEXT.en).sort(), fil = Object.keys(TEXT.fil).sort();
  assert.deepEqual(en.filter((k) => !fil.includes(k)), [], "missing in Filipino");
  assert.deepEqual(fil.filter((k) => !en.includes(k)), [], "missing in English");
});
test("no word is empty and both languages use the same {placeholders}", () => {
  for (const k of Object.keys(TEXT.en)) {
    assert.ok(TEXT.en[k].trim() && TEXT.fil[k].trim(), `empty: ${k}`);
    assert.equal(vars(TEXT.fil[k]), vars(TEXT.en[k]), `placeholders differ: ${k}`);
  }
});
test("money messages (logic.js) cover the same keys in both languages", () => {
  const en = Object.keys(STRINGS.en).sort(), fil = Object.keys(STRINGS.fil).sort();
  assert.deepEqual(en, fil);
});
test("every data-i18n key used in index.html exists in both languages", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-i18n(?:-html|-aria|-ph|-alt|-title)?="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length > 40, "expected many translated elements");
  for (const k of keys) { assert.ok(k in TEXT.en, `en: ${k}`); assert.ok(k in TEXT.fil, `fil: ${k}`); }
});
test("the app is called Tuklasin and the old names are gone from what people read", () => {
  const files = ["../index.html", "../logic.js", "../i18n.js", "../manifest.webmanifest", "../config.js"];
  for (const f of files) assert.ok(!/ilanto|peso ?visual|pesocount/i.test(readFileSync(new URL(f, import.meta.url), "utf8")), f);
  assert.match(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"), /"name": "Tuklasin"/);
});
test("t() fills placeholders and falls back to English, then to the key", () => {
  assert.equal(t("en", "autoNote", { n: 3 }), "Starting in 3 seconds. Tap anywhere to start now.");
  assert.match(t("fil", "autoNote", { n: 3 }), /3 segundo/);
  assert.equal(t("de", "done"), "Done");
  assert.equal(t("en", "no_such_key"), "no_such_key");
});
test("server error codes become sentences in the chosen language", () => {
  assert.match(errorText("fil", "busy", 30), /30 segundo/);
  assert.match(errorText("en", "busy", 30), /30 seconds/);
  assert.equal(errorText("en", "weird_code"), TEXT.en.serverDown);
  assert.match(errorText("en", "busy", 2), /5 seconds/);       // never tell someone to retry in 2 seconds
  assert.match(errorText("en", "busy", 0), /20 seconds/);      // unknown wait: a sensible default
  assert.match(errorText("en", "busy", 9999), /120 seconds/);
});
console.log(`\n${passed} i18n tests passed`);
