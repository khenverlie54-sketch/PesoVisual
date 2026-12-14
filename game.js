// Game: "Find it!" - the app names something, the child finds it, points the camera and presses Check.
// The AI (server /api/check) says whether the photo shows it. Five rounds, one star for each item found.
import { CONFIG } from "./config.js";
import { tr, applyI18n } from "./i18n.js";
import { post, drawScaled, makeCamera, ApiFail } from "./shared.js";

// Things that are easy to find at home or at school. Names in both languages (the AI is told both).
export const CHALLENGES = [
  { id: "spoon", emoji: "🥄", en: "a spoon", fil: "kutsara" },
  { id: "cup", emoji: "☕", en: "a cup", fil: "tasa" },
  { id: "book", emoji: "📕", en: "a book", fil: "aklat" },
  { id: "pencil", emoji: "✏️", en: "a pencil", fil: "lapis" },
  { id: "shoe", emoji: "👟", en: "a shoe", fil: "sapatos" },
  { id: "bottle", emoji: "🍼", en: "a bottle", fil: "bote" },
  { id: "chair", emoji: "🪑", en: "a chair", fil: "upuan" },
  { id: "key", emoji: "🔑", en: "a key", fil: "susi" },
  { id: "bag", emoji: "🎒", en: "a bag", fil: "bag" },
  { id: "phone", emoji: "📱", en: "a phone", fil: "telepono" },
  { id: "clock", emoji: "⏰", en: "a clock", fil: "orasan" },
  { id: "plate", emoji: "🍽️", en: "a plate", fil: "plato" },
  { id: "toy", emoji: "🧸", en: "a toy", fil: "laruan" },
  { id: "plant", emoji: "🪴", en: "a plant", fil: "halaman" },
  { id: "scissors", emoji: "✂️", en: "scissors", fil: "gunting" },
  { id: "umbrella", emoji: "☂️", en: "an umbrella", fil: "payong" },
  { id: "comb", emoji: "💇", en: "a comb", fil: "suklay" },
  { id: "pillow", emoji: "🛏️", en: "a pillow", fil: "unan" },
  { id: "paper", emoji: "📄", en: "a piece of paper", fil: "papel" },
  { id: "ball", emoji: "⚽", en: "a ball", fil: "bola" },
  { id: "fork", emoji: "🍴", en: "a fork", fil: "tinidor" },
  { id: "hat", emoji: "🧢", en: "a hat", fil: "sombrero" },
  { id: "banknote", emoji: "💵", en: "a peso bill", fil: "perang papel" },
  { id: "coin", emoji: "🪙", en: "a coin", fil: "barya" },
];

/** n different challenges in random order. `rng` is injectable so tests are repeatable. */
export function pickChallenges(n, rng = Math.random, list = CHALLENGES) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(0, Math.min(n, a.length)));
}

/** What a typed target may look like: short plain text, no line breaks. Returns "" when nothing usable is left. */
export function cleanTarget(s) {
  return String(s || "").replace(/[\r\n\t]+/g, " ").replace(/[<>{}\[\]`]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

/** "★★☆☆☆" for 2 of 5 */
export function starsText(found, total) {
  return "★".repeat(Math.max(0, found)) + "☆".repeat(Math.max(0, total - found));
}

export function initGame(api) {
  const $ = (id) => document.getElementById(id);
  const ui = {
    view: $("gameView"), note: $("gameNote"),
    start: $("gStart"), play: $("gPlay"), end: $("gEnd"),
    startBtn: $("gStartBtn"), custom: $("gCustom"), customBtn: $("gCustomBtn"),
    round: $("gRound"), stars: $("gStars"), emoji: $("gEmoji"), name: $("gName"),
    video: $("gameVideo"), shot: $("gameShot"), check: $("gCheck"), skip: $("gSkip"), status: $("gStatus"), next: $("gNext"),
    endText: $("gEndText"), endStars: $("gEndStars"), again: $("gAgain"), restart: $("gRestart"),
  };
  const lang = () => (api.getLang() === "fil" ? "fil" : "en");
  const T = (k, v) => tr(lang(), k, v);
  const cam = makeCamera(api, ui.video);

  let active = false;
  let busy = false;
  let game = null;   // { list, index, found, answered }

  const currentName = () => game && (game.list[game.index].custom ? game.list[game.index].text : game.list[game.index][lang()]);
  const otherName = () => game && (game.list[game.index].custom ? "" : game.list[game.index][lang() === "fil" ? "en" : "fil"]);

  function show(which) {
    ui.start.hidden = which !== "start";
    ui.play.hidden = which !== "play";
    ui.end.hidden = which !== "end";
    if (which === "play") startCamera(); else stopCamera();
  }
  async function startCamera() {
    const ok = await cam.attach(() => active && !ui.play.hidden);
    if (!ok) setStatus(T("cameraFail"));
  }
  function stopCamera() { cam.detach(); }
  function setStatus(text, good = false) { ui.status.textContent = text; ui.status.classList.toggle("good", good); }
  function setBusy(on) { busy = on; ui.check.disabled = on; ui.skip.disabled = on; }

  function refreshLang() {
    applyI18n(ui.view, lang());
    if (game && !ui.play.hidden) paintRound();
    if (game && !ui.end.hidden) paintEnd();
  }

  function paintRound() {
    const c = game.list[game.index];
    ui.round.textContent = T("round", { n: game.index + 1, m: game.list.length });
    ui.stars.textContent = starsText(game.found, game.list.length);
    ui.emoji.textContent = c.emoji || "🔎";
    ui.name.textContent = currentName();
  }
  function nextRound() {
    game.answered = false;
    ui.next.hidden = true;
    ui.check.hidden = false; ui.skip.hidden = false;
    setBusy(false);
    setStatus("");
    paintRound();
    api.say(T("findSpeech", { name: currentName() }));
  }
  function paintEnd() {
    ui.endText.textContent = T("gameDone", { s: game.found, m: game.list.length });
    ui.endStars.textContent = starsText(game.found, game.list.length);
  }
  function finish() {
    show("end");
    paintEnd();
    api.say(T("gameDoneSpeech", { s: game.found, m: game.list.length }));
  }
  function begin(list) {
    game = { list, index: 0, found: 0, answered: false };
    show("play");
    nextRound();
  }
  function advance() {
    if (!game) return;
    if (game.index + 1 >= game.list.length) finish();
    else { game.index++; nextRound(); }
  }

  ui.startBtn.addEventListener("click", () => begin(pickChallenges(CONFIG.gameRounds || 5)));
  ui.custom.addEventListener("input", () => { ui.customBtn.disabled = !cleanTarget(ui.custom.value); });
  ui.customBtn.addEventListener("click", () => {
    const text = cleanTarget(ui.custom.value);
    if (text) begin([{ id: "custom", custom: true, text, emoji: "🔎" }]);
  });
  ui.skip.addEventListener("click", () => {
    if (busy || !game) return;
    api.vibrate(20);
    api.say(T("skipped"));
    advance();
  });
  ui.next.addEventListener("click", advance);
  function toStart() { game = null; ui.custom.value = ""; ui.customBtn.disabled = true; show("start"); api.say(T("gameHelp")); }
  ui.again.addEventListener("click", toStart);
  ui.restart.addEventListener("click", toStart);

  ui.check.addEventListener("click", async () => {
    if (busy || !game || game.answered) return;
    const v = ui.video;
    if (!v.videoWidth) { setStatus(T("cameraWait")); return; }
    if (!(await api.consent())) { setStatus(T("consentDeclined")); return; }
    const image = drawScaled(v, v.videoWidth, v.videoHeight, CONFIG.learnMaxPx || 1024, 0.8);
    ui.shot.src = image; ui.shot.hidden = false;   // freeze the picture while the AI looks
    setBusy(true);
    setStatus(T("checking"));
    api.vibrate(30);
    try {
      const d = await post("/api/check", { image, target: currentName(), alt: otherName(), lang: lang() }, lang());
      if (!game) return;
      if (d && d.match) {
        game.found++; game.answered = true;
        ui.stars.innerHTML = "";
        const s = document.createElement("span"); s.className = "new"; s.textContent = starsText(game.found, game.list.length);
        ui.stars.append(s);
        const msg = d.feedback || T("correct");
        setStatus(msg, true);
        api.say(msg);
        api.vibrate([60, 40, 60]);
        ui.check.hidden = true; ui.skip.hidden = true; ui.next.hidden = false;
        ui.next.focus();
      } else {
        const msg = (d && d.feedback) || (d && d.seen ? T("wrong", { seen: d.seen }) : T("wrongPlain"));
        setStatus(msg);
        api.say(msg);
      }
    } catch (e) {
      const msg = e instanceof ApiFail ? e.message : T("err_generic");
      setStatus(msg);
      api.say(msg);
    } finally {
      ui.shot.hidden = true;
      setBusy(false);
    }
  });

  function enter() {
    active = true;
    refreshLang();
    if (!ui.play.hidden) startCamera();
    else api.say(T("gameHelp"));
  }
  function leave() { active = false; stopCamera(); }
  function help() { api.say(T("gameHelp")); }

  refreshLang();
  return { enter, leave, refreshLang, help };
}
