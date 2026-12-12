# Learn mode (object explorer)

New **Learn** tab next to **Money** in the bottom navigation.

* **Camera** - point at an object, press *Identify*: name, shape, colors, materials, what it is used for, a fun fact and a safety note. It is read aloud (English or Filipino, follows the EN/FIL button).
* **Mystery** - add or take a photo of something you cannot name. You get best guesses, clues, what a grown-up can check, a short Wikipedia summary and search links.
* **History** - everything identified is saved on the device (last 40, photos stored as small thumbnails).

## Run it

```bash
pip install -r server/requirements.txt
cp .env.example .env        # then put your key(s) in .env
python server/main.py
```

Open http://localhost:8000 (the camera works on localhost; a phone needs HTTPS, see below).

The server keeps the AI keys off the browser, asks the AI to look at the photo, and serves the Tuklasin app, so there is nothing else to start.

## Rate limits: use more than one provider

Free AI tiers limit how many photos you can send. The server accepts up to three providers and tries them in `PROVIDER_ORDER` (default `groq,gemini,custom`). If one is rate-limited, down or slow, it moves to the next one before the person sees any problem. Fill in at least `GROQ_API_KEY` and `GEMINI_API_KEY` in `.env`; `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL` take any other OpenAI-compatible service (for example OpenRouter). Other savings, already built in:

* the same photo asked again (a retry, "Listen") is answered from memory for `CACHE_SECONDS` (default 10 minutes);
* photos are shrunk to 768 pixels before upload (`learnMaxPx` in `config.js`), which uses fewer tokens;
* if every provider is busy, the app says so in the chosen language and how long to wait.

Limits change; check each provider's own page before a big test with many students.

## Voice

Results are read aloud by the phone's own voice, in the chosen language (Filipino or English), at the speed set in Settings. While it speaks, **Listen** turns into **Stop**. The app also says "Looking closely..." when you press Identify, and reads any problem out loud. Settings can turn automatic reading off. If the phone has no voice for the chosen language, a notice says so.

## Hosting

Phones need **HTTPS** for the camera. Put `server/` on any Python host (Render, Railway, Fly.io, a VPS) and set the variables from `.env` in its dashboard instead of uploading `.env`. Set `TRUST_PROXY=1` there.

If you keep hosting the static files somewhere else (GitHub Pages, Netlify, Cloudflare Pages), set `apiBase` in `config.js` to the helper server address and `ALLOWED_ORIGINS` in `.env` to the address of the static site.

## Notes

* Models are set with `GROQ_MODEL`, `GEMINI_MODEL` and `LLM_MODEL`. Providers change their vision models over time; check their docs.
* `RATE_LIMIT_PER_MIN` stops one visitor from using up the shared quota.
* "Search for what it is" works in two ways: the model's best guesses from the photo, then a Wikipedia summary for the top guess. Guesses can be wrong, and the screen says how sure it is.
