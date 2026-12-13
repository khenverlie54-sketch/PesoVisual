// Hide & Find: one player photographs some objects, hides them within the hide time, and another player
// has a set time to find them. The AI names each object when it is photographed (/api/label) and later
// checks the seeker's camera against that name (/api/check).
import { CONFIG } from "./config.js";
import { tr, applyI18n } from "./i18n.js";
import { post, drawScaled, makeCamera, ApiFail } from "./shared.js";

export const COUNT_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10];
export const HIDE_CHOICES = [30, 60, 120, 180, 300];          // seconds
export const FIND_CHOICES = [120, 180, 300, 600, 900];        // seconds
export const DEFAULTS = { count: 5, hide: 60, find: 300 };

/** 125 -> "2:05" */
export function clock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
/** 125 -> "2 minutes 5 seconds" / "2 minuto 5 segundo" (for speech) */
export function spoken(lang, sec) {
  const s = Math.max(0, Math.round(sec)), m = Math.floor(s / 60), r = s % 60;
  const parts = [];
  if (m) parts.push(`${m} ${tr(lang, "unitMin")}`);
  if (r || !m) parts.push(`${r} ${tr(lang, "unitSec")}`);
  return parts.join(" ");
}
/** Which item the seeker is looking for: keep the chosen one if it is still hidden, else the first hidden one, else -1. */
export function nextTarget(items, chosen) {
  if (chosen >= 0 && chosen < items.length && !items[chosen].found) return chosen;
  return items.findIndex((i) => !i.found);
}
/** Keep only values from the allowed list (saved settings could be old or edited). */
export function pickSetting(value, allowed, fallback) {
  return allowed.includes(Number(value)) ? Number(value) : fallback;
}

export function initHunt(api) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    view: $("huntView"), setup: $("hSetup"), camWrap: $("hCamWrap"), capture: $("hCapture"), hide: $("hHidePane"), seek: $("hSeek"), end: $("hEnd"),
    capItems: $("hCapItems"), count: $("hCount"), hideSel: $("hHide"), find: $("hFind"), startBtn: $("hStartBtn"),
    video: $("huntVideo"), shot: $("huntShot"), capText: $("hCapText"), take: $("hTake"), undo: $("hUndoCap"), goHide: $("hGoHide"),
    hideClock: $("hHideClock"), doneHiding: $("hDoneHiding"), findClock: $("hFindClock"), items: $("hItems"), check: $("hCheck"), giveUp: $("hGiveUp"),
    status: $("hStatus"), endTitle: $("hEndTitle"), endText: $("hEndText"), endItems: $("hEndItems"), again: $("hAgain"),
  };
  const lang = () => (api.getLang() === "fil" ? "fil" : "en");
  const T = (k, v) => tr(lang(), k, v);
  const cam = makeCamera(api, ui.video);

  const saved = api.store.get("pc_hunt", DEFAULTS) || DEFAULTS;
  const cfg = {
    count: pickSetting(saved.count, COUNT_CHOICES, DEFAULTS.count),
    hide: pickSetting(saved.hide, HIDE_CHOICES, DEFAULTS.hide),
    find: pickSetting(saved.find, FIND_CHOICES, DEFAULTS.find),
  };
  let active = false, phase = "setup", busy = false;
  let items = [];            // { name, hint, thumb, found }
  let chosen = -1;
  let timer = null, deadline = 0, seekStart = 0, warned = {};

  const showPhase = (p) => {
    phase = p;
    ui.setup.hidden = p !== "setup";
    ui.camWrap.hidden = !(p === "capture" || p === "seek");
    ui.capture.hidden = p !== "capture";
    ui.hide.hidden = p !== "hide";
    ui.seek.hidden = p !== "seek";
    ui.end.hidden = p !== "end";
    if ((p === "capture" || p === "seek") && active) startCamera(); else cam.detach();
  };
  async function startCamera() { if (!(await cam.attach(() => active && (phase === "capture" || phase === "seek")))) setStatus(T("cameraFail")); }
  const setStatus = (t, good = false) => { ui.status.textContent = t; ui.status.classList.toggle("good", good); };
  const setBusy = (on) => { busy = on; ui.take.disabled = on; ui.check.disabled = on; ui.undo.disabled = on; ui.giveUp.disabled = on; };

  function fillSelects() {
    const set = (sel, list, cur, label) => {
      sel.replaceChildren(...list.map((v) => { const o = document.createElement("option"); o.value = v; o.textContent = label(v); o.selected = v === cur; return o; }));
    };
    const tm = (sec) => (sec < 60 ? T("secN", { n: sec }) : T("minN", { n: sec / 60 }));
    set(ui.count, COUNT_CHOICES, cfg.count, (v) => String(v));
    set(ui.hideSel, HIDE_CHOICES, cfg.hide, tm);
    set(ui.find, FIND_CHOICES, cfg.find, tm);
  }
  function refreshLang() {
    applyI18n(ui.view, lang());
    fillSelects();
    if (phase === "capture") paintCapture();
    if (phase === "seek") paintItems(ui.items, true);
    if (phase === "end") paintEnd();
  }

  // ----- capture -----
  function paintCapture() {
    ui.capText.textContent = T("huntCapture", { n: Math.min(items.length + 1, cfg.count), m: cfg.count });
    ui.take.hidden = items.length >= cfg.count;
    ui.goHide.hidden = items.length < 1;
    ui.undo.hidden = items.length < 1;
    paintItems(ui.capItems, false);
  }
  ui.startBtn.addEventListener("click", () => {
    cfg.count = pickSetting(ui.count.value, COUNT_CHOICES, DEFAULTS.count);
    cfg.hide = pickSetting(ui.hideSel.value, HIDE_CHOICES, DEFAULTS.hide);
    cfg.find = pickSetting(ui.find.value, FIND_CHOICES, DEFAULTS.find);
    api.store.set("pc_hunt", cfg);
    items = []; chosen = -1; setStatus("");
    showPhase("capture");
    paintCapture();
    api.say(T("huntCapture", { n: 1, m: cfg.count }));
  });
  ui.take.addEventListener("click", async () => {
    if (busy || items.length >= cfg.count) return;
    const v = ui.video;
    if (!v.videoWidth) { setStatus(T("cameraWait")); return; }
    if (!(await api.consent())) { setStatus(T("consentDeclined")); return; }
    const image = drawScaled(v, v.videoWidth, v.videoHeight, CONFIG.learnMaxPx || 768, 0.8);
    const thumb = drawScaled(v, v.videoWidth, v.videoHeight, 120, 0.6);
    setBusy(true); setStatus(T("huntLabeling")); api.vibrate(30);
    try {
      const d = await post("/api/label", { image, lang: lang() }, lang());
      if (!d || !d.found) { setStatus(T("notFound")); api.say(T("notFound")); return; }
      items.push({ name: d.name, hint: d.description || "", thumb, found: false });
      const msg = T("huntAdded", { name: d.name });
      setStatus(msg, true); api.say(msg);
      paintCapture();
    } catch (e) {
      const m = e instanceof ApiFail ? e.message : T("err_generic");
      setStatus(m); api.say(m);
    } finally { setBusy(false); }
  });
  ui.undo.addEventListener("click", () => { if (busy) return; items.pop(); setStatus(""); paintCapture(); });
  ui.goHide.addEventListener("click", () => {
    if (!items.length) { setStatus(T("huntNeedOne")); return; }
    startHide();
  });

  // ----- timers (based on the clock, so a throttled tab still ends on time) -----
  function runTimer(seconds, onTick, onEnd) {
    clearInterval(timer);
    deadline = Date.now() + seconds * 1000;
    warned = {};
    const tick = () => {
      const left = (deadline - Date.now()) / 1000;
      onTick(left);
      if (left <= 0) { clearInterval(timer); timer = null; onEnd(); }
    };
    tick();
    timer = setInterval(tick, 500);
  }
  function stopTimer() { clearInterval(timer); timer = null; }
  // A slow or retried AI call must not eat the player's time: push the deadline back by however long it took.
  function extendDeadline(ms) { if (timer) deadline += ms; }

  // ----- hide -----
  function startHide() {
    showPhase("hide");
    setStatus("");
    api.say(T("huntHideSpeech", { t: spoken(lang(), cfg.hide) }));
    runTimer(cfg.hide, (left) => {
      ui.hideClock.textContent = clock(left);
      ui.hideClock.classList.toggle("low", left <= 10);
    }, startSeek);
  }
  ui.doneHiding.addEventListener("click", () => { if (phase === "hide") { stopTimer(); startSeek(); } });

  // ----- seek -----
  function startSeek() {
    stopTimer();
    showPhase("seek");
    chosen = nextTarget(items, -1);
    paintItems(ui.items, true);
    setStatus("");
    seekStart = Date.now();
    api.say(T("huntSeekSpeech", { t: spoken(lang(), cfg.find) }));
    runTimer(cfg.find, (left) => {
      ui.findClock.textContent = clock(left);
      ui.findClock.classList.toggle("low", left <= 30);
      if (active && left <= 60 && left > 59 && cfg.find > 90 && !warned.m) { warned.m = true; api.say(T("huntOneMin")); }
      if (active && left <= 10 && left > 0 && !warned.s) { warned.s = true; api.say(T("huntTenSec")); }
    }, () => finish("time"));
  }
  function paintItems(box, interactive) {
    box.replaceChildren(...items.map((it, i) => {
      const b = document.createElement(interactive ? "button" : "div");
      b.className = "hitem" + (it.found ? " done" : "");
      if (interactive) { b.type = "button"; b.setAttribute("aria-pressed", String(i === chosen)); b.disabled = it.found; b.addEventListener("click", () => { chosen = i; paintItems(box, true); }); }
      const img = document.createElement("img"); img.src = it.thumb; img.alt = "";
      const t = document.createElement("div");
      const n = document.createElement("div"); n.className = "hn"; n.textContent = (it.found ? "✓ " : "") + it.name;
      t.append(n);
      if (it.hint && !it.found) { const d = document.createElement("div"); d.className = "hd"; d.textContent = it.hint; t.append(d); }
      b.append(img, t);
      return b;
    }));
  }
  ui.check.addEventListener("click", async () => {
    if (busy || phase !== "seek") return;
    chosen = nextTarget(items, chosen);
    if (chosen < 0) return;
    const v = ui.video;
    if (!v.videoWidth) { setStatus(T("cameraWait")); return; }
    if (!(await api.consent())) { setStatus(T("consentDeclined")); return; }
    const it = items[chosen];
    const image = drawScaled(v, v.videoWidth, v.videoHeight, CONFIG.learnMaxPx || 768, 0.8);
    ui.shot.src = image; ui.shot.hidden = false;
    setBusy(true); setStatus(T("checking")); api.vibrate(30);
    const waitStart = Date.now();
    try {
      const d = await post("/api/check", { image, target: it.name, alt: "", hint: it.hint, lang: lang() }, lang());
      if (phase !== "seek") return;
      if (d && d.match) {
        it.found = true;
        const left = items.filter((x) => !x.found).length;
        chosen = nextTarget(items, -1);
        paintItems(ui.items, true);
        const msg = T("huntFoundOne", { name: it.name }) + (left ? " " + T("huntToGo", { n: left }) : "");
        setStatus(msg, true); api.say(msg); api.vibrate([60, 40, 60]);
        if (!left) finish("all");
      } else {
        const msg = (d && d.feedback) || (d && d.seen ? T("wrong", { seen: d.seen }) : T("wrongPlain"));
        setStatus(msg); api.say(msg);
      }
    } catch (e) {
      const m = e instanceof ApiFail ? e.message : T("err_generic");
      setStatus(m); api.say(m);
    } finally { extendDeadline(Date.now() - waitStart); ui.shot.hidden = true; setBusy(false); }
  });
  ui.giveUp.addEventListener("click", () => { if (!busy && phase === "seek") finish("giveup"); });

  // ----- end -----
  let endReason = "time";
  function paintEnd() {
    const s = items.filter((i) => i.found).length;
    ui.endTitle.textContent = endReason === "all" ? T("huntAllFound") : endReason === "time" ? T("huntTimeUp") : T("huntTitle");
    const used = Math.min(cfg.find, Math.round((Date.now() - seekStart) / 1000));
    ui.endText.textContent = T("huntResult", { s, m: items.length, t: clock(used) });
    paintItems(ui.endItems, false);
    for (const el of ui.endItems.children) el.classList.toggle("done", el.textContent.startsWith("✓"));
  }
  function finish(reason) {
    stopTimer();
    endReason = reason;
    showPhase("end");
    paintEnd();
    const s = items.filter((i) => i.found).length;
    api.say((reason === "all" ? T("huntAllFound") : reason === "time" ? T("huntTimeUp") + " " : "") + T("huntResult", { s, m: items.length, t: spoken(lang(), Math.min(cfg.find, Math.round((Date.now() - seekStart) / 1000))) }));
  }
  ui.again.addEventListener("click", () => { stopTimer(); items = []; setStatus(""); showPhase("setup"); fillSelects(); });

  function enter() { active = true; refreshLang(); if (phase === "capture" || phase === "seek") startCamera(); }
  function leave() { active = false; cam.detach(); }
  function help() { api.say(T("huntIntro")); }
  refreshLang();
  return { enter, leave, refreshLang, help };
}
