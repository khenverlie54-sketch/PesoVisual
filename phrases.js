// Learn, Game and Hide & Find only pass text when they speak. This finds the recorded clip for that text,
// if it is one of the fixed sentences. Put the file in audio/<lang>/<clip name>.mp3 and it is used automatically.
// AI answers and sentences with changing names or numbers return null (natural voice or phone voice).
import { tr } from "./i18n.js";
import { CHALLENGES } from "./game.js";

export const PHRASE_KEYS = {
  learnHelp: "learn-help",
  gameHelp: "game-help",
  notFound: "object-not-found",
  skipped: "game-skipped",
  correct: "game-correct",
  wrongPlain: "game-wrong",
  huntIntro: "hunt-intro",
  huntOneMin: "hunt-one-minute",
  huntTenSec: "hunt-ten-seconds",
  testSpeech: "test-voice",
  err_no_key: "error-no-key",
  err_bad_key: "error-bad-key",
  err_rate_groq: "error-busy",
  err_rate: "error-slow-down",
  err_timeout: "error-timeout",
  err_network: "error-network",
  err_bad_photo: "error-bad-photo",
  err_big_photo: "error-big-photo",
  err_unreadable: "error-unreadable",
  err_upstream: "error-upstream",
  err_generic: "error-generic",
};

export function phraseClips(text, lang) {
  for (const [key, clip] of Object.entries(PHRASE_KEYS)) if (tr(lang, key) === text) return [clip];
  for (const c of CHALLENGES) if (tr(lang, "findSpeech", { name: c[lang] }) === text) return [`find-${c.id}`];
  return null;
}
