"use client";
import React, { useEffect, useRef, useState } from "react";
import { INK, MUTE, HAIR } from "./V5Kit.jsx";
import { themeVars } from "../../lib/presentation/theme.js";
import { resolveDepartment } from "../../lib/presentation/index.js";
import { DIREKSI_NAME } from "../../lib/direksi.js";

/**
 * Mode Acara: semua divisi operasional dipanggil satu per satu, urut alur jualan → barang → uang → orang.
 * Layar rundown di awal, layar jeda sebelum tiap divisi, lalu deck divisi itu (DeptDeck) dengan timer.
 */
export const PHASES = [
  { key: "jual", label: "Jualan", color: "#0E7490", codes: ["SALES", "DIG_MKT", "PROD_DEV"] },
  { key: "barang", label: "Barang", color: "#B45309", codes: ["PURCH", "EXIM", "LOG_WH", "ADM_LOG", "ADM_TF"] },
  { key: "uang", label: "Uang & catatan", color: "#047857", codes: ["FIN_AR", "FIN_AP", "FIN_DEPT", "ACCT", "TAX"] },
  { key: "orang", label: "Orang & arah 2027", color: "#7C3AED", codes: ["HR_MR", "OPS_DIR"] },
];
export const EVENT_ORDER = PHASES.flatMap((p) => p.codes.map((code) => ({ code, name: resolveDepartment(code)?.name || code, phase: p })));

export const DEFAULT_MIN = 6;
const KEY = "acara-settings";
export function loadSettings() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); return { start: s.start || "", minutes: s.minutes || {}, hidden: s.hidden || {} }; } catch { return { start: "", minutes: {}, hidden: {} }; }
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
export const minutesOf = (s, code) => { const v = Number(s?.minutes?.[code]); return v > 0 ? v : DEFAULT_MIN; };

/**
 * Urutan untuk satu plant: hanya divisi yang punya laporan di plant itu (tahun mana pun),
 * dikurangi yang disembunyikan manual di pengaturan (hidden per plant).
 */
export function orderFor(codesWithData, settings, plantId) {
  const hid = settings?.hidden?.[plantId] || [];
  return EVENT_ORDER.filter((d) => codesWithData.has(d.code) && !hid.includes(d.code));
}

/** jam tampil tiap divisi dari jam mulai + durasi divisi sebelumnya; null bila jam mulai belum diisi */
export function scheduleOf(s, order = EVENT_ORDER) {
  const m = /^(\d{1,2})[.:](\d{2})$/.exec(String(s?.start || "").trim());
  let t = m ? Number(m[1]) * 60 + Number(m[2]) : null;
  return order.map((d) => {
    const at = t == null ? null : `${String(Math.floor(t / 60) % 24).padStart(2, "0")}.${String(t % 60).padStart(2, "0")}`;
    if (t != null) t += minutesOf(s, d.code);
    return at;
  });
}

const STAGE_W = 1360, STAGE_H = 720;

/** panggung 1360x720 yang diskalakan memenuhi area (sama seperti deck) */
export function Stage({ children, footer = "MODE ACARA" }) {
  const box = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => { const r = el.getBoundingClientRect(); if (r.width && r.height) setScale(Math.min(r.width / STAGE_W, r.height / STAGE_H)); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", background: "#e9edf2" }}>
      <div style={{ width: STAGE_W, height: STAGE_H, flex: "none", transform: `scale(${scale})`, transformOrigin: "center center", position: "relative", ...themeVars("light"), background: "#FBFAF8", color: INK, fontFamily: "ui-sans-serif, system-ui, 'Segoe UI', sans-serif" }}>
        <div style={{ position: "absolute", inset: 0, padding: "48px 56px 52px" }}>{children}</div>
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 16, display: "flex", justifyContent: "space-between", fontSize: 12, letterSpacing: 3, color: MUTE, fontWeight: 700 }}>
          <span>EKASURYA GROUP</span><span>{footer}</span>
        </div>
      </div>
    </div>
  );
}

export function RundownScreen({ settings, plantName, order }) {
  const sched = scheduleOf(settings, order);
  const phases = PHASES.map((p) => ({ ...p, list: order.filter((d) => d.phase === p) })).filter((p) => p.list.length);
  const total = order.reduce((a, d) => a + minutesOf(settings, d.code), 0);
  // judul mengikuti fase yang benar-benar tampil di plant ini
  const short = { jual: "jualan", barang: "barang", uang: "uang", orang: "orang" }, names = phases.map((p) => short[p.key]);
  const title = order.length === 1 ? `Presentasi ${order[0].name}.` : names.length < 2 ? `${order.length} divisi, satu cerita.` : `Dari ${names.slice(0, -1).join(", ")}, sampai ${names[names.length - 1]}: ${order.length} divisi, satu cerita.`;
  let n = 0;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <div>
        <div style={{ fontSize: 15, color: MUTE }}>Kickoff & EOY 2026{plantName ? ` · ${plantName}` : ""} · urutan presentasi divisi operasional</div>
        <div style={{ fontSize: 36, fontWeight: 800, margin: "4px 0 18px", letterSpacing: -0.5 }}>{title}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: phases.map((p) => `${Math.max(1, p.list.length) >= 4 ? 1.25 : 1}fr`).join(" "), gap: 22, flex: 1, minHeight: 0 }}>
        {phases.map((p, pi) => (
          <div key={p.key} style={{ borderTop: `3px solid ${p.color}`, paddingTop: 10 }}>
            <div style={{ fontSize: 12, letterSpacing: 1.8, fontWeight: 800, color: p.color, textTransform: "uppercase" }}>{pi + 1}. {p.label}</div>
            <div style={{ marginTop: 10 }}>
              {p.list.map((d) => { const idx = n++; const code = d.code; return (
                <div key={code} style={{ display: "grid", gridTemplateColumns: "34px 1fr auto", alignItems: "baseline", padding: "9px 0", borderBottom: `1px solid ${HAIR}` }}>
                  <span style={{ fontSize: 15, fontWeight: 800, color: p.color }}>{String(idx + 1).padStart(2, "0")}</span>
                  <span style={{ fontSize: 17, fontWeight: 700 }}>{d.name}</span>
                  <span style={{ fontSize: 13, color: MUTE, fontVariantNumeric: "tabular-nums" }}>{sched[idx] || `${minutesOf(settings, code)} mnt`}</span>
                </div>); })}
            </div>
          </div>
        ))}
      </div>
      <div style={{ borderTop: `1px solid ${HAIR}`, padding: "10px 0 14px", fontSize: 13.5, color: MUTE, display: "flex", justifyContent: "space-between" }}>
        <span>{sched[0] ? `Mulai ${sched[0]} · ` : ""}total ± {total} menit tanpa jeda</span><span>tekan → untuk mulai</span>
      </div>
    </div>
  );
}

export function JedaScreen({ idx, settings, order }) {
  const cur = order[idx], prev = order[idx - 1], nx = order[idx + 1];
  const phases = PHASES.map((p) => ({ ...p, list: order.filter((d) => d.phase === p) })).filter((p) => p.list.length);
  const pIdx = phases.findIndex((p) => p.key === cur.phase.key);
  const at = scheduleOf(settings, order)[idx];
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 40, alignItems: "center" }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, letterSpacing: 2.4, fontWeight: 800, color: cur.phase.color, textTransform: "uppercase" }}>Berikutnya · {String(idx + 1).padStart(2, "0")} / {order.length} · {cur.phase.label}</div>
        <div style={{ fontSize: cur.name.length > 16 ? 72 : 92, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3, margin: "14px 0 18px" }}>{cur.name}</div>
        <div style={{ fontSize: 20, color: MUTE }}>± {minutesOf(settings, cur.code)} menit{at ? ` · jadwal ${at}` : ""}</div>
        <div style={{ display: "flex", gap: 6, marginTop: 34 }}>
          {order.map((x, k) => <div key={x.code} title={x.name} style={{ height: 8, flex: 1, borderRadius: 4, background: k <= idx ? x.phase.color : HAIR, opacity: k < idx ? 0.35 : 1 }} />)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: MUTE, marginTop: 8 }}>
          <span>{prev ? `sebelumnya: ${prev.name}` : "divisi pertama"}</span><span>{nx ? `setelahnya: ${nx.name}` : "divisi terakhir"}</span>
        </div>
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        {phases.map((p, k) => { const on = k === pIdx, done = k < pIdx; return (
          <div key={p.key} style={{ borderRadius: 12, padding: "14px 18px", background: on ? p.color : "transparent", color: on ? "#fff" : done ? MUTE : INK, border: on ? "none" : `1px solid ${HAIR}`, opacity: done ? 0.6 : 1 }}>
            <div style={{ fontSize: 12, letterSpacing: 1.6, fontWeight: 800, textTransform: "uppercase", opacity: 0.85 }}>{done ? "✓ selesai" : on ? "sedang berjalan" : "nanti"}</div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{p.label}</div>
            <div style={{ fontSize: 13.5, opacity: 0.85 }}>{p.list.map((d) => d.name).join(" · ")}</div>
          </div>); })}
      </div>
    </div>
  );
}

/** note = arahan direksi untuk plant ini (bila ada) ikut tampil di layar penutup */
export function DoneScreen({ plantName, order, note = "" }) {
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; if (!el) return; let fs = 46; el.style.fontSize = `${fs}px`; while (fs > 16 && el.scrollHeight > el.clientHeight + 1) { fs -= 1; el.style.fontSize = `${fs}px`; } }, [note]);
  const phases = PHASES.filter((p) => order.some((d) => d.phase === p));
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: note ? "minmax(0,1fr) minmax(0,1.05fr)" : "minmax(0,1fr)", gap: 48, alignItems: "center" }}><div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 14, letterSpacing: 2.4, fontWeight: 800, color: MUTE, textTransform: "uppercase" }}>Selesai · {order.length} divisi{plantName ? ` · ${plantName}` : ""}</div>
      <div style={{ fontSize: note ? 76 : 92, fontWeight: 800, lineHeight: 1, letterSpacing: -3, margin: "14px 0 22px" }}>Terima kasih.</div>
      <div style={{ display: "flex", gap: 6, maxWidth: 760 }}>
        {order.map((x) => <div key={x.code} style={{ height: 8, flex: 1, borderRadius: 4, background: x.phase.color }} />)}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 22px", marginTop: 14, fontSize: 15, color: MUTE }}>
        {phases.map((p) => <span key={p.key}><b style={{ color: p.color }}>■</b> {p.label}</span>)}
      </div></div>
      {note ? (
        <div style={{ height: 500, boxSizing: "border-box", background: "#064E3B", color: "#fff", borderRadius: 24, padding: "34px 40px", display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#A7F3D0" }}>{DIREKSI_NAME}</div>
          <div style={{ fontSize: 18 }}>Arahan untuk {plantName}</div>
          <div ref={ref} style={{ flex: 1, minHeight: 0, overflow: "hidden", marginTop: 20, fontWeight: 800, letterSpacing: -0.8, lineHeight: 1.2, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{note}</div>
        </div>) : null}
    </div>
  );
}
