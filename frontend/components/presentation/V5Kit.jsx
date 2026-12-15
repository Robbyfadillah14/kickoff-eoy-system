"use client";
import React from "react";

/**
 * Bahan dasar gaya "editorial" (v5) untuk deck Financial & Operational:
 * token warna, rangka slide (V5Frame), kolom berpemisah garis tipis, dan tangga batang per tahun dengan tanda target.
 * Dipakai V5Dept (slide divisi), V5Overview (dashboard/ringkasan), WhySlides, ArSlides, NotesSlide.
 */

// warna mengikuti tema (CSS variable dari themeVars di DeckShell); fallback = tema terang
export const INK = "var(--v5-ink, #1F1A1A)", MUTE = "var(--v5-mute, #6B6560)", HAIR = "var(--v5-hair, #D9D3CD)", TRACK = "var(--v5-track, #EFEBE7)";
export const GOOD = "var(--v5-good, #2F7A45)", BAD = "var(--v5-bad, #DC2626)", WARNC = "var(--v5-warn, #B45309)";
export const YEARS = [2024, 2025, 2026];
export const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
export const clamp = (n) => ({ display: "-webkit-box", WebkitLineClamp: n, WebkitBoxOrient: "vertical", overflow: "hidden" });
// titik desimal -> koma ("98.5%" -> "98,5%"); titik ribuan ("12.398") dibiarkan
export const idNum = (t) => String(t).replace(/(\d)\.(\d)(?!\d{2}(?:\D|$))/g, "$1,$2");
export const metColor = (met) => (met === true ? GOOD : met === false ? BAD : INK);

export function V5Frame({ accent, sub, entity, head, cols, children, foot }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", borderTop: `4px solid ${accent}`, paddingTop: 14, color: INK }}>
      <div style={{ flex: "none", paddingBottom: 18, borderBottom: `1px solid ${HAIR}` }}>
        <div style={{ fontSize: 17, color: MUTE, marginBottom: 4, display: "flex", justifyContent: "space-between", gap: 12 }}>
          <span>{sub}</span>{entity ? <span style={{ fontWeight: 700, color: accent }}>{entity}</span> : null}
        </div>
        <div style={{ fontSize: 33, lineHeight: 1.2, fontWeight: 600, letterSpacing: -0.4, maxWidth: 1120, ...clamp(2) }}>{head}</div>
      </div>
      {/* isi + foot dibungkus satu elemen: DeckShell membuat anak TERAKHIR slide melar (flex:1), jadi foot tidak boleh jadi anak terakhir */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: cols }}>{children}</div>
        {foot}
      </div>
    </div>
  );
}

/** gaya kolom ke-i dari n kolom (garis pemisah tipis di kiri) */
export const col = (i, n) => ({ padding: `22px ${i === n - 1 ? 0 : 30}px 0 ${i === 0 ? 0 : 32}px`, borderLeft: i ? `1px solid ${HAIR}` : "none", minWidth: 0, minHeight: 0, overflow: "hidden" });
export const colHead = (t, sub, right) => (
  <div style={{ marginBottom: 14, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 21, fontWeight: 700, lineHeight: 1.2, ...clamp(2) }}>{t}</div>
      {sub ? <div style={{ fontSize: 14, color: MUTE, marginTop: 2 }}>{sub}</div> : null}
    </div>
    {right || null}
  </div>
);

/** skala batang tangga tahun untuk satu indikator angka */
export function scaleOf(row, vals) {
  const top = Math.max(0, ...vals.filter((v) => v != null));
  const lt = parseFloat(String(row.targetLabel || "").replace(/\./g, "").replace(",", ".").match(/\d+(?:\.\d+)?/)?.[0]);
  const t = Number.isFinite(lt) ? lt : Number.isFinite(row.target) ? row.target : null;
  if (row.dir === "max") return { max: Math.max((t || 0) * 2.5, top * 1.3, 1), t };
  if (row.kind === "pct") return { max: Math.max(110, Math.ceil((top + 5) / 10) * 10), t };
  return { max: Math.max((t || 0) * 1.5, top * 1.15, 1), t };
}

/** tangga tahun: row = {kind, dir, target, targetLabel, cells:{[tahun]:{value, met, display, raw}}} */
export function Ladder({ row, years = YEARS, vw = 64 }) {
  const vals = years.map((y) => row.cells[y]?.value ?? null);
  const { max, t } = scaleOf(row, vals);
  return (
    <div style={{ display: "grid", gridTemplateColumns: `46px minmax(0,1fr) ${vw}px`, gap: "13px 12px", alignItems: "center", fontSize: 16 }}>
      {years.map((y, i) => {
        const c = row.cells[y], last = i === years.length - 1, v = c?.value;
        if (!c) return null;
        return (
          <React.Fragment key={y}>
            <span style={{ color: last ? INK : MUTE, fontWeight: last ? 800 : 500 }}>{y}</span>
            {v != null ? (
              <div style={{ position: "relative", height: last ? 22 : 16, background: TRACK, borderRadius: 2 }}>
                <div style={{ width: `${Math.min(Math.max(v, 0) / max, 1) * 100}%`, height: "100%", background: c.met == null ? INK : metColor(c.met), opacity: last ? 1 : 0.5, borderRadius: 2, minWidth: v > 0 ? 3 : 0 }} />
                {t != null ? <div style={{ position: "absolute", left: `${Math.min(t / max, 1) * 100}%`, top: -4, bottom: -4, width: 2, background: INK }} /> : null}
              </div>) : <span />}
            <b title={c.raw} style={{ textAlign: "right", color: metColor(c.met), fontWeight: last ? 800 : 600, ...ellipsis }}>{idNum(c.display)}</b>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** angka besar bergaya ringan */
export const Big = ({ children, size = 84, color = INK, title }) => (
  <div title={title} style={{ fontSize: size, lineHeight: 1, fontWeight: 300, letterSpacing: -size / 28, color, whiteSpace: "nowrap" }}>{children}</div>
);

/** baris daftar dengan garis tipis di atas */
export const hairRow = { borderTop: `1px solid ${HAIR}` };
