// frontend/lib/rateLimit.js — SERVER ONLY. Pembatas percobaan login (anti tebak PIN/password).
// Disimpan di memori instance serverless: tidak sempurna lintas-instance, tapi memperlambat tebakan beruntun secara signifikan.
const MAX_FAILS = 20;              // gagal beruntun yang diizinkan
const WINDOW_MS = 15 * 60 * 1000;  // per 15 menit
const store = new Map();           // key -> { n, reset }

export function clientKey(request) {
  const h = request?.headers;
  const ip = (h?.get?.("x-forwarded-for") || "").split(",")[0].trim() || h?.get?.("x-real-ip") || "unknown";
  return ip;
}
function entry(key, now = Date.now()) {
  const e = store.get(key);
  if (!e || e.reset < now) { const f = { n: 0, reset: now + WINDOW_MS }; store.set(key, f); return f; }
  return e;
}
export const isBlocked = (key, now = Date.now()) => entry(key, now).n >= MAX_FAILS;
export const recordFail = (key, now = Date.now()) => { entry(key, now).n += 1; if (store.size > 5000) for (const [k, v] of store) if (v.reset < now) store.delete(k); };
export const clearFails = (key) => store.delete(key);
export const tooMany = () => new Response(JSON.stringify({ success: false, error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit." }), { status: 429, headers: { "content-type": "application/json", "retry-after": "900" } });