// Recorded voice clips: audio/<lang>/<name>.mp3, played one after another.
// Every function that decides WHAT to say returns null (or a list with a missing clip makes playClips return false),
// so the caller falls back to the phone's own voice. A half-recorded set therefore never leaves the app silent.
//
// One folder per language: audio/fil/ and audio/en/. A language with no folder (or any missing clip) uses the phone's voice.
// Clip names (the same in both folders unless noted):
//   amount-10 ... amount-90          tens        (sampu, dalawampu, ... siyamnapu)
//   amount-100 ... amount-900        hundreds    (isang daan, dalawang daan, ...)
//   amount-1000 ... amount-9000      thousands   (isang libo, dalawang libo, ...)
//   count-1 ... count-10, pesos, atleast, cutnote, cutnote-short
//   fil only: na, bill, kabuuan        en only: total, bill, bills, of                 for "at least 150 pesos. Another bill is cut off."
//   guide-none, guide-edge, guide-overlap, guide-unsure, guide-far, guide-dark, guide-bright
//   app-starting, ready, help, camera-error, torch-on, torch-off, lang-set, scan-start, nothing-repeat, one-only, no-torch
//   move-bill, dir-left, dir-right, dir-up, dir-down, and      ("Move the bill to the right and down")
//   mode-one, mode-all, tally-cleared, tally-undone, tally-restored   (one-at-a-time counting with a running total)

const MAX_PER_DENOMINATION = 10;   // count-1 ... count-10 are recorded
let player = null;                 // created on first use, so this file can also be imported in Node tests
let job = 0;                       // a newer message cancels an older one
const PROBE = "amount-10";          // a clip every recorded set has: if it is missing, the language has no recordings
const clipUrls = new Map();        // "fil/amount-100" -> Promise<object URL | null>

/**
 * Clips that spell an amount: one clip per non-zero place. 1,550 = amount-1000, amount-500, amount-50.
 * Every total the app can reach is a multiple of 10 (the smallest bill is 20). null = can't be spoken with clips.
 */
export function amountClips(amount) {
  if (!Number.isInteger(amount) || amount <= 0 || amount >= 10000 || amount % 10 !== 0) return null;
  const names = [];
  for (const place of [1000, 100, 10]) {
    const digit = Math.floor(amount / place) % 10;
    if (digit) names.push(`amount-${digit * place}`);
  }
  return names;
}

// "Another bill is cut off. Move the bill to the left." when we know the way, else the general "...move farther away"
function cutNoteClips(result) {
  return result.dirs && result.dirs.length ? ["cutnote-short", ...guidanceClips("edge", result.dirs)] : ["cutnote"];
}

/**
 * Clips for a result in the given language. null = use the device voice.
 * Filipino: kabuuan <amount> pesos, count-2 na <amount> pesos na bill ...
 * English:  total <amount> pesos, count-2 bills of <amount> pesos ...
 */
export function resultClips(result, labels, lang = "fil") {
  const total = amountClips(result.total);
  if (!total) return null;
  const en = lang === "en";
  const partial = result.partial > 0;   // another bill is cut off, so the total is "at least"
  if (result.accepted.length === 1) {
    return partial ? ["atleast", ...total, "pesos", ...cutNoteClips(result)] : [...total, "pesos"];
  }
  const names = [partial ? "atleast" : en ? "total" : "kabuuan", ...total, "pesos"];
  // one phrase per denomination, highest first (classes with the same value are merged)
  const byValue = {};
  for (const c of Object.keys(result.counts)) {
    const l = labels[+c];
    const k = `${l.type}:${l.value}`;
    byValue[k] = byValue[k] || { n: 0, value: l.value, type: l.type };
    byValue[k].n += result.counts[c];
  }
  for (const { n, value, type } of Object.values(byValue).sort((a, b) => b.value - a.value)) {
    const words = amountClips(value);
    if (!words || n > MAX_PER_DENOMINATION) return null;
    if (en) {
      if (type === "coin") return null;               // no coin clips in English
      names.push(`count-${n}`, n > 1 ? "bills" : "bill", "of", ...words, "pesos");
    } else {
      names.push(`count-${n}`, "na", ...words, "pesos");
      if (type !== "coin") names.push("na", "bill");
    }
  }
  if (partial) names.push(...cutNoteClips(result));
  return names;
}

/**
 * One-at-a-time counting: "150 pesos. Total 450 pesos."  (frame = what was just read, null = only the running total)
 * The first bill (frame === running) is spoken alone.
 */
export function tallyClips(frame, running, lang = "fil") {
  const run = amountClips(running);
  if (!run) return null;
  const sayTotal = [lang === "en" ? "total" : "kabuuan", ...run, "pesos"];
  if (frame === null) return sayTotal;
  const one = amountClips(frame);
  if (!one) return null;
  return frame === running ? [...one, "pesos"] : [...one, "pesos", ...sayTotal];
}

/**
 * One clip per guidance message: none, edge, overlap, unsure, far, dark, bright.
 * "Move the bill to the right and down" is built from move-bill, dir-right, and, dir-down.
 */
export function guidanceClips(state, dirs = []) {
  if (state === "edge" && dirs && dirs.length) {
    const names = ["move-bill"];
    dirs.forEach((d, i) => names.push(...(i ? ["and"] : []), `dir-${d}`));
    return names;
  }
  return [`guide-${state}`];
}

/** Every clip name the app can ask for in a language (used to save them all for offline use). */
export function allClipNames(lang = "fil") {
  const names = [];
  for (let d = 1; d <= 9; d++) names.push(`amount-${d * 10}`, `amount-${d * 100}`, `amount-${d * 1000}`);
  for (let n = 1; n <= MAX_PER_DENOMINATION; n++) names.push(`count-${n}`);
  names.push(...(lang === "en" ? ["total", "bill", "bills", "of"] : ["na", "bill", "kabuuan"]));
  names.push("pesos", "atleast", "cutnote", "cutnote-short");
  names.push("app-starting", "ready", "help", "camera-error", "torch-on", "torch-off");
  names.push("lang-set", "scan-start", "nothing-repeat", "one-only", "no-torch");
  names.push("move-bill", "dir-left", "dir-right", "dir-up", "dir-down", "and");
  names.push("mode-one", "mode-all", "tally-cleared", "tally-undone", "tally-restored");
  for (const s of ["none", "edge", "overlap", "unsure", "far", "dark", "bright"]) names.push(`guide-${s}`);
  return names;
}

// Languages whose audio folder turned out to be empty this session: skip them, so the phone voice answers without delay.
const noClips = new Set();
export function hasClips(lang) {
  return !noClips.has(lang);
}

function getPlayer() {
  return player || (player = new Audio());
}

function loadClip(lang, name) {
  const key = `${lang}/${name}`;
  if (!clipUrls.has(key)) {
    clipUrls.set(key, fetch(`audio/${lang}/${name}.mp3`)
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => (blob && blob.size > 0 ? URL.createObjectURL(blob) : null))
      .catch(() => null)
      .then((url) => { if (!url) clipUrls.delete(key); return url; }));   // don't remember a miss: the file may arrive later
  }
  return clipUrls.get(key);
}

/** Fetch every clip once while online, so the service worker keeps them and later playback works offline. */
export async function preloadClips(lang) {
  if (!(await loadClip(lang, PROBE))) { noClips.add(lang); return; }   // no recordings for this language
  noClips.delete(lang);
  const names = allClipNames(lang);
  for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map((n) => loadClip(lang, n)));
  // Also decode every clip now (the work is done off the main thread), so the first spoken total starts at once
  // instead of fetching and decoding five or six clips after the scan.
  if (!getCtx()) return;
  for (let i = 0; i < names.length; i += 4) await Promise.all(names.slice(i, i + 4).map((n) => loadDecoded(lang, n)));
}

export function stopClips() {
  job++;
  if (playing) {
    const p = playing;
    playing = null;
    for (const s of p.sources) { try { s.stop(); } catch { /* not started yet */ } }
    p.stop();
  }
  if (player) player.pause();
}

// Call directly inside a tap: phones block sound that doesn't start from one.
// Returns a promise: true when sound is allowed (recorded clips and, if the phone has it, the phone voice), false when blocked.
// An installed app can often play sound without a tap; a browser tab usually can't. The auto-start uses this answer.
export function unlockAudio() {
  const p = getPlayer();
  // Also wake the Web Audio context inside the tap, so the recorded clips can play back to back afterwards
  try {
    const c = getCtx();
    if (c) {
      Promise.resolve(c.resume && c.resume()).catch(() => {});
      const s = c.createBufferSource();
      s.buffer = c.createBuffer(1, 1, 22050);
      s.connect(c.destination);
      s.start(0);
    }
  } catch { /* the <audio> player still works */ }
  p.src = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
  const clips = p.play().then(() => true, () => false);
  if (!window.speechSynthesis) return clips;
  const voice = new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(" ");
    u.onerror = (e) => resolve(e.error !== "not-allowed");
    u.onend = () => resolve(true);
    setTimeout(() => resolve(true), 500);   // no complaint within half a second = allowed
    try { speechSynthesis.speak(u); } catch { resolve(false); }
  });
  return Promise.all([clips, voice]).then(([a, b]) => a && b);
}

// ---------- gapless playback (Web Audio) ----------
// Playing one <audio> clip after another leaves a gap before every clip: the phone has to start the player again, and
// recorded clips usually carry a little silence at both ends. Here each clip is decoded once, the silence at its ends is
// skipped, and the whole message is scheduled in one go so the clips follow each other directly.
// If Web Audio is missing or blocked, or a clip cannot be decoded, playClips falls back to the <audio> player below.
const SILENCE = 0.012;   // an end of a clip quieter than this counts as silence
const KEEP = 0.012;      // seconds of quiet kept at each end, so the first and last sounds are not clipped
const GAP = 0.02;        // seconds between two clips
let ctx = null;
let playing = null;      // { sources, stop } while a scheduled message is playing
const decoded = new Map();   // "fil/amount-100" -> Promise<{ buffer, from, length } | null>

function getCtx() {
  if (ctx) return ctx;
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try { ctx = new AC(); } catch { ctx = null; }
  return ctx;
}

/** Where the sound starts and how long it lasts inside a decoded clip (seconds), so the silence around it can be skipped. */
export function trimBounds(buffer) {
  const data = buffer.getChannelData(0);
  let a = 0, b = data.length - 1;
  while (a < b && Math.abs(data[a]) < SILENCE) a++;
  while (b > a && Math.abs(data[b]) < SILENCE) b--;
  const from = Math.max(0, a / buffer.sampleRate - KEEP);
  const to = Math.min(buffer.duration, (b + 1) / buffer.sampleRate + KEEP);
  return { from, length: Math.max(0.05, to - from) };
}

function loadDecoded(lang, name) {
  const key = `${lang}/${name}`;
  if (!decoded.has(key)) {
    decoded.set(key, (async () => {
      const c = getCtx();
      const url = await loadClip(lang, name);
      if (!c || !url) return null;
      const bytes = await (await fetch(url)).arrayBuffer();
      const buffer = await new Promise((resolve, reject) => {
        const p = c.decodeAudioData(bytes, resolve, reject);
        if (p && p.catch) p.catch(reject);
      });
      return { buffer, ...trimBounds(buffer) };
    })().catch(() => null).then((d) => { if (!d) decoded.delete(key); return d; }));   // don't remember a miss
  }
  return decoded.get(key);
}

function playScheduled(parts) {
  const c = getCtx();
  const sources = [];
  let at = c.currentTime + 0.05;
  for (const p of parts) {
    const s = c.createBufferSource();
    s.buffer = p.buffer;
    s.connect(c.destination);
    s.start(at, p.from, p.length);
    sources.push(s);
    at += p.length + GAP;
  }
  return new Promise((resolve) => {
    let timer = null;
    const done = () => { clearTimeout(timer); if (playing && playing.sources === sources) playing = null; resolve(); };
    playing = { sources, stop: done };
    sources[sources.length - 1].onended = done;
    timer = setTimeout(done, Math.max(0, (at - c.currentTime) * 1000) + 2000);   // never hang if "ended" is not reported
  });
}

function playOne(url) {
  const p = getPlayer();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(reject, new Error("clip timeout")), 20000);   // never hang on a blocked clip
    const finish = (fn, v) => { clearTimeout(timer); p.onended = p.onpause = p.onerror = null; fn(v); };
    p.onended = () => finish(resolve);
    p.onpause = () => finish(resolve);        // stopClips()
    p.onerror = () => finish(reject, new Error("clip error"));
    p.src = url;
    p.play().catch((e) => finish(reject, e));
  });
}

/**
 * Play the clips in order. Returns true when the message was handled (played, or replaced by a newer message)
 * and false when a clip is missing or can't play, so the caller can use the device voice instead.
 */
export async function playClips(names, lang = "fil") {
  stopClips();
  const mine = job;
  // Gapless path: decode every clip, skip the silence at their ends and schedule them back to back.
  const c = getCtx();
  if (c && c.state === "suspended") {
    // resume() can stay pending when the phone has not allowed sound yet, so never wait long for it
    await Promise.race([Promise.resolve(c.resume()).catch(() => {}), new Promise((r) => setTimeout(r, 300))]);
    if (mine !== job) return true;
  }
  if (c && c.state === "running") {
    const parts = await Promise.all(names.map((n) => loadDecoded(lang, n)));
    if (mine !== job) return true;
    if (parts.every(Boolean)) {
      try { await playScheduled(parts); return true; } catch { /* use the <audio> player below */ }
    }
  }
  // Load everything first so a missing file never leaves a half-spoken total.
  const loaded = await Promise.all(names.map((n) => loadClip(lang, n)));
  if (mine !== job) return true;
  if (loaded.some((u) => !u)) {
    // One missing clip (a message not recorded yet) is normal: the phone voice says it. Only a missing PROBE means no folder.
    if (!(await loadClip(lang, PROBE))) noClips.add(lang);
    return false;
  }
  try {
    for (const url of loaded) {
      if (mine !== job) return true;
      await playOne(url);
    }
    return true;
  } catch {
    return mine !== job;
  }
}

/** Play one finished sound (the server's natural voice). True when it played, false when the browser could not play it. */
export async function playAudioBlob(blob) {
  stopClips();
  const url = URL.createObjectURL(blob);
  try { await playOne(url); return true; } catch { return false; } finally { URL.revokeObjectURL(url); }
}
