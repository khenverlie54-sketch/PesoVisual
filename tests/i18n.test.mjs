// Language and Find-it game checks. Run: node tests/i18n.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STR, tr, errorText } from "../i18n.js";
import { pickChallenges, CHALLENGES, cleanTarget, starsText, seededRng, dailyKey, dailyChallenge, isPrevDay } from "../game.js";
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
test("every challenge has a riddle clue in both languages that doesn't give away the name", () => {
  for (const c of CHALLENGES) {
    assert.ok(c.clueEn && c.clueFil, c.id + " is missing a clue");
    assert.ok(!c.clueEn.toLowerCase().includes(c.en.replace(/^(a|an) /, "").toLowerCase()), c.id + " clueEn gives it away");
  }
});
test("dailyKey formats a date as YYYY-MM-DD in local time", () => {
  assert.equal(dailyKey(new Date(2026, 0, 5)), "2026-01-05");
});
test("seededRng is deterministic for the same seed and in [0,1)", () => {
  const a = seededRng("2026-01-05"), b = seededRng("2026-01-05");
  const vals = Array.from({ length: 5 }, () => a());
  assert.deepEqual(Array.from({ length: 5 }, () => b()), vals);
  for (const v of vals) assert.ok(v >= 0 && v < 1);
});
test("dailyChallenge gives everyone the same item on the same day, and is a real challenge", () => {
  const d = new Date(2026, 5, 15);
  const a = dailyChallenge(d), b = dailyChallenge(new Date(2026, 5, 15));
  assert.equal(a.id, b.id);
  assert.ok(CHALLENGES.some((c) => c.id === a.id));
});
test("isPrevDay recognizes yesterday and rejects anything else", () => {
  assert.ok(isPrevDay("2026-01-04", "2026-01-05"));
  assert.ok(!isPrevDay("2026-01-03", "2026-01-05"));
  assert.ok(!isPrevDay("", "2026-01-05"));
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

// ---- Hide & Find helpers ----
const { clock, spoken, nextTarget, pickSetting, DEFAULTS, HIDE_CHOICES, FIND_CHOICES } = await import("../hunt.js");
test("clock formats m:ss", () => { assert.equal(clock(125), "2:05"); assert.equal(clock(0), "0:00"); assert.equal(clock(-3), "0:00"); assert.equal(clock(59.2), "1:00"); });
test("spoken time in both languages", () => {
  assert.equal(spoken("en", 125), "2 minutes 5 seconds");
  assert.equal(spoken("en", 300), "5 minutes");
  assert.equal(spoken("fil", 30), "30 segundo");
});
test("nextTarget keeps the chosen hidden item, else the first hidden one", () => {
  const items = [{ found: true }, { found: false }, { found: false }];
  assert.equal(nextTarget(items, 2), 2);
  assert.equal(nextTarget(items, 0), 1);
  assert.equal(nextTarget(items, -1), 1);
  assert.equal(nextTarget([{ found: true }], 0), -1);
});
test("pickSetting rejects values that are not allowed", () => {
  assert.equal(pickSetting("120", HIDE_CHOICES, 60), 120);
  assert.equal(pickSetting(7, HIDE_CHOICES, 60), 60);
  assert.equal(pickSetting(undefined, FIND_CHOICES, DEFAULTS.find), 300);
});
console.log("hunt helpers ok");
