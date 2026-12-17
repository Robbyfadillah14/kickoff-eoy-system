"use client";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";

const SEEN = "direksi-popup", EVERY = 3000, FRESH = 60; // pesan lebih lama dari 60 detik tidak dimunculkan (mis. halaman baru dibuka)
const seen = () => { try { return sessionStorage.getItem(SEEN); } catch { return null; } };

/**
 * Arahan direksi yang muncul di atas presentasi apa pun di laptop moderator (dipasang di layout, hanya super admin).
 * Selama terbuka, tombol presentasi ditahan dan timer Mode Acara berhenti (event "direksi-popup").
 */
export default function DireksiPopup() {
  const [msg, setMsg] = useState(null);
  const last = useRef(null), box = useRef(null);
  useEffect(() => {
    let stop = false, t;
    last.current = seen();
    const tick = () => apiFetch("/api/review?popup=1").then((d) => {
      const p = d.popup;
      if (stop || !p?.text || p.id === last.current) return;
      last.current = p.id; try { sessionStorage.setItem(SEEN, p.id); } catch {}
      if (p.age < FRESH) setMsg(p);
    }).catch(() => {}).finally(() => { if (!stop) t = setTimeout(tick, EVERY); });
    tick();
    return () => { stop = true; clearTimeout(t); };
  }, []);
  const open = !!msg, close = useCallback(() => setMsg(null), []);
  useEffect(() => { if (!open) return; window.dispatchEvent(new CustomEvent("direksi-popup", { detail: true })); return () => window.dispatchEvent(new CustomEvent("direksi-popup", { detail: false })); }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); if (["Enter", " ", "Escape", "ArrowRight", "PageDown"].includes(e.key)) close(); };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open, close]);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => { let fs = Math.min(92, window.innerWidth * 0.066); el.style.fontSize = `${fs}px`; while (fs > 18 && el.scrollHeight > el.clientHeight + 1) { fs -= 2; el.style.fontSize = `${fs}px`; } };
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [msg]);
  if (!msg) return null;
  return (
    <div className="dp" role="dialog" aria-label={`Arahan ${msg.from}`} onClick={close}>
      <style>{`
.dp{position:fixed;inset:0;z-index:200;background:#064E3B;color:#fff;cursor:pointer;display:flex;flex-direction:column;padding:clamp(28px,5.5vw,88px);box-sizing:border-box;font-family:ui-sans-serif,system-ui,'Segoe UI',sans-serif;animation:dp-bg .45s cubic-bezier(.2,.8,.2,1) both}
.dp-nm{font-size:clamp(24px,3.1vw,48px);font-weight:800;letter-spacing:-.02em;color:#A7F3D0}.dp-pl{font-size:clamp(17px,1.8vw,28px);margin-top:4px}
.dp-tx{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:safe center;overflow:hidden;font-weight:800;letter-spacing:-.025em;line-height:1.14;white-space:pre-line;overflow-wrap:anywhere;margin:24px 0}
.dp-ft{font-size:clamp(14px,1.2vw,19px);opacity:.85}
.dp-nm,.dp-pl,.dp-tx{animation:dp-in .6s .15s cubic-bezier(.2,.8,.2,1) both}.dp-tx{animation-delay:.3s}
@keyframes dp-bg{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0)}}@keyframes dp-in{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.dp,.dp-nm,.dp-pl,.dp-tx{animation:none}}`}</style>
      <div className="dp-nm">{msg.from}</div>
      <div className="dp-pl">Arahan untuk {msg.plant === "Internusa" ? "Internusa Indonesia" : msg.plant}</div>
      <div className="dp-tx" ref={box} key={msg.id}><span>{msg.text}</span></div>
      <div className="dp-ft">Klik atau tekan → untuk lanjut presentasi</div>
    </div>
  );
}
