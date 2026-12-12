# Tuklasin

Offline Progressive Web App that detects **multiple Philippine banknotes** in one camera view, speaks each denomination and the **total amount** (English or Filipino), and gives **spoken framing guidance** ("move the phone farther away", "spread the bills apart"). Built for the thesis *Multiple Banknote Detection and Total Amount Recognition for Visually Impaired Filipinos*.

Money mode runs entirely in the browser: no server-side processing, no images uploaded or stored. (Learn mode sends the photo you choose to the helper server; see below.)

## Try it right now (no model needed)

```bash
cd tuklasin
python3 -m http.server 8080
```

Open `http://localhost:8080/?demo=1` in Chrome, tap **Start**. Demo mode simulates detections so you can see the whole flow: automatic announcement, framing guidance, the Scan button, Repeat, Filipino mode, settings and the CSV log. Without a trained model the app falls back to demo mode automatically and shows a yellow banner.

`localhost` counts as a secure context, so the camera works. On a real phone you need HTTPS (see Hosting).

## Objects mode (Learn)

The second tab, **Objects** (**Mga Bagay** in Filipino), lets children point the camera at everyday objects and hear what they are: shape, color, material and use. The **Mystery** tab works out an unknown object from a photo. It needs the small helper server in `server/`, which keeps the AI keys private and tries several AI providers in turn, so one rate limit does not stop the app. See [LEARN.md](LEARN.md).

Money counting runs fully on the phone and works offline. Only Objects needs the internet; offline it says so, in words and out loud.

## One language everywhere

The language setting (the **EN / FIL** button, also on the start screen, or Settings) changes every word on the screen, every spoken message and the answers from the AI helper. All screen words are in `i18n.js` (and the spoken money messages in `logic.js`). `npm test` fails if one language is missing a word the other has.

## Recorded voice clips

Money messages use the recorded clips in `audio/fil/` and `audio/en/`; anything without a clip is read by the phone's own voice. The old recordings of the welcome messages say the previous app name, so the app no longer plays `app-starting` and `ready`; record "Welcome to Tuklasin..." versions and re-enable them in `app.js` (search for "previous app name"). English is also missing `cutnote-short`, `dir-up`, `dir-down`, `and`, `mode-one`, `mode-all`, `tally-cleared`, `tally-undone` and `tally-restored`; the phone voice covers them until recorded.

## Add your trained model

1. Train a YOLOv8n / YOLO11n detector, one class per denomination. See `training/README.md`.
2. Export to ONNX and copy it to `model/banknotes.onnx`.
3. Make the class order in `model/labels.json` match your training `data.yaml`.
4. If you trained with a different image size, change `inputSize` in `config.js`.
5. Bump `CACHE_VERSION` in `sw.js` (for example `tuklasin-v2`) so phones download the new model.

## Hosting (HTTPS required for the camera on phones)

Any static host works: GitHub Pages, Netlify, Cloudflare Pages, Vercel. Upload the whole `tuklasin` folder as is. There is no build step.

Then, on the phone: open the link in Chrome while online, wait a few seconds, then open **Settings**. It should say *"Offline ready: app and model are saved on this device."* After that it works in airplane mode. Use Chrome's menu, **Add to Home screen**, to install it.

## Files

| File | Purpose |
|---|---|
| `index.html`, `styles.css` | Interface: one big Scan button, large text, high contrast |
| `app.js` | Camera, detection loop, speech, settings, evaluation log |
| `i18n.js` | Every screen word in English and Filipino, and the function that applies the chosen language |
| `learn.js` | The Objects screens (camera, mystery, history) |
| `detect.js` | YOLO preprocessing, output decoding, non-max suppression (ONNX Runtime Web) |
| `logic.js` | Framing states, stability rule, spoken messages (English and Filipino) |
| `config.js` | Thresholds and speed settings. Tune here, not in the logic |
| `sw.js`, `manifest.webmanifest` | Offline caching and installability |
| `lib/` | ONNX Runtime Web files, bundled so it works offline |
| `model/` | `labels.json` and your `banknotes.onnx` |
| `training/` | Training guide, `train.py` / `train_local.py` (train and export on your own computer), notebooks for Colab and Kaggle, `eval_totals.py` (total-amount accuracy) |
| `tests/` | `npm test` (money logic, language parity, Objects helpers); `python3 tests/server_test.py` (AI provider fallback) |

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

- 86 unit tests for decoding, NMS, framing states, the stability rule, and English/Filipino text.
- A headless-Chrome run with a stand-in ONNX model: model loads, detections drawn, spoken text correct, works **offline** after the first load through the service worker, Filipino mode, and demo fallback.
- **Not tested here:** accuracy on real banknotes (that needs your trained model), real phones, TalkBack, and iOS. Test those on your own devices.

## Lighting check

Each frame's average brightness is measured for free from the picture already sent to the model. If the picture stays too dark or too bright (or washed out by glare) for 4 frames in a row, and the app cannot see a clear bill, it says so: "It is too dark. Turn on the light or move somewhere brighter." A clear result is never blocked by this check. The thresholds (`darkMean`, `brightMean`, `blownFraction` in `config.js`) are **untuned**: open the app with `?debug=1` to see the live brightness number next to the bill count, test in your real rooms, and adjust. Demo mode can simulate it: `?demo=1&light=dark` or `light=bright`.

## Known limits

- Speed: the service worker adds the headers that allow multi-threaded WebAssembly (up to 4 threads) and the page reloads once on the very first visit to switch it on. If a browser does not allow it, the app falls back to 1 thread. A warm-up run happens while the model loads. Open the app with `?debug=1` to see `prep` (camera frame to tensor), `run` (the model) and `threads` in milliseconds. Measure it on your slowest target phone; if `run` is over about 500 ms, export a smaller model (`imgsz=320`).
- Bills should lie flat and apart. Overlapping bills trigger guidance, not a guess.
- Banknotes only. Coins are out of scope (matches the proposal).
- It cannot detect counterfeits.
