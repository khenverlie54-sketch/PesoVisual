// Tuklasin words, English and Filipino, in one place.
// Everything the person can see or hear that is not a recorded clip lives here (the spoken money messages are in logic.js).
// Add a key to BOTH languages: tests/test.mjs fails if one language is missing a word the other has.
//
// In index.html:
//   data-i18n="key"         sets the text          data-i18n-html="key"   sets text with <strong> (our own words only)
//   data-i18n-aria="key"    sets aria-label        data-i18n-ph="key"     sets the placeholder
//   data-i18n-alt="key"     sets alt text          data-i18n-title="key"  sets the tooltip

export const LANGS = ["fil", "en"];

export const TEXT = {
  en: {
    // page
    metaDesc: "Point your camera to hear the total of your peso bills and to learn what everyday objects are. Made for visually impaired Filipinos.",
    // start screen
    startLead: "Lay your bills flat, point the camera, and hear the total.",
    startBtn: "Start",
    startTip1: "Keep bills flat and apart from each other.",
    startTip2: "Hold the phone steady until you hear the total.",
    startTip3: "Tap <strong>anywhere</strong> to scan. Tap <strong>twice</strong> to switch counting mode. <strong>Hold</strong> to hear all gestures.",
    startNote: "Money counting works offline and your bill pictures never leave the phone. A photo of an object is sent to our helper only when you press Identify.",
    autoNote: "Starting in {n} seconds. Tap anywhere to start now.",
    // top bar
    helpAria: "Hear how to use the app",
    modeAllAria: "Counting all bills at once. Tap to count one bill at a time.",
    modeOneAria: "Counting one bill at a time. Tap to count all bills at once.",
    langAria: "Language: English. Tap to switch to Filipino.",
    settingsAria: "Settings",
    // money screen
    tapZoneAria: "Scan now. Tap anywhere to scan. Tap twice to switch counting mode. Hold to hear the gestures.",
    cameraView: "Camera view",
    resultLabel: "Result",
    repeat: "Repeat", repeatAria: "Repeat the last message",
    undo: "Undo", undoAria: "Remove last bill",
    clear: "Clear", clearAria: "Clear the total and start a new count",
    light: "Light", lightAria: "Turn the phone light on or off",
    billCount: "{n} bill", billCountPlural: "{n} bills", cutCount: "+{n} cut off",
    // navigation
    navMoney: "Money", navLearn: "Objects", navAria: "Main navigation",
    // settings
    settingsTitle: "Settings",
    setLanguage: "Language",
    setLanguageHint: "Everything on the screen and in the voice uses this language.",
    langFil: "Filipino", langEn: "English",
    setVoice: "Who speaks", voiceApp: "App voice", voiceReader: "My screen reader (TalkBack or VoiceOver)",
    setTheme: "Appearance", themeAuto: "Match my device", themeLight: "Light", themeDark: "Dark",
    setAuto: "Announce automatically when bills are steady",
    setAutoStart: "Start automatically after a few seconds",
    setBoxes: "Show boxes on the camera view",
    setAutoSpeak: "Read object results aloud",
    setSpeed: "Speaking speed", speedSlow: "Slow", speedNormal: "Normal", speedFast: "Fast",
    gestureNote: "<strong>Touch gestures</strong> (anywhere on the camera view): tap = scan, double tap = switch counting mode, hold = hear the gestures, swipe right = repeat, swipe left = undo last bill, swipe up = clear the total, swipe down = light.",
    exportLog: "Export log (CSV)", clearLog: "Clear log",
    logInfo: "{n} announcement(s) logged on this device.",
    offlineReady: "Money counting is ready offline: the app and model are saved on this device.",
    offlineSaving: "Offline files are still saving. Keep this page open once while online.",
    versionLabel: "Tuklasin {v}",
    done: "Done",
    // banners and money messages not spoken from clips
    noSpeechBanner: "This browser cannot speak and runs slowly. Open this page in Chrome (menu, then Open in browser).",
    labelsMissing: "Could not load model/labels.json.",
    modelMismatch: "The model has {nc} classes but model/labels.json lists {n}. Use the labels.json that came with this model, then clear site data and reload.",
    detectError: "Detection error: {m}",
    scanError: "Scan error: {m}",
    // objects: tabs and actions
    learnAria: "Identify objects", learnTabs: "Object sections",
    tabCamera: "Camera", tabMystery: "Mystery", tabHistory: "History",
    identify: "Identify", identifying: "Looking closely…",
    mysteryIntro: "Found something you don't know? Add a photo and we will help work out what it is.",
    choosePhoto: "Choose photo", takePhoto: "Take photo",
    noteLabel: "What else do you know? (optional)", notePlaceholder: "Where did you find it? How big is it?",
    findOut: "Find out what it is", photoReady: "Photo ready. Press the button to find out.",
    photoAlt: "The photo you added",
    histEmpty: "Nothing here yet. Objects you identify are saved here.", histClear: "Clear history",
    histClearAsk: "Delete all saved objects?", savedIn: "saved in {l}",
    shape: "Shape", color: "Color", madeOf: "Made of", usedFor: "Used for", funFact: "Did you know?",
    askAdult: "Ask a grown-up", listen: "Listen", stop: "Stop", stopAria: "Stop speaking",
    sureHigh: "Very sure", sureMid: "Pretty sure", sureLow: "Not sure",
    notFound: "I can't see a clear object. Move closer and keep it in the middle.",
    investigate: "Not sure? Look closer", maybe: "It might be", clues: "Clues",
    adultCheck: "A grown-up can check", wiki: "From Wikipedia", wikiEn: "From Wikipedia (in English)", readMore: "Read more",
    searchPics: "Search pictures", searchWeb: "Search the web", withAdult: "Search with a grown-up",
    alsoCalled: "Also called", badgeCamera: "Camera", badgeMystery: "Mystery",
    cameraWait: "Starting the camera…", cameraFail: "The camera could not start. You can still use Mystery to add a photo.",
    help: "Point the camera at an object and press Identify. I will tell you what it is, its shape, its color, what it is made of, and what it is used for.",
    noVoice: "This phone has no English voice installed, so the default voice will read aloud.",
    // objects: problems (also spoken)
    offline: "You are offline. Identifying objects needs the internet. Money counting still works.",
    serverDown: "Can't reach the helper server. Check the internet connection and try again.",
    noKey: "The helper server has no AI key yet. Add one to the .env file and restart.",
    tooLong: "That took too long. Please try again.",
    photoFail: "That photo could not be read.",
    err_bad_image: "Please use a photo (JPEG, PNG or WebP).",
    err_bad_photo: "That photo could not be read.",
    err_not_photo: "That file is not a real photo.",
    err_too_big: "That photo is too big. Try a smaller one.",
    err_no_key: "The helper server has no AI key yet. Add one to the .env file and restart.",
    err_busy: "The AI helper is busy right now. Please try again in {s} seconds.",
    err_slow_down: "Slow down a little. Please wait a minute and try again.",
    err_timeout: "That took too long. Please try again.",
    err_unreachable: "The AI helper could not be reached. Please try again in a moment.",
    err_unreadable: "I could not understand the answer. Please try again.",
    err_empty: "The helper gave an empty answer. Please try again.",
    err_rejected: "The server's AI key was rejected. Check the keys in the .env file.",
    err_no_look: "The helper could not look at that photo. Try another one.",
  },

  fil: {
    metaDesc: "Itutok ang camera para marinig ang kabuuan ng iyong pera at malaman kung ano ang mga bagay sa paligid. Para sa mga Pilipinong may kapansanan sa paningin.",
    startLead: "Ilatag nang patag ang pera, itutok ang camera, at pakinggan ang kabuuan.",
    startBtn: "Simulan",
    startTip1: "Panatilihing patag at magkakahiwalay ang mga pera.",
    startTip2: "Ihawak nang matatag ang telepono hanggang marinig ang kabuuan.",
    startTip3: "Pindutin ang <strong>kahit saan</strong> para mag-scan. <strong>Dalawang pindot</strong> para magpalit ng paraan ng pagbilang. <strong>Pindutin nang matagal</strong> para marinig ang lahat ng galaw.",
    startNote: "Gumagana nang walang internet ang pagbilang ng pera, at hindi umaalis sa telepono ang mga larawan ng pera. Ipinapadala lang sa aming katulong ang larawan ng bagay kapag pinindot mo ang Kilalanin.",
    autoNote: "Magsisimula sa loob ng {n} segundo. Pindutin ang kahit saan para magsimula na.",
    helpAria: "Pakinggan kung paano gamitin ang app",
    modeAllAria: "Sabay-sabay na binibilang ang lahat ng pera. Pindutin para isa-isahin.",
    modeOneAria: "Isa-isang binibilang ang pera. Pindutin para sabay-sabay na bilangin.",
    langAria: "Wika: Filipino. Pindutin para lumipat sa English.",
    settingsAria: "Mga setting",
    tapZoneAria: "Mag-scan ngayon. Pindutin ang kahit saan para mag-scan. Dalawang pindot para magpalit ng paraan ng pagbilang. Pindutin nang matagal para marinig ang mga galaw.",
    cameraView: "Tanaw ng camera",
    resultLabel: "Resulta",
    repeat: "Ulitin", repeatAria: "Ulitin ang huling mensahe",
    undo: "Bawiin", undoAria: "Alisin ang huling pera",
    clear: "Burahin", clearAria: "Burahin ang kabuuan at magsimula ng bagong bilang",
    light: "Ilaw", lightAria: "Buksan o patayin ang ilaw ng telepono",
    billCount: "{n} bill", billCountPlural: "{n} bill", cutCount: "+{n} putol",
    navMoney: "Pera", navLearn: "Mga Bagay", navAria: "Pangunahing nabigasyon",
    settingsTitle: "Mga Setting",
    setLanguage: "Wika",
    setLanguageHint: "Lahat ng nasa screen at sa boses ay gagamit ng wikang ito.",
    langFil: "Filipino", langEn: "English",
    setVoice: "Sino ang magsasalita", voiceApp: "Boses ng app", voiceReader: "Aking screen reader (TalkBack o VoiceOver)",
    setTheme: "Itsura", themeAuto: "Sundin ang aking device", themeLight: "Maliwanag", themeDark: "Madilim",
    setAuto: "Mag-anunsyo nang kusa kapag steady ang mga pera",
    setAutoStart: "Magsimula nang kusa pagkatapos ng ilang segundo",
    setBoxes: "Ipakita ang mga kahon sa camera",
    setAutoSpeak: "Basahin nang malakas ang resulta ng mga bagay",
    setSpeed: "Bilis ng pagsasalita", speedSlow: "Mabagal", speedNormal: "Katamtaman", speedFast: "Mabilis",
    gestureNote: "<strong>Mga galaw sa touch</strong> (kahit saan sa camera): pindot = mag-scan, dalawang pindot = magpalit ng paraan ng pagbilang, pindot nang matagal = pakinggan ang mga galaw, swipe pakanan = ulitin, swipe pakaliwa = bawiin ang huling pera, swipe pataas = burahin ang kabuuan, swipe pababa = ilaw.",
    exportLog: "I-export ang log (CSV)", clearLog: "Burahin ang log",
    logInfo: "{n} anunsyo ang nakatala sa device na ito.",
    offlineReady: "Handa na ang pagbilang ng pera kahit walang internet: naka-save sa device na ito ang app at ang model.",
    offlineSaving: "Sine-save pa ang mga offline na file. Iwanang bukas ang pahinang ito nang minsan habang may internet.",
    versionLabel: "Tuklasin {v}",
    done: "Tapos na",
    noSpeechBanner: "Hindi makapagsalita ang browser na ito at mabagal ito. Buksan ang pahinang ito sa Chrome (menu, saka Buksan sa browser).",
    labelsMissing: "Hindi ma-load ang model/labels.json.",
    modelMismatch: "May {nc} na klase ang model pero {n} ang nasa model/labels.json. Gamitin ang labels.json na kasama ng model na ito, saka burahin ang site data at i-reload.",
    detectError: "Error sa pagtuklas: {m}",
    scanError: "Error sa pag-scan: {m}",
    learnAria: "Kilalanin ang mga bagay", learnTabs: "Mga bahagi ng Mga Bagay",
    tabCamera: "Kamera", tabMystery: "Misteryo", tabHistory: "Kasaysayan",
    identify: "Kilalanin", identifying: "Tinitingnan nang mabuti…",
    mysteryIntro: "May nakita kang hindi mo kilala? Magdagdag ng litrato at tutulungan ka naming alamin kung ano ito.",
    choosePhoto: "Pumili ng litrato", takePhoto: "Kumuha ng litrato",
    noteLabel: "Ano pa ang alam mo? (opsyonal)", notePlaceholder: "Saan mo ito nakita? Gaano ito kalaki?",
    findOut: "Alamin kung ano ito", photoReady: "Handa na ang litrato. Pindutin ang button.",
    photoAlt: "Ang litratong idinagdag mo",
    histEmpty: "Wala pa rito. Dito mase-save ang mga bagay na makikilala mo.", histClear: "Burahin ang kasaysayan",
    histClearAsk: "Burahin ang lahat ng naka-save?", savedIn: "naka-save sa {l}",
    shape: "Hugis", color: "Kulay", madeOf: "Gawa sa", usedFor: "Gamit", funFact: "Alam mo ba?",
    askAdult: "Magtanong sa nakatatanda", listen: "Pakinggan", stop: "Itigil", stopAria: "Itigil ang pagsasalita",
    sureHigh: "Sigurado", sureMid: "Medyo sigurado", sureLow: "Hindi sigurado",
    notFound: "Wala akong makitang malinaw na bagay. Lumapit ka at ilagay ito sa gitna.",
    investigate: "Hindi sigurado? Tingnan nang mabuti", maybe: "Maaaring ito ay", clues: "Mga pahiwatig",
    adultCheck: "Maaaring tingnan ng nakatatanda", wiki: "Mula sa Wikipedia", wikiEn: "Mula sa Wikipedia (sa English)", readMore: "Magbasa pa",
    searchPics: "Maghanap ng larawan", searchWeb: "Maghanap sa web", withAdult: "Maghanap kasama ang nakatatanda",
    alsoCalled: "Tinatawag ding", badgeCamera: "Kamera", badgeMystery: "Misteryo",
    cameraWait: "Binubuksan ang kamera…", cameraFail: "Hindi mabuksan ang kamera. Puwede mo pa ring gamitin ang Misteryo para magdagdag ng litrato.",
    help: "Itutok ang kamera sa isang bagay at pindutin ang Kilalanin. Sasabihin ko kung ano ito, ang hugis, kulay, at gawa nito, at kung para saan ito.",
    noVoice: "Walang Filipinong boses sa teleponong ito, kaya ang default na boses ang magbabasa.",
    offline: "Wala kang internet. Kailangan ng internet para makilala ang mga bagay. Gumagana pa rin ang pagbilang ng pera.",
    serverDown: "Hindi maabot ang helper server. Tingnan ang koneksyon sa internet at subukan ulit.",
    noKey: "Wala pang AI key ang helper server. Ilagay ito sa .env file at i-restart.",
    tooLong: "Natagalan ito. Subukan ulit.",
    photoFail: "Hindi mabasa ang litratong iyon.",
    err_bad_image: "Gumamit ng litrato (JPEG, PNG o WebP).",
    err_bad_photo: "Hindi mabasa ang litratong iyon.",
    err_not_photo: "Hindi totoong litrato ang file na iyon.",
    err_too_big: "Masyadong malaki ang litrato. Subukan ang mas maliit.",
    err_no_key: "Wala pang AI key ang helper server. Ilagay ito sa .env file at i-restart.",
    err_busy: "Abala ang AI helper ngayon. Subukan ulit pagkalipas ng {s} segundo.",
    err_slow_down: "Dahan-dahan lang. Maghintay ng isang minuto at subukan ulit.",
    err_timeout: "Natagalan ito. Subukan ulit.",
    err_unreachable: "Hindi maabot ang AI helper. Subukan ulit mamaya.",
    err_unreadable: "Hindi ko naintindihan ang sagot. Subukan ulit.",
    err_empty: "Walang laman ang sagot ng helper. Subukan ulit.",
    err_rejected: "Tinanggihan ang AI key ng server. Tingnan ang mga key sa .env file.",
    err_no_look: "Hindi natingnan ng helper ang litratong iyon. Sumubok ng iba.",
  },
};

/** The word for key in lang, with {name} placeholders filled in. Falls back to English, then to the key itself. */
export function t(lang, key, vars) {
  const dict = TEXT[lang] || TEXT.en;
  let s = dict[key] ?? TEXT.en[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Message for an error the helper server reported (it sends a short code). Unknown codes use the general message. */
export function errorText(lang, code, retryAfter) {
  const key = `err_${code}`;
  if (!(key in TEXT.en)) return t(lang, "serverDown");
  return t(lang, key, { s: Math.max(5, Math.min(120, Math.round(retryAfter || 20))) });
}

const ATTRS = [
  ["data-i18n", (n, v) => { n.textContent = v; }],
  ["data-i18n-html", (n, v) => { n.innerHTML = v; }],   // only ever our own strings from TEXT above
  ["data-i18n-aria", (n, v) => n.setAttribute("aria-label", v)],
  ["data-i18n-ph", (n, v) => n.setAttribute("placeholder", v)],
  ["data-i18n-alt", (n, v) => n.setAttribute("alt", v)],
  ["data-i18n-title", (n, v) => n.setAttribute("title", v)],
];

/** Put every word on the page into lang. Safe to call again whenever the language changes. */
export function applyLanguage(lang, root = document) {
  for (const [attr, set] of ATTRS) {
    root.querySelectorAll(`[${attr}]`).forEach((n) => set(n, t(lang, n.getAttribute(attr))));
  }
  if (root === document) {
    document.documentElement.lang = lang === "fil" ? "fil" : "en";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = t(lang, "metaDesc");
  }
}
