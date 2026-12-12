// Objects (Learn) mode: a kid-friendly object explorer.
//  Camera   - point at an object, press Identify: name, shape, color, material, what it is used for.
//  Mystery  - add a photo of something you don't know; get best guesses, clues and a quick look-up.
//  History  - everything identified is saved on this device.
// The photo goes to our own helper server (server/main.py), which asks Groq. The API key never reaches the browser.
import { CONFIG } from "./config.js";
import { TEXT, t as tr, errorText } from "./i18n.js";

const HISTORY_KEY = "pc_learn_history";

// ---------- small pure helpers (also tested in tests/test.mjs) ----------
export function confidenceLevel(c) {
  const n = Number(c);
  if (!(n >= 0)) return "low";
  return n >= 0.75 ? "high" : n >= 0.5 ? "mid" : "low";
}
export function safeHex(h) {
  return typeof h === "string" && /^#[0-9a-fA-F]{6}$/.test(h) ? h : "";
}
export function searchUrl(q, images = false) {
  return `https://www.google.com/search?${images ? "tbm=isch&" : ""}q=${encodeURIComponent(String(q || "").slice(0, 100))}`;
}
export function trimHistory(list, max) {
  return list.slice(0, Math.max(1, max));
}

function h(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

// ---------- the module ----------
export function initLearn(api) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    view: $("learnView"), note: $("learnNote"),
    tabs: { cam: $("lTabCam"), mys: $("lTabMys"), hist: $("lTabHist") },
    panes: { cam: $("lPaneCam"), mys: $("lPaneMys"), hist: $("lPaneHist") },
    video: $("learnVideo"), shot: $("learnShot"), go: $("learnGo"), status: $("learnStatus"), result: $("learnResult"),
    pick: $("mysPick"), snap: $("mysSnap"), file: $("mysFile"), cam: $("mysCam"), preview: $("mysPreview"),
    note2: $("mysNote"), mysGo: $("mysGo"), mysStatus: $("mysStatus"), mysResult: $("mysResult"),
    histList: $("histList"), histEmpty: $("histEmpty"), histClear: $("histClear"),
    detail: $("learnDetail"), detailBody: $("detailBody"), detailClose: $("detailClose"),
    voiceNote: $("learnVoiceNote"),
  };

  const lang = () => (api.getLang() === "fil" ? "fil" : "en");
  const T = () => TEXT[lang()];
  const tt = (key, vars) => tr(lang(), key, vars);
  const base = () => (CONFIG.apiBase || "").replace(/\/$/, "");

  let active = false;
  let busy = false;
  let ownStream = null;
  let mysImage = "";          // resized data URL of the photo in the Mystery tab
  let healthChecked = false;
  const shown = { cam: null, mys: null };   // what each result area is showing, so it can be redrawn when the language changes
  const listenButtons = new Set();          // every Listen button on screen: they turn into Stop while the app talks
  let speaking = false;

  // ----- labels (the fixed words on the page are set by applyLanguage in app.js; this redraws what we built ourselves) -----
  function refreshLang() {
    renderHistory();
    for (const [kind, el] of [["cam", ui.result], ["mys", ui.mysResult]]) {
      const sh = shown[kind];
      if (sh) el.replaceChildren(buildCard(sh.data, sh.opts));
    }
    updateVoiceNote();
    if (!ui.detail.open) return;
    if (openEntry) ui.detailBody.replaceChildren(buildCard(openEntry.data, { kind: openEntry.kind, thumb: openEntry.thumb, lookup: openEntry.lookup, lang: openEntry.lang }));
  }
  function updateVoiceNote() {
    const missing = active && !api.hasVoice(lang());
    ui.voiceNote.hidden = !missing;
    if (missing) ui.voiceNote.textContent = tt("noVoice");
  }
  function setListenLabels() {
    for (const b of listenButtons) {
      if (!b.isConnected) { listenButtons.delete(b); continue; }
      b.textContent = speaking ? tt("stop") : tt("listen");
      b.setAttribute("aria-label", speaking ? tt("stopAria") : tt("listen"));
    }
  }
  if (api.onSpeaking) api.onSpeaking((on) => { speaking = on; setListenLabels(); });

  // ----- sub tabs -----
  function showPane(name) {
    for (const k of Object.keys(ui.panes)) {
      const on = k === name;
      ui.panes[k].hidden = !on;
      ui.tabs[k].setAttribute("aria-selected", String(on));
      ui.tabs[k].tabIndex = on ? 0 : -1;
    }
    if (name === "hist") renderHistory();
  }
  for (const k of Object.keys(ui.tabs)) ui.tabs[k].addEventListener("click", () => showPane(k));
  ui.view.querySelector(".seg").addEventListener("keydown", (e) => {
    const order = ["cam", "mys", "hist"];
    const i = order.findIndex((k) => ui.tabs[k].getAttribute("aria-selected") === "true");
    const j = e.key === "ArrowRight" ? (i + 1) % 3 : e.key === "ArrowLeft" ? (i + 2) % 3 : -1;
    if (j >= 0) { e.preventDefault(); showPane(order[j]); ui.tabs[order[j]].focus(); }
  });

  // ----- camera (shares the Money camera when it is already open) -----
  async function attachCamera() {
    const t = T();
    ui.status.textContent = t.cameraWait;
    let s = api.getStream();
    for (let i = 0; i < 20 && !s && active; i++) {   // the Money camera may still be starting: wait up to ~6 seconds
      await new Promise((r) => setTimeout(r, 300));
      s = api.getStream();
    }
    if (!active) return;
    if (!s) {
      try {
        ownStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        s = ownStream;
      } catch {
        ui.status.textContent = t.cameraFail;
        return;
      }
    }
    ui.video.srcObject = s;
    try { await ui.video.play(); } catch { /* autoplay can be blocked; the picture still shows once it plays */ }
    ui.status.textContent = "";
  }
  function detachCamera() {
    try { ui.video.pause(); } catch { /* ignore */ }
    ui.video.srcObject = null;
    if (ownStream) { ownStream.getTracks().forEach((tr) => tr.stop()); ownStream = null; }
  }

  async function checkHealth() {
    if (healthChecked) return;
    try {
      const res = await fetch(base() + "/api/health", { cache: "no-store" });
      const d = await res.json();
      healthChecked = true;
      ui.note.hidden = (d.configured ?? d.groq_configured) !== false;
      if (!ui.note.hidden) ui.note.textContent = tt("noKey");
    } catch {
      ui.note.hidden = false;
      ui.note.textContent = navigator.onLine === false ? tt("offline") : tt("serverDown");
    }
  }

  function enter() {
    active = true;
    refreshLang();
    attachCamera();
    checkHealth();
    updateVoiceNote();
    setTimeout(updateVoiceNote, 800);   // phone voices can finish loading a moment after the page opens
  }
  function leave() {
    active = false;
    detachCamera();
    if (api.stop) api.stop();
    ui.voiceNote.hidden = true;
  }

  // ----- images -----
  function drawScaled(source, sw, sh, max, quality) {
    const s = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw * s));
    c.height = Math.max(1, Math.round(sh * s));
    c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", quality);
  }
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image"));
      img.src = src;
    });
  }
  async function thumbOf(dataUrl) {
    try { const img = await loadImage(dataUrl); return drawScaled(img, img.naturalWidth, img.naturalHeight, 160, 0.6); } catch { return ""; }
  }
  async function fileToDataUrl(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      return drawScaled(img, img.naturalWidth, img.naturalHeight, CONFIG.learnMaxPx || 1024, 0.82);
    } finally { URL.revokeObjectURL(url); }
  }

  // ----- talking to the helper server -----
  async function post(path, body) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const res = await fetch(base() + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
      let data = null;
      try { data = await res.json(); } catch { /* not JSON */ }
      if (!res.ok) throw new Error(data && data.code ? errorText(lang(), data.code, data.retry_after) : tt("serverDown"));
      return data;
    } catch (e) {
      if (e.name === "AbortError") throw new Error(tt("tooLong"));
      if (e instanceof TypeError) throw new Error(navigator.onLine === false ? tt("offline") : tt("serverDown"));   // network failure
      throw e;
    } finally { clearTimeout(timer); }
  }
  async function lookup(q) {
    try {
      const res = await fetch(base() + "/api/lookup?q=" + encodeURIComponent(q) + "&lang=" + lang(), { cache: "no-store" });
      return res.ok ? await res.json() : { found: false };
    } catch { return { found: false }; }
  }

  // ----- history -----
  const loadHistory = () => { const l = api.store.get(HISTORY_KEY, []); return Array.isArray(l) ? l : []; };
  function saveHistory(entry) {
    let list = [entry, ...loadHistory()];
    list = trimHistory(list, CONFIG.learnHistoryMax || 40);
    api.store.set(HISTORY_KEY, list);
    return entry.id;
  }
  function renderHistory() {
    const t = T();
    const list = loadHistory();
    ui.histEmpty.hidden = list.length > 0;
    ui.histClear.hidden = list.length === 0;
    ui.histList.replaceChildren(...list.map((e) => {
      const li = h("li");
      const b = h("button", "hist-item");
      b.type = "button";
      if (e.thumb) { const im = h("img"); im.src = e.thumb; im.alt = ""; b.append(im); } else b.append(h("span", "hist-emoji", e.emoji || "❓"));
      const txt = h("span", "hist-text");
      txt.append(h("strong", null, e.name || "?"));
      const when = new Date(e.time).toLocaleDateString(lang() === "fil" ? "fil-PH" : "en-PH", { month: "short", day: "numeric" });
      const other = e.lang && e.lang !== lang() ? ` · ${tt("savedIn", { l: tt(e.lang === "fil" ? "langFil" : "langEn") })}` : "";
      txt.append(h("span", "note", `${e.kind === "mystery" ? t.badgeMystery : t.badgeCamera} · ${when}${other}`));
      b.append(txt);
      b.addEventListener("click", () => openDetail(e));
      li.append(b);
      return li;
    }));
  }
  let openEntry = null;
  function openDetail(e) {
    openEntry = e;
    ui.detailBody.replaceChildren(buildCard(e.data, { kind: e.kind, thumb: e.thumb, lookup: e.lookup, lang: e.lang }));
    ui.detail.showModal();
  }
  ui.detailClose.addEventListener("click", () => ui.detail.close());
  ui.detail.addEventListener("close", () => { openEntry = null; if (api.stop) api.stop(); });
  ui.histClear.addEventListener("click", () => {
    if (confirm(T().histClearAsk)) { api.store.set(HISTORY_KEY, []); renderHistory(); }
  });

  // ----- result card (everything from the server is shown as plain text, never as HTML) -----
  function tile(label, content) {
    const d = h("div", "tile");
    d.append(h("div", "tile-k", label));
    const v = h("div", "tile-v");
    if (typeof content === "string") v.textContent = content; else v.append(content);
    d.append(v);
    return d;
  }
  function colorsNode(data) {
    const wrap = h("span");
    data.colors.forEach((name, i) => {
      const part = h("span", "colorbit");
      const hex = safeHex((data.color_hex || [])[i]);
      if (hex) { const sw = h("span", "swatch"); sw.style.background = hex; sw.setAttribute("aria-hidden", "true"); part.append(sw); }
      part.append(document.createTextNode(name));
      wrap.append(part);
      if (i < data.colors.length - 1) wrap.append(document.createTextNode(", "));
    });
    return wrap;
  }
  function section(title, node) {
    const s = h("div", "lsection");
    s.append(h("div", "tile-k", title), node);
    return s;
  }

  function buildCard(data, opts = {}) {
    const t = T();
    const card = h("article", "lcard");
    if (opts.thumb) { const im = h("img", "lthumb"); im.src = opts.thumb; im.alt = ""; card.append(im); }

    if (!data || !data.found) {
      card.append(h("p", "lname", t.notFound));
      return card;
    }
    const head = h("div", "lhead");
    if (data.emoji) { const em = h("span", "lemoji", data.emoji); em.setAttribute("aria-hidden", "true"); head.append(em); }
    const title = h("div", "lhead-text");
    title.append(h("h3", "lname", data.name));
    if (data.also_called && data.also_called.length) title.append(h("p", "note", `${t.alsoCalled}: ${data.also_called.join(", ")}`));
    head.append(title);
    const lvl = confidenceLevel(data.confidence);
    head.append(h("span", `pill sure-${lvl}`, lvl === "high" ? t.sureHigh : lvl === "mid" ? t.sureMid : t.sureLow));
    card.append(head);

    const tiles = h("div", "tiles");
    if (data.shape) tiles.append(tile(t.shape, data.shape));
    if (data.colors && data.colors.length) tiles.append(tile(t.color, colorsNode(data)));
    if (data.materials && data.materials.length) tiles.append(tile(t.madeOf, data.materials.join(", ")));
    if (data.used_for) tiles.append(tile(t.usedFor, data.used_for));
    card.append(tiles);

    if (data.best_guesses && data.best_guesses.length) {
      const ol = h("ol", "guesses");
      data.best_guesses.forEach((g) => {
        const li = h("li");
        li.append(h("strong", null, g.name));
        if (g.reason) li.append(document.createTextNode(" - " + g.reason));
        ol.append(li);
      });
      card.append(section(t.maybe, ol));
    }
    if (data.clues && data.clues.length) {
      const ul = h("ul", "bullets");
      data.clues.forEach((c) => ul.append(h("li", null, c)));
      card.append(section(t.clues, ul));
    }
    if (data.what_to_check && data.what_to_check.length) {
      const ul = h("ul", "bullets");
      data.what_to_check.forEach((c) => ul.append(h("li", null, c)));
      card.append(section(t.adultCheck, ul));
    }
    if (data.fun_fact) card.append(section(t.funFact, h("p", "lp", data.fun_fact)));
    if (data.safety_note) {
      const w = h("div", "lwarn");
      w.append(h("strong", null, t.askAdult + ": "), document.createTextNode(data.safety_note));
      card.append(w);
    }

    // Wikipedia summary (filled in after the answer, only when we have a search phrase)
    if (data.search_query) {
      const box = h("div", "lookup");
      box.hidden = true;
      card.append(box);
      if (opts.lookup && opts.lookup.found) fillLookup(box, opts.lookup);
      else if (opts.onLookup) lookup(data.search_query).then((r) => { if (r.found) { fillLookup(box, r); opts.onLookup(r); } });

      const links = h("div", "links");
      links.append(h("span", "tile-k", t.withAdult));
      const row = h("div", "row");
      for (const [label, images] of [[t.searchPics, true], [t.searchWeb, false]]) {
        const a = h("a", "btn btn-outline btn-sm", label);
        a.href = searchUrl(data.search_query, images);
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        row.append(a);
      }
      links.append(row);
      card.append(links);
    }

    const actions = h("div", "row");
    if (data.speech) {
      const lis = h("button", "btn btn-tonal", speaking ? t.stop : t.listen);
      lis.type = "button";
      lis.addEventListener("click", () => { if (speaking) api.stop(); else api.say(data.speech, opts.lang || lang()); });   // read in the language the text was written in
      listenButtons.add(lis);
      actions.append(lis);
    }
    if (opts.onInvestigate && (data.confidence < 0.5)) {
      const inv = h("button", "btn btn-outline", t.investigate);
      inv.type = "button";
      inv.addEventListener("click", opts.onInvestigate);
      actions.append(inv);
    }
    if (actions.childNodes.length) card.append(actions);
    return card;
  }
  function fillLookup(box, r) {
    const t = T();
    box.replaceChildren(h("div", "tile-k", r.lang === "en" && lang() === "fil" ? t.wikiEn : t.wiki), h("p", "lp", r.extract));
    if (r.url && /^https:\/\/[a-z.]*wikipedia\.org\//.test(r.url)) {
      const a = h("a", "btn btn-outline btn-sm", t.readMore);
      a.href = r.url; a.target = "_blank"; a.rel = "noopener noreferrer";
      box.append(a);
    }
    box.hidden = false;
  }

  // ----- running a request -----
  function setBusy(on) {
    busy = on;
    ui.go.disabled = on;
    ui.mysGo.disabled = on || !mysImage;
    ui.pick.disabled = ui.snap.disabled = on;
  }
  function showError(statusEl, e) {
    statusEl.textContent = e && e.message ? e.message : T().serverDown;
  }

  async function run({ endpoint, image, note, kind, pane, statusEl, resultEl, onInvestigate }) {
    const t = T();
    resultEl.replaceChildren();
    shown[pane] = null;
    if (navigator.onLine === false) {   // no point sending anything: say so, in words and out loud
      statusEl.textContent = t.offline;
      api.say(t.offline);
      return;
    }
    statusEl.textContent = t.identifying;
    api.say(t.identifying);   // someone who cannot see the screen hears that the app is working
    setBusy(true);
    api.vibrate(30);
    try {
      const data = await post(endpoint, { image, lang: lang(), note: note || "" });
      statusEl.textContent = "";
      let id = null;
      let saved = false;
      const entry = { id: Date.now().toString(36), time: new Date().toISOString(), kind, lang: lang(), name: data.name, emoji: data.emoji, data, thumb: "" };
      const onLookup = (r) => {   // the Wikipedia summary can arrive before or after the entry is saved
        entry.lookup = r;
        if (shown[pane]) shown[pane].opts.lookup = r;
        if (saved) api.store.set(HISTORY_KEY, loadHistory().map((e) => (e.id === entry.id ? { ...e, lookup: r } : e)));
      };
      const opts = { kind, lang: lang(), onInvestigate, onLookup: data.search_query ? onLookup : null };
      shown[pane] = { data, opts };
      resultEl.replaceChildren(buildCard(data, opts));
      resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      if (data.found) {
        entry.thumb = await thumbOf(image);
        id = saveHistory(entry);
        saved = true;
        api.vibrate(60);
      }
      // Read the answer aloud: the helper wrote it in the chosen language, so the phone voice for that language reads it.
      if (api.autoSpeak()) api.say(data.found && data.speech ? data.speech : t.notFound);
      else api.stop();
      return id;
    } catch (e) {
      showError(statusEl, e);
      api.say(statusEl.textContent);   // errors are always spoken, even when automatic reading is off
    } finally { setBusy(false); }
  }

  // Camera: take the picture the moment the button is pressed
  async function identify() {
    if (busy) return;
    const v = ui.video;
    if (!v.videoWidth) { ui.status.textContent = T().cameraWait; return; }
    const image = drawScaled(v, v.videoWidth, v.videoHeight, CONFIG.learnMaxPx || 1024, 0.82);
    ui.shot.src = image;
    ui.shot.hidden = false;   // freeze the picture while we think
    try {
      await run({
        endpoint: "/api/identify", image, kind: "camera", pane: "cam", statusEl: ui.status, resultEl: ui.result,
        onInvestigate: () => investigate(image),
      });
    } finally { ui.shot.hidden = true; }
  }
  // "Not sure?" - ask again, this time in explore mode, with the same picture
  async function investigate(image) {
    if (busy) return;
    ui.shot.src = image;
    ui.shot.hidden = false;
    try {
      await run({ endpoint: "/api/explore", image, kind: "mystery", pane: "cam", statusEl: ui.status, resultEl: ui.result });
    } finally { ui.shot.hidden = true; }
  }
  ui.go.addEventListener("click", identify);

  // Mystery: add a photo
  async function onFile(input) {
    const f = input.files && input.files[0];
    input.value = "";
    if (!f) return;
    try {
      mysImage = await fileToDataUrl(f);
      ui.preview.src = mysImage;
      ui.preview.hidden = false;
      ui.mysGo.disabled = false;
      ui.mysStatus.textContent = T().photoReady;
      ui.mysResult.replaceChildren();
    } catch {
      mysImage = "";
      ui.preview.hidden = true;
      ui.mysGo.disabled = true;
      ui.mysStatus.textContent = T().photoFail;
    }
  }
  ui.pick.addEventListener("click", () => ui.file.click());
  ui.snap.addEventListener("click", () => ui.cam.click());
  ui.file.addEventListener("change", () => onFile(ui.file));
  ui.cam.addEventListener("change", () => onFile(ui.cam));
  ui.mysGo.addEventListener("click", () => {
    if (busy || !mysImage) return;
    run({ endpoint: "/api/explore", image: mysImage, note: ui.note2.value.trim(), kind: "mystery", pane: "mys", statusEl: ui.mysStatus, resultEl: ui.mysResult });
  });

  function help() { api.say(T().help); }

  refreshLang();
  return { enter, leave, refreshLang, help };
}
