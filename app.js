import { CONFIG } from "./config.js";
import { Detector } from "./detect.js";
import { reconcileLabels, analyze, Tracker, LightMonitor, classifyLight, guidanceText, resultText, STRINGS } from "./logic.js";
import * as ort from "./lib/ort.wasm.min.mjs";
import { attachGestures, GESTURE } from "./gestures.js";
import { phraseClips } from "./phrases.js";
import { unlockAudio, playClips, stopClips, resultClips, guidanceClips, tallyClips, hasClips, playAudioBlob } from "./audio.js";
import { initLearn } from "./learn.js";
import { initGame } from "./game.js";
import { initHunt } from "./hunt.js";
import { tr, errorText, applyI18n } from "./i18n.js";
import { post, apiBase } from "./shared.js";

// ---------- onnxruntime-web (served from ./lib) ----------
ort.env.wasm.wasmPaths = new URL("./lib/", import.meta.url).href;
// Several threads need a "cross-origin isolated" page. vercel.json / _headers / server/main.py send the headers for that.
// If isolation is not available, fall back to 1 thread.
// On some phones four threads were slower than one (3 s against 1.5 s per frame), so start with two. Try ?threads=1, 2 or 4 to compare.
const threadsParam = Number(new URLSearchParams(location.search).get("threads"));
ort.env.wasm.numThreads = !self.crossOriginIsolated ? 1 : threadsParam > 0 ? threadsParam : Math.min(2, navigator.hardwareConcurrency || 2);

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);
const el = {
  start: $("start"), startBtn: $("startBtn"), app: $("app"), banner: $("banner"),
  stage: $("stage"), frame: $("frame"), video: $("video"), overlay: $("overlay"),
  total: $("total"), equation: $("equation"), message: $("message"), meta: $("meta"), live: $("live"),
  tapZone: $("tapZone"), autoNote: $("autoNote"), autoStartToggle: $("autoStartToggle"), repeat: $("repeat"), torch: $("torch"), langBtn: $("langBtn"), helpBtn: $("helpBtn"), modeBtn: $("modeBtn"), undo: $("undo"), clear: $("clear"),
  settingsBtn: $("settingsBtn"), settings: $("settings"), langSelect: $("langSelect"),
  voiceSelect: $("voiceSelect"), phoneVoiceSelect: $("phoneVoiceSelect"), themeSelect: $("themeSelect"), autoToggle: $("autoToggle"), boxToggle: $("boxToggle"),
  exportBtn: $("exportBtn"), clearBtn: $("clearBtn"), logInfo: $("logInfo"),
  ver: $("ver"), ttsSelect: $("ttsSelect"), testVoice: $("testVoice"), voiceInfo: $("voiceInfo"),
  consent: $("consent"), consentYes: $("consentYes"), consentNo: $("consentNo"), gameView: $("gameView"), tabGame: $("tabGame"), huntView: $("huntView"), tabHunt: $("tabHunt"),
  moneyView: $("moneyView"), learnView: $("learnView"), tabMoney: $("tabMoney"), tabLearn: $("tabLearn"),
  chAddTab: $("chAddTab"), chSukliTab: $("chSukliTab"), challengeText: $("challengeText"), challengeNew: $("challengeNew"),
  progressInfo: $("progressInfo"),
};

// ---------- settings (localStorage can fail in private mode, so wrap it) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};
const settings = {
  lang: store.get("pc_lang", "fil"),
  voice: store.get("pc_voice", "app"),   // "app" | "reader"
  voiceName: store.get("pc_voice_name", ""),   // a specific phone voice name, or "" to pick automatically
  auto: store.get("pc_auto", true),
  autostart: store.get("pc_autostart", true),   // count down on the start screen and start by itself
  boxes: store.get("pc_boxes", true),
  tts: store.get("pc_tts", "natural"),   // voice for AI answers: "natural" (server voice, if set up) | "phone"
  theme: store.get("pc_theme", "auto"), // "auto" | "light" | "dark"
  mode: store.get("pc_mode", "all"),    // "all" = every bill in view at once | "one" = one bill at a time with a running total
};
// ---------- progress (so a parent/teacher can see it's actually learning something -- all local, never sent anywhere) ----------
const PROGRESS_KEY = "pc_progress";
function loadProgress() {
  const p = store.get(PROGRESS_KEY, {});
  return { days: Array.isArray(p.days) ? p.days : [], words: Array.isArray(p.words) ? p.words : [], challenges: p.challenges || 0 };
}
function saveProgress(p) { store.set(PROGRESS_KEY, p); }
function markDayPracticed() {
  const today = new Date().toISOString().slice(0, 10);
  const p = loadProgress();
  if (!p.days.includes(today)) { p.days.push(today); saveProgress(p); }
}
function recordWordLearned(name) {
  const key = String(name || "").trim().toLowerCase();
  if (!key) return;
  const p = loadProgress();
  if (!p.words.includes(key)) { p.words.push(key); saveProgress(p); }
}
function recordChallengeSolved() {
  const p = loadProgress();
  p.challenges += 1;
  saveProgress(p);
}
function renderProgress() {
  const p = loadProgress();
  el.progressInfo.textContent = T("progressInfo", { words: p.words.length, challenges: p.challenges, days: p.days.length });
}
markDayPracticed();

const tally = { total: 0, stack: [], backup: null };   // backup = what Clear removed, so a stray swipe can be undone   // running total in one-at-a-time mode (kept in memory only, so an old total never greets the user)
const trackerConfig = () => ({ ...CONFIG, oneAtATime: settings.mode === "one" });
// ALL mode accepts bills the model is at least confThresholdAll (70%) sure of; 1x1 mode keeps the stricter confThreshold
const activeConfig = () => (settings.mode === "all" && CONFIG.confThresholdAll
  ? { ...CONFIG, confThreshold: CONFIG.confThresholdAll, edgeConfidence: CONFIG.edgeConfidenceAll ?? CONFIG.edgeConfidence }
  : CONFIG);

function applyTheme() {
  if (settings.theme === "light" || settings.theme === "dark") document.documentElement.dataset.theme = settings.theme;
  else delete document.documentElement.dataset.theme;
}

// ---------- state ----------
const params = new URLSearchParams(location.search);
let demo = params.get("demo") === "1";
let labels = [];
let modelChecked = false;
let labelsFromModel = false;   // labels.json was wrong for this model, class names came from the model file
let startTapped = false;   // never reload the page once the user has pressed Start
const lightMon = new LightMonitor(CONFIG);
const DEBUG = new URLSearchParams(location.search).has("debug");   // ?debug=1 shows class names on the boxes and timings
if (DEBUG) document.body.classList.add("debug");
let detector = null;
let tracker = new Tracker(trackerConfig());
let running = false;
let detecting = false;      // the loop is inside detector.detect (only one detection may run at a time)
let scanHold = false;       // the screen was tapped and the app is waiting to see whether it was a double tap
let scanBusy = false;       // a scan is analysing its picture (the live loop waits)
let frozenUntil = 0;        // until then the camera view shows the scan's picture with its boxes
let freezeTimer = null;
let sceneStart = null;      // when bills first appeared (for time-to-identify)
let lastSpoken = "";
let stream = null;
let videoTrack = null;
let torchOn = false;
let voices = [];
let view = "money";        // which part of the app is showing: "money", "learn" or "game"
let learn = null;          // set by initLearn() near the end of this file
let game = null;           // set by initGame()
let hunt = null;           // set by initHunt()
let ttsAvailable = false;  // the server has a natural voice set up (asked from /api/health)
const L = () => settings.lang;
const T = (k, v) => tr(settings.lang, k, v);

// ---------- speech ----------
function loadVoices() { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) {
  loadVoices();
  speechSynthesis.addEventListener("voiceschanged", loadVoices);
}

function pickVoice() {
  const prefs = STRINGS[settings.lang].speechLang;
  const match = (x, want) => x.lang.toLowerCase().replace("_", "-").startsWith(want);
  if (settings.voiceName) {
    const chosen = voices.find((x) => x.name === settings.voiceName);
    if (chosen && prefs.some((p) => match(chosen, p.toLowerCase()))) return chosen;
  }
  for (const p of prefs) {
    const want = p.toLowerCase();
    // A voice saved on the phone works offline. Online-only voices go silent without internet, so try those last.
    const v = voices.find((x) => x.localService && match(x, want)) || voices.find((x) => match(x, want));
    if (v) return v;
  }
  return null;
}

// Respelling to help an English voice say Filipino words right when no Filipino voice is installed.
// This is not real phonetics (that needs an actual pronunciation dictionary) -- just the handful of very
// common words an English engine gets obviously wrong, since it has no vowel pattern it recognizes for them.
const FIL_RESPELL = { mga: "manga", ng: "nang" };
function respellForEnglishVoice(text) {
  return text.replace(/\b[A-Za-z]+\b/g, (w) => FIL_RESPELL[w.toLowerCase()] || w);
}

let lastClips = null;   // the recorded-clip version of lastSpoken (or null)
let sayId = 0;
function say(text, clips = null) {
  lastSpoken = text;
  lastClips = clips;
  el.live.textContent = "";
  if (settings.voice === "reader") {
    // Let TalkBack / VoiceOver read it; clear then set so repeats are announced again
    setTimeout(() => { el.live.textContent = text; }, 30);
    return;
  }
  const id = ++sayId;
  if (clips && CONFIG.audioLangs.includes(settings.lang) && hasClips(settings.lang)) {
    // Recorded voice. If any clip is missing, say the same thing with the phone's voice instead.
    clearTimeout(speakTimer);
    stopKeepAlive();
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch { /* ignore */ }
    speechInfo = "recorded clips";
    playClips(clips, settings.lang).then((ok) => {
      if (!ok && id === sayId) speakText(text, id);
    });
    return;
  }
  stopSpeech();
  speakText(text, sayId);
}

// Long answers are read sentence by sentence: some phone voices cut off after about 15 seconds or 200 characters.
function splitSentences(text, max = 170) {
  const parts = String(text).match(/[^.!?…]+[.!?…]*\s*/g) || [String(text)];
  const out = [];
  for (const p of parts) {
    const t = p.trim();
    if (!t) continue;
    if (out.length && (out[out.length - 1] + " " + t).length <= max) out[out.length - 1] += " " + t;
    else out.push(t);
  }
  return out.length ? out : [String(text)];
}
function speakChunks(text, id) {
  const chunks = splitSentences(text);
  const next = (i) => {
    if (id !== sayId || i >= chunks.length) return;
    speakWithVoice(chunks[i], 0, () => next(i + 1));
  };
  next(0);
}

// Speech without a recorded clip (AI answers, sentences with names or numbers, clips not recorded yet).
// If the server has a natural voice (same ElevenLabs voice as the clips) use it; on any problem use the phone voice instead.
const speechCache = new Map();   // "fil|text" -> Blob, so Listen again costs nothing
function stopSpeech() {
  sayId++;
  stopClips();
  clearTimeout(speakTimer);
  stopKeepAlive();
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch { /* ignore */ }
}
async function speakText(text, id) {
  if (!(settings.tts === "natural" && ttsAvailable)) { speakChunks(text, id); return; }
  const key = settings.lang + "|" + text;
  try {
    let blob = speechCache.get(key);
    if (!blob) {
      const res = await fetch(apiBase() + "/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: settings.lang }) });
      if (!res.ok) { if (res.status === 501) ttsAvailable = false; throw new Error("voice " + res.status); }
      blob = await res.blob();
      speechCache.set(key, blob);
      if (speechCache.size > 30) speechCache.delete(speechCache.keys().next().value);
    }
    if (id !== sayId) return;   // a newer message replaced this one
    speechInfo = "natural voice";
    if ((await playAudioBlob(blob)) || id !== sayId) return;
  } catch { /* use the phone voice */ }
  if (id === sayId) { speechInfo = "natural voice failed, phone voice"; speakChunks(text, id); }
}
// Learn, Game, Hide & Find and the challenges speak through here: a fixed sentence gets its recorded mp3, anything else goes to speakText.
function sayAI(text) {
  if (!text) return;
  say(text, phraseClips(text, settings.lang));
}

// Chrome on Android sometimes stops speaking after a few uses: an utterance is dropped when cancel() and speak()
// happen at the same moment, when the utterance object is garbage collected, or when the engine is left paused.
// So: keep a reference, give cancel() a moment, resume a paused engine, and retry once if nothing starts.
let currentUtterance = null;
let speechInfo = "not used yet";   // shown in the ?debug=1 pill
let speakTimer = null;
let keepAliveTimer = null;
// Chrome's speechSynthesis silently goes to sleep after ~15s of continuous speech and never fires onend,
// so a long sentence (the first-run Learn tip is the longest one in the app) just stops partway through.
// Nudging pause/resume every few seconds keeps the engine awake without the listener hearing a gap.
function startKeepAlive(synth) {
  clearInterval(keepAliveTimer);
  keepAliveTimer = setInterval(() => { if (synth.speaking) { synth.pause(); synth.resume(); } }, 4000);
}
function stopKeepAlive() { clearInterval(keepAliveTimer); keepAliveTimer = null; }
function speakWithVoice(text, attempt, onDone) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  clearTimeout(speakTimer);
  stopKeepAlive();
  const busy = synth.speaking || synth.pending;
  if (busy) synth.cancel();
  if (synth.paused) synth.resume();
  speakTimer = setTimeout(() => {
    const v = pickVoice();
    // No Filipino/Tagalog voice is speaking this: an English voice is about to read Filipino text literally.
    const noFilVoice = settings.lang === "fil" && !(v && /^(fil|tl)/i.test(v.lang));
    const u = new SpeechSynthesisUtterance(noFilVoice ? respellForEnglishVoice(text) : text);
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = STRINGS[settings.lang].speechLang[0]; }
    u.rate = 0.95;
    let started = false;
    speechInfo = `asked (${v ? v.name : "default voice"})`;
    u.onstart = () => { started = true; speechInfo = `speaking (${v ? v.name : "default voice"})`; startKeepAlive(synth); };
    u.onend = () => { stopKeepAlive(); speechInfo = "finished"; if (onDone) onDone(); };
    u.onerror = (e) => {
      stopKeepAlive();
      speechInfo = `error: ${e.error}`;
      if (e.error !== "canceled" && e.error !== "interrupted" && attempt < 1) speakWithVoice(text, attempt + 1, onDone);
    };
    currentUtterance = u;   // keep it alive until it finishes
    synth.speak(u);
    // Nothing started after a second: the engine is stuck. Reset it and say it again, once.
    setTimeout(() => {
      if (!started && currentUtterance === u) speechInfo = "engine did not start";
      if (!started && currentUtterance === u && attempt < 1) { synth.cancel(); speakWithVoice(text, attempt + 1, onDone); }
    }, 2000);
  }, busy ? 120 : 0);
}

function applyVoiceMode() {
  el.live.setAttribute("aria-live", settings.voice === "reader" ? "assertive" : "off");
}

// One place for the fixed messages: show the words and say them (recorded clip if there is one, else the phone voice)
function announce(key, clip) {
  const text = STRINGS[settings.lang][key];
  setMessage(text);
  say(text, [clip]);
}
function sayHelp() {
  vibrate(40);
  const S = STRINGS[settings.lang];
  setMessage(S.help);
  say(S.help, ["help"]);
}

function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch { /* ignore */ } }

// ---------- UI helpers ----------
function setMessage(text, kind) {
  el.message.textContent = text;
  el.message.className = "message" + (kind === "guide" ? " guide" : "");
}
function setTotal(n) {
  if (n === null) { el.total.textContent = "—"; el.total.className = "total idle"; }
  else {
    el.total.textContent = "";
    const cur = document.createElement("span");
    cur.className = "cur";
    cur.textContent = "₱";
    el.total.append(cur, n.toLocaleString("en-PH"));
    el.total.className = "total bump";
    void el.total.offsetWidth;   // restart the animation even if the value changed twice in a row
  }
  // Shows the running sum as a sum, e.g. "100 + 50 = 150": turns one-at-a-time counting into an addition lesson, free from the bill values already tracked.
  el.equation.textContent = n !== null && tally.stack.length > 1 ? tally.stack.join(" + ") + " = " + n.toLocaleString("en-PH") : "";
}

function layoutFrame() {
  const vw = el.video.videoWidth || 640, vh = el.video.videoHeight || 480;
  const sw = el.stage.clientWidth, sh = el.stage.clientHeight;
  const ar = vw / vh;
  let w = sw, h = sw / ar;
  if (h > sh) { h = sh; w = sh * ar; }
  el.frame.style.width = Math.floor(w) + "px";
  el.frame.style.height = Math.floor(h) + "px";
  el.overlay.width = vw;
  el.overlay.height = vh;
}

function drawOverlay(result, w, h, backdrop = null) {
  const c = el.overlay, g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  if (backdrop) g.drawImage(backdrop, 0, 0, c.width, c.height);   // the frozen picture of a scan
  if (!settings.boxes || !result) return;
  const lw = Math.max(3, Math.round(w / 160));
  const fs = Math.max(16, Math.round(w / 22));
  g.lineWidth = lw;
  g.font = `bold ${fs}px system-ui, sans-serif`;
  g.textBaseline = "top";
  const cut = new Set(result.cutOff || []);
  const all = [...result.accepted, ...(result.cutOff || []), ...result.uncertain];
  const rr = (x, y, w2, h2, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w2, h2, r) : g.rect(x, y, w2, h2); };
  for (const d of all) {
    const isCut = cut.has(d);
    const ok = d.score >= activeConfig().confThreshold && !isCut;
    const color = isCut ? "#ea4335" : ok ? "#34a853" : "#fbbc04";   // green = confident, red = cut off, amber = unsure
    g.strokeStyle = color;
    rr(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1, lw * 3);
    g.stroke();
    const text = `${DEBUG ? labels[d.cls].name : labels[d.cls].value} ${Math.round(d.score * 100)}%`;
    const tw = g.measureText(text).width + 16;
    g.fillStyle = isCut ? "#c5221f" : ok ? "#188038" : "#fbbc04";
    rr(d.x1, d.y1, tw, fs + 10, lw * 2);
    g.fill();
    g.fillStyle = ok || isCut ? "#ffffff" : "#202124";
    g.fillText(text, d.x1 + 8, d.y1 + 5);
  }
}

// ?debug=1: state, frame size, where any cut-off boxes sit (percent of the frame), and what the voice engine is doing
function debugLine(result, w, h) {
  const pc = (v) => Math.round(v * 100);
  const cut = (result.cutOff || []).map((d) => `[${pc(d.x1 / w)}-${pc(d.x2 / w)}% x ${pc(d.y1 / h)}-${pc(d.y2 / h)}% ${Math.round(d.score * 100)}]`).join(" ");
  const synth = window.speechSynthesis;
  const voiceBit = synth ? `${synth.getVoices().length} voices, ${settings.voice === "reader" ? "SCREEN READER MODE" : speechInfo}` : "NO speechSynthesis";
  return `${result.state} ${w}x${h}${cut ? " cut " + cut : ""}${result.dirs && result.dirs.length ? " -> move bill " + result.dirs.join("+") : ""} | voice: ${voiceBit}`;
}

// ---------- research log (for thesis evaluation) ----------
const LOG_KEY = "pc_log";
function logEntry(entry) {
  const log = store.get(LOG_KEY, []);
  log.push(entry);
  if (log.length > 3000) log.splice(0, log.length - 3000);
  store.set(LOG_KEY, log);
  updateLogInfo();
}
function updateLogInfo() {
  const n = store.get(LOG_KEY, []).length;
  el.logInfo.textContent = T("logInfo", { n });
}
function exportCsv() {
  const log = store.get(LOG_KEY, []);
  const head = ["time", "mode", "state", "total_php", "breakdown", "infer_ms", "wait_ms", "lang", "demo", "truth_php"];
  const rows = log.map((e) => [e.time, e.mode, e.state, e.total, `"${e.breakdown}"`, e.inferMs, e.waitMs, e.lang, e.demo ? 1 : 0, ""]);
  const csv = [head.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `tuklasin-log-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- events from the tracker ----------
function handle(ev, mode, ms, waitMs) {
  if (ev.type === "already") {
    // Scan pressed while the counted bill is still in view: read the total again instead of counting it twice
    sayTally();
    return;
  }
  if (ev.type === "result") {
    let text = resultText(ev.result, labels, settings.lang);
    let clips = resultClips(ev.result, labels, settings.lang);
    if (settings.mode === "one") {
      tally.stack.push(ev.result.total);
      tally.total += ev.result.total;
      const S = STRINGS[settings.lang];
      text = tally.total === ev.result.total ? S.single(ev.result.total) : `${S.single(ev.result.total)} ${S.total(tally.total)}`;
      clips = tallyClips(ev.result.total, tally.total, settings.lang);
      setTotal(tally.total);
    } else {
      setTotal(ev.result.total);
    }
    setMessage(text);
    say(text, clips);
    vibrate(80);
    handleChallenge(settings.mode === "one" ? tally.total : ev.result.total);
    const breakdown = Object.keys(ev.result.counts).map((c) => `${ev.result.counts[c]}x${labels[c].value}`).join(" ");
    logEntry({ time: new Date().toISOString(), mode, state: "ok", total: ev.result.total, breakdown,
      inferMs: Math.round(ms), waitMs: Math.round(waitMs), lang: settings.lang, demo });
  } else {
    const text = guidanceText(ev.state, settings.lang, ev.dirs);
    setMessage(text, "guide");
    setTotal(settings.mode === "one" && tally.stack.length ? tally.total : null); // no valid total while the app is asking the user to fix something (the running total stays)
    say(text, guidanceClips(ev.state, ev.dirs));
    if (mode === "scan") {
      logEntry({ time: new Date().toISOString(), mode, state: ev.state, total: "", breakdown: "",
        inferMs: Math.round(ms), waitMs: Math.round(waitMs), lang: settings.lang, demo });
    }
  }
}

// ---------- one-at-a-time counting ----------
function sayTally() {
  const S = STRINGS[settings.lang];
  const text = tally.stack.length ? S.total(tally.total) : S.tallyCleared;
  setMessage(text);
  say(text, tally.stack.length ? tallyClips(null, tally.total, settings.lang) : ["tally-cleared"]);
}
function applyMode() {
  const one = settings.mode === "one";
  document.body.classList.toggle("tally", one);
  el.undo.hidden = !one;
  el.clear.hidden = !one;
  el.modeBtn.textContent = one ? "1×1" : "ALL";
  el.modeBtn.setAttribute("aria-pressed", String(one));
  el.modeBtn.setAttribute("aria-label", T(one ? "modeOneAria" : "modeAllAria"));
  tracker = new Tracker(trackerConfig());
}
function toggleMode() {
  settings.mode = settings.mode === "one" ? "all" : "one";
  store.set("pc_mode", settings.mode);
  tally.total = 0; tally.stack.length = 0; tally.backup = null;
  applyMode();
  setTotal(null);
  const one = settings.mode === "one";
  const text = STRINGS[settings.lang][one ? "modeOne" : "modeAll"];
  setMessage(text);
  vibrate([60, 40, 60]);
  say(text, [one ? "mode-one" : "mode-all"]);
}
function undoLast() {
  const S = STRINGS[settings.lang];
  if (!tally.stack.length && tally.backup) {
    // Undo right after Clear: bring the old total back
    tally.stack = tally.backup; tally.backup = null;
    tally.total = tally.stack.reduce((a, b) => a + b, 0);
    setTotal(tally.total);
    const text = `${S.tallyRestored} ${S.total(tally.total)}`;
    setMessage(text);
    const run = tallyClips(null, tally.total, settings.lang);
    say(text, run && ["tally-restored", ...run]);
    return;
  }
  if (!tally.stack.length) { sayTally(); return; }
  tally.total -= tally.stack.pop();
  setTotal(tally.stack.length ? tally.total : null);
  if (!tally.stack.length) { setMessage(S.tallyCleared); say(S.tallyCleared, ["tally-cleared"]); return; }
  const text = `${S.tallyUndone} ${S.total(tally.total)}`;
  setMessage(text);
  const run = tallyClips(null, tally.total, settings.lang);
  say(text, run && ["tally-undone", ...run]);
}
function clearTally() {
  tally.backup = tally.stack.length ? tally.stack : null;
  tally.total = 0; tally.stack = [];
  setTotal(null);
  const text = STRINGS[settings.lang].tallyCleared;
  setMessage(text);
  vibrate(60);
  say(text, ["tally-cleared"]);
}
el.modeBtn.addEventListener("click", toggleMode);
el.undo.addEventListener("click", undoLast);
el.clear.addEventListener("click", clearTally);

// ---------- sukli/adding challenges (the detector's job is now teaching change-making and addition, not free counting) ----------
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const billValues = () => [...new Set(labels.map((l) => l.value))].sort((a, b) => a - b);
// Every amount a kid can hand over with at most two of the recognised bills, so a "sukli" target is always assemblable.
function achievableChanges(vals) {
  const set = new Set(vals);
  for (const a of vals) for (const b of vals) set.add(a + b);
  return [...set].sort((a, b) => a - b);
}
const challenge = { kind: "add", target: 0, price: 0, payment: 0 };
let challengeTimer = null;
function newChallenge(kind) {
  const vals = billValues();
  if (!vals.length) return;
  challenge.kind = kind;
  if (kind === "sukli") {
    const changes = achievableChanges(vals);
    let payment = Math.random() < 0.5 ? pick(vals) : pick(vals) + pick(vals);
    let possible = changes.filter((c) => c < payment);
    if (!possible.length) { payment = pick(vals) + pick(vals); possible = changes.filter((c) => c < payment); }
    const change = pick(possible.length ? possible : [Math.min(...vals)]);
    challenge.payment = payment;
    challenge.price = payment - change;
  } else {
    const n = 2 + Math.round(Math.random());   // 2-3 bills, so the target is always reachable
    challenge.target = Array.from({ length: n }, () => pick(vals)).reduce((a, b) => a + b, 0);
  }
  clearTimeout(challengeTimer);
  tally.total = 0; tally.stack = []; tally.backup = null;
  setTotal(null);
  renderChallenge();
}
function challengeTarget() { return challenge.kind === "sukli" ? challenge.payment - challenge.price : challenge.target; }
function renderChallenge() {
  el.chAddTab.setAttribute("aria-selected", String(challenge.kind === "add"));
  el.chSukliTab.setAttribute("aria-selected", String(challenge.kind === "sukli"));
  el.challengeText.textContent = challenge.kind === "sukli"
    ? T("challengeSukli", { price: challenge.price, payment: challenge.payment })
    : T("challengeAdd", { n: challenge.target });
}
// Runs after the normal "I detected ₱X" announcement finishes, as a separate, later line, so the existing
// accessible narration (clips and all) stays exactly as it was.
function handleChallenge(total) {
  const target = challengeTarget();
  clearTimeout(challengeTimer);
  challengeTimer = setTimeout(() => {
    if (total === target) { recordChallengeSolved(); sayAI(T("challengeWin", { n: target })); setTimeout(() => newChallenge(challenge.kind), 1800); }
    else if (total > target) sayAI(T("challengeOver", { n: total - target }));
    else if (total > 0) sayAI(T("challengeUnder", { n: target - total }));
  }, 1400);
}
el.chAddTab.addEventListener("click", () => newChallenge("add"));
el.chSukliTab.addEventListener("click", () => newChallenge("sukli"));
el.challengeNew.addEventListener("click", () => newChallenge(challenge.kind));

// ---------- demo detector (no model needed) ----------
const demoStart = performance.now();
function demoDetect(w, h) {
  const t = ((performance.now() - demoStart) / 1000) % 30;
  const bill = (cx, cy, bw, bh, cls, score) => ({
    x1: cx - bw / 2, y1: cy - bh / 2, x2: cx + bw / 2, y2: cy + bh / 2, cls, score });
  const iBill = labels.findIndex((l) => l.value === 100) >= 0 ? labels.findIndex((l) => l.value === 100) : 0;
  const iFifty = labels.findIndex((l) => l.value === 50) >= 0 ? labels.findIndex((l) => l.value === 50) : 0;
  let dets = [];
  if (t < 4) dets = [];
  else if (t < 10) dets = [bill(w * 0.3, h * 0.5, w * 0.4, h * 0.25, iBill, 0.93), bill(w * 0.72, h * 0.5, w * 0.4, h * 0.25, iFifty, 0.9)];
  else if (t < 14) dets = [];
  else if (t < 18) dets = [bill(w * 0.1, h * 0.5, w * 0.25, h * 0.25, iBill, 0.9)];
  else if (t < 22) dets = [bill(w * 0.4, h * 0.5, w * 0.4, h * 0.25, iBill, 0.9), bill(w * 0.55, h * 0.52, w * 0.4, h * 0.25, iFifty, 0.88)];
  else if (t < 26) dets = [bill(w * 0.5, h * 0.5, w * 0.4, h * 0.25, iBill, 0.45)];
  else dets = [bill(w * 0.5, h * 0.5, w * 0.06, h * 0.04, iBill, 0.9)];
  const forced = params.get("light");
  const light = forced === "dark" ? { mean: 15, blown: 0 } : forced === "bright" ? { mean: 235, blown: 0.6 } : { mean: 120, blown: 0 };
  return { dets, ms: 4, light };
}

// ---------- main loop ----------
async function loop() {
  if (!running) return;
  try {
    if (!document.hidden && view === "money" && !scanHold && !scanBusy) {
      const hasVideo = el.video.videoWidth > 0;
      const w = hasVideo ? el.video.videoWidth : 640;
      const h = hasVideo ? el.video.videoHeight : 480;
      if (hasVideo || demo) {
        detecting = true;
        let det;
        try { det = demo ? demoDetect(w, h) : await detector.detect(el.video, w, h); } finally { detecting = false; }
        const { dets, ms, nc, light: ls, preMs, infMs } = det;
        if (!demo && !modelChecked) {
          modelChecked = true;
          if (nc !== labels.length) {
            // model and labels.json come from different training runs: any total would be wrong, so stop
            const msg = T("modelMismatch", { nc, nl: labels.length });
            running = false;
            el.banner.hidden = false;
            el.banner.textContent = msg;
            setMessage(msg, "guide");
            return;
          }
        }
        const light = ls ? lightMon.push(classifyLight(ls, CONFIG)) : "ok";
        const result = analyze(dets, w, h, labels, activeConfig(), light);
        const now = performance.now();

        if (result.state === "none") sceneStart = null;
        else if (sceneStart === null) sceneStart = now;

        if (performance.now() >= frozenUntil) drawOverlay(result, w, h);   // a scan's frozen picture stays on screen
        el.meta.textContent = `${T(result.accepted.length === 1 ? "billsOne" : "billsMany", { n: result.accepted.length })}${result.partial ? ` (${T("cutOff", { n: result.partial })})` : ""}, ${Math.round(ms)} ms` + (DEBUG && ls ? `, light ${Math.round(ls.mean)}` + (infMs !== undefined ? `, prep ${Math.round(preMs)} run ${Math.round(infMs)}, threads ${ort.env.wasm.numThreads}` : "") + (labelsFromModel ? ", labels fixed from model" : "") : "") + (DEBUG ? "\n" + debugLine(result, w, h) : "");

        if (settings.auto) {
          const ev = tracker.update(result, now);
          if (ev) handle(ev, "auto", ms, sceneStart === null ? 0 : now - sceneStart);
        } else {
          tracker.watch(result, now);   // auto-announce is off: still notice when the counted bill is taken away
        }
      }
    }
  } catch (err) {
    console.error(err);
    el.meta.textContent = T("detectError") + ": " + err.message;
  }
  setTimeout(loop, CONFIG.loopDelayMs);
}

// ---------- startup ----------
async function openCamera() {
  // Ask for a picture shaped like the screen, so a phone held upright gets a tall camera view.
  const portrait = window.innerHeight > window.innerWidth;
  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: portrait ? 720 : 1280 },
      height: { ideal: portrait ? 1280 : 720 },
    },
    audio: false,
  });
  el.video.srcObject = stream;
  await el.video.play();
  videoTrack = stream.getVideoTracks()[0];
  const caps = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
  if (caps.torch) el.torch.hidden = false;
  layoutFrame();
  try { if (navigator.wakeLock) await navigator.wakeLock.request("screen"); } catch { /* ignore */ }
}

async function loadLabels() {
  const res = await fetch(CONFIG.labelsPath);
  if (!res.ok) throw new Error("labels.json not found");
  labels = (await res.json()).classes;
}

// "Ready" + how to use it. The first few launches also read the whole gesture guide; later ones only say it is ready.
let soundLocked = false;   // the phone blocked sound at auto-start: the first touch turns it on
function announceReady() {
  const S = STRINGS[settings.lang];
  const n = store.get("pc_launches", 0);
  store.set("pc_launches", n + 1);
  const full = n < CONFIG.guideLaunches;
  const text = full ? `${S.welcome} ${S.help}` : S.welcome;
  setMessage(full ? S.help : S.welcome);
  say(text, full ? ["ready", "help"] : ["ready"]);
}
document.addEventListener("pointerdown", () => {
  if (!soundLocked) return;
  soundLocked = false;
  unlockedAt = performance.now();
  unlockAudio();
  setTimeout(() => { if (running && view === "money") announceReady(); }, 150);
}, true);

async function start() {
  el.start.hidden = true;
  el.app.hidden = false;
  // Speak inside the tap so iOS allows later speech. "Ready" is spoken once the model and camera are up.
  say(STRINGS[settings.lang].starting, ["app-starting"]);
  setTotal(null);
  setMessage(STRINGS[settings.lang].starting);

  try { await loadLabels(); } catch (e) { setMessage(T("labelsFail")); return; }
  newChallenge(challenge.kind);

  try { await openCamera(); }
  catch (e) {
    console.error(e);
    if (!demo) { setMessage(STRINGS[settings.lang].cameraError, "guide"); say(STRINGS[settings.lang].cameraError, ["camera-error"]); return; }
  }

  if (!demo) {
    try {
      detector = new Detector(ort, CONFIG);
      await detector.load(CONFIG.modelPath);
      // The model knows its own class names. If labels.json is from another run (or an old cached copy), trust the model.
      const rec = reconcileLabels(labels, detector.modelNames);
      if (rec.changed) { console.warn("labels.json did not match the model; using the model's class names", rec.labels); labels = rec.labels; labelsFromModel = true; }
    } catch (e) {
      console.error(e);
      demo = true; // no model yet: fall back to demo so the app can still be tried
    }
  }
  if (demo) {
    el.banner.hidden = false;
    el.banner.textContent = STRINGS[settings.lang].noModel;
  }

  if (!window.speechSynthesis && !demo) {
    // In-app browsers (Messenger, Facebook, Instagram...) have no phone voice and run slower. Recorded clips still play, but the person helping should know.
    el.banner.hidden = false;
    el.banner.textContent = T("noSpeechBanner");
  }

  running = true;
  loop();
  if (demo) { setMessage(STRINGS[settings.lang].noModel); say(STRINGS[settings.lang].noModel); return; }   // tell the user the results are not real
  if (soundLocked) { setMessage(STRINGS[settings.lang].tapForSound, "guide"); return; }   // nothing can be said yet: the first touch turns sound on
  announceReady();
}

// ---------- wiring ----------
// ---------- starting (a tap anywhere on the start screen, or by itself after a short countdown) ----------
let autoTimer = null;
let autoLeft = CONFIG.autoStartSeconds;
function go() {
  startTapped = true;
  clearInterval(autoTimer);
  el.autoNote.textContent = "";
  start();
  checkNaturalVoice();
}
function beginStart(auto) {
  if (startTapped) return;
  const allowed = unlockAudio();   // must be called inside the tap: phones block sound that doesn't start from one
  if (!auto) { go(); return; }
  // Started by the timer, not a tap: start anyway. If the phone blocks sound, the first touch turns it on and the app then says it is ready.
  allowed.then((ok) => { soundLocked = !ok; go(); });
}
function scheduleAutoStart() {
  autoLeft = CONFIG.autoStartSeconds;
  el.autoNote.textContent = T("autoNote", { n: autoLeft });
  autoTimer = setInterval(() => {
    autoLeft--;
    if (autoLeft > 0) el.autoNote.textContent = T("autoNote", { n: autoLeft });
    if (autoLeft <= 0) { clearInterval(autoTimer); beginStart(true); }
  }, 1000);
}
el.start.addEventListener("click", () => beginStart(false));   // the Start button is inside, so one listener covers both
// A tap waits a moment before it scans, so that the first tap of a double tap (= switch mode) never scans or speaks.
// ---------- scan = take a picture and read that picture ----------
// A tap shakes the phone, and the live view moves on while the app is busy, so reading "the next frame" often misses the
// bills the user just saw. Instead the picture is taken the moment the finger touches the screen and that picture is
// analysed (if it is unclear, up to two fresh pictures are tried). It stays on screen with its boxes for a few seconds.
const FREEZE_MS = 4000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pending = null;   // { canvas, at }: the picture taken when the finger touched the screen
function grabFrame() {
  const w = el.video.videoWidth, h = el.video.videoHeight;
  if (!w || !h) return null;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(el.video, 0, 0, w, h);
  return c;
}
function endFreeze() {
  clearTimeout(freezeTimer);
  if (!frozenUntil) return;
  frozenUntil = 0;
  drawOverlay(null);   // back to the live view
}
async function runScan(snap, t) {
  scanBusy = true;
  try {
    while (detecting) await sleep(20);   // let a detection that is already running finish
    const w = snap ? snap.width : el.video.videoWidth || 640;
    const h = snap ? snap.height : el.video.videoHeight || 480;
    let best = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const source = attempt === 0 ? snap || el.video : grabFrame() || el.video;
      const d = demo ? demoDetect(w, h) : await detector.detect(source, w, h);
      const light = d.light ? classifyLight(d.light, CONFIG) : "ok";
      const result = analyze(d.dets, w, h, labels, activeConfig(), light);
      if (!best || (result.state === "ok" && best.result.state !== "ok")) best = { result, d, source };
      if (result.state === "ok") break;
      if (attempt < 2) await sleep(120);
    }
    handle(tracker.manual(best.result), "scan", best.d.ms, performance.now() - t);
    if (best.source !== el.video) {
      drawOverlay(best.result, w, h, best.source);
      frozenUntil = performance.now() + FREEZE_MS;
      clearTimeout(freezeTimer);
      freezeTimer = setTimeout(endFreeze, FREEZE_MS);
    }
  } catch (err) {
    console.error(err);
    el.meta.textContent = T("scanError") + ": " + err.message;
  } finally {
    scanBusy = false;
  }
}
let scanTimer = null;
let unlockedAt = -Infinity;
function cancelScan() { clearTimeout(scanTimer); scanTimer = null; scanHold = false; }
function scanNow() {
  if (!running || scanBusy || performance.now() - unlockedAt < 800) return;   // the touch that turned the sound on is not a scan
  clearTimeout(scanTimer);
  vibrate(30);
  const t = performance.now();
  const snap = pending && t - pending.at < 2000 ? pending.canvas : grabFrame();
  pending = null;
  scanHold = true;   // the live loop pauses while we wait, so it is free when the scan starts
  scanTimer = setTimeout(() => {
    scanTimer = null;
    scanHold = false;
    announce("scanStart", "scan-start");
    runScan(snap, t);
  }, GESTURE.doubleTapMs + 10);
}
// The whole camera and result area is the scan button. Hold, swipe and the rest: see gestures.js
attachGestures(el.tapZone, {
  tap: scanNow,
  doubleTap: () => { cancelScan(); toggleMode(); },
  hold: sayHelp,
  right: () => { if (lastSpoken) say(lastSpoken, lastClips); else announce("nothingRepeat", "nothing-repeat"); },
  left: () => { if (settings.mode === "one") undoLast(); else announce("oneOnly", "one-only"); },
  up: () => { if (settings.mode === "one") clearTally(); else announce("oneOnly", "one-only"); },
  down: () => { if (!el.torch.hidden) el.torch.click(); else announce("noTorch", "no-torch"); },
});
// The picture for a scan is taken the moment the finger touches the screen, before the tap shakes the phone
el.tapZone.addEventListener("pointerdown", () => {
  if (!running || scanBusy) return;
  const c = grabFrame();
  if (c) pending = { canvas: c, at: performance.now() };
  endFreeze();   // a new touch brings the live view back
}, true);
el.helpBtn.addEventListener("click", () => {
  if (view === "learn" && learn) { vibrate(40); learn.help(); }
  else if (view === "game" && game) { vibrate(40); game.help(); }
  else if (view === "hunt" && hunt) { vibrate(40); hunt.help(); }
  else sayHelp();
});
if (DEBUG) el.meta.addEventListener("click", () => say(STRINGS[settings.lang].total(150)));   // debug: tap the pill to test the voice
el.repeat.addEventListener("click", () => {
  if (lastSpoken) say(lastSpoken, lastClips); else announce("nothingRepeat", "nothing-repeat");
});
el.torch.addEventListener("click", async () => {
  if (!videoTrack) { announce("noTorch", "no-torch"); return; }
  try {
    torchOn = !torchOn;
    await videoTrack.applyConstraints({ advanced: [{ torch: torchOn }] });
    say(torchOn ? STRINGS[settings.lang].torchOn : STRINGS[settings.lang].torchOff, [torchOn ? "torch-on" : "torch-off"]);
  } catch { torchOn = false; announce("noTorch", "no-torch"); }
});

// Every visible word follows the language setting: EN = all English, FIL = all Filipino.
function refreshLangBtn() {
  document.documentElement.lang = settings.lang === "fil" ? "fil" : "en";
  applyI18n(document, settings.lang);
  el.langBtn.textContent = settings.lang === "en" ? "EN" : "FIL";
  el.ver.textContent = T("version", { v: CONFIG.appVersion });
  el.modeBtn.setAttribute("aria-label", T(settings.mode === "one" ? "modeOneAria" : "modeAllAria"));
  if (startTapped === false && autoTimer) el.autoNote.textContent = T("autoNote", { n: autoLeft });
  updateLogInfo();
  updateVoiceInfo();
  renderChallenge();
  renderProgress();
  if (learn) learn.refreshLang();
  if (game) game.refreshLang();
  if (hunt) hunt.refreshLang();
}
el.langBtn.addEventListener("click", () => {
  settings.lang = settings.lang === "en" ? "fil" : "en";
  store.set("pc_lang", settings.lang);
  refreshLangBtn();
  el.langSelect.value = settings.lang;
  announce("langSet", "lang-set");
});

el.settingsBtn.addEventListener("click", () => {
  el.langSelect.value = settings.lang;
  el.voiceSelect.value = settings.voice;
  el.themeSelect.value = settings.theme;
  el.autoToggle.checked = settings.auto;
  el.autoStartToggle.checked = settings.autostart;
  el.boxToggle.checked = settings.boxes;
  
  updateLogInfo();
  el.ttsSelect.value = settings.tts;
  updateVoiceInfo();
  renderProgress();
  el.settings.showModal();
});
el.langSelect.addEventListener("change", () => { settings.lang = el.langSelect.value; store.set("pc_lang", settings.lang); refreshLangBtn(); announce("langSet", "lang-set"); });
el.voiceSelect.addEventListener("change", () => { settings.voice = el.voiceSelect.value; store.set("pc_voice", settings.voice); applyVoiceMode(); });
el.themeSelect.addEventListener("change", () => { settings.theme = el.themeSelect.value; store.set("pc_theme", settings.theme); applyTheme(); });
el.autoStartToggle.addEventListener("change", () => { settings.autostart = el.autoStartToggle.checked; store.set("pc_autostart", settings.autostart); });
el.autoToggle.addEventListener("change", () => { settings.auto = el.autoToggle.checked; store.set("pc_auto", settings.auto); tracker.reset(); });
el.boxToggle.addEventListener("change", () => { settings.boxes = el.boxToggle.checked; store.set("pc_boxes", settings.boxes); if (!settings.boxes) drawOverlay(null); });
el.exportBtn.addEventListener("click", exportCsv);
el.clearBtn.addEventListener("click", () => { store.set(LOG_KEY, []); updateLogInfo(); });

el.video.addEventListener("loadedmetadata", layoutFrame);
window.addEventListener("resize", layoutFrame);
if ("ResizeObserver" in window) new ResizeObserver(layoutFrame).observe(el.stage); // keeps the camera sized when the layout changes
window.addEventListener("orientationchange", () => setTimeout(layoutFrame, 300));
window.addEventListener("beforeunload", () => { if (stream) stream.getTracks().forEach((t) => t.stop()); });


// ---------- main navigation: Money | Learn | Game ----------
// Only one part uses the camera at a time. The Money detection loop pauses while Learn or Game is showing (see loop()).
function setView(next) {
  if (next === view) return;
  const prev = view;
  view = next;
  const money = view === "money";
  el.app.dataset.view = view;
  el.moneyView.hidden = !money;
  el.learnView.hidden = view !== "learn";
  el.gameView.hidden = view !== "game";
  el.huntView.hidden = view !== "hunt";
  el.modeBtn.hidden = !money;   // 1x1 / ALL counting only means something for bills
  for (const [name, tab] of [["money", el.tabMoney], ["learn", el.tabLearn], ["game", el.tabGame], ["hunt", el.tabHunt]]) tab.setAttribute("aria-current", name === view ? "page" : "false");
  stopSpeech();
  cancelScan();
  endFreeze();
  if (prev === "learn") learn.leave();
  if (prev === "game") game.leave();
  if (prev === "hunt") hunt.leave();
  if (money) {
    layoutFrame();      // the camera box had no size while hidden
    tracker.reset();    // don't announce an old scene the moment we come back
  } else if (view === "learn") learn.enter();
  else if (view === "game") game.enter();
  else hunt.enter();
}
el.tabMoney.addEventListener("click", () => setView("money"));
el.tabLearn.addEventListener("click", () => setView("learn"));
el.tabGame.addEventListener("click", () => setView("game"));
el.tabHunt.addEventListener("click", () => setView("hunt"));

// One-time permission before a photo is sent to the AI helper (Identify, Mystery, Game).
function askConsent() {
  if (store.get("pc_consent", false)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const finish = (ok) => { el.consent.close(); el.consentYes.onclick = el.consentNo.onclick = null; if (ok) store.set("pc_consent", true); resolve(ok); };
    el.consentYes.onclick = () => finish(true);
    el.consentNo.onclick = () => finish(false);
    el.consent.addEventListener("cancel", () => finish(false), { once: true });
    el.consent.showModal();
  });
}

// ---------- natural voice (optional, set up on the server) ----------
async function checkNaturalVoice() {
  try {
    const d = await (await fetch(apiBase() + "/api/health", { cache: "no-store" })).json();
    ttsAvailable = !!d.tts_configured;
  } catch { ttsAvailable = false; }
  updateVoiceInfo();
}
function updateVoiceInfo() {
  const find = (prefs) => { for (const p of prefs) { const v = voices.find((x) => x.lang.toLowerCase().replace("_", "-").startsWith(p.toLowerCase())); if (v) return v.name; } return ""; };
  const fil = find(["fil", "tl"]), en = find(["en"]);
  const bits = [T("voiceInfo", { n: voices.length, fil: fil || T("voiceNone"), en: en || T("voiceNone") })];
  if (!fil && settings.lang === "fil") bits.push(T("voiceTip"));
  bits.push(T(ttsAvailable ? "naturalReady" : "naturalOff"));
  el.voiceInfo.textContent = bits.join(" ");
  populateVoiceSelect();
}
// Lets the person pick which installed phone voice reads the current language, instead of whichever one
// the browser happens to default to (often the only English voice on the device, however it sounds).
function populateVoiceSelect() {
  const prefs = STRINGS[settings.lang].speechLang;
  const match = (x, want) => x.lang.toLowerCase().replace("_", "-").startsWith(want);
  const matches = voices.filter((x) => prefs.some((p) => match(x, p.toLowerCase())));
  const current = settings.voiceName;
  el.phoneVoiceSelect.replaceChildren(new Option(T("phoneVoiceAuto"), ""));
  for (const v of matches) el.phoneVoiceSelect.append(new Option(v.name, v.name));
  el.phoneVoiceSelect.value = matches.some((v) => v.name === current) ? current : "";
}
el.phoneVoiceSelect.addEventListener("change", () => { settings.voiceName = el.phoneVoiceSelect.value; store.set("pc_voice_name", settings.voiceName); });
el.ttsSelect.addEventListener("change", () => { settings.tts = el.ttsSelect.value; store.set("pc_tts", settings.tts); });
el.testVoice.addEventListener("click", () => sayAI(T("testSpeech")));
if (window.speechSynthesis) speechSynthesis.addEventListener("voiceschanged", updateVoiceInfo);

const learnApi = {
  getStream: () => stream,
  getLang: () => settings.lang,
  say: (text) => sayAI(text),
  stop: stopSpeech,
  vibrate,
  store,
  consent: askConsent,
  recordWord: recordWordLearned,
};
learn = initLearn(learnApi);
game = initGame(learnApi);
hunt = initHunt(learnApi);

refreshLangBtn();
applyTheme();
applyVoiceMode();
applyMode();
if (settings.autostart && !params.has("noauto")) scheduleAutoStart();
updateLogInfo();

// ---------- service worker ----------
// Tuklasin works online only. Older versions installed a caching service worker: this one clears those caches and does nothing else
// (a fetch handler is kept so browsers still offer "Install app").
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
