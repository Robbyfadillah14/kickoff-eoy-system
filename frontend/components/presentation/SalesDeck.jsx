"use client";
import React, { useMemo, useState, useEffect } from "react";
import DeckShell from "./DeckShell.jsx";
import { Icon, Empty } from "./slides.jsx";
import { buildClusterData, collectByDept, toNum, formatRupiah, fmtAch, pctDelta, isEmptyValue } from "../../lib/presentation/index.js";
import { productsOf } from "../../lib/presentation/commercialData.js";
import { profitWord, isCikarangPlant } from "../../lib/presentation/kpi.js";
import { MITRA10 } from "../../lib/presentation/mitra10.js";
import { isUgoPlant } from "../../lib/presentation/dmFigures.js";
import { buildUgoSalesSlides } from "./UgoSalesSlides.jsx";

/* Palet deck Sales per entitas (plant). Panggung selalu terang; warna identitas ikut nama plant. */
const GREEN = "#2F7A45";
/** Daftar inovasi: pecah per poin ("1. … 2. …" atau per baris), ukuran huruf menyesuaikan jumlah teks agar SEMUA poin muat.
 *  Hanya bila benar-benar tidak muat pada huruf terkecil, poin terakhir diringkas jadi "+N poin lainnya" (bukan dipotong di tengah kalimat). */
function InnovationList({ text }) {
  const raw = String(text || "").replace(/\r/g, "").trim();
  let items = raw.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (items.length === 1) items = raw.split(/\s+(?=\d{1,2}[.)]\s)/).map((x) => x.trim()).filter(Boolean);
  const W = 335, H = 318, GAP = 8; // lebar teks & tinggi area kartu (px) pada panggung 1360x720
  const heightAt = (list, fs) => list.reduce((h, it) => h + Math.ceil((it.length * fs * 0.52) / W) * fs * 1.42 + GAP, 0);
  const sizes = [22, 20, 18, 17, 16, 15];
  let fs = sizes.find((f) => heightAt(items, f) <= H);
  let shown = items, more = 0;
  if (!fs) {
    fs = 15;
    while (shown.length > 1 && heightAt(shown, fs) + fs * 1.6 > H) shown = shown.slice(0, -1);
    more = items.length - shown.length;
  }
  return (
    <div style={{ display: "grid", gap: GAP }}>
      {shown.map((it, i) => <div key={i} style={{ fontSize: fs, color: SLATE[700], lineHeight: 1.42, overflowWrap: "anywhere" }}>{it}</div>)}
      {more > 0 && <div style={{ fontSize: fs - 1, fontWeight: 800, color: SLATE[500] }}>+{more} poin lainnya</div>}
    </div>
  );
}

const THEMES = {
  default: { navy: "#12324A", blue: "#2B6285", accent: "#A3C400", accentD: "#7FA800", years: ["#2B6285", GREEN, "#C98A00"], tile2: ["#6A9A1E", "#356B1B"], ringLight: "#E4F28A", onAccent: "#1B2A02", onAccent2: "#2E4A00", stage: "#EEF3F0", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
  ugo: { navy: "#111111", blue: "#3F3F46", accent: "#93B4D6", accentD: "#3B5F85", years: ["#3F3F46", GREEN, "#71717A"], tile2: ["#3A3A3A", "#0D0D0D"], ringLight: "#C9DBEE", onAccent: "#0B1B2E", onAccent2: "#374151", stage: "#F0F0F0", warn: "#BE123C", warnTrack: "#E11D48", warnBg: "#ffe4e6", warnText: "#9f1239", warnG: ["#3F3F46", "#71717A"] },
  cikarang: { navy: "#5B1117", blue: "#B3202A", accent: "#FF8A80", accentD: "#E5524A", years: ["#B3202A", GREEN, "#C98A00"], tile2: ["#C62F38", "#6E1017"], ringLight: "#FFB0A8", onAccent: "#3A0A08", onAccent2: "#5E1712", stage: "#F8EFEF", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
  internusa: { navy: "#0B2A5B", blue: "#1F5FBF", accent: "#7CC4FF", accentD: "#3E9BEA", years: ["#1F5FBF", GREEN, "#C98A00"], tile2: ["#2F7AD6", "#123F85"], ringLight: "#BFE3FF", onAccent: "#04223F", onAccent2: "#0B3A66", stage: "#EDF2F9", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
  semarang: { navy: "#4A3600", blue: "#B88700", accent: "#FFD84D", accentD: "#E8B400", years: ["#B88700", "#2B6285", GREEN], tile2: ["#D9A400", "#8A6200"], ringLight: "#FFE58A", onAccent: "#3A2A00", onAccent2: "#5E4600", stage: "#F8F5EA", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
  surabaya: { navy: "#0F3D26", blue: "#1E7A4A", accent: "#7EE0A0", accentD: "#34B768", years: ["#1E7A4A", "#2B6285", "#C98A00"], tile2: ["#2FA05F", "#14562F"], ringLight: "#B6F0CB", onAccent: "#062A14", onAccent2: "#0E4724", stage: "#EDF5F0", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
  bali: { navy: "#2E1A5C", blue: "#6D3FD1", accent: "#C9A7FF", accentD: "#9D6BF5", years: ["#6D3FD1", GREEN, "#C98A00"], tile2: ["#8A55E6", "#4A2699"], ringLight: "#E0CCFF", onAccent: "#1E0A45", onAccent2: "#3A1D78", stage: "#F3F0F9", warn: "#d97706", warnTrack: "#F59E0B", warnBg: "#fef3c7", warnText: "#92400e", warnG: ["#7A5600", "#C98A00"] },
};
/** tema dari nama plant: UGO hitam, Cikarang merah, Internusa biru, Semarang kuning, Surabaya hijau, Bali ungu; selain itu palet bawaan */
export const themeKeyFor = (name) => {
  const n = String(name || "").toLowerCase();
  if (/\bugo\b/.test(n)) return "ugo";
  if (n.includes("cikarang")) return "cikarang";
  if (/inter\s*nusa/.test(n)) return "internusa";
  if (n.includes("semarang")) return "semarang";
  if (n.includes("surabaya")) return "surabaya";
  if (n.includes("bali")) return "bali";
  return "default";
};
let T = THEMES.default, NAVY = T.navy, BLUE = T.blue, LIME = T.accent, LIME_D = T.accentD, YEAR_COLORS = T.years, PIE_COLORS = [BLUE, LIME, GREEN, "#5B8DB8", "#94A3B8"], ENTITY = "";
function applyTheme(plantName) {
  T = THEMES[themeKeyFor(plantName)]; NAVY = T.navy; BLUE = T.blue; LIME = T.accent; LIME_D = T.accentD; YEAR_COLORS = T.years;
  PIE_COLORS = [BLUE, LIME, GREEN, "#5B8DB8", "#94A3B8"]; ENTITY = String(plantName || "").trim();
}
/** menyetel palet tepat sebelum isi slide dirender (komponen kecil membaca warna saat render) */
const Scoped = ({ plant, children }) => { applyTheme(plant); return children; };
const YEARS = [2024, 2025, 2026];
const SLATE = { 50: "#f8fafc", 100: "#f1f5f9", 200: "#e2e8f0", 300: "#cbd5e1", 400: "#94a3b8", 500: "#64748b", 600: "#475569", 700: "#334155", 800: "#1e293b" };
const RING_R = 58, RING_C = 2 * Math.PI * RING_R;
const txt = (v) => (isEmptyValue(v) ? "" : String(v).trim());

const card = { background: "#fff", borderRadius: 16, border: `1px solid ${SLATE[200]}`, boxShadow: "0 6px 16px -8px rgba(15,23,42,.25)", boxSizing: "border-box" };
const clamp = (n) => ({ display: "-webkit-box", WebkitLineClamp: n, WebkitBoxOrient: "vertical", overflow: "hidden", whiteSpace: "pre-line" });
const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const rp = (v) => formatRupiah(v);
/* Angka Sales Support (per tahun): kosong = null, 0 yang diisi tetap tampil */
const spNum = (v) => (isEmptyValue(v) ? null : (Number.isFinite(toNum(v)) ? toNum(v) : null));
const spOf = (m) => {
  const so = spNum(m.spSalesOrder), hk = spNum(m.spWorkDays);
  return {
    quotation: spNum(m.spQuotation), quotationNote: txt(m.spQuotationNote),
    so, hk, perDay: so !== null && hk ? Math.round(so / hk) : null,
    pr: spNum(m.spPurchaseRequest), sample: spNum(m.spSampleRequest), newCust: spNum(m.spNewCustomer),
    sat: txt(m.spSatisfaction),
  };
};
const MON3 = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
/* Data tahun berjalan belum penuh setahun? isi bulan terakhir di form → label "s.d Nov" */
const periodOf = (m) => { const n = Math.round(toNum(m.dataUntilMonth)); return n >= 1 && n < 12 ? `s.d\u00a0${MON3[n - 1]}` : ""; };
const nf = (v) => (v === null || v === undefined ? "-" : Number(v).toLocaleString("id-ID"));


/* ───────── komponen kecil ───────── */
function DeltaChip({ cur, prev, base = "Baseline", sm = false }) {
  const d = pctDelta(cur, prev);
  const st = { padding: sm ? "0 6px" : "2px 7px", borderRadius: 6, fontSize: sm ? 12.5 : 14, lineHeight: sm ? "18px" : undefined, fontWeight: 800, whiteSpace: "nowrap", flex: "none" };
  if (d === null) return <span style={{ ...st, background: SLATE[200], color: SLATE[700] }}>{base}</span>;
  const up = d >= 0;
  return <span style={{ ...st, background: up ? "#d1fae5" : "#ffe4e6", color: up ? "#065f46" : "#9f1239" }}>{up ? "▲" : "▼"} {Math.abs(d) > 999 ? ">999" : Math.abs(d).toFixed(0)}%</span>;
}
const YearTag = ({ yr, idx }) => <span style={{ display: "inline-block", padding: "3px 12px", borderRadius: 99, fontSize: 17, fontWeight: 900, color: "#fff", background: YEAR_COLORS[idx % 3] }}>{yr}</span>;

function SlideHeader({ icon, title, subtitle }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flex: "none" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: NAVY, color: LIME, display: "grid", placeItems: "center" }}>{icon}</div>
        <div>
          <div style={{ fontSize: 28, fontWeight: 900, color: NAVY, lineHeight: 1 }}>{title}</div>
          {subtitle && <div style={{ fontSize: 16, color: SLATE[500], marginTop: 4 }}>{subtitle}</div>}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>{ENTITY && <span style={{ padding: "4px 14px", borderRadius: 99, fontSize: 15, fontWeight: 900, color: T.onAccent, background: `linear-gradient(135deg, ${LIME}, ${LIME_D})`, marginRight: 6, whiteSpace: "nowrap" }}>{ENTITY}</span>}{YEARS.map((y, i) => <span key={y} style={{ padding: "4px 12px", borderRadius: 99, fontSize: 15, fontWeight: 900, color: "#fff", background: YEAR_COLORS[i] }}>{y}</span>)}</div>
    </div>
  );
}
/* isian kosong tidak ditampilkan (tanpa tulisan "Belum diisi") */
const Dash = () => null;
const SectionTitle = ({ color, children, right }) => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ width: 6, height: 16, borderRadius: 99, background: color }} />
      <span style={{ fontSize: 15, fontWeight: 900, letterSpacing: 1.2, textTransform: "uppercase", color: SLATE[600] }}>{children}</span>
    </div>
    {right && <span style={{ fontSize: 14, fontWeight: 600, color: SLATE[400] }}>{right}</span>}
  </div>
);
const Track = ({ pct, color, h = 10 }) => (
  <div style={{ flex: 1, height: h, borderRadius: 99, background: SLATE[100], overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.max(0, Math.min(100, pct))}%`, background: color, borderRadius: 99 }} /></div>
);

function MiniRing({ pct, color, size = 72, fs = 16 }) {
  const r = 26, c = 2 * Math.PI * r, v = Math.min(Math.max(pct, 0), 100);
  return (
    <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
      <svg viewBox="0 0 64 64" style={{ width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
        <circle cx="32" cy="32" r={r} fill="none" stroke={SLATE[200]} strokeWidth="7" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} />
      </svg>
      <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: fs, fontWeight: 900, color }}>{fmtAch(pct)}</span>
    </div>
  );
}

/** poin-poin dari teks bebas: per baris, atau "1. … 2. …" dalam satu baris; nomor di depan dibuang */
const pointsOf = (text) => {
  const raw = String(text || "").replace(/\r/g, "").trim();
  if (!raw) return [];
  let items = raw.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (items.length === 1) items = raw.split(/\s+(?=\d{1,2}[.)]\s)/).map((x) => x.trim()).filter(Boolean);
  return items.map((x) => x.replace(/^\d{1,2}[.)]\s*/, "").replace(/^[-•]\s*/, "").trim()).filter(Boolean);
};

/** Slide Tim Sales yang barisnya bisa diklik: membuka tampilan penuh satu sales di atas slide (Esc / tombol Tutup untuk kembali). */
function PickLayer({ render, detail }) {
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!sel) return undefined;
    const onKey = (e) => {
      if (["Escape", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", " ", "Home", "End"].includes(e.key)) {
        e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault();
        if (e.key === "Escape") setSel(null);
      }
    };
    window.addEventListener("keydown", onKey, true); // capture: tombol panah tidak memindah slide selama detail terbuka
    return () => window.removeEventListener("keydown", onKey, true);
  }, [sel]);
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {render(setSel)}
      {sel ? <div className="hr-noprint" style={{ position: "absolute", inset: 0, zIndex: 30, background: T.stage, padding: 20, boxSizing: "border-box", display: "flex", flexDirection: "column" }}>{detail(sel, () => setSel(null))}</div> : null}
    </div>
  );
}

function YearColHeaders({ yearData, label, sub, idW = 230 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${idW}px repeat(${yearData.length}, 1fr)`, gap: 12, flex: "none" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 8px" }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: NAVY, lineHeight: 1.2 }}>{label}</div>
        <div style={{ fontSize: 15, color: SLATE[500] }}>{sub}</div>
      </div>
      {yearData.map((d, i0) => { const i = d.ci ?? i0; return (
        <div key={d.yr} style={{ borderRadius: 12, padding: "8px 16px", color: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", background: `linear-gradient(135deg, ${YEAR_COLORS[i]}, ${YEAR_COLORS[i]}b3)`, boxShadow: "0 6px 14px -8px rgba(0,0,0,.4)" }}>
          <span style={{ fontSize: 30, fontWeight: 900, lineHeight: 1 }}>{d.yr}</span>
          <div style={{ textAlign: "right", lineHeight: 1.2 }}>
            <div style={{ fontSize: 19, fontWeight: 900 }}>{d.rep ? rp(d.actual) : "-"}</div>
            <div style={{ fontSize: 14, opacity: 0.9 }}>{d.rep ? `Total${d.periodTxt ? " " + d.periodTxt : ""} · ${d.target > 0 ? `${fmtAch(d.ach)} dari target` : "tanpa target"}` : ""}</div>
          </div>
        </div>
      ); })}
    </div>
  );
}
const EmptyCell = () => <div aria-hidden />;
/** foto sales bila diunggah di form; selain itu huruf depan nama */
function Avatar({ name, photo, size = 48, radius = 16, fs = 22 }) {
  if (photo) return <img src={photo} alt={name || "sales"} style={{ width: size, height: size, borderRadius: radius, objectFit: "cover", display: "block", boxShadow: "0 6px 12px -6px rgba(0,0,0,.4)" }} />;
  return <div style={{ width: size, height: size, borderRadius: radius, display: "grid", placeItems: "center", fontSize: fs, fontWeight: 900, color: "#fff", background: `linear-gradient(135deg, ${NAVY}, ${BLUE})`, boxShadow: "0 6px 12px -6px rgba(0,0,0,.4)" }}>{(name || "?").trim().charAt(0).toUpperCase()}</div>;
}
function RowIdentity({ name, rank, total, extra, compact = false, suffix = "", photo = "" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: compact ? 8 : 12, padding: "0 8px 0 4px", minWidth: 0 }}>
      <div style={{ position: "relative", flex: "none" }}>
        <Avatar name={name} photo={photo} size={compact ? 32 : 48} radius={compact ? 11 : 16} fs={compact ? 18 : 22} />
        {rank === 0 && <span style={{ position: "absolute", top: compact ? -5 : -9, right: compact ? -5 : -9, width: compact ? 15 : 22, height: compact ? 15 : 22, borderRadius: 99, display: "grid", placeItems: "center", fontSize: compact ? 9 : 13, fontWeight: 900, lineHeight: 1, background: T.accent, color: T.onAccent, border: `${compact ? 1.5 : 2}px solid ${T.navy}` }}>★</span>}
      </div>
      <div style={{ minWidth: 0 }}>
        <div title={name} style={{ ...ellipsis, fontSize: compact ? 17 : 19, fontWeight: 900, color: NAVY, lineHeight: 1.2 }}>{name}</div>
        <div style={{ ...ellipsis, fontSize: compact ? 13.5 : 15, lineHeight: 1.2, color: SLATE[500] }}>Total {rp(total)}{suffix}</div>
        {extra}
      </div>
    </div>
  );
}

/* ───────── timeline ───────── */
function LinkChip({ cur, prev, fromYr }) {
  const d = prev && prev.rep && prev.actual > 0 ? pctDelta(cur.actual, prev.actual) : null;
  if (d === null) return <div style={{ padding: "4px 12px", borderRadius: 99, background: "#fff", border: `2px solid ${SLATE[300]}`, color: SLATE[400], fontWeight: 900, fontSize: 17, boxShadow: "0 4px 10px rgba(0,0,0,.12)" }}>—</div>;
  const up = d >= 0, col = up ? GREEN : "#DC2626";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 99, background: "#fff", border: `2px solid ${col}`, color: col, boxShadow: "0 8px 16px -6px rgba(0,0,0,.3)", whiteSpace: "nowrap" }}>
      <span style={{ fontSize: 18, fontWeight: 900 }}>{up ? "▲" : "▼"} {Math.abs(d) > 999 ? ">999" : Math.abs(d).toFixed(0)}%</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: SLATE[500] }}>vs {fromYr}</span>
    </div>
  );
}

/** daftar ringkas SEMUA item: 1 kolom bila <=3 item, 2 kolom bila lebih (tidak ada "+N lainnya") */
function MiniList({ items, twoAbove = 7 }) {
  // sedikit personel: satu kolom, urutan ke bawah. Banyak personel: dua kolom, isi kolom kiri dulu dari atas ke bawah, baru kolom kanan
  const two = items.length > twoAbove;
  const perCol = Math.ceil(items.length / 2);
  return (
    <div style={{ display: "grid", gridTemplateColumns: two ? "1fr 1fr" : "1fr", ...(two ? { gridAutoFlow: "column", gridTemplateRows: `repeat(${perCol}, auto)` } : {}), gap: two ? "3px 16px" : "6px 0" }}>
      {items.map((x, k) => (
        <div key={k} title={`${x.name} · ${x.right}`} style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, height: two ? 24 : 30 }}>
          <span style={{ ...ellipsis, flex: 1, fontSize: two ? 15 : 18, fontWeight: 700, color: SLATE[800] }}>{x.name}</span>
          <span style={{ flex: "none", fontSize: x.small ? (two ? 13 : 15) : two ? 15 : 18, fontWeight: x.small ? 700 : 900, color: x.color, whiteSpace: "nowrap" }}>{x.right}</span>
          {x.delta != null && <span style={{ flex: "none", fontSize: 13, fontWeight: 900, color: x.delta >= 0 ? GREEN : "#DC2626" }}>{x.delta >= 0 ? "▲" : "▼"}</span>}
        </div>))}
    </div>
  );
}

function YearTimeline({ yearData }) {
  const logs = yearData.filter((d) => d.actual > 0).map((d) => Math.log10(d.actual));
  const lo = logs.length ? Math.min(...logs) : 0, hi = logs.length ? Math.max(...logs) : 1;
  const size = (v) => (v > 0 && hi > lo ? 118 + ((Math.log10(v) - lo) / (hi - lo)) * 24 : 124);
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8, padding: "0 20px" }}>
      <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20, height: 156, flex: "none" }}>
        <div style={{ position: "absolute", height: 6, borderRadius: 99, left: "16.66%", right: "16.66%", top: "calc(50% - 3px)", background: `linear-gradient(90deg, ${YEAR_COLORS.join(",")})`, opacity: 0.45 }} />
        {[1, 2].map((k) => (
          <div key={k} style={{ position: "absolute", zIndex: 20, left: `${(k * 100) / 3}%`, top: "50%", transform: "translate(-50%,-50%)" }}><LinkChip cur={yearData[k]} prev={yearData[k - 1]} fromYr={yearData[k - 1].yr} /></div>
        ))}
        {yearData.map((d, i) => {
          const c = YEAR_COLORS[i], s = size(d.actual), W = s + 14, R = 46, C = 2 * Math.PI * R, v = Math.min(Math.max(d.ach, 0), 100);
          return (
            <div key={d.yr} style={{ position: "relative", zIndex: 10, display: "grid", placeItems: "center" }}>
              <div style={{ position: "relative", width: W, height: W }}>
                <svg viewBox="0 0 100 100" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", transform: "rotate(-90deg)" }}>
                  <circle cx="50" cy="50" r={R} fill="white" stroke={`${c}26`} strokeWidth="5" />
                  {d.rep && d.target > 0 && <circle cx="50" cy="50" r={R} fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${(v / 100) * C} ${C}`} />}
                </svg>
                <div style={{ position: "absolute", inset: 10, borderRadius: 999, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 900, lineHeight: 1.15, background: `radial-gradient(circle at 30% 25%, ${c}cc, ${c})`, boxShadow: "0 10px 20px -8px rgba(0,0,0,.45)" }}>
                  {(() => { const label = d.rep ? rp(d.actual) : "-", inner = W - 20 - 16; const fs = Math.max(13, Math.min(20, Math.floor(inner / (label.length * 0.62)))); return <span style={{ fontSize: fs, padding: "0 4px", whiteSpace: "nowrap" }}>{label}</span>; })()}
                  <span style={{ fontSize: 13, fontWeight: 600, opacity: 0.8 }}>realisasi</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20, flex: "none" }}>
        {yearData.map((d, i) => (
          <div key={d.yr} style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 38, fontWeight: 900, lineHeight: 1, color: YEAR_COLORS[i] }}>{d.yr}</span>
              {d.rep && d.target > 0
                ? <span style={{ padding: "2px 10px", borderRadius: 99, fontSize: 15, fontWeight: 800, background: d.ach >= 100 ? "#d1fae5" : "#ffe4e6", color: d.ach >= 100 ? "#065f46" : "#9f1239" }}>{d.ach >= 100 ? "Tercapai" : "Belum"} · {fmtAch(d.ach)}</span>
                : d.rep ? <span style={{ padding: "2px 10px", borderRadius: 99, fontSize: 15, fontWeight: 800, background: SLATE[100], color: SLATE[500] }}>Tanpa target</span> : null}
            </div>
            <div style={{ fontSize: 15, color: SLATE[500], marginTop: 2 }}>{d.rep && d.target > 0 ? `Target ${rp(d.target)}` : " "}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20, flex: 1, minHeight: 0, paddingBottom: 4 }}>
        {yearData.map((d, i) => {
          const c = YEAR_COLORS[i];
          const sales = d.sList.map((sp) => { const t = toNum(sp.targetProfit || sp.targetVal), a = toNum(sp.actualVal); return { name: txt(sp.salesName), act: a, hasT: t > 0, ach: t > 0 ? (a / t) * 100 : 0 }; }).filter((x) => x.name); // urutan nama = urutan saat penginputan
          return (
            <div key={d.yr} style={{ ...card, borderTop: `4px solid ${c}`, padding: "10px 16px 8px", display: "flex", flexDirection: "column", gap: 10, minHeight: 0, overflow: "hidden" }}>
              {sales.length ? (
                <div style={{ flex: "none" }}>
                  <SectionTitle color={BLUE} right={`${sales.length} personel`}>Tim Sales</SectionTitle>
                  <MiniList twoAbove={d.innovations ? 4 : 7} items={sales.map((x) => ({ name: x.name, right: x.hasT ? fmtAch(x.ach) : x.act > 0 ? rp(x.act) : "—", small: !x.hasT && x.act > 0, color: !x.hasT ? SLATE[400] : x.ach >= 100 ? GREEN : T.warn }))} />
                  {sales.some((x) => !x.hasT && x.act > 0) && <div style={{ fontSize: 12, color: SLATE[400], marginTop: 3, fontStyle: "italic" }}>Abu-abu = realisasi, tanpa target</div>}
                </div>
              ) : null}
              {d.innovations ? (
                <div style={{ flex: "none", marginTop: "auto" }}>
                  <SectionTitle color={BLUE}>Inovasi</SectionTitle>
                  <div style={{ borderRadius: 10, padding: "6px 10px", background: `${c}14`, borderLeft: `3px solid ${c}` }} title={d.innovations}>
                    <div style={{ fontSize: d.innovations.length <= 140 ? 15.5 : d.innovations.length <= 240 ? 14 : 13, color: SLATE[700], lineHeight: 1.3, whiteSpace: "pre-line", ...clamp(9) }}>{d.innovations}</div>
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────── builder slide ───────── */
/** kepadatan baris: 0 = lega (<=5 baris), 1 = sedang (6-7), 2 = rapat (8+). Semua baris selalu tampil di SATU slide. */
export const densityOf = (n) => (n <= 5 ? 0 : n <= 7 ? 1 : 2);


/* ───────── produk / brand yang dipegang satu sales (popup detail) ───────── */
// tampilan: "kolom" (per tahun berdampingan) | "fokus" (tahun terakhir + baru / ▲▼) | "tabel" (brand × tahun) | "batang" (batang tahun terakhir vs tahun lalu)
export const BRAND_VIEW_DEFAULT = "tabel"; // dipilih: tabel brand × tahun
const brandView = () => (typeof window !== "undefined" && window.__brandView) || BRAND_VIEW_DEFAULT;
const MAXB = 11;
function brandRows(prodYrs) {
  const map = new Map();
  for (const x of prodYrs) for (const pr of x.prods) {
    const k = String(pr.name).trim().toUpperCase(); const cur = map.get(k) || { name: pr.name, byYr: {}, has: {}, tot: 0 };
    cur.has[x.yr] = true; if (pr.jalan > 0) { cur.byYr[x.yr] = (cur.byYr[x.yr] || 0) + pr.jalan; cur.tot += pr.jalan; } map.set(k, cur);
  }
  return [...map.values()];
}
const capList = (all, val) => {
  const list = all.length > MAXB + 1 ? all.slice(0, MAXB) : all, more = all.slice(list.length);
  return more.length ? [...list, { name: `${more.length} brand lain`, rest: true, v: more.reduce((a, r) => a + (val(r) || 0), 0) }] : list;
};
const fsFor = (n, base = 16) => (n <= 6 ? base + 1 : n <= 8 ? base : n <= 10 ? base - 1 : base - 2);
const Sub = ({ children }) => <div style={{ fontSize: 14, color: SLATE[500], marginBottom: 6, flex: "none" }}>{children}</div>;
const nameStyle = (strong, rest) => ({ minWidth: 0, lineHeight: 1.2, overflowWrap: "anywhere", color: rest ? SLATE[500] : SLATE[700], fontWeight: strong ? 800 : 500 });

function BrandPanel({ prodYrs }) {
  const view = brandView();
  const rows = brandRows(prodYrs);
  const last = prodYrs[prodYrs.length - 1], prev = prodYrs[prodYrs.length - 2];
  const anyVal = rows.some((r) => r.tot > 0);

  if (view === "kolom") {
    const cols = prodYrs.map((x) => {
      const all = rows.filter((r) => r.has[x.yr]).map((r) => ({ name: r.name, v: r.byYr[x.yr] || 0 })).sort((p, q) => q.v - p.v || p.name.localeCompare(q.name));
      return { ...x, total: all.length, list: capList(all, (r) => r.v) };
    });
    const n = Math.max(0, ...cols.map((c) => c.list.length)), fs = fsFor(n, 15) - (cols.length >= 3 ? 1 : 0);
    return (<>
      <Sub>Per tahun, urut dari nilai terbesar{anyVal ? " · nilai tahun berjalan" : ""}</Sub>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `repeat(${cols.length}, minmax(0,1fr))`, columnGap: 16, alignItems: "start", fontSize: fs }}>
        {cols.map((c) => (
          <div key={c.yr} style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, color: YEAR_COLORS[c.yi], fontSize: 15, paddingBottom: 3 }}>{c.yr}<span style={{ color: SLATE[400], fontWeight: 600, fontSize: 12 }}> · {c.total} brand</span></div>
            {c.list.map((r, k) => (
              <div key={r.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, padding: "4px 0", borderTop: `1px solid ${SLATE[100]}` }}>
                <span style={nameStyle(k === 0 && !r.rest, r.rest)}>{r.name}</span>{r.v > 0 ? <b style={{ whiteSpace: "nowrap", color: SLATE[800] }}>{rp(r.v)}</b> : null}
              </div>))}
          </div>))}
      </div>
    </>);
  }

  if (view === "tabel") {
    const all = [...rows].sort((p, q) => q.tot - p.tot || p.name.localeCompare(q.name));
    const list = capList(all, (r) => r.tot).map((r) => (r.rest ? { ...r, byYr: Object.fromEntries(prodYrs.map((x) => [x.yr, all.slice(MAXB).reduce((a, q) => a + (q.byYr[x.yr] || 0), 0)])), has: {} } : r));
    const fs = fsFor(list.length, 15);
    return (<>
      <Sub>{all.length} brand · urut dari total 3 tahun · "–" = tidak dipegang tahun itu</Sub>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `minmax(0,1.4fr) repeat(${prodYrs.length}, minmax(0,1fr))`, alignContent: "start", columnGap: 10, fontSize: fs }}>
        <span />{prodYrs.map((x) => <span key={x.yr} style={{ textAlign: "right", fontWeight: 900, color: YEAR_COLORS[x.yi], fontSize: 14, paddingBottom: 3 }}>{x.yr}</span>)}
        {list.map((r, k) => (
          <React.Fragment key={r.name}>
            <span style={{ ...nameStyle(k === 0 && !r.rest, r.rest), padding: "4px 0", borderTop: `1px solid ${SLATE[100]}` }}>{r.name}</span>
            {prodYrs.map((x) => { const v = r.byYr[x.yr]; return <span key={x.yr} style={{ textAlign: "right", padding: "4px 0", borderTop: `1px solid ${SLATE[100]}`, whiteSpace: "nowrap", color: v ? SLATE[800] : SLATE[300], fontWeight: v ? 700 : 400 }}>{v ? rp(v) : r.has[x.yr] ? "✓" : "–"}</span>; })}
          </React.Fragment>))}
      </div>
    </>);
  }

  // fokus & batang: tahun terakhir, dibanding tahun sebelumnya
  const cur = rows.filter((r) => r.has[last.yr]).sort((p, q) => (q.byYr[last.yr] || 0) - (p.byYr[last.yr] || 0) || p.name.localeCompare(q.name));
  const gone = prev ? rows.filter((r) => r.has[prev.yr] && !r.has[last.yr]) : [];
  const list = capList(cur.map((r) => ({ ...r, v: r.byYr[last.yr] || 0, pv: prev ? r.byYr[prev.yr] || 0 : 0, isNew: prev ? !r.has[prev.yr] : false })), (r) => r.v);
  const nNew = cur.filter((r) => prev && !r.has[prev.yr]).length;
  const tag = (r) => {
    if (r.rest || !prev) return null;
    if (r.isNew) return <span style={{ fontSize: 11, fontWeight: 800, color: "#fff", background: GREEN, borderRadius: 99, padding: "1px 7px", marginLeft: 6 }}>baru</span>;
    if (!(r.pv > 0) || !(r.v > 0)) return null;
    const d = ((r.v - r.pv) / r.pv) * 100;
    return <span style={{ fontSize: 12, fontWeight: 800, color: d >= 0 ? GREEN : "#DC2626", marginLeft: 6, whiteSpace: "nowrap" }}>{d >= 0 ? "▲" : "▼"} {Math.abs(Math.round(d))}%</span>;
  };
  const head = <Sub>{last.yr}: {cur.length} brand{prev ? ` · ${nNew} baru vs ${prev.yr}` : ""}{gone.length ? ` · ${gone.length} tidak dipegang lagi` : ""}</Sub>;
  const goneLine = gone.length ? <div style={{ fontSize: 13, color: SLATE[500], marginTop: 8, flex: "none" }}>Dipegang {prev.yr}, tidak di {last.yr}: {gone.map((r) => r.name).join(", ")}</div> : null;

  if (view === "batang") {
    const max = Math.max(1, ...list.map((r) => Math.max(r.v || 0, r.pv || 0)));
    const fs = fsFor(list.length, 15);
    return (<>
      {head}
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0,0.9fr) minmax(0,1.3fr) auto", columnGap: 10, rowGap: 5, alignContent: "start", alignItems: "center", fontSize: fs }}>
        {list.map((r, k) => (
          <React.Fragment key={r.name}>
            <span style={nameStyle(k === 0 && !r.rest, r.rest)}>{r.name}{r.isNew ? tag(r) : null}</span>
            <div style={{ position: "relative", height: 14 }}>
              {prev && r.pv > 0 ? <div title={`${prev.yr}: ${rp(r.pv)}`} style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(r.pv / max) * 100}%`, border: `1.5px dashed ${SLATE[400]}`, borderRadius: 3 }} /> : null}
              <div style={{ position: "absolute", left: 0, top: 2, bottom: 2, width: `${((r.v || 0) / max) * 100}%`, background: YEAR_COLORS[last.yi], borderRadius: 3, minWidth: r.v > 0 ? 3 : 0 }} />
            </div>
            <b style={{ whiteSpace: "nowrap", color: SLATE[800], textAlign: "right" }}>{r.v > 0 ? rp(r.v) : ""}</b>
          </React.Fragment>))}
      </div>
      {prev ? <div style={{ fontSize: 12.5, color: SLATE[500], marginTop: 6, display: "flex", gap: 14, flex: "none" }}>
        <span><i style={{ display: "inline-block", width: 12, height: 8, background: YEAR_COLORS[last.yi], borderRadius: 2, marginRight: 4 }} />{last.yr}</span>
        <span><i style={{ display: "inline-block", width: 12, height: 8, border: `1.5px dashed ${SLATE[400]}`, borderRadius: 2, marginRight: 4 }} />{prev.yr}</span>
      </div> : null}
      {goneLine}
    </>);
  }

  // fokus (bawaan)
  const fs = fsFor(list.length, 17);
  return (<>
    {head}
    <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", columnGap: 12, alignContent: "start", fontSize: fs }}>
      {list.map((r, k) => (
        <React.Fragment key={r.name}>
          <span style={{ ...nameStyle(k === 0 && !r.rest, r.rest), padding: "5px 0", borderTop: `1px solid ${SLATE[100]}` }}>{r.name}{tag(r)}</span>
          <b style={{ whiteSpace: "nowrap", color: SLATE[800], textAlign: "right", padding: "5px 0", borderTop: `1px solid ${SLATE[100]}` }}>{r.v > 0 ? rp(r.v) : ""}</b>
        </React.Fragment>))}
    </div>
    {goneLine}
  </>);
}

export function buildSalesSlides(data, { mode = "OMZET", plantName = "" } = {}) {
  applyTheme(plantName); // warna identitas per entitas
  if (data.needsPlant) {
    return [{ id: "plant", label: "Pilih plant", node: <div style={{ height: "100%", display: "grid", placeItems: "center" }}><Empty hint="Data berisi lebih dari satu plant — pilih plant dulu agar angka tidak tercampur.">Plant belum dipilih</Empty></div> }];
  }
  const salesType = mode === "PROFIT" ? profitWord(plantName) : "Omzet"; // "Gross Profit" hanya Cikarang
  const y = data.years;

  const yearData = YEARS.map((yr) => {
    const m = y[yr].metrics || {};
    const sList = Array.isArray(m.salesPerformances) ? m.salesPerformances : [];
    const actual = sList.reduce((a, s) => a + toNum(s.actualVal), 0);
    const target = sList.reduce((a, s) => a + toNum(s.targetProfit || s.targetVal), 0);
    return {
      yr, rep: y[yr].hasData, sList, products: productsOf(m), actual, target, ach: target > 0 ? (actual / target) * 100 : 0,
      innovations: txt(m.branchInnovations), supportEval: txt(m.salesSupportEvaluation), supportTarget: txt(m.salesSupportTarget), supportDist: txt(m.spDistribution).split(/\n+/).map((x) => x.trim()).filter(Boolean).join(" · "), notes: txt(m.generalNotes),
      sp: spOf(m),
      outlook: txt(m.strategicOutlook2027),
      periodTxt: periodOf(m),
    };
  });
  // urutan nama = urutan saat penginputan di tahun paling awal; tahun berikutnya mengikuti urutan itu (nama baru ditaruh di bawah)
  const nameOrder = [];
  yearData.forEach((d) => d.sList.forEach((sp) => { const n = txt(sp.salesName); if (n && !nameOrder.includes(n)) nameOrder.push(n); }));
  const orderIdx = (n) => { const i = nameOrder.indexOf(txt(n)); return i < 0 ? 9999 : i; };
  yearData.forEach((d) => { d.sList = d.sList.map((x, i) => [x, i]).sort((a, b) => orderIdx(a[0].salesName) - orderIdx(b[0].salesName) || a[1] - b[1]).map((x) => x[0]); });
  // foto per nama: ambil yang terbaru (tahun paling akhir yang punya foto)
  const photoOf = {};
  yearData.forEach((d) => d.sList.forEach((sp) => { const n = txt(sp.salesName), ph = txt(sp.photo); if (n && /^data:image\//.test(ph)) photoOf[n] = ph; }));
  const totalAct = yearData.reduce((a, d) => a + d.actual, 0), totalTgt = yearData.reduce((a, d) => a + d.target, 0);
  const totalAch = totalTgt > 0 ? (totalAct / totalTgt) * 100 : 0;
  const maxYearVal = Math.max(...yearData.flatMap((d) => [d.actual, d.target]), 1);

  const names = new Set(); const agg = {}; const matrix = {};
  yearData.forEach((d, yi) => d.sList.forEach((s) => {
    const name = txt(s.salesName); if (!name) return;
    names.add(name);
    const t = toNum(s.targetProfit || s.targetVal), a = toNum(s.actualVal);
    agg[name] = agg[name] || { name, actual: 0, target: 0 }; agg[name].actual += a; agg[name].target += t;
    matrix[name] = matrix[name] || { name, total: 0, cells: [null, null, null] };
    const cell = matrix[name].cells[yi] || { tgt: 0, act: 0, note: "" };
    cell.tgt += t; cell.act += a;
    const note = txt(s.note); if (note && !cell.note.includes(note)) cell.note = cell.note ? `${cell.note} · ${note}` : note;
    matrix[name].cells[yi] = cell; matrix[name].total += a;
  }));
  const topSales = Object.values(agg).map((s) => ({ ...s, ach: s.target > 0 ? (s.actual / s.target) * 100 : 0 })); // urutan = urutan input
  const salesRows = Object.values(matrix); // urutan = urutan saat penginputan
  const bestSalesName = salesRows.length ? salesRows.reduce((a, r) => (r.total > a.total ? r : a), salesRows[0]).name : null;

  const prodAgg = {}; const prodMatrix = {};
  yearData.forEach((d, yi) => d.products.forEach((p) => {
    prodAgg[p.name] = (prodAgg[p.name] || 0) + p.jalan;
    prodMatrix[p.name] = prodMatrix[p.name] || { name: p.name, total: 0, cells: [null, null, null] };
    const cell = prodMatrix[p.name].cells[yi] || { cur: 0, prev: 0 };
    cell.cur += p.jalan; cell.prev += p.lalu; prodMatrix[p.name].cells[yi] = cell; prodMatrix[p.name].total += p.jalan;
  }));
  const prodList = Object.entries(prodAgg).map(([name, val]) => ({ name, val })).sort((a, b) => b.val - a.val);
  const topProd = prodList.slice(0, 4); const other = prodList.slice(4).reduce((a, p) => a + p.val, 0);
  if (other > 0) topProd.push({ name: "Lainnya", val: other });
  const prodTotal = topProd.reduce((a, p) => a + p.val, 0);
  let acc = 0;
  const pieBg = prodTotal > 0 ? `conic-gradient(${topProd.map((p, i) => { const s = acc; acc += (p.val / prodTotal) * 100; return `${PIE_COLORS[i % 5]} ${s}% ${acc}%`; }).join(", ")})` : SLATE[200];
  const prodRows = Object.values(prodMatrix).sort((a, b) => b.total - a.total);
  const prodGrand = prodRows.reduce((a, r) => a + r.total, 0);

  const fut = collectByDept(y[2027], ["strategicOutlook2027", "outlook2027", "futureOutlook", "generalNotes"]);
  // Rencana dari form 2027, plus "Strategic Outlook & Issue 2027" yang diisi di form 2024–2026 (sebelumnya hanya dipakai bila form 2027 kosong)
  const outlook2027 = fut.length ? fut.map((o) => String(o.value)).join("\n\n") : "";
  const norm = (t) => String(t).replace(/\s+/g, " ").trim().toLowerCase();
  const pastIssues = [];
  for (const d of yearData.slice().reverse()) if (d.outlook && norm(d.outlook) !== norm(outlook2027) && !pastIssues.some((x) => norm(x.text) === norm(d.outlook))) pastIssues.push({ yr: d.yr, text: d.outlook });
  // Peluang & Tantangan 2027 (form "Masa Depan" 2027) — sebelumnya tidak ikut tampil di deck Sales
  const listOf = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => txt(typeof x === "string" ? x : x?.title || x?.text)).filter(Boolean);
  const pick27 = (key) => {
    const out = [];
    for (const e of Object.values(y[2027]?.byDept || {})) {
      const r = e.report || {};
      for (const t of listOf(r[key]?.length ? r[key] : e.metrics?.[key])) if (!out.includes(t)) out.push(t);
    }
    return out;
  };
  const opp2027 = pick27("opportunities"), chal2027 = pick27("challenges");
  // ukuran huruf mengikuti panjang teks supaya teks panjang tetap tampil utuh (sisanya bisa di-scroll)
  const fitFs = (len, big, small) => (len <= 250 ? big : len <= 500 ? Math.round(big * 0.86) : len <= 900 ? Math.round(big * 0.74) : len <= 1500 ? Math.round(big * 0.64) : small);

  const bar = (children, extra) => <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 12, ...extra }}>{children}</div>;
  const BigStat = ({ icon, value, label }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 44, height: 44, borderRadius: 99, background: "rgba(255,255,255,.15)", display: "grid", placeItems: "center", flex: "none" }}><Icon name={icon} size={22} color="#fff" /></div>
      <div><div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1 }}>{value}</div><div style={{ fontSize: 16, color: "rgba(255,255,255,.85)", marginTop: 4 }}>{label}</div></div>
    </div>
  );

  /* ───── Ringkasan: semua isian Sales versi singkat (netral: tanpa peringkat per orang) ───── */
  const repYears = yearData.filter((d) => d.rep && (d.target > 0 || d.actual > 0));
  const aboveN = topSales.filter((x) => x.target > 0 && x.ach >= 100).length;
  const prodNames = prodList.filter((x) => x.name && x.name !== "Lainnya");
  const spLatest = yearData.slice().reverse().find((d) => ["quotation", "so", "pr", "sample", "newCust"].some((k) => d.sp[k] !== null) || d.sp.sat);
  const innovN = yearData.reduce((n, d) => n + pointsOf(d.innovations).length, 0);
  const innovYrs = yearData.filter((d) => d.innovations).map((d) => d.yr);
  const evalLatest = yearData.slice().reverse().find((d) => d.supportEval);
  const notesLatest = yearData.slice().reverse().find((d) => d.notes);
  // teks keterangan ditampilkan UTUH (bukan hanya baris pertama: baris pertama sering cuma judul seperti "Internal:")
  const fullTxt = (t) => String(t || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const focus27 = fullTxt(outlook2027) || opp2027.join("\n") || (pastIssues[0] ? fullTxt(pastIssues[0].text) : "");
  const partYr = yearData.find((d) => d.periodTxt);
  const sumTiles = [
    names.size ? { icon: "users", label: "Tim sales", value: `${names.size} orang`, sub: topSales.some((x) => x.target > 0) ? `${aboveN} di atas target (gabungan 3 tahun)` : "" } : null,
    prodNames.length ? { icon: "box", label: "Produk / brand", value: `${prodNames.length} brand`, sub: `terbesar ${prodNames[0].name}` } : null,
    spLatest ? { icon: "chart", label: `Sales support ${spLatest.yr}`, value: spLatest.sp.quotation !== null ? `${nf(spLatest.sp.quotation)} quotation` : spLatest.sp.so !== null ? `${nf(spLatest.sp.so)} sales order` : spLatest.sp.sat || "-",
      sub: [spLatest.sp.so !== null && spLatest.sp.quotation !== null ? `${nf(spLatest.sp.so)} SO` : null, spLatest.sp.newCust !== null ? `${nf(spLatest.sp.newCust)} customer baru` : null, spLatest.sp.sat && (spLatest.sp.quotation !== null || spLatest.sp.so !== null) ? `kepuasan ${spLatest.sp.sat}` : null].filter(Boolean).join(" · ") } : null,
    innovN ? { icon: "bolt", label: "Inovasi", value: `${innovN} program`, sub: innovYrs.join(", ") } : null,
  ].filter(Boolean);
  const sumNotes = [
    evalLatest ? { label: `Kendala sales support ${evalLatest.yr}`, text: fullTxt(evalLatest.supportEval) } : null,
    notesLatest ? { label: `Catatan ${notesLatest.yr}`, text: fullTxt(notesLatest.notes) } : null,
    focus27 ? { label: "Fokus 2027", text: focus27 } : null,
  ].filter((x) => x && x.text);
  const maxSum = Math.max(1, ...repYears.flatMap((d) => [d.target, d.actual]));
  // panjang teks terpanjang per kolom menentukan ukuran huruf & berapa ruang yang diambil kotak keterangan
  const noteLen = Math.max(0, ...sumNotes.map((n) => n.text.length + (n.text.match(/\n/g) || []).length * 40));
  const notesBig = noteLen > 160;
  const noteFs = noteLen <= 160 ? 18 : noteLen <= 320 ? 16 : noteLen <= 520 ? 14.5 : 13;
  const th = { textAlign: "right", fontSize: 15, fontWeight: 700, color: SLATE[500], padding: "0 0 8px" };
  const master = (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>
      <SlideHeader icon={<Icon name="chart" size={22} color={LIME} />} title="Ringkasan Sales" subtitle={`${salesType} · semua isian 2024–2026 dalam satu halaman, rinciannya di slide berikutnya`} />
      {repYears.length ? (
        <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 16, flex: notesBig ? "0 0 236px" : "1 1 0", minHeight: 0 }}>
          <div style={{ ...card, padding: "16px 22px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
              <thead><tr><th style={{ ...th, textAlign: "left" }}>Tahun</th><th style={th}>Target</th><th style={th}>Aktual</th><th style={th}>Capaian</th><th style={th}>vs tahun lalu</th></tr></thead>
              <tbody>
                {repYears.map((d) => { const yi = YEARS.indexOf(d.yr), prev = yi > 0 ? yearData[yi - 1] : null, last = d === repYears[repYears.length - 1]; return (
                  <tr key={d.yr} style={{ borderTop: `1px solid ${SLATE[200]}`, fontSize: 23, fontWeight: last ? 900 : 600, color: last ? NAVY : SLATE[700] }}>
                    <td style={{ padding: notesBig ? "9px 0" : "16px 0" }}><span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 99, background: YEAR_COLORS[yi], marginRight: 10 }} />{d.yr}{d.periodTxt ? <span style={{ fontSize: 14, fontWeight: 600, color: SLATE[500] }}> {d.periodTxt}</span> : null}</td>
                    <td style={{ textAlign: "right" }}>{d.target > 0 ? rp(d.target) : "-"}</td>
                    <td style={{ textAlign: "right", color: last ? BLUE : undefined }}>{rp(d.actual)}</td>
                    <td style={{ textAlign: "right" }}>{d.target > 0 ? fmtAch(d.ach) : "-"}</td>
                    <td style={{ textAlign: "right" }}>{prev && prev.rep && prev.actual > 0 ? <DeltaChip cur={d.actual} prev={prev.actual} /> : <span style={{ fontSize: 15, color: SLATE[400] }}>—</span>}</td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          <div style={{ ...card, padding: "14px 22px", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 17, fontWeight: 800, color: NAVY }}>Target vs aktual</span>
              <span style={{ display: "flex", gap: 14, fontSize: 14, color: SLATE[500] }}><span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: SLATE[300] }} />Target</span><span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: BLUE }} />Aktual</span></span>
            </div>
            <div style={{ flex: 1, minHeight: 150, display: "flex", alignItems: "flex-end", justifyContent: "space-around", borderBottom: `1px solid ${SLATE[200]}`, paddingTop: 10 }}>
              {repYears.map((d) => (
                <div key={d.yr} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", justifyContent: "flex-end", minHeight: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: SLATE[700], marginBottom: 4 }}>{d.target > 0 ? fmtAch(d.ach) : ""}</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: "100%", minHeight: 0 }}>
                    <div style={{ width: 34, borderRadius: "6px 6px 0 0", background: SLATE[300], height: `${Math.max((d.target / maxSum) * 100, 2)}%` }} />
                    <div style={{ width: 34, borderRadius: "6px 6px 0 0", background: BLUE, height: `${Math.max((d.actual / maxSum) * 100, 2)}%` }} />
                  </div>
                </div>))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-around", paddingTop: 6, fontSize: 16, fontWeight: 900, color: SLATE[700] }}>{repYears.map((d) => <span key={d.yr}>{d.yr}</span>)}</div>
          </div>
        </div>
      ) : null}
      {sumTiles.length ? (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${sumTiles.length}, 1fr)`, gap: 14, flex: "none" }}>
          {sumTiles.map((t) => (
            <div key={t.label} style={{ ...card, padding: "14px 18px", display: "flex", gap: 14, alignItems: "center", minWidth: 0 }}>
              <div style={{ width: 46, height: 46, borderRadius: 14, background: NAVY, display: "grid", placeItems: "center", flex: "none" }}><Icon name={t.icon} size={22} color={LIME} /></div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: SLATE[500] }}>{t.label}</div>
                <div style={{ fontSize: 24, fontWeight: 900, color: NAVY, lineHeight: 1.15 }}>{t.value}</div>
                {t.sub ? <div style={{ fontSize: 14, color: SLATE[500], lineHeight: 1.3 }}>{t.sub}</div> : null}
              </div>
            </div>))}
        </div>
      ) : null}
      {sumNotes.length ? (
        <div style={{ ...card, padding: "12px 22px", display: "grid", gridTemplateColumns: `repeat(${sumNotes.length}, 1fr)`, gap: 20, flex: notesBig ? "1 1 0" : "none", minHeight: 0 }}>
          {sumNotes.map((n, k) => (
            <div key={n.label} style={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", borderLeft: k ? `1px solid ${SLATE[200]}` : "none", paddingLeft: k ? 20 : 0 }}>
              <div style={{ flex: "none", fontSize: 14, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", color: SLATE[500], marginBottom: 4 }}>{n.label}</div>
              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", fontSize: noteFs, color: SLATE[800], lineHeight: 1.38, whiteSpace: "pre-line" }}>{n.text}</div>
            </div>))}
        </div>
      ) : null}
      <div style={{ flex: "none", fontSize: 13, color: SLATE[500] }}>{partYr ? `${partYr.yr} ${partYr.periodTxt.replace("\u00a0", " ")} · ` : ""}Angka per tahun sesuai input; rincian tim, produk, sales support, dan outlook ada di slide berikutnya.</div>
    </div>
  );

  const rowBoxFor = (lvl) => (lvl === 0
    ? { display: "grid", gridTemplateColumns: "250px 1fr 1fr 1fr", gap: 12, ...card, padding: 12, alignItems: "stretch", flex: "1 1 0", minHeight: 0, maxHeight: 230, overflow: "hidden" }
    : { display: "grid", gridTemplateColumns: "230px 1fr 1fr 1fr", gap: 10, ...card, borderRadius: 12, padding: lvl === 1 ? "6px 10px" : "3px 8px", alignItems: "stretch", flex: "1 1 0", minHeight: 0, overflow: "hidden" });
  const rowBox = rowBoxFor(0);
  const listFor = (lvl) => ({ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: lvl === 0 ? 12 : lvl === 1 ? 8 : 5 });
  const list = listFor(0);

  const teamLvl = densityOf(salesRows.length);
  const teamView = (pick) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
      <SlideHeader icon={<Icon name="users" size={22} color={LIME} />} title="Tim Sales" subtitle={`Pencapaian per personel / brand · ${salesRows.length} personel · ${salesType} oriented${bestSalesName && salesRows.length > 1 ? " · ★ total terbesar 3 tahun" : ""} · klik nama untuk detail`} />
      <YearColHeaders yearData={yearData} label="Sales / Brand" sub="sesuai urutan input" idW={teamLvl ? 230 : 250} />
      <div style={listFor(teamLvl)}>
        {salesRows.length ? salesRows.map((row, ri) => (
          <div key={row.name} role="button" tabIndex={0} title={`Lihat detail ${row.name}`} onClick={() => pick(row.name)} onKeyDown={(e) => { if (e.key === "Enter") pick(row.name); }} style={{ ...rowBoxFor(teamLvl), cursor: "pointer" }}>
            <RowIdentity name={row.name} photo={photoOf[row.name]} rank={row.name === bestSalesName ? 0 : ri + 1} total={row.total} compact={teamLvl > 0} />
            {row.cells.map((cell, yi) => {
              if (!cell) return <EmptyCell key={yi} />;
              const hasT = cell.tgt > 0, ach = hasT ? (cell.act / cell.tgt) * 100 : 0, ok = hasT && ach >= 100, prev = yi > 0 ? row.cells[yi - 1] : null;
              const noT = (sz) => <div style={{ width: sz, height: sz, borderRadius: 99, border: `2px dashed ${SLATE[300]}`, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800, color: SLATE[400], flex: "none" }}>—</div>;
              if (teamLvl > 0) return (
                <div key={yi} style={{ borderRadius: 10, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${YEAR_COLORS[yi]}`, padding: "0 10px", display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                  {hasT ? <MiniRing pct={ach} color={ok ? GREEN : T.warn} size={teamLvl === 1 ? 50 : 42} fs={teamLvl === 1 ? 13 : 11} /> : noT(teamLvl === 1 ? 50 : 42)}
                  <div style={{ minWidth: 0, flex: 1 }} title={cell.note || undefined}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <span style={{ ...ellipsis, fontSize: teamLvl === 1 ? 20 : 17, lineHeight: 1.15, fontWeight: 900, color: NAVY }}>{rp(cell.act)}</span><DeltaChip sm={teamLvl === 2} cur={cell.act} prev={prev ? prev.act : 0} />
                    </div>
                    <div style={{ ...ellipsis, fontSize: teamLvl === 1 ? 14 : 13, lineHeight: 1.2, color: SLATE[500] }}>{hasT ? <>Target {rp(cell.tgt)} · <b style={{ color: ok ? "#065f46" : T.warnText }}>{ok ? "Tercapai" : "Belum tercapai"}</b></> : "Tanpa target"}</div>
                    {cell.note && teamLvl === 1 && <div style={{ ...ellipsis, fontSize: 14, fontStyle: "italic", color: SLATE[500] }}>“{cell.note}”</div>}
                  </div>
                </div>);
              return (
                <div key={yi} style={{ borderRadius: 12, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${YEAR_COLORS[yi]}`, padding: "0 12px", display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                  {hasT ? <MiniRing pct={ach} color={ok ? GREEN : T.warn} /> : noT(72)}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ ...ellipsis, fontSize: 21, fontWeight: 900, color: NAVY }}>{rp(cell.act)}</span><DeltaChip cur={cell.act} prev={prev ? prev.act : 0} />
                    </div>
                    <div style={{ fontSize: 15, color: SLATE[500] }}>{hasT ? `Target ${rp(cell.tgt)}` : "Tanpa target"}</div>
                    {hasT ? <span style={{ display: "inline-block", marginTop: 2, padding: "1px 8px", borderRadius: 99, fontSize: 14, fontWeight: 800, background: ok ? "#d1fae5" : T.warnBg, color: ok ? "#065f46" : T.warnText }}>{ok ? "Tercapai" : "Belum tercapai"}</span> : null}
                    {cell.note && <div title={cell.note} style={{ ...ellipsis, fontSize: 15, fontStyle: "italic", color: SLATE[500], marginTop: 2 }}>“{cell.note}”</div>}
                  </div>
                </div>);
            })}
          </div>)) : <div style={{ padding: "40px 0", textAlign: "center" }}><Dash /></div>}
      </div>
    </div>
  );

  /* Top 3 produk per sales — satu slide per tahun yang punya data sales (urutan nama sama di semua tahun) */
  const MIN_P = 3;
  const perSalesFor = (spYear) => {
    if (!spYear) return [];
    const map = new Map();
    spYear.sList.forEach((s) => {
      const name = txt(s.salesName); if (!name) return;
      const e = map.get(name) || { name, act: 0, tgt: 0, prods: new Map() };
      e.act += toNum(s.actualVal); e.tgt += toNum(s.targetProfit || s.targetVal);
      (Array.isArray(s.topProducts) ? s.topProducts : []).forEach((p) => {
        const pn = txt(p?.productName); if (!pn) return;
        const [pr] = productsOf({ salesPerformances: [{ topProducts: [p] }] });
        const k = pn.toLowerCase(), c = e.prods.get(k) || { name: pn, lalu: 0, jalan: 0 };
        c.lalu += pr ? pr.lalu : 0; c.jalan += pr ? pr.jalan : 0; e.prods.set(k, c);
      });
      map.set(name, e);
    });
    return [...map.values()].map((e) => ({ ...e, prods: [...e.prods.values()].sort((a, b) => b.jalan - a.jalan), ach: e.tgt > 0 ? (e.act / e.tgt) * 100 : 0 }));
  };
  /* Top 3 produk per sales: SATU slide, kolom = tahun (2024-2026), baris = sales (urutan input sama di semua tahun); >5 sales dibagi halaman */
  const spByYear = yearData.map((d) => new Map(perSalesFor(d).map((e) => [e.name, e])));
  const spNames = nameOrder.filter((n) => spByYear.some((m) => m.has(n)));
  const spTotal = (n) => spByYear.reduce((a, m) => a + (m.get(n)?.act || 0), 0);
  const spBest = spNames.length ? spNames.reduce((a, n) => (spTotal(n) > spTotal(a) ? n : a), spNames[0]) : null;
  const SP_PER_PAGE = 5;
  const spPages = Math.max(1, Math.ceil(spNames.length / SP_PER_PAGE));
  const salesProductSlides = Array.from({ length: spPages }, (_, pg) => {
    const names = spNames.slice(pg * SP_PER_PAGE, (pg + 1) * SP_PER_PAGE);
    const node = (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
        <SlideHeader icon={<Icon name="box" size={22} color={LIME} />} title="Top 3 Produk per Sales" subtitle={spNames.length ? `Tiga produk andalan tiap personel, per tahun 2024–2026 · ${spNames.length} personel${spPages > 1 ? ` · halaman ${pg + 1}/${spPages}` : ""} · urutan sama dengan input` : "Belum ada data sales"} />
        {spNames.length ? (<>
          <YearColHeaders yearData={yearData} label="Sales / Brand" sub="3 produk teratas per tahun" idW={250} />
          <div style={listFor(0)}>
            {names.map((name) => (
              <div key={name} style={rowBoxFor(0)}>
                <RowIdentity name={name} photo={photoOf[name]} rank={name === spBest ? 0 : 1} total={spTotal(name)} />
                {yearData.map((d, yi) => {
                  const e = spByYear[yi].get(name);
                  if (!e) return <EmptyCell key={yi} />;
                  const top = e.prods.slice(0, MIN_P), c = YEAR_COLORS[yi];
                  return (
                    <div key={yi} style={{ borderRadius: 12, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${c}`, padding: "6px 10px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 3, minWidth: 0 }}>
                      {Array.from({ length: MIN_P }, (_, i) => top[i] || null).map((pr, i) => pr ? (
                        <div key={i} title={`${pr.name} · berjalan ${rp(pr.jalan)} · tahun lalu ${rp(pr.lalu)}`} style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                          <span style={{ fontSize: 14, fontWeight: 900, color: SLATE[400], flex: "none", width: 22 }}>#{i + 1}</span>
                          <span style={{ ...ellipsis, flex: 1, fontSize: 17, fontWeight: 800, color: NAVY }}>{pr.name}</span>
                          {(pr.jalan > 0 || pr.lalu > 0) ? <><span style={{ fontSize: 15, fontWeight: 800, color: pr.jalan >= pr.lalu ? GREEN : "#DC2626", whiteSpace: "nowrap" }}>{pr.jalan >= pr.lalu ? "▲ " : "▼ "}{rp(pr.jalan)}</span></> : null}
                        </div>
                      ) : null)}
                    </div>);
                })}
              </div>))}
          </div>
        </>) : <div style={{ padding: "40px 0", textAlign: "center" }}><Dash /></div>}
      </div>
    );
    return { id: pg === 0 ? "salesProducts" : `salesProducts${pg + 1}`, label: spPages > 1 ? `Top 3 Produk ${pg + 1}/${spPages}` : "Top 3 Produk", node };
  });

  // Item group banyak -> dibagi beberapa slide (maks 6 baris/slide) agar tiap baris cukup tinggi dan terbaca penuh
  const PROD_PER_PAGE = 6, prodPages = Math.max(1, Math.ceil(prodRows.length / PROD_PER_PAGE));
  const productPages = Array.from({ length: prodPages }, (_, pg) => {
  const pageRows = prodRows.slice(pg * PROD_PER_PAGE, (pg + 1) * PROD_PER_PAGE);
  const prodLvl = pageRows.length <= 3 ? 0 : 1; // baris lega hanya untuk <=3 item; 4-6 item memakai baris ringkas yang pasti muat
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
      <SlideHeader icon={<Icon name="box" size={22} color={LIME} />} title="Top Produk / Item Group" subtitle={`Penjualan berjalan vs tahun lalu · ${prodRows.length} item group${prodPages > 1 ? ` · urutan ${pg * PROD_PER_PAGE + 1}–${pg * PROD_PER_PAGE + pageRows.length}` : ""}`} />
      <YearColHeaders yearData={yearData} label="Item group" sub="urut total penjualan" idW={prodLvl ? 230 : 250} />
      <div style={listFor(prodLvl)}>
        {pageRows.length ? pageRows.map((row, rj) => {
          const ri = pg * PROD_PER_PAGE + rj;
          const share = prodGrand > 0 ? (row.total / prodGrand) * 100 : 0;
          return (
            <div key={row.name} style={rowBoxFor(prodLvl)}>
              <RowIdentity name={row.name} rank={ri} total={row.total} compact={prodLvl > 0} suffix={prodLvl > 0 ? ` · ${share.toFixed(0)}%` : ""} extra={prodLvl > 0 ? null : <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 8 }}><div style={{ width: 80, height: 6, borderRadius: 99, background: SLATE[200], overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(share, 100)}%`, background: LIME_D }} /></div><span style={{ fontSize: 14, fontWeight: 800, color: SLATE[500] }}>{share.toFixed(0)}%</span></div>} />
              {row.cells.map((cell, yi) => {
                if (!cell) return <EmptyCell key={yi} />;
                const c = YEAR_COLORS[yi], mx = Math.max(cell.cur, cell.prev, 1);
                if (prodLvl > 0) return (
                  <div key={yi} style={{ borderRadius: 10, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${c}`, padding: "2px 10px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 2, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <span style={{ ...ellipsis, fontSize: prodLvl === 1 ? 20 : 18, fontWeight: 900, color: c }}>{rp(cell.cur)}</span><DeltaChip cur={cell.cur} prev={cell.prev} base="Baseline 🚀" />
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <Track pct={(cell.cur / mx) * 100} color={c} h={5} />
                      <span style={{ fontSize: 12, color: SLATE[500], whiteSpace: "nowrap" }}>Lalu {rp(cell.prev)}</span>
                    </div>
                  </div>);
                return (
                  <div key={yi} style={{ borderRadius: 12, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${c}`, padding: "8px 12px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ ...ellipsis, fontSize: 22, fontWeight: 900, color: c }}>{rp(cell.cur)}</span><DeltaChip cur={cell.cur} prev={cell.prev} base="Baseline 🚀" />
                    </div>
                    {[["Berjalan", cell.cur, c, ""], ["Lalu", cell.prev, SLATE[400], rp(cell.prev)]].map(([l, v, col, t]) => (
                      <div key={l} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ width: 54, fontSize: 14, color: SLATE[500] }}>{l}</span><Track pct={(v / mx) * 100} color={col} />
                        <span style={{ width: 78, textAlign: "right", fontSize: 14, fontWeight: 800, color: SLATE[600], whiteSpace: "nowrap" }}>{t}</span>
                      </div>))}
                  </div>);
              })}
            </div>);
        }) : <div style={{ padding: "40px 0", textAlign: "center" }}><Dash /></div>}
      </div>
    </div>
  );
  });

  const innovation = (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
      <SlideHeader icon={<Icon name="bolt" size={22} color={LIME} />} title="Inovasi & Terobosan Komersial" subtitle="Program baru, efisiensi, dan rencana aksi dari tahun ke tahun" />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 20 }}>
        {yearData.map((d, i) => {
          const c = YEAR_COLORS[i], prev = i > 0 ? yearData[i - 1] : null;
          return (
            <div key={d.yr} style={{ ...card, position: "relative", borderRadius: 24, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
              <div style={{ padding: "16px 24px", color: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", background: `linear-gradient(135deg, ${c}, ${c}b3)` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}><div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(255,255,255,.2)", display: "grid", placeItems: "center" }}><Icon name="bolt" size={20} color="#fff" /></div><span style={{ fontSize: 36, fontWeight: 900, lineHeight: 1 }}>{d.yr}</span></div>
                <span style={{ padding: "3px 12px", borderRadius: 99, fontSize: 15, fontWeight: 800, background: "rgba(255,255,255,.2)" }}>{d.rep ? "Logged" : "Kosong"}</span>
              </div>
              <span aria-hidden style={{ position: "absolute", right: 16, top: 64, fontSize: 130, fontWeight: 900, lineHeight: 1, color: c, opacity: 0.06 }}>{String(d.yr).slice(2)}</span>
              <div style={{ position: "relative", flex: 1, minHeight: 0, padding: 24, overflow: "hidden" }}>
                {d.innovations ? (<>
                  <div style={{ fontSize: 46, lineHeight: 1, fontWeight: 900, color: c, marginBottom: -4 }}>“</div>
                  <InnovationList text={d.innovations} />
                </>) : null}
              </div>
              <div style={{ padding: "12px 24px", borderTop: `1px solid ${SLATE[100]}`, background: SLATE[50], display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div><div style={{ fontSize: 14, color: SLATE[500] }}>{salesType} {d.yr}{d.periodTxt ? ` (${d.periodTxt})` : ""}</div><div style={{ fontSize: 21, fontWeight: 900, lineHeight: 1.1, color: c }}>{d.rep ? rp(d.actual) : "-"}</div></div>
                {d.rep && <DeltaChip cur={d.actual} prev={prev ? prev.actual : 0} />}
              </div>
            </div>);
        })}
      </div>
    </div>
  );

  const spRows = [
    { key: "quotation", title: "Sales Quotation", sub: "By system (SAP)", icon: "file", g: `linear-gradient(135deg,${NAVY},${BLUE})`, note: (sp) => sp.quotationNote },
    { key: "so", title: "Sales Order", sub: "Jumlah PO diinput", icon: "chart", g: "linear-gradient(135deg,#1F5A34,#2F7A45)", note: (sp) => (sp.hk ? `${nf(sp.hk)} HK` + (sp.perDay !== null ? ` · ±${nf(sp.perDay)} PO / hari` : "") : "") },
    { key: "pr", title: "Purchase Request", sub: "Semua kategori principal", icon: "box", g: `linear-gradient(135deg,${BLUE},${NAVY})` },
    { key: "sample", title: "Sample Request", sub: "Permintaan sample", icon: "box", g: `linear-gradient(135deg,${NAVY},${BLUE})` },
    { key: "newCust", title: "Penambahan New Customer", sub: "Customer baru tahun berjalan", icon: "users", g: "linear-gradient(135deg,#1F5A34,#2F7A45)" },
    { key: "sat", title: "Customer Satisfaction", sub: "Hasil survei / penilaian", icon: "check", g: `linear-gradient(135deg,${BLUE},${NAVY})`, text: true },
  ];
  const spHas = yearData.some((d) => spRows.some((r) => (r.text ? d.sp[r.key] : d.sp[r.key] !== null)));
  const spCols = yearData.map((d, i) => ({ ...d, ci: i })).filter((d) => spRows.some((row) => (row.text ? d.sp[row.key] : d.sp[row.key] !== null)));
  const supportFigures = (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, height: "100%" }}>
      <SlideHeader icon={<Icon name="chart" size={22} color={LIME} />} title="Sales Support · Angka Kinerja" subtitle="Quotation, order, request, customer baru, dan kepuasan customer per tahun" />
      <YearColHeaders yearData={spCols} label="Indikator" sub="per tahun" />
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {spRows.filter((row) => yearData.some((d) => (row.text ? d.sp[row.key] : d.sp[row.key] !== null))).map((row) => (
          <div key={row.key} style={{ ...card, flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `230px repeat(${spCols.length}, 1fr)`, gap: 12, alignItems: "center", padding: "6px 12px 6px 8px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <div style={{ width: 40, height: 40, borderRadius: 13, display: "grid", placeItems: "center", background: row.g, flex: "none" }}><Icon name={row.icon} size={20} color="#fff" /></div>
              <div style={{ minWidth: 0 }}><div style={{ fontSize: 18, fontWeight: 900, color: NAVY, lineHeight: 1.15 }}>{row.title}</div><div style={{ fontSize: 14, color: SLATE[500] }}>{row.sub}</div></div>
            </div>
            {spCols.map((d) => {
              const yi = d.ci, v = d.sp[row.key], prev = yi > 0 ? yearData[yi - 1].sp[row.key] : null;
              const has = row.text ? !!v : v !== null;
              if (!has) return <EmptyCell key={d.yr} />;
              const note = row.note ? row.note(d.sp) : "";
              return (
                <div key={d.yr} style={{ borderRadius: 12, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${YEAR_COLORS[yi]}`, padding: "4px 14px", minWidth: 0, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, height: "100%", boxSizing: "border-box", overflow: "hidden" }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: row.text ? 26 : 34, fontWeight: 900, lineHeight: 1.05, color: YEAR_COLORS[yi], ...ellipsis }}>{row.text ? v : nf(v)}</div>
                    {note ? <div style={{ fontSize: 14, color: SLATE[500], ...ellipsis }}>{note}</div> : null}
                  </div>
                  {!row.text && prev !== null && prev !== undefined ? <DeltaChip cur={v} prev={prev} /> : null}
                </div>);
            })}
          </div>))}
      </div>
    </div>
  );

  const supCols = yearData.map((d, i) => ({ ...d, ci: i })).filter((d) => d.supportDist || d.supportEval || d.supportTarget);
  const supSecs = [
    { key: "supportDist", title: "Customer Baru ke List Distribusi", icon: "users", g: `linear-gradient(135deg,${BLUE},${NAVY})`, chips: true },
    { key: "supportEval", title: "Evaluasi Kendala", icon: "flag", g: `linear-gradient(135deg, ${T.warnG[0]}, ${T.warnG[1]})` },
    { key: "supportTarget", title: "Target & Strategi", icon: "bolt", g: "linear-gradient(135deg,#1F5A34,#2F7A45)", yearPlus: true },
  ].filter((sec) => supCols.some((d) => d[sec.key]));
  const supFs = supCols.length === 1 ? 25 : supCols.length === 2 ? 22 : 19;
  // Muat-kan isi tiap tahun ke tinggi kartu: skala huruf diturunkan bertahap; bila tetap tidak muat, chip terakhir diringkas "+N lainnya".
  const supW = Math.floor((1248 - 16 * (supCols.length - 1)) / Math.max(supCols.length, 1)) - 70, supH = 440;
  const supFit = (d) => {
    const secs = supSecs.filter((sec) => d[sec.key]);
    const chipRows = (names, f) => { let rows = 1, x = 0; for (const n of names) { const w = n.length * f * 0.64 + 26; if (x > 0 && x + w > supW) { rows += 1; x = 0; } x += w + 8; } return rows; };
    const heightOf = (sc, maxChips) => secs.reduce((h, sec) => {
      const v = d[sec.key], head = 58;
      if (sec.chips) { const names = v.split(" · ").filter(Boolean).slice(0, maxChips); const f = Math.round((supFs - 3) * sc); return h + head + chipRows(names, f) * (f * 1.25 + 10) + (names.length < v.split(" · ").filter(Boolean).length ? f * 1.3 : 0) + 12; }
      // hitung per paragraf (enter di form tetap jadi baris baru), supaya teks panjang tidak terpotong
      const f = Math.round(supFs * sc), lines = String(v).split(/\n/).reduce((n, p) => n + Math.max(1, Math.ceil((p.length * f * 0.52) / supW)), 0);
      return h + head + lines * f * 1.35 + 12;
    }, 0);
    const total = d[supSecs.find((x) => x.chips)?.key]?.split(" · ").filter(Boolean).length || 0;
    const SCALES = [1, 0.9, 0.82, 0.75, 0.68, 0.62, 0.56, 0.5];
    for (const sc of SCALES) if (heightOf(sc, total) <= supH) return { sc, maxChips: total };
    // teks tetap ditampilkan utuh; yang diringkas hanya daftar nama customer (chip)
    let mc = total; while (mc > 3 && heightOf(0.5, mc) > supH) mc -= 1;
    return { sc: 0.5, maxChips: mc };
  };
  const support = (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>
      <SlideHeader icon={<Icon name="check" size={22} color={LIME} />} title="Sales Support · Catatan" subtitle="Customer baru ke list distribusi, kendala, dan target" />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `repeat(${supCols.length}, 1fr)`, gap: 16 }}>
        {supCols.map((d) => {
          const c = YEAR_COLORS[d.ci], fit = supFit(d), tFs = Math.round(supFs * fit.sc), cFs = Math.round((supFs - 3) * fit.sc);
          return (
            <div key={d.yr} style={{ ...card, borderRadius: 20, overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0, maxHeight: "100%" }}>
              <div style={{ flex: "none", padding: "12px 20px", color: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", background: `linear-gradient(135deg, ${c}, ${c}b3)` }}>
                <span style={{ fontSize: 34, fontWeight: 900, lineHeight: 1 }}>{d.yr}</span>
                <div style={{ textAlign: "right", lineHeight: 1.2 }}>
                  <div style={{ fontSize: 19, fontWeight: 900 }}>{d.rep ? rp(d.actual) : ""}</div>
                  <div style={{ fontSize: 14, opacity: 0.92 }}>{d.rep ? `Total${d.periodTxt ? " " + d.periodTxt : ""} · ${fmtAch(d.ach)} dari target` : ""}</div>
                </div>
              </div>
              <div style={{ flex: 1, minHeight: 0, padding: 16, display: "flex", flexDirection: "column", gap: 12, overflowY: "auto" }}>
                {supSecs.map((sec) => {
                  const v = d[sec.key]; if (!v) return null;
                  const chips = sec.chips ? v.split(" · ").filter(Boolean) : null;
                  return (
                    <div key={sec.key} style={{ flex: "none", borderRadius: 14, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `5px solid ${c}`, padding: "10px 16px", display: "flex", flexDirection: "column", gap: 6, overflow: "hidden" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "none" }}>
                        <span style={{ width: 30, height: 30, borderRadius: 10, display: "grid", placeItems: "center", background: sec.g, flex: "none" }}><Icon name={sec.icon} size={16} color="#fff" /></span>
                        <span style={{ fontSize: 15, fontWeight: 900, letterSpacing: 1.2, textTransform: "uppercase", color: SLATE[600] }}>{sec.yearPlus ? `${sec.title} ${d.yr + 1}` : sec.title}</span>
                      </div>
                      {chips ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignContent: "flex-start", minHeight: 0, overflow: "hidden" }}>
                          {chips.slice(0, fit.maxChips).map((n) => <span key={n} style={{ padding: "4px 12px", borderRadius: 99, fontSize: cFs, fontWeight: 800, color: NAVY, background: `${c}14`, border: `1px solid ${c}55` }}>{n}</span>)}
                          {chips.length > fit.maxChips && <span style={{ padding: "4px 10px", fontSize: cFs, fontWeight: 800, color: SLATE[500] }}>+{chips.length - fit.maxChips} lainnya</span>}
                        </div>
                      ) : <p style={{ margin: 0, fontSize: tFs, color: SLATE[700], lineHeight: 1.35, whiteSpace: "pre-line" }}>{v}</p>}
                    </div>);
                })}
              </div>
            </div>);
        })}
      </div>
    </div>
  );

  const hasNotes = yearData.some((d) => d.notes);
  const hasFuture = !!(outlook2027 || pastIssues.length || opp2027.length || chal2027.length);
  const noteYears = yearData.map((d, i) => ({ ...d, ci: i })).filter((d) => d.notes);
  const futLen = outlook2027.length + pastIssues.reduce((n, x) => n + x.text.length, 0) + [...opp2027, ...chal2027].join(" ").length;
  const futFs = fitFs(futLen, 24, 15), listFs = Math.max(14, futFs - 3);
  const FutList = ({ title, items, color, icon }) => (
    <div style={{ minWidth: 0, background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.15)", borderTop: `4px solid ${color}`, borderRadius: 14, padding: "12px 16px" }}>
      <div style={{ fontSize: 16, fontWeight: 900, color, display: "flex", alignItems: "center", gap: 8, marginBottom: 6, letterSpacing: 0.6, textTransform: "uppercase" }}><Icon name={icon} size={16} color={color} /> {title}</div>
      <ul style={{ margin: 0, paddingLeft: 20, fontSize: listFs, color: "#f1f5f9", lineHeight: 1.4, display: "grid", gap: 4 }}>{items.map((t, k) => <li key={k}>{t}</li>)}</ul>
    </div>
  );
  const outlook = (
    <div style={{ display: "grid", gridTemplateColumns: hasFuture && hasNotes ? "1.4fr 1fr" : "1fr", gap: 20, height: "100%", padding: 4 }}>
      {hasFuture ? (
      <div style={{ background: NAVY, color: "#fff", border: `1px solid ${BLUE}`, padding: 28, borderRadius: 24, boxShadow: "0 18px 40px -16px rgba(0,0,0,.5)", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: 8, background: `linear-gradient(90deg, ${BLUE}, ${LIME}, ${GREEN})` }} />
        <div style={{ position: "absolute", right: -64, top: -64, width: 288, height: 288, borderRadius: 999, background: `radial-gradient(circle, ${LIME}38, transparent 70%)` }} />
        <span aria-hidden style={{ position: "absolute", right: 24, bottom: 40, fontSize: 150, fontWeight: 900, lineHeight: 1, opacity: 0.04 }}>2027</span>
        <div style={{ position: "relative", alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, background: LIME, color: T.onAccent, padding: "8px 16px", borderRadius: 99, fontSize: 17, fontWeight: 800, flex: "none" }}><Icon name="star" size={16} color={T.onAccent} /> Final stage: Strategic Outlook 2027</div>
        <h2 style={{ position: "relative", margin: "14px 0 0", fontSize: 32, fontWeight: 900, letterSpacing: -0.5, lineHeight: 1.15, flex: "none" }}>Proyeksi Masa Depan & Fokus Inovasi 2027</h2>
        {/* isi bisa di-scroll bila sangat panjang: tidak ada teks yang dipotong */}
        <div style={{ position: "relative", flex: 1, minHeight: 0, marginTop: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
          {outlook2027 ? (
            <div style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.15)", padding: "14px 18px", borderRadius: 16 }}>
              <span style={{ fontSize: 16, color: LIME, fontWeight: 800, display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}><Icon name="star" size={16} color={LIME} /> Rencana & Harapan 2027</span>
              <p style={{ margin: 0, fontSize: futFs, color: "#f1f5f9", lineHeight: 1.45, whiteSpace: "pre-line" }}>{outlook2027}</p>
            </div>
          ) : null}
          {pastIssues.map((x) => (
            <div key={x.yr} style={{ background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.15)", padding: "14px 18px", borderRadius: 16 }}>
              <span style={{ fontSize: 16, color: LIME, fontWeight: 800, display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}><Icon name="flag" size={16} color={LIME} /> Isu & Fokus Perbaikan 2027 <span style={{ fontWeight: 600, color: SLATE[300] }}>· dari laporan {x.yr}</span></span>
              <p style={{ margin: 0, fontSize: futFs, color: "#f1f5f9", lineHeight: 1.45, whiteSpace: "pre-line" }}>{x.text}</p>
            </div>))}
          {opp2027.length || chal2027.length ? (
            <div style={{ display: "grid", gridTemplateColumns: opp2027.length && chal2027.length ? "1fr 1fr" : "1fr", gap: 12 }}>
              {opp2027.length ? <FutList title="Peluang 2027" items={opp2027} color={LIME} icon="bolt" /> : null}
              {chal2027.length ? <FutList title="Tantangan 2027" items={chal2027} color="#FCA5A5" icon="flag" /> : null}
            </div>
          ) : null}
        </div>
      </div>
      ) : null}
      {hasNotes ? (
      <div style={{ ...card, borderRadius: 24, padding: 20, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, flex: "none" }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: NAVY, display: "grid", placeItems: "center" }}><Icon name="file" size={20} color={LIME} /></div>
          <div><div style={{ fontSize: 20, fontWeight: 900, color: NAVY, lineHeight: 1 }}>Catatan & Evaluasi Bebas</div><div style={{ fontSize: 15, color: SLATE[500], marginTop: 4 }}>Dari departemen per tahun</div></div>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 10, overflowY: "auto" }}>
          {noteYears.map((d) => (
            <div key={d.yr} style={{ flex: "none", borderRadius: 12, background: SLATE[50], border: `1px solid ${SLATE[200]}`, borderLeft: `4px solid ${YEAR_COLORS[d.ci]}`, padding: 12 }}>
              <div style={{ marginBottom: 6 }}><YearTag yr={d.yr} idx={d.ci} /></div>
              <p style={{ margin: 0, fontSize: fitFs(noteYears.reduce((n, x) => n + x.notes.length, 0), 20, 14), color: SLATE[700], lineHeight: 1.4, whiteSpace: "pre-line" }}>{d.notes}</p>
            </div>))}
        </div>
      </div>
      ) : null}
    </div>
  );

  /* ───── Detail satu sales (layar penuh, dibuka dari slide Tim Sales) ───── */
  const salesDetail = (name, close) => {
    const cells = matrix[name]?.cells || [null, null, null];
    const yrs = yearData.map((d, yi) => ({ yr: d.yr, yi, period: d.periodTxt, cell: cells[yi], prods: spByYear[yi]?.get(name)?.prods || [] })).filter((x) => x.cell || x.prods.length);
    const totAct = yrs.reduce((a, x) => a + (x.cell?.act || 0), 0), totTgt = yrs.reduce((a, x) => a + (x.cell?.tgt || 0), 0);
    // capaian gabungan hanya dari tahun yang punya target (tahun tanpa target tidak ikut dihitung)
    const actWithT = yrs.reduce((a, x) => a + (x.cell && x.cell.tgt > 0 ? x.cell.act : 0), 0);
    const judged = yrs.filter((x) => x.cell && x.cell.tgt > 0), hit = judged.filter((x) => x.cell.act >= x.cell.tgt).length;
    const maxV = Math.max(1, ...yrs.flatMap((x) => [x.cell?.act || 0, x.cell?.tgt || 0]));
    const prodYrs = yrs.filter((x) => x.prods.length);
    const prodCount = prodYrs.reduce((n, x) => n + x.prods.length, 0);
    const pFs = prodCount <= 12 ? 17 : prodCount <= 24 ? 15 : 13;
    const stat = (label, value, sub) => (
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: SLATE[500] }}>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 900, color: NAVY, lineHeight: 1.15 }}>{value}</div>
        {sub ? <div style={{ fontSize: 14, color: SLATE[500] }}>{sub}</div> : null}
      </div>
    );
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%", minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flex: "none" }}>
          <Avatar name={name} photo={photoOf[name]} size={photoOf[name] ? 120 : 64} radius={photoOf[name] ? 28 : 20} fs={30} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 34, fontWeight: 900, color: NAVY, lineHeight: 1.1 }}>{name}</div>
            <div style={{ fontSize: 16, color: SLATE[500] }}>{[ENTITY, `Sales · ${salesType}`, "isian 2024–2026"].filter(Boolean).join(" · ")}</div>
          </div>
          <button type="button" onClick={close} style={{ border: `2px solid ${NAVY}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 16, borderRadius: 99, padding: "8px 18px", cursor: "pointer" }}>✕ Tutup (Esc)</button>
        </div>

        <div style={{ ...card, padding: "14px 22px", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 20, flex: "none" }}>
          {stat(`Total ${salesType === "Omzet" ? "omzet" : salesType} aktual`, rp(totAct), yrs.map((x) => x.yr).join(", "))}
          {stat("Total target", totTgt > 0 ? rp(totTgt) : "-", totTgt > 0 ? `capaian gabungan ${fmtAch((actWithT / totTgt) * 100)}${yrs.some((x) => x.cell && !(x.cell.tgt > 0)) ? " (tahun bertarget)" : ""}` : "")}
          {stat("Tahun tercapai", judged.length ? `${hit} dari ${judged.length}` : "-", judged.length ? "tahun yang ada targetnya" : "")}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: prodYrs.length ? "1.35fr 1fr" : "1fr", gap: 16, flex: 1, minHeight: 0 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 0 }}>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(${Math.max(1, yrs.filter((x) => x.cell).length)}, 1fr)`, gap: 12, flex: "none" }}>
              {yrs.filter((x) => x.cell).map((x) => { const c = x.cell, ach = c.tgt > 0 ? (c.act / c.tgt) * 100 : 0, ok = c.tgt > 0 && ach >= 100, prev = x.yi > 0 ? cells[x.yi - 1] : null; return (
                <div key={x.yr} style={{ ...card, borderTop: `6px solid ${YEAR_COLORS[x.yi]}`, borderRadius: 14, padding: "12px 16px", display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 22, fontWeight: 900, color: YEAR_COLORS[x.yi] }}>{x.yr}{x.period ? <span style={{ fontSize: 13, fontWeight: 600, color: SLATE[500] }}> {x.period}</span> : null}</span>
                    {prev && prev.act > 0 ? <DeltaChip cur={c.act} prev={prev.act} /> : null}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {c.tgt > 0 ? <MiniRing pct={ach} color={ok ? GREEN : T.warn} size={62} fs={14} /> : null}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 22, fontWeight: 900, color: NAVY, lineHeight: 1.1, whiteSpace: "nowrap" }}>{rp(c.act)}</div>
                      <div style={{ fontSize: 15, color: SLATE[500] }}>{c.tgt > 0 ? `Target ${rp(c.tgt)}` : "Tanpa target"}</div>
                    </div>
                  </div>
                  {c.tgt > 0 ? <span style={{ alignSelf: "flex-start", padding: "2px 10px", borderRadius: 99, fontSize: 14, fontWeight: 800, background: ok ? "#d1fae5" : T.warnBg, color: ok ? "#065f46" : T.warnText }}>{ok ? "Tercapai" : "Belum tercapai"}</span> : null}
                  {c.note ? <div style={{ fontSize: 15, fontStyle: "italic", color: SLATE[600], lineHeight: 1.35, whiteSpace: "pre-line" }}>“{c.note}”</div> : null}
                </div>); })}
            </div>
            {yrs.some((x) => x.cell) ? (
              <div style={{ ...card, padding: "12px 22px", flex: 1, minHeight: 120, display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flex: "none" }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: NAVY }}>Target vs aktual</span>
                  <span style={{ display: "flex", gap: 14, fontSize: 14, color: SLATE[500] }}><span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: SLATE[300] }} />Target</span><span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: BLUE }} />Aktual</span></span>
                </div>
                <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "flex-end", justifyContent: "space-around", borderBottom: `1px solid ${SLATE[200]}`, paddingTop: 8 }}>
                  {yrs.filter((x) => x.cell).map((x) => (
                    <div key={x.yr} style={{ display: "flex", gap: 6, alignItems: "flex-end", height: "100%" }}>
                      <div style={{ width: 40, borderRadius: "6px 6px 0 0", background: SLATE[300], height: `${Math.max((x.cell.tgt / maxV) * 100, 2)}%` }} />
                      <div style={{ width: 40, borderRadius: "6px 6px 0 0", background: YEAR_COLORS[x.yi], height: `${Math.max((x.cell.act / maxV) * 100, 2)}%` }} />
                    </div>))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-around", paddingTop: 4, fontSize: 15, fontWeight: 900, color: SLATE[700], flex: "none" }}>{yrs.filter((x) => x.cell).map((x) => <span key={x.yr}>{x.yr}</span>)}</div>
              </div>
            ) : null}
          </div>

          {prodYrs.length ? (
            <div style={{ ...card, padding: "14px 20px", display: "flex", flexDirection: "column", minHeight: 0 }}>
              <div style={{ fontSize: 17, fontWeight: 800, color: NAVY, flex: "none" }}>Produk / brand yang dipegang</div>
              <BrandPanel prodYrs={prodYrs} />
            </div>
          ) : null}
        </div>
      </div>
    );
  };
  const team = <PickLayer render={teamView} detail={salesDetail} />;

  const ugoYr = isUgoPlant(plantName) ? YEARS.slice().reverse().find((yr) => y[yr].metrics?.ugoSales) : null;
  const slidesOut = [
    { id: "master", label: "Ringkasan", node: master },
    { id: "timeline", label: "Timeline", node: (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, height: "100%" }}>
        <SlideHeader icon={<Icon name="calendar" size={22} color={LIME} />} title="Perjalanan Kinerja 2024 – 2026" subtitle="Realisasi per tahun, panah = naik / turun vs tahun sebelumnya, rincian input di bawahnya" />
        <div style={{ ...card, flex: 1, minHeight: 0, padding: "12px 0", display: "flex", flexDirection: "column" }}><YearTimeline yearData={yearData} /></div>
      </div>) },
    { id: "team", label: "Tim Sales", node: team },
    ...salesProductSlides,
    ...productPages.map((node, pg) => ({ id: pg === 0 ? "products" : `products${pg + 1}`, label: prodPages > 1 ? `Produk ${pg + 1}/${prodPages}` : "Produk", node })),
    ...(yearData.some((d) => d.innovations) ? [{ id: "innovation", label: "Inovasi", node: innovation }] : []),
    // Mitra 10 (konsinyasi UGO Safety): slide sendiri di Sales Ekasurya Cikarang, tidak masuk total tim sales
    ...(isCikarangPlant(plantName) ? [{ id: "mitra10", label: "Mitra 10", node: <PickLayer render={(pick) => <Mitra10Overview onPick={() => pick("m10")} />} detail={(_, close) => <Mitra10Rank onClose={close} />} /> }] : []),
    // UGO: pipeline project & aktivitas dari upload laporan bulanan sales (tahun terbaru yang punya data)
    ...(ugoYr ? buildUgoSalesSlides(y[ugoYr].metrics.ugoSales, { year: ugoYr, Header: SlideHeader }) : []),
    ...(spHas ? [{ id: "supportFigures", label: "Sales Support · Angka", node: supportFigures }] : []),
    ...(yearData.some((d) => d.supportDist || d.supportEval || d.supportTarget) ? [{ id: "support", label: "Sales Support · Catatan", node: support }] : []),
    ...(hasFuture || hasNotes ? [{ id: "outlook", label: "Outlook 2027", node: outlook }] : []),
  ];
  return slidesOut.map((x) => ({ ...x, node: <Scoped plant={plantName}>{x.node}</Scoped> }));
}

/* ---------------------------------------------------------------- Mitra 10 (konsinyasi UGO Safety, Cikarang) */
const jt = (v) => `Rp ${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
function Mitra10Overview({ onPick }) {
  const ys = MITRA10.years, mx = Math.max(...ys.map((y) => y.value));
  const last = ys[ys.length - 1], prev = ys[ys.length - 2];
  const d = ((last.value - prev.value) / prev.value) * 100;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>
      <SlideHeader icon={<Icon name="box" size={22} color={LIME} />} title="Mitra 10 · Konsinyasi UGO Safety" subtitle={`Nilai tagih ke Mitra 10 (incl. PPN), semua toko — terpisah dari total Gross Profit tim sales`} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1.45fr 1fr", gap: 16 }}>
        <div style={{ ...card, padding: "18px 28px", display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 14, fontWeight: 900, letterSpacing: 1.5, color: SLATE[500] }}>NILAI TAGIH PER TAHUN</div>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", justifyContent: "space-around", gap: 26, paddingTop: 10 }}>
            {ys.map((y, i) => (
              <div key={y.year} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ fontSize: i === ys.length - 1 ? 28 : 24, fontWeight: 900, color: NAVY, whiteSpace: "nowrap" }}>{jt(y.value)}</div>
                <div style={{ width: "100%", height: Math.max(10, (y.value / mx) * 330), borderRadius: "12px 12px 4px 4px", background: YEAR_COLORS[i] }} />
                <div style={{ fontSize: 24, fontWeight: 900, color: NAVY }}>{y.year}</div>
                <div style={{ fontSize: 13.5, color: SLATE[500], textAlign: "center", lineHeight: 1.35 }}>{y.period}<br /><b style={{ color: SLATE[700] }}>PIC: {y.pic}</b></div>
              </div>
            ))}
          </div>
        </div>
        <div onClick={onPick} role="button" title="Klik untuk lihat produk & toko" style={{ ...card, padding: "22px 26px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 14, cursor: "pointer", borderColor: LIME }}>
          <div style={{ fontSize: 14, fontWeight: 900, letterSpacing: 1.5, color: SLATE[500] }}>{last.year} · SEMUA TOKO</div>
          <div style={{ fontSize: 54, fontWeight: 900, color: NAVY, lineHeight: 1, letterSpacing: -1.5 }}>{jt(last.value)}</div>
          <div style={{ fontSize: 17, color: SLATE[700], lineHeight: 1.4 }}>dari <b>{MITRA10.sites2026.length} toko</b> Mitra 10 ({last.period}).</div>
          <div style={{ height: 1, background: SLATE[200] }} />
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ fontSize: 40, fontWeight: 900, color: d >= 0 ? GREEN : "#C2410C", lineHeight: 1, whiteSpace: "nowrap" }}>{d >= 0 ? "▲" : "▼"} {Math.abs(d).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</div>
            <div style={{ fontSize: 15, color: SLATE[600], lineHeight: 1.35 }}>dibanding periode yang sama {prev.year} ({jt(prev.value)})</div>
          </div>
          <div className="hr-noprint" style={{ marginTop: 4, alignSelf: "flex-start", fontSize: 15, fontWeight: 900, color: T.onAccent, background: `linear-gradient(135deg, ${LIME}, ${LIME_D})`, borderRadius: 99, padding: "8px 16px" }}>Lihat produk & toko {last.year} →</div>
        </div>
      </div>
    </div>
  );
}
function Mitra10Rank({ onClose }) {
  const Rank = ({ title, rows, color, n, note }) => {
    const shown = rows.slice(0, n), mx = shown[0][1], tot = rows.reduce((a, r) => a + r[1], 0);
    return (
      <div style={{ ...card, padding: "16px 22px", display: "flex", flexDirection: "column", gap: 6, minHeight: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 900, letterSpacing: 1.5, color: SLATE[500] }}>{title}</div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly" }}>
          {shown.map(([name, v, tag], i) => (
            <div key={name} style={{ display: "grid", gridTemplateColumns: "230px 1fr 96px", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 15.5, fontWeight: i < 3 ? 900 : 700, color: NAVY, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{i + 1}. {name}{tag && <span style={{ marginLeft: 3, fontWeight: 900, color: "#C2410C" }}>{tag}</span>}</div>
              <div style={{ height: 16, borderRadius: 99, background: SLATE[100] }}><div style={{ width: `${(v / mx) * 100}%`, height: "100%", borderRadius: 99, background: i === 0 ? LIME_D : color }} /></div>
              <div style={{ fontSize: 15.5, fontWeight: 900, color: NAVY, textAlign: "right" }}>{jt(v)}</div>
            </div>
          ))}
        </div>
        {note && <div style={{ fontSize: 13.5, fontWeight: 700, color: "#C2410C", background: "#C2410C10", borderRadius: 8, padding: "6px 10px" }}>{note}</div>}
        <div style={{ fontSize: 12.5, color: SLATE[500] }}>{shown.length < rows.length ? `${shown.length} teratas dari ${rows.length} · ` : ""}{n && shown.length >= 3 ? `3 teratas = ${Math.round((shown.slice(0, 3).reduce((a, r) => a + r[1], 0) / tot) * 100)}% dari total` : ""}</div>
      </div>
    );
  };
  const last = MITRA10.years[MITRA10.years.length - 1];
  const top = MITRA10.products2026[0], tot = MITRA10.products2026.reduce((a, r) => a + r[1], 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>
      {onClose && <button type="button" onClick={onClose} className="hr-noprint" style={{ alignSelf: "flex-start", border: `1px solid ${SLATE[300]}`, background: "#fff", color: NAVY, fontWeight: 800, fontSize: 14, borderRadius: 99, padding: "6px 14px", cursor: "pointer" }}>← Kembali</button>}
      <SlideHeader icon={<Icon name="box" size={22} color={LIME} />} title={`Mitra 10 ${last.year}: produk & toko teratas`} subtitle={`${last.period} · ${top[0]} menyumbang ${Math.round((top[1] / tot) * 100)}% nilai tagih`} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Rank title="PRODUK" rows={MITRA10.products2026} color={BLUE} n={12} note={MITRA10.productNote2026} />
        <Rank title={`TOKO (${MITRA10.sites2026.length} TOKO)`} rows={MITRA10.sites2026} color={BLUE} n={12} />
      </div>
    </div>
  );
}

/** mode: "OMZET" | "PROFIT" — hanya label; sumber data sama. plantId wajib bila data >1 plant. */
export default function SalesDeck({ reports, plantId = null, plantName = "", mode = "OMZET", active = true, onClose, onEdge = null }) {
  const data = useMemo(() => buildClusterData(reports, { cluster: "COMMERCIAL", plantId }), [reports, plantId]);
  const slides = useMemo(() => buildSalesSlides(data, { mode, plantName }), [data, mode, plantName]);
  return <DeckShell title={`Commercial — ${mode === "PROFIT" ? profitWord(plantName) : "Omzet"} · Executive Master Deck`} subtitle={plantName} slides={slides} accent={THEMES[themeKeyFor(plantName)].accentD} active={active} onClose={onClose} onEdge={onEdge}
    lockTheme="light" bare stageBgOverride={THEMES[themeKeyFor(plantName)].stage} fileName={`Sales ${mode === "PROFIT" ? profitWord(plantName) : "Omzet"}${plantName ? ` - ${plantName}` : ""} 2024-2027`} />;
}