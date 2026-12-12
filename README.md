# Tuklasin

Installable web app (needs internet) that detects **multiple Philippine banknotes** in one camera view, speaks each denomination and the **total amount** (English or Filipino), and gives **spoken framing guidance** ("move the phone farther away", "spread the bills apart"). Built for the thesis *Multiple Banknote Detection and Total Amount Recognition for Visually Impaired Filipinos*.

Money mode runs entirely in the browser: no server-side processing, no images uploaded or stored. (Learn mode sends the photo you choose to the helper server; see below.)

## Try it right now (no model needed)

```bash
cd pesocount
python3 -m http.server 8080
```

Open `http://localhost:8080/?demo=1` in Chrome, tap **Start**. Demo mode simulates detections so you can see the whole flow: automatic announcement, framing guidance, the Scan button, Repeat, Filipino mode, settings and the CSV log. Without a trained model the app falls back to demo mode automatically and shows a yellow banner.

`localhost` counts as a secure context, so the camera works. On a real phone you need HTTPS (see Hosting).

## Learn mode (object explorer)

A second tab, **Learn**, lets children point the camera at everyday objects and hear what they are, their shape, color, material and use, or add a photo of an unknown object to work out what it is. It needs the small helper server in `server/` (it keeps the Groq API key private). See [LEARN.md](LEARN.md).

Note: Tuklasin no longer works offline. Money mode runs entirely on the phone but the page itself is loaded from the internet; Learn and Game also need the helper server.

## Add your trained model

1. Train a YOLOv8n / YOLO11n detector, one class per denomination. See `training/README.md`.
2. Export to ONNX and copy it to `model/banknotes.onnx`.
3. Make the class order in `model/labels.json` match your training `data.yaml`.
4. If you trained with a different image size, change `inputSize` in `config.js`.
5. Redeploy. Browsers re-check the model file by itself (no cache version to bump).

## Hosting (HTTPS required for the camera on phones)

Any static host works: GitHub Pages, Netlify, Cloudflare Pages, Vercel. Upload the whole `pesocount` folder as is. There is no build step.

Then, on the phone: open the link in Chrome. Use Chrome's menu, **Add to Home screen**, to install it.

## Files

| File | Purpose |
|---|---|
| `index.html`, `styles.css` | Interface: one big Scan button, large text, high contrast |
| `app.js` | Camera, detection loop, speech, settings, evaluation log |
| `detect.js` | YOLO preprocessing, output decoding, non-max suppression (ONNX Runtime Web) |
| `logic.js` | Framing states, stability rule, spoken messages (English and Filipino) |
| `config.js` | Thresholds and speed settings. Tune here, not in the logic |
| `sw.js`, `manifest.webmanifest` | Installability (the service worker only clears old caches) |
| `lib/` | ONNX Runtime Web files, served with the app |
| `model/` | `labels.json` and your `banknotes.onnx` |
| `training/` | Training guide, `train.py` / `train_local.py` (train and export on your own computer), notebooks for Colab and Kaggle, `eval_totals.py` (total-amount accuracy) |
| `tests/test.mjs` | `npm test` or `node tests/test.mjs` |

## How it decides what to say

1. Every ~150 ms the camera frame goes through the model, then **class-agnostic NMS** so one physical bill is never counted twice.
2. The frame is checked in this order: bill cut off by the edge, bills overlapping, a low-confidence detection, bill too small (too far). Any problem gives **spoken guidance** and **no total**.
3. If everything is fine, the result must stay the same for **3 frames in a row** (`stableFrames`) before it is announced. This stops flickering from producing a wrong total.
4. After announcing, it stays quiet until the bills leave the view, so it does not repeat itself or nag.
5. **Scan now** answers immediately from the current frame. **Repeat** replays the last message.

A wrong total is worse than no total, so uncertain detections (below `confThreshold`, default 0.6) always trigger "I am not sure about one of the bills. Please try again." instead of a guess.

## Accessibility

- **App voice** (default) uses the browser's text-to-speech. **My screen reader** mode (Settings) hands messages to TalkBack or VoiceOver instead.
- Large buttons, high contrast, vibration on a result, and the screen stays awake while scanning.
- Clean light and dark themes that follow the device (change under Settings, Appearance). The layout adapts to phones, tablets and desktops in portrait and landscape.
- Filipino voice depends on the phone having a Filipino voice installed. If it does not, the phone's default voice reads the text.

## Thesis evaluation helpers

- **Settings, Export log (CSV)** saves each announcement with timestamp, mode (auto or scan), total, breakdown, inference time, wait time and language. Fill the empty `truth_php` column by hand during user testing to compute total-amount accuracy and time-to-identify. The log holds only totals and timings, never images.
- `training/eval_totals.py` computes the headline **total-amount accuracy** on your test photos, broken down by number of bills.

## What was tested

- 23 unit tests for decoding, NMS, framing states, the stability rule, and English/Filipino text.
- A headless-Chrome run with a stand-in ONNX model: model loads, detections drawn, spoken text correct, Filipino mode, and demo fallback.
- **Not tested here:** accuracy on real banknotes (that needs your trained model), real phones, TalkBack, and iOS. Test those on your own devices.

## Lighting check

Each frame's average brightness is measured for free from the picture already sent to the model. If the picture stays too dark or too bright (or washed out by glare) for 4 frames in a row, and the app cannot see a clear bill, it says so: "It is too dark. Turn on the light or move somewhere brighter." A clear result is never blocked by this check. The thresholds (`darkMean`, `brightMean`, `blownFraction` in `config.js`) are **untuned**: open the app with `?debug=1` to see the live brightness number next to the bill count, test in your real rooms, and adjust. Demo mode can simulate it: `?demo=1&light=dark` or `light=bright`.

## Known limits

- Speed: `vercel.json` / `_headers` / `server/main.py` send the headers that allow multi-threaded WebAssembly. If a browser does not allow it, the app falls back to 1 thread. A warm-up run happens while the model loads. Open the app with `?debug=1` to see `prep` (camera frame to tensor), `run` (the model) and `threads` in milliseconds. Measure it on your slowest target phone; if `run` is over about 500 ms, export a smaller model (`imgsz=320`).
- Bills should lie flat and apart. Overlapping bills trigger guidance, not a guess.
- Banknotes only. Coins are out of scope (matches the proposal).
- It cannot detect counterfeits.


## Tuklasin 2.0 changes
- **Language:** every screen, message and AI answer follows the EN / FIL switch (`i18n.js`). Errors from the helper are codes translated in the app. Filipino mode asks Filipino Wikipedia first (English fallback is labelled).
- **Game tab (Hanap / Find it):** 5 rounds, the app names an item, the child finds it, points the camera and presses Check (`game.js`, `/api/check`). Or type your own item.
- **Voice for AI answers:** phone voice by default, read sentence by sentence. Optional natural voice: set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` on the server (`/api/speak`). Settings has a voice test and shows which phone voices exist.
- **Privacy:** a one-time notice before the first photo is sent to the AI.
- **Offline removed.** `sw.js` now only deletes old caches.
- **Secrets:** `.env` is in `.gitignore`. See `.env.example` for the variable names.
