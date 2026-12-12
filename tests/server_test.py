"""Server tests. Run with:  python3 tests/server_test.py
Starts two fake AI providers on this computer (no internet, no keys) and checks that the helper
falls back, caches, and reports errors as short codes."""
import base64, os, sys, threading, json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
IMG = "data:image/png;base64," + base64.b64encode(PNG).decode()
ANSWER = {"found": True, "name": "Cup", "colors": ["red"], "color_hex": ["#ff0000"], "speech": "It is a cup."}

class Fake(BaseHTTPRequestHandler):
    mode = "ok"; hits = 0
    def log_message(self, *a): pass
    def do_POST(self):
        type(self).hits += 1
        self.rfile.read(int(self.headers.get("content-length", 0)))
        if self.mode == "429":
            self.send_response(429); self.send_header("retry-after", "7"); self.end_headers(); self.wfile.write(b"{}"); return
        if self.mode == "500":
            self.send_response(503); self.end_headers(); return
        body = json.dumps({"choices": [{"message": {"content": json.dumps(ANSWER)}}]}).encode()
        self.send_response(200); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(body)

def serve(mode):
    handler = type("H", (Fake,), {"mode": mode, "hits": 0})
    srv = HTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, handler

a, ha = serve("429")   # first provider: rate limited
b, hb = serve("ok")    # second provider: works
os.environ.update({
    "GROQ_API_KEY": "", "GEMINI_API_KEY": "", "PROVIDER_ORDER": "custom",
    "LLM_BASE_URL": f"http://127.0.0.1:{a.server_port}", "LLM_API_KEY": "k", "LLM_MODEL": "m",
    "CACHE_SECONDS": "600", "RATE_LIMIT_PER_MIN": "100",
})
import server.main as m
from fastapi.testclient import TestClient
client = TestClient(m.app)
fails = 0
def check(name, cond):
    global fails
    print(("ok - " if cond else "FAIL - ") + name)
    fails += 0 if cond else 1

# only one provider, and it is rate limited -> a clear code and the wait time
r = client.post("/api/identify", json={"image": IMG, "lang": "fil"})
check("rate limit is reported as code 'busy' with retry_after", r.status_code == 429 and r.json().get("code") == "busy" and r.json().get("retry_after") == 7)

# two providers: the first is busy, the second answers
m.providers = lambda: [
    {"name": "one", "url": f"http://127.0.0.1:{a.server_port}/c", "key": "k", "model": "m", "effort": ""},
    {"name": "two", "url": f"http://127.0.0.1:{b.server_port}/c", "key": "k", "model": "m", "effort": ""},
]
ha.hits = hb.hits = 0
r = client.post("/api/identify", json={"image": IMG, "lang": "en"})
check("falls back to the second provider when the first is rate limited", r.status_code == 200 and r.json()["name"] == "Cup" and ha.hits == 1 and hb.hits == 1)

# the same photo again is answered from memory
r = client.post("/api/identify", json={"image": IMG, "lang": "en"})
check("a repeated photo uses the cache (no new provider calls)", r.status_code == 200 and ha.hits == 1 and hb.hits == 1)
r = client.post("/api/identify", json={"image": IMG, "lang": "fil"})
check("a different language is a different question", r.status_code == 200 and hb.hits == 2)

# server error on provider one also falls through
a.RequestHandlerClass.mode = "500"
r = client.post("/api/explore", json={"image": IMG, "lang": "en"})
check("an outage on the first provider also falls through", r.status_code == 200 and r.json()["found"] is True)

# bad input
r = client.post("/api/identify", json={"image": "not-an-image", "lang": "en"})
check("bad photo -> code bad_image", r.status_code == 400 and r.json()["code"] == "bad_image")
m.providers = lambda: []
r = client.post("/api/explore", json={"image": IMG, "lang": "en", "note": "fresh question"})
check("no key configured -> code no_key", r.status_code == 503 and r.json()["code"] == "no_key")
r = client.get("/api/health")
check("health says whether any provider is configured", r.json()["configured"] is False)
r = client.get("/.env"); check(".env is never served", r.status_code == 404)
r = client.get("/server/main.py"); check("server code is never served", r.status_code == 404)
r = client.get("/i18n.js"); check("i18n.js is served", r.status_code == 200)
print("\nFAILED" if fails else "\nall server tests passed")
sys.exit(1 if fails else 0)
