import assert from "node:assert/strict";
import { phraseClips, PHRASE_KEYS } from "../phrases.js";
import { tr } from "../i18n.js";
import { CHALLENGES } from "../game.js";

for (const lang of ["en", "fil"]) {
  for (const [key, clip] of Object.entries(PHRASE_KEYS)) assert.deepEqual(phraseClips(tr(lang, key), lang), [clip], `${lang} ${key}`);
  for (const c of CHALLENGES) assert.deepEqual(phraseClips(tr(lang, "findSpeech", { name: c[lang] }), lang), [`find-${c.id}`]);
  assert.equal(phraseClips("This is a red ceramic mug.", lang), null);
}
assert.equal(phraseClips(tr("en", "learnHelp"), "fil"), null);
console.log("ok - fixed phrases from Learn, Game and Hide & Find map to their mp3, AI text does not");
