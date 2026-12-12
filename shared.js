// Small helpers used by both Learn and Game: talking to the helper server, scaling photos, and showing the camera.
import { CONFIG } from "./config.js";
import { errorText } from "./i18n.js";

export const apiBase = () => (CONFIG.apiBase || "").replace(/\/$/, "");

/** An error from the helper that already has its message in the person's language. */
export class ApiFail extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** Pick the error code: the server sends one; if it did not (old server, proxy page), guess from the HTTP status. */
export function codeFor(status, data) {
  if (data && typeof data.code === "string") return data.code;
  if (status === 429) return "rate";
  if (status === 413) return "big_photo";
  if (status === 504 || status === 408) return "timeout";
  if (status >= 500) return "upstream";
  return "generic";
}

/** POST JSON to the helper. Throws ApiFail with a message in `lang`. */
export async function post(path, body, lang, timeoutMs = 60000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(apiBase() + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
    let data = null;
    try { data = await res.json(); } catch { /* not JSON */ }
    if (!res.ok) { const code = codeFor(res.status, data); throw new ApiFail(code, errorText(lang, code)); }
    return data;
  } catch (e) {
    if (e instanceof ApiFail) throw e;
    if (e && e.name === "AbortError") throw new ApiFail("timeout", errorText(lang, "timeout"));
    throw new ApiFail("network", errorText(lang, "network"));
  } finally { clearTimeout(timer); }
}

export function drawScaled(source, sw, sh, max, quality) {
  const s = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(sw * s));
  c.height = Math.max(1, Math.round(sh * s));
  c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

/** Show the camera in a <video>. Reuses the Money camera when it is open, otherwise opens its own. */
export function makeCamera(api, video) {
  let own = null;
  return {
    async attach(isActive, onStatus) {
      let s = api.getStream();
      for (let i = 0; i < 20 && !s && isActive(); i++) {   // the Money camera may still be starting: wait up to ~6 seconds
        await new Promise((r) => setTimeout(r, 300));
        s = api.getStream();
      }
      if (!isActive()) return true;
      if (!s) {
        try {
          own = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
          s = own;
        } catch { return false; }
      }
      video.srcObject = s;
      try { await video.play(); } catch { /* autoplay can be blocked; the picture still shows once it plays */ }
      if (onStatus) onStatus();
      return true;
    },
    detach() {
      try { video.pause(); } catch { /* ignore */ }
      video.srcObject = null;
      if (own) { own.getTracks().forEach((t) => t.stop()); own = null; }
    },
  };
}
