# Learn mode (object explorer)

New **Learn** tab next to **Money** in the bottom navigation.

* **Camera** - point at an object, press *Identify*: name, shape, colors, materials, what it is used for, a fun fact and a safety note. It is read aloud (English or Filipino, follows the EN/FIL button).
* **Mystery** - add or take a photo of something you cannot name. You get best guesses, clues, what a grown-up can check, a short Wikipedia summary and search links.
* **History** - everything identified is saved on the device (last 40, photos stored as small thumbnails).

## Run it

```bash
pip install -r server/requirements.txt
# put your key in .env  ->  GROQ_API_KEY=gsk_...
python server/main.py
```

Open http://localhost:8000 (the camera works on localhost; a phone needs HTTPS, see below).

The server does three jobs: it keeps the Groq key off the browser, it calls Groq's vision model, and it serves the Ilanto app, so there is nothing else to start.

## Files added or changed

| File | What |
|---|---|
| `server/main.py`, `server/requirements.txt` | Helper server (FastAPI): `/api/identify`, `/api/explore`, `/api/lookup`, `/api/health` |
| `.env`, `.env.example`, `.gitignore` | Settings. **`.env` holds your key: never upload it** (it is already in `.gitignore`) |
| `learn.js` | The Learn screens |
| `index.html`, `styles.css`, `app.js` | Bottom navigation, Learn markup and styles, view switching |
| `config.js`, `sw.js` | `apiBase`, photo size, history size; service worker caches `learn.js` and never caches `/api/` |
| `tests/learn.test.mjs` | Tests for the Learn helpers |

## Hosting

Phones need **HTTPS** for the camera. Put `server/` on any Python host (Render, Railway, Fly.io, a VPS) and set the variables from `.env` in its dashboard instead of uploading `.env`. Set `TRUST_PROXY=1` there.

If you keep hosting the static files somewhere else (GitHub Pages, Netlify, Cloudflare Pages), set `apiBase` in `config.js` to the helper server address and `ALLOWED_ORIGINS` in `.env` to the address of the static site.

## Notes

* The model is set with `GROQ_MODEL`. Groq changes its vision models over time; the current list is at https://console.groq.com/docs/vision.
* Groq's free tier has rate limits. `RATE_LIMIT_PER_MIN` stops one visitor from using them all up.
* "Search for what it is" works in two ways: the model's best guesses from the photo, then a Wikipedia summary for the top guess. Guesses can be wrong, and the screen says how sure it is.
