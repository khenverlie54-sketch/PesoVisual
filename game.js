// Game: "Find it!" - the app names something, the child finds it, points the camera and presses Check.
// The AI (server /api/check) says whether the photo shows it. Five rounds, one star for each item found.
import { CONFIG } from "./config.js";
import { tr, applyI18n } from "./i18n.js";
import { post, drawScaled, makeCamera, ApiFail } from "./shared.js";

// Things that are easy to find at home or at school. Names in both languages (the AI is told both).
// clueEn/clueFil: a one-line riddle for "Bagay ng Araw" (object of the day) that never says the name itself.
export const CHALLENGES = [
  { id: "spoon", emoji: "🥄", en: "a spoon", fil: "kutsara", clueEn: "You use it to eat soup.", clueFil: "Ginagamit mo ito sa pagkain ng sabaw." },
  { id: "cup", emoji: "☕", en: "a cup", fil: "tasa", clueEn: "You drink from it.", clueFil: "Iniinuman mo ito." },
  { id: "book", emoji: "📕", en: "a book", fil: "aklat", clueEn: "You read it.", clueFil: "Binabasa mo ito." },
  { id: "pencil", emoji: "✏️", en: "a pencil", fil: "lapis", clueEn: "You write with it.", clueFil: "Ginagamit mo ito sa pagsusulat." },
  { id: "shoe", emoji: "👟", en: "a shoe", fil: "sapatos", clueEn: "You wear it on your foot.", clueFil: "Isinusuot mo ito sa paa." },
  { id: "bottle", emoji: "🍼", en: "a bottle", fil: "bote", clueEn: "It holds water.", clueFil: "Naglalaman ito ng tubig." },
  { id: "chair", emoji: "🪑", en: "a chair", fil: "upuan", clueEn: "You sit on it.", clueFil: "Inuupuan mo ito." },
  { id: "key", emoji: "🔑", en: "a key", fil: "susi", clueEn: "It opens a lock.", clueFil: "Ito ang nagbubukas ng kandado." },
  { id: "bag", emoji: "🎒", en: "a bag", fil: "bag", clueEn: "You carry your things inside it.", clueFil: "Dinadala mo ang mga gamit mo dito." },
  { id: "phone", emoji: "📱", en: "a phone", fil: "telepono", clueEn: "You use it to call someone.", clueFil: "Ginagamit mo ito para tumawag." },
  { id: "clock", emoji: "⏰", en: "a clock", fil: "orasan", clueEn: "It tells you the time.", clueFil: "Sinasabi nito kung anong oras na." },
  { id: "plate", emoji: "🍽️", en: "a plate", fil: "plato", clueEn: "You put food on it.", clueFil: "Inilalagay mo ang pagkain dito." },
  { id: "toy", emoji: "🧸", en: "a toy", fil: "laruan", clueEn: "Kids play with it.", clueFil: "Nilalaro ito ng mga bata." },
  { id: "plant", emoji: "🪴", en: "a plant", fil: "halaman", clueEn: "It grows and needs water.", clueFil: "Tumutubo ito at kailangan ng tubig." },
  { id: "scissors", emoji: "✂️", en: "scissors", fil: "gunting", clueEn: "It cuts paper.", clueFil: "Ito ang pamutol ng papel." },
  { id: "umbrella", emoji: "☂️", en: "an umbrella", fil: "payong", clueEn: "You use it when it rains.", clueFil: "Ginagamit mo ito kapag umuulan." },
  { id: "comb", emoji: "💇", en: "a comb", fil: "suklay", clueEn: "You use it on your hair.", clueFil: "Ginagamit mo ito sa buhok." },
  { id: "pillow", emoji: "🛏️", en: "a pillow", fil: "unan", clueEn: "You rest your head on it.", clueFil: "Inihihilig mo ang ulo mo dito." },
  { id: "paper", emoji: "📄", en: "a piece of paper", fil: "papel", clueEn: "You can write or draw on it.", clueFil: "Puwede kang sumulat o gumuhit dito." },
  { id: "ball", emoji: "⚽", en: "a ball", fil: "bola", clueEn: "You can bounce or kick it.", clueFil: "Puwede mong itapon o sipain ito." },
  { id: "fork", emoji: "🍴", en: "a fork", fil: "tinidor", clueEn: "You use it to eat.", clueFil: "Ginagamit mo ito sa pagkain." },
  { id: "hat", emoji: "🧢", en: "a hat", fil: "sombrero", clueEn: "You wear it on your head.", clueFil: "Isinusuot mo ito sa ulo." },
  { id: "banknote", emoji: "💵", en: "a peso bill", fil: "perang papel", clueEn: "You use it to buy things.", clueFil: "Ginagamit mo ito sa pamimili." },
  { id: "coin", emoji: "🪙", en: "a coin", fil: "barya", clueEn: "It's small, round, and made of metal.", clueFil: "Maliit, bilog, at gawa sa metal." },
];

/** n different challenges in random order. `rng` is injectable so tests are repeatable. */
export function pickChallenges(n, rng = Math.random, list = CHALLENGES) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(0, Math.min(n, a.length)));
}

/** A small seeded PRNG (mulberry32) so the same string seed always gives the same sequence. */
export function seededRng(seedStr) {
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) h = (Math.imul(31, h) + seedStr.charCodeAt(i)) | 0;
  let s = h >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** The player's local calendar day as "YYYY-MM-DD", so the daily puzzle turns over at local midnight. */
export function dailyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** Everyone who opens the app on the same calendar day gets the same "Bagay ng Araw" item. */
export function dailyChallenge(d = new Date(), list = CHALLENGES) {
  return pickChallenges(1, seededRng(dailyKey(d)), list)[0];
}
/** True when `dateStr` (YYYY-MM-DD) is the calendar day right before `todayStr`. Used to keep or break a streak. */
export function isPrevDay(dateStr, todayStr) {
  if (!dateStr) return false;
  const d = new Date(todayStr + "T00:00:00");
  d.setDate(d.getDate() - 1);
  return dailyKey(d) === dateStr;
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
    round: $("gRound"), stars: $("gStars"), tries: $("gTries"), emoji: $("gEmoji"), name: $("gName"),
    video: $("gameVideo"), shot: $("gameShot"), check: $("gCheck"), skip: $("gSkip"), status: $("gStatus"), next: $("gNext"),
    endText: $("gEndText"), endStars: $("gEndStars"), again: $("gAgain"), restart: $("gRestart"),
    modeRounds: $("gModeRounds"), modeDaily: $("gModeDaily"), customField: $("gCustomField"),
    dailyResult: $("gDailyResult"), dailyStreak: $("gDailyStreak"), dailyShareBtn: $("gDailyShareBtn"),
  };
  const lang = () => (api.getLang() === "fil" ? "fil" : "en");
  const T = (k, v) => tr(lang(), k, v);
  const cam = makeCamera(api, ui.video);
  const DAILY_TRIES = 3;

  let active = false;
  let busy = false;
  let mode = "rounds";   // "rounds" | "daily"
  let game = null;   // { list, index, found, answered } or, for daily: { list:[item], daily:true, triesLeft, revealed }
  let lastDaily = null;  // the stored result shown/shared after today's puzzle is done

  const currentName = () => game && (game.list[game.index].custom ? game.list[game.index].text : game.list[game.index][lang()]);
  const otherName = () => game && (game.list[game.index].custom ? "" : game.list[game.index][lang() === "fil" ? "en" : "fil"]);
  const currentClue = () => game && game.list[game.index][lang() === "fil" ? "clueFil" : "clueEn"];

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
    if (game && !ui.play.hidden) (game.daily ? paintDaily() : paintRound());
    if (!ui.end.hidden) { if (lastDaily) paintDailyResult(lastDaily); else if (game) paintEnd(); }
  }

  function paintRound() {
    const c = game.list[game.index];
    ui.round.hidden = false; ui.stars.hidden = false; ui.tries.hidden = true;
    ui.round.textContent = T("round", { n: game.index + 1, m: game.list.length });
    ui.stars.textContent = starsText(game.found, game.list.length);
    ui.emoji.textContent = c.emoji || "🔎";
    ui.name.textContent = currentName();
  }
  function paintDaily() {
    const c = game.list[0];
    ui.round.hidden = true; ui.stars.hidden = true; ui.tries.hidden = false;
    ui.tries.textContent = T("dailyTries", { n: game.triesLeft });
    ui.emoji.textContent = game.revealed >= 1 ? (c.emoji || "🔎") : "❓";
    ui.name.textContent = game.revealed >= 2 ? currentName() : currentClue();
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

  // ---------- Bagay ng Araw (daily puzzle): one shared item a day, limited tries, a streak, a spoiler-free share ----------
  function setMode(next) {
    mode = next;
    ui.modeRounds.setAttribute("aria-selected", String(mode === "rounds"));
    ui.modeDaily.setAttribute("aria-selected", String(mode === "daily"));
    ui.customField.hidden = mode === "daily";
  }
  function shareText(r) {
    const used = r.won ? r.triesUsed : DAILY_TRIES;
    let boxes = "";
    for (let i = 1; i <= used; i++) boxes += r.won && i === used ? "🟩" : (r.won ? "🟨" : "⬛");
    return T("dailyShareText", { boxes, n: r.won ? r.triesUsed : "X", m: DAILY_TRIES, streak: r.streak });
  }
  function paintDailyResult(r) {
    ui.endText.textContent = r.won ? T("dailyWinText", { n: r.triesUsed }) : T("dailyLoseText", { name: lang() === "fil" ? r.nameFil : r.nameEn });
    ui.endStars.hidden = true;
    ui.dailyResult.hidden = false;
    ui.dailyStreak.textContent = T("dailyStreak", { n: r.streak });
    ui.again.hidden = true;
  }
  function showDailyResult(r) {
    lastDaily = r;
    show("end");
    paintDailyResult(r);
  }
  function dailyFinish(won) {
    const today = dailyKey();
    const prev = api.store.get("pc_daily", {});
    const triesUsed = DAILY_TRIES - game.triesLeft + (won ? 1 : 0);
    const streak = won ? (prev.won && isPrevDay(prev.date, today) ? (prev.streak || 0) + 1 : 1) : 0;
    const c = game.list[0];
    const record = { date: today, won, triesUsed, streak, nameEn: c.en, nameFil: c.fil };
    api.store.set("pc_daily", record);
    if (won) api.vibrate([60, 40, 60]); else api.vibrate(80);
    api.say(won ? T("dailyWinSpeech", { n: triesUsed }) : T("dailyLoseSpeech", { name: currentName() }));
    showDailyResult(record);
  }
  function startDaily() {
    const today = dailyKey();
    const saved = api.store.get("pc_daily", null);
    if (saved && saved.date === today) { showDailyResult(saved); return; }
    const item = dailyChallenge();
    game = { list: [item], index: 0, found: 0, answered: false, daily: true, triesLeft: DAILY_TRIES, revealed: 0 };
    show("play");
    ui.skip.hidden = true; ui.next.hidden = true;
    setBusy(false);
    setStatus("");
    paintDaily();
    api.say(T("dailyClueSpeech", { clue: currentClue() }));
  }
  ui.dailyShareBtn.addEventListener("click", async () => {
    if (!lastDaily) return;
    const text = shareText(lastDaily);
    try { await navigator.clipboard.writeText(text); setStatus(T("dailyCopied"), true); }
    catch { setStatus(text, true); }
  });

  ui.modeRounds.addEventListener("click", () => setMode("rounds"));
  ui.modeDaily.addEventListener("click", () => setMode("daily"));
  ui.startBtn.addEventListener("click", () => (mode === "daily" ? startDaily() : begin(pickChallenges(CONFIG.gameRounds || 5))));
  ui.custom.addEventListener("input", () => { ui.customBtn.disabled = !cleanTarget(ui.custom.value); });
  ui.customBtn.addEventListener("click", () => {
    const text = cleanTarget(ui.custom.value);
    if (text) begin([{ id: "custom", custom: true, text, emoji: "🔎" }]);
  });
  ui.skip.addEventListener("click", () => {
    if (busy || !game || game.daily) return;
    api.vibrate(20);
    api.say(T("skipped"));
    advance();
  });
  ui.next.addEventListener("click", advance);
  function toStart() {
    game = null; lastDaily = null;
    ui.custom.value = ""; ui.customBtn.disabled = true;
    ui.again.hidden = false; ui.dailyResult.hidden = true;
    show("start");
    api.say(T("gameHelp"));
  }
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
        if (game.daily) { game.answered = true; dailyFinish(true); return; }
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
      } else if (game.daily) {
        game.triesLeft--;
        const msg = (d && d.feedback) || (d && d.seen ? T("wrong", { seen: d.seen }) : T("wrongPlain"));
        setStatus(msg);
        api.say(msg);
        if (game.triesLeft <= 0) { dailyFinish(false); return; }
        game.revealed = Math.min(2, game.revealed + 1);
        paintDaily();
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

  setMode("rounds");
  refreshLang();
  return { enter, leave, refreshLang, help };
}
