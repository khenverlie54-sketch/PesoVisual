// Every word the screen shows, in English and Filipino. When the language is FIL the whole app is Filipino, when it is EN the whole app is English.
// HTML marks text with data-i18n="key" (text), data-i18n-aria="key" (aria-label), data-i18n-ph="key" (placeholder) or data-i18n-alt="key".
// {name} placeholders are filled by tr(). The spoken guidance for the money reader lives in logic.js (STRINGS), next to its recorded clips.

export const STR = {
  en: {
    appName: "Tuklasin",
    // start screen
    tagline: "Discover the world with your camera: count money, name objects and play Find it.",
    start: "Start",
    tip1: "Keep bills flat and apart from each other.",
    tip2: "Hold the phone steady until you hear the total.",
    tip3: "Tap anywhere to scan. Tap twice to switch counting mode. Hold to hear all gestures.",
    startNote: "Counting money stays on your phone. Identify, Mystery and Game send one photo to an AI helper, only when you press the button.",
    autoNote: "Starting in {n} seconds. Tap anywhere to start now.",
    // header
    helpAria: "Hear how to use the app", modeAllAria: "Counting all bills at once. Tap to count one bill at a time.",
    modeOneAria: "Counting one bill at a time. Tap to count all bills at once.", langAria: "Voice and app language", settingsAria: "Settings",
    // money
    starting: "Starting…", tapAria: "Scan now. Tap anywhere to scan. Tap twice to switch counting mode. Hold to hear the gestures.",
    cameraView: "Camera view", resultAria: "Result",
    repeat: "Repeat", repeatAria: "Repeat the last message", undo: "Undo", undoAria: "Remove last bill",
    clear: "Clear", clearAria: "Clear the total and start a new count", light: "Light", lightAria: "Turn the light on or off",
    bills: "{n} bill(s)", billsOne: "{n} bill", billsMany: "{n} bills", cutOff: "+{n} cut off",
    // navigation
    navAria: "Main navigation", navMoney: "Money", navLearn: "Learn", navGame: "Game",
    // learn
    learnAria: "Learn about objects", learnTabsAria: "Learn sections",
    tabCamera: "Camera", tabMystery: "Mystery", tabHistory: "History",
    identify: "Identify", identifying: "Looking closely…",
    mysteryIntro: "Found something you don't know? Add a photo and we will help work out what it is.",
    choosePhoto: "Choose photo", takePhoto: "Take photo", photoAlt: "The photo you added",
    noteLabel: "What else do you know? (optional)", notePlaceholder: "Where did you find it? How big is it?",
    findOut: "Find out what it is", photoReady: "Photo ready. Press the button to find out.",
    histEmpty: "Nothing here yet. Objects you identify are saved here.", histClear: "Clear history",
    histClearAsk: "Delete all saved objects?", done: "Done",
    shape: "Shape", color: "Color", madeOf: "Made of", usedFor: "Used for", funFact: "Did you know?",
    askAdult: "Ask a grown-up", listen: "Listen", stop: "Stop",
    sureHigh: "Very sure", sureMid: "Pretty sure", sureLow: "Not sure",
    notFound: "I can't see a clear object. Move closer and keep it in the middle.",
    investigate: "Not sure? Look closer", maybe: "It might be", clues: "Clues",
    adultCheck: "A grown-up can check", wiki: "From Wikipedia", wikiEnglish: "From Wikipedia (English)", readMore: "Read more",
    searchPics: "Search pictures", searchWeb: "Search the web", withAdult: "Search with a grown-up",
    alsoCalled: "Also called", badgeCamera: "Camera", badgeMystery: "Mystery", badgeGame: "Game",
    cameraWait: "Starting the camera…", cameraFail: "The camera could not start. You can still use Mystery to add a photo.",
    learnHelp: "Point the camera at an object and press Identify. I will tell you what it is, its shape, its color, what it is made of, and what it is used for.",
    // game
    gameAria: "Find it game", gameTitle: "Find it!",
    gameIntro: "I will name something to find. Look around, point the camera at it, and press Check.",
    gameStart: "Start game", gameCustomLabel: "Or type something you want to find", gameCustomPh: "for example: a blue cup", gameCustomGo: "Find this",
    round: "Round {n} of {m}", findLabel: "Find", check: "Check", skip: "Skip", next: "Next", checking: "Checking…",
    findSpeech: "Find {name}. Point the camera at it and press Check.",
    correct: "You found it! Great job!", wrong: "Not quite. I see {seen}. Try again!", wrongPlain: "Not quite. Try again!",
    skipped: "That's okay. Let's try the next one.", cannotFind: "I could not tell. Move closer and try again.",
    gameDone: "All done! You found {s} of {m}.", gameDoneSpeech: "All done! You found {s} out of {m}. Well done!",
    playAgain: "Play again", starsLabel: "Stars", gameHelp: "I will name something to find. Point the camera at it and press Check.",
    gameCustomRound: "your choice",
    // consent
    consentTitle: "Send a photo to the AI helper?",
    consentBody: "To answer, Identify, Mystery and Game send the photo to an AI service (Groq) through our server. We do not keep the photo. Please do not take pictures of people. A grown-up should agree before children use this.",
    consentYes: "I agree", consentNo: "Not now",
    consentDeclined: "No photo was sent. You can try again any time.",
    // settings
    settingsTitle: "Settings", voiceLang: "Language", langFil: "Filipino", langEn: "English",
    whoSpeaks: "Who speaks", appVoice: "App voice", readerVoice: "My screen reader (TalkBack or VoiceOver)",
    aiVoice: "Voice for AI answers", aiNatural: "Natural voice (needs internet)", aiPhone: "Phone voice",
    testVoice: "Test voice", testSpeech: "This is how I will read answers to you.",
    voiceInfo: "Phone voices found: {n}. Filipino: {fil}. English: {en}.", voiceNone: "none installed",
    voiceTip: "No Filipino voice is installed on this phone. Install one in your phone's Text-to-speech settings.",
    naturalReady: "Natural voice is available.", naturalOff: "Natural voice is not set up on the server, so the phone voice is used.",
    appearance: "Appearance", themeAuto: "Match my device", themeLight: "Light", themeDark: "Dark",
    autoAnnounce: "Announce automatically when bills are steady", autoStartLabel: "Start automatically after a few seconds", showBoxes: "Show boxes on the camera view",
    gesturesNote: "Touch gestures (anywhere on the camera view): tap = scan, double tap = switch counting mode, hold = hear the gestures, swipe right = repeat, swipe left = undo last bill, swipe up = clear the total, swipe down = light.",
    exportLog: "Export log (CSV)", clearLog: "Clear log", logInfo: "{n} announcement(s) logged on this device.",
    version: "Tuklasin {v}", privacyNote: "Photos are sent only when you press Identify, Find out or Check. Counting money never leaves your phone.",
    // runtime
    modelMismatch: "The model has {nc} classes but model/labels.json lists {nl}. Use the labels.json that came with this model, then reload.",
    detectError: "Detection error", scanError: "Scan error", labelsFail: "Could not load model/labels.json",
    noSpeechBanner: "This browser cannot speak and runs slowly. Open this page in Chrome (menu, then Open in browser).",
    // errors from the helper server (the server sends a code, the app shows these)
    err_no_key: "The AI helper is not set up yet. Ask the app owner to add the API key.",
    err_bad_key: "The AI helper's key was rejected. Ask the app owner to check it.",
    err_rate_groq: "The AI helper is busy right now. Wait a little and try again.",
    err_rate: "Slow down a little. Please wait a minute and try again.",
    err_timeout: "That took too long. Please try again.",
    err_network: "Can't reach the AI helper. Check your internet and try again.",
    err_bad_photo: "That photo could not be read. Try another one.",
    err_big_photo: "That photo is too big. Try a smaller one.",
    err_unreadable: "The helper gave an answer I could not read. Please try again.",
    err_upstream: "The helper could not look at that photo. Try another one.",
    err_no_tts: "The natural voice is not available.",
    err_generic: "Something went wrong. Please try again.",
  },
  fil: {
    appName: "Tuklasin",
    tagline: "Tuklasin ang mundo gamit ang camera: magbilang ng pera, kumilala ng mga bagay at maglaro ng Hanapin.",
    start: "Simulan",
    tip1: "Ilatag nang patag at magkahiwalay ang mga pera.",
    tip2: "Hawakan nang matatag ang telepono hanggang marinig ang kabuuan.",
    tip3: "Pindutin ang kahit saan para mag-scan. Pindutin nang dalawang beses para magpalit ng paraan ng bilang. Pindutin nang matagal para marinig ang mga galaw.",
    startNote: "Nananatili sa telepono mo ang pagbibilang ng pera. Ang Kilalanin, Misteryo at Laro ay nagpapadala ng isang litrato sa AI helper, kapag pinindot mo lang ang button.",
    autoNote: "Magsisimula sa loob ng {n} segundo. Pindutin ang kahit saan para magsimula na.",
    helpAria: "Pakinggan kung paano gamitin ang app", modeAllAria: "Sabay-sabay ang bilang ng pera. Pindutin para isa-isa.",
    modeOneAria: "Isa-isa ang bilang ng pera. Pindutin para sabay-sabay.", langAria: "Wika ng boses at ng app", settingsAria: "Mga setting",
    starting: "Nagsisimula…", tapAria: "Mag-scan ngayon. Pindutin ang kahit saan para mag-scan. Pindutin nang dalawang beses para magpalit ng paraan ng bilang. Pindutin nang matagal para marinig ang mga galaw.",
    cameraView: "Tanaw ng camera", resultAria: "Resulta",
    repeat: "Ulitin", repeatAria: "Ulitin ang huling mensahe", undo: "Bawiin", undoAria: "Alisin ang huling pera",
    clear: "Burahin", clearAria: "Burahin ang kabuuan at magsimula ng bagong bilang", light: "Ilaw", lightAria: "Buksan o patayin ang ilaw",
    bills: "{n} pera", billsOne: "{n} pera", billsMany: "{n} pera", cutOff: "+{n} putol",
    navAria: "Pangunahing nabigasyon", navMoney: "Pera", navLearn: "Matuto", navGame: "Laro",
    learnAria: "Matuto tungkol sa mga bagay", learnTabsAria: "Mga bahagi ng Matuto",
    tabCamera: "Kamera", tabMystery: "Misteryo", tabHistory: "Kasaysayan",
    identify: "Kilalanin", identifying: "Tinitingnan nang mabuti…",
    mysteryIntro: "May nakita kang hindi mo kilala? Magdagdag ng litrato at tutulungan ka naming alamin kung ano ito.",
    choosePhoto: "Pumili ng litrato", takePhoto: "Kumuha ng litrato", photoAlt: "Ang litratong idinagdag mo",
    noteLabel: "Ano pa ang alam mo? (opsyonal)", notePlaceholder: "Saan mo ito nakita? Gaano ito kalaki?",
    findOut: "Alamin kung ano ito", photoReady: "Handa na ang litrato. Pindutin ang button.",
    histEmpty: "Wala pa rito. Dito mase-save ang mga bagay na makikilala mo.", histClear: "Burahin ang kasaysayan",
    histClearAsk: "Burahin ang lahat ng naka-save?", done: "Tapos na",
    shape: "Hugis", color: "Kulay", madeOf: "Gawa sa", usedFor: "Gamit", funFact: "Alam mo ba?",
    askAdult: "Magtanong sa nakatatanda", listen: "Pakinggan", stop: "Itigil",
    sureHigh: "Sigurado", sureMid: "Medyo sigurado", sureLow: "Hindi sigurado",
    notFound: "Wala akong makitang malinaw na bagay. Lumapit ka at ilagay ito sa gitna.",
    investigate: "Hindi sigurado? Tingnan nang mabuti", maybe: "Maaaring ito ay", clues: "Mga pahiwatig",
    adultCheck: "Maaaring tingnan ng nakatatanda", wiki: "Mula sa Wikipedia", wikiEnglish: "Mula sa Wikipedia (Ingles)", readMore: "Magbasa pa",
    searchPics: "Maghanap ng larawan", searchWeb: "Maghanap sa web", withAdult: "Maghanap kasama ang nakatatanda",
    alsoCalled: "Tinatawag ding", badgeCamera: "Kamera", badgeMystery: "Misteryo", badgeGame: "Laro",
    cameraWait: "Binubuksan ang kamera…", cameraFail: "Hindi mabuksan ang kamera. Puwede mo pa ring gamitin ang Misteryo para magdagdag ng litrato.",
    learnHelp: "Itutok ang kamera sa isang bagay at pindutin ang Kilalanin. Sasabihin ko kung ano ito, ang hugis, kulay, at gawa nito, at kung para saan ito.",
    gameAria: "Larong Hanapin", gameTitle: "Hanapin!",
    gameIntro: "Magbibigay ako ng bagay na hahanapin. Maghanap sa paligid, itutok ang kamera rito, at pindutin ang Suriin.",
    gameStart: "Simulan ang laro", gameCustomLabel: "O mag-type ng gusto mong hanapin", gameCustomPh: "halimbawa: asul na tasa", gameCustomGo: "Hanapin ito",
    round: "Ikot {n} sa {m}", findLabel: "Hanapin", check: "Suriin", skip: "Laktawan", next: "Susunod", checking: "Sinusuri…",
    findSpeech: "Hanapin ang {name}. Itutok ang kamera rito at pindutin ang Suriin.",
    correct: "Nahanap mo! Magaling!", wrong: "Hindi pa. Ang nakikita ko ay {seen}. Subukan ulit!", wrongPlain: "Hindi pa. Subukan ulit!",
    skipped: "Okay lang. Subukan natin ang susunod.", cannotFind: "Hindi ko matiyak. Lumapit at subukan ulit.",
    gameDone: "Tapos na! Nahanap mo ang {s} sa {m}.", gameDoneSpeech: "Tapos na! Nahanap mo ang {s} sa {m}. Magaling!",
    playAgain: "Maglaro ulit", starsLabel: "Mga bituin", gameHelp: "Magbibigay ako ng bagay na hahanapin. Itutok ang kamera rito at pindutin ang Suriin.",
    gameCustomRound: "pinili mo",
    consentTitle: "Magpapadala ng litrato sa AI helper?",
    consentBody: "Para makasagot, ipinapadala ng Kilalanin, Misteryo at Laro ang litrato sa isang AI service (Groq) sa pamamagitan ng aming server. Hindi namin iniingatan ang litrato. Huwag kumuha ng litrato ng mga tao. Dapat pumayag muna ang nakatatanda bago gamitin ito ng mga bata.",
    consentYes: "Sumasang-ayon ako", consentNo: "Huwag muna",
    consentDeclined: "Walang litratong naipadala. Puwede mong subukan ulit anumang oras.",
    settingsTitle: "Mga setting", voiceLang: "Wika", langFil: "Filipino", langEn: "Ingles",
    whoSpeaks: "Sino ang magsasalita", appVoice: "Boses ng app", readerVoice: "Ang screen reader ko (TalkBack o VoiceOver)",
    aiVoice: "Boses para sa mga sagot ng AI", aiNatural: "Natural na boses (kailangan ng internet)", aiPhone: "Boses ng telepono",
    testVoice: "Subukan ang boses", testSpeech: "Ganito ko babasahin ang mga sagot sa iyo.",
    voiceInfo: "Mga boses sa telepono: {n}. Filipino: {fil}. Ingles: {en}.", voiceNone: "walang naka-install",
    voiceTip: "Walang Filipino na boses sa teleponong ito. Mag-install ng isa sa Text-to-speech settings ng telepono mo.",
    naturalReady: "May natural na boses.", naturalOff: "Hindi pa naka-set up ang natural na boses sa server, kaya boses ng telepono ang gagamitin.",
    appearance: "Itsura", themeAuto: "Sundin ang device ko", themeLight: "Maliwanag", themeDark: "Madilim",
    autoAnnounce: "Awtomatikong magsabi kapag steady na ang pera", autoStartLabel: "Awtomatikong magsimula pagkalipas ng ilang segundo", showBoxes: "Ipakita ang mga kahon sa camera",
    gesturesNote: "Mga galaw sa pagpindot (kahit saan sa camera): isang pindot = mag-scan, dalawang pindot = magpalit ng paraan ng bilang, matagal na pindot = pakinggan ang mga galaw, swipe pakanan = ulitin, swipe pakaliwa = bawiin ang huling pera, swipe pataas = burahin ang kabuuan, swipe pababa = ilaw.",
    exportLog: "I-export ang log (CSV)", clearLog: "Burahin ang log", logInfo: "{n} anunsyo ang naka-log sa device na ito.",
    version: "Tuklasin {v}", privacyNote: "Ipinapadala lang ang litrato kapag pinindot mo ang Kilalanin, Alamin o Suriin. Hindi lumalabas sa telepono mo ang pagbibilang ng pera.",
    modelMismatch: "May {nc} na klase ang model pero {nl} ang nasa model/labels.json. Gamitin ang labels.json na kasama ng model na ito, tapos i-reload.",
    detectError: "May error sa pagtuklas", scanError: "May error sa pag-scan", labelsFail: "Hindi ma-load ang model/labels.json",
    noSpeechBanner: "Hindi makapagsalita ang browser na ito at mabagal ito. Buksan ang pahinang ito sa Chrome (menu, tapos Open in browser).",
    err_no_key: "Hindi pa naka-set up ang AI helper. Hilingin sa may-ari ng app na ilagay ang API key.",
    err_bad_key: "Tinanggihan ang key ng AI helper. Hilingin sa may-ari ng app na suriin ito.",
    err_rate_groq: "Abala ang AI helper ngayon. Maghintay sandali at subukan ulit.",
    err_rate: "Dahan-dahan lang. Maghintay ng isang minuto at subukan ulit.",
    err_timeout: "Natagalan ito. Subukan ulit.",
    err_network: "Hindi maabot ang AI helper. Tingnan ang internet at subukan ulit.",
    err_bad_photo: "Hindi mabasa ang litratong iyon. Subukan ang iba.",
    err_big_photo: "Masyadong malaki ang litratong iyon. Subukan ang mas maliit.",
    err_unreadable: "May sagot ang helper na hindi ko mabasa. Subukan ulit.",
    err_upstream: "Hindi matingnan ng helper ang litratong iyon. Subukan ang iba.",
    err_no_tts: "Walang natural na boses.",
    err_generic: "May nangyaring mali. Subukan ulit.",
  },
};

/** Look up a word. Falls back to English, then to the key, so a missing translation never shows as "undefined". */
export function tr(lang, key, vars) {
  const dict = STR[lang] || STR.en;
  let s = dict[key] ?? STR.en[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** The message for an error code sent by the helper server ("rate", "timeout", ...). */
export function errorText(lang, code) {
  const key = "err_" + String(code || "generic");
  return STR.en[key] ? tr(lang, key) : tr(lang, "err_generic");
}

/** Write the chosen language into every marked element under root. */
export function applyI18n(root, lang) {
  const set = (attr, fn) => root.querySelectorAll(`[${attr}]`).forEach((n) => fn(n, tr(lang, n.getAttribute(attr))));
  set("data-i18n", (n, s) => { n.textContent = s; });
  set("data-i18n-aria", (n, s) => n.setAttribute("aria-label", s));
  set("data-i18n-ph", (n, s) => n.setAttribute("placeholder", s));
  set("data-i18n-alt", (n, s) => n.setAttribute("alt", s));
}
