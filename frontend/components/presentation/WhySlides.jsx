import React from "react";
import { SlideHead, Glass, Icon } from "./slides.jsx";
import { BRAND, toNum, isEmptyValue } from "../../lib/presentation/index.js";
import { DEPT_KPIS, kpiMatrix, clip, countFromText } from "../../lib/presentation/kpi.js";
import { isPlaceholderText } from "../../lib/presentation/placeholders.js";
import { cancelStatus, targetText } from "../../lib/presentation/logisticsExcel.js";
import { logOf } from "./LogSlides.jsx";

/**
 * Slide "Kenapa": indikator yang BELUM tercapai + penjelasannya.
 * Semua isi bersumber dari isian divisi itu sendiri (angka form, Excel, teks evaluasi). Tidak ada kalimat karangan:
 * bagian yang tidak punya data tidak ditampilkan (tanpa placeholder).
 * Bentuk kartu menyesuaikan jenis data: persen -> ring + tren; jumlah -> angka + batang; bulanan (HR) -> peta panas.
 */

const YEARS = [2024, 2025, 2026];
const GOOD = BRAND.emerald, BAD = BRAND.bad, WARN = BRAND.warn;
const id1 = (n) => (Number.isFinite(n) ? String(Math.round(n * 10) / 10).replace(".", ",") : "—");
const hrOf = (data, yr) => { const h = data?.years?.[yr]?.byDept?.HR_MR?.metrics?.hrData; return h && typeof h === "object" ? h : null; };

/* ------------------------------------------------------------------ data */

const specOf = (code, key) => DEPT_KPIS[code]?.kpis.find((k) => k.key === key);
const numFromLabel = (t) => { const m = String(t || "").replace(",", ".").match(/\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };

/** kalimat penjelasan dari teks evaluasi divisi (maks 3), tanpa kalimat contoh bawaan */
export function reasonSentences(text, max = 3) {
  if (isEmptyValue(text)) return [];
  return String(text).split(/(?<=[.!?])\s+|\n+|;\s+/).map((s) => s.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter((s) => s.length > 8 && !isPlaceholderText(s)).slice(0, max).map((s) => clip(s, 150));
}

/** fakta turunan dari data (angka nyata, bukan karangan). Mengembalikan [{big, unit, text}] */
function factsFor(code, data, year, missed) {
  const out = [];
  const m = data?.years?.[year]?.byDept?.[code]?.metrics || {};
  if (code === "ADM_TF") {
    const pairs = [["tfLuarKotaAch", "totalInvLuarKota", "Tagihan luar kota"], ["tfEmailSistemAch", "totalInvEmailSistem", "Invoice email & sistem"]];
    for (const [ach, tot, label] of pairs) {
      const row = missed.find((r) => r.key === ach); const v = row?.cells[year]?.value; const total = countFromText(m[tot]);
      if (v != null && total > 0 && v < 100) { const late = Math.round(total * (1 - v / 100)); if (late > 0) out.push({ big: String(late), unit: `dari ${total} invoice`, text: `${label} belum tepat waktu (${id1(100 - v)}%)` }); }
    }
  }
  if (code === "ADM_LOG") {
    const ds = logOf(data); const c = ds?.cancel?.byYear?.[year];
    if (c && missed.some((r) => r.key === "cancelInvTarget")) {
      const st = cancelStatus(c);
      out.push({ big: String(c.total), unit: "invoice cancel", text: `${c.int} internal + ${c.ext} eksternal · target ${targetText(c.target)}${st?.ok === false ? " terlewati" : ""}` });
      for (const side of ["internal", "external"]) {
        const it = ds.reasons?.byYear?.[year]?.[side]?.items; const top = it?.length ? [...it].sort((a, b) => b.n - a.n)[0] : null;
        if (top?.n) out.push({ big: String(top.n), unit: `“${clip(top.label, 28)}”`, text: `Alasan cancel ${side === "internal" ? "internal" : "eksternal"} terbanyak` });
      }
    }
  }
  if (code === "HR_MR") {
    const h = hrOf(data, year);
    for (const [key, hk, label] of [["lateRate", "late", "Keterlambatan"], ["absenteeismRate", "absence", "Ketidakhadiran"]]) {
      const ds = h?.[hk];
      if (missed.some((r) => r.key === key) && ds?.worst && ds?.months?.length) {
        const over = ds.months.filter((x) => x.pct > ds.target.value).length;
        out.push({ big: ds.worst.label, unit: `${id1(ds.worst.pct)}%`, text: `${label}: bulan tertinggi · ${over} dari ${ds.months.length} bulan melewati batas ${ds.target.value}%` });
      }
    }
  }
  return out.slice(0, 4);
}

/** 12 bulan persen (HR) untuk peta panas */
function monthsFor(code, key, data, year) {
  if (code !== "HR_MR") return null;
  const ds = hrOf(data, year)?.[key === "lateRate" ? "late" : key === "absenteeismRate" ? "absence" : null];
  if (!ds?.months?.length) return null;
  const a = Array(12).fill(null); for (const x of ds.months) if (x.m >= 1 && x.m <= 12) a[x.m - 1] = x.pct;
  return { values: a, limit: ds.target?.value ?? null };
}

/* ------------------------------------------------------------------ visual kecil */

function Ring({ pct, color, label, size = 92 }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ flex: "none" }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={BRAND.line} strokeWidth="9" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dy="0.35em" textAnchor="middle" fontSize="20" fontWeight="800" fill={color}>{label}</text>
    </svg>
  );
}

function Trend({ values, target, color, h = 66 }) {
  const pts = values.map((v, i) => (v == null ? null : { i, v })).filter(Boolean);
  if (pts.length < 2) return null;
  const all = [...pts.map((p) => p.v), ...(target != null ? [target] : [])];
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const X = (i) => 14 + (i * (232 - 28)) / (YEARS.length - 1), Y = (v) => 10 + (1 - (v - lo) / span) * 34;
  return (
    <svg viewBox="0 0 232 66" width="100%" height={h} aria-hidden style={{ display: "block", marginTop: 6 }}>
      {target != null && <line x1="6" x2="226" y1={Y(target)} y2={Y(target)} stroke={BRAND.muted} strokeDasharray="4 4" opacity=".7" />}
      <polyline points={pts.map((p) => `${X(p.i)},${Y(p.v)}`).join(" ")} fill="none" stroke={color} strokeWidth="2.5" />
      {pts.map((p) => <circle key={p.i} cx={X(p.i)} cy={Y(p.v)} r="4.5" fill={color} />)}
      {YEARS.map((y, i) => <text key={y} x={X(i)} y="63" fontSize="12" textAnchor="middle" fill={BRAND.muted}>{y}</text>)}
    </svg>
  );
}

function HeatStrip({ months, color, h = 26 }) {
  const MON = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, marginTop: 8 }}>
      {months.values.map((v, i) => {
        const over = v != null && months.limit != null && v > months.limit;
        return (
          <div key={i} style={{ textAlign: "center" }}>
            <div title={v == null ? "" : `${id1(v)}%`} style={{ height: h, borderRadius: 6, background: v == null ? BRAND.line : over ? color : `${GOOD}55`, opacity: v == null ? 0.4 : 1 }} />
            <div style={{ fontSize: 11, color: BRAND.muted, marginTop: 2 }}>{MON[i]}</div>
          </div>
        );
      })}
    </div>
  );
}

function MissCard({ m, compact }) {
  return (
    <Glass style={{ padding: compact ? "12px 16px" : "16px 20px", border: `1px solid ${BAD}55` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {m.kind === "pct" && m.value != null
          ? <Ring pct={m.target != null && m.dir === "max" ? Math.min(100, (m.value / Math.max(m.target, 0.0001)) * 50) : m.value} color={BAD} label={m.display} size={compact ? 76 : 92} />
          : <div style={{ fontSize: compact ? 36 : 44, fontWeight: 850, color: BAD, minWidth: 92, lineHeight: 1 }}>{m.display}</div>}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: compact ? 19 : 22, fontWeight: 750, lineHeight: 1.2 }}>{m.label}</div>
          <div style={{ fontSize: 15, color: BRAND.muted, marginTop: 4 }}>{m.targetLabel ? `Target ${m.targetLabel}` : "Belum sesuai target"}{m.gap != null ? <span style={{ color: BAD }}> · {m.gap}</span> : null}</div>
        </div>
      </div>
      {m.months ? <HeatStrip months={m.months} color={BAD} h={compact ? 16 : 26} /> : <Trend values={m.trend} target={m.target} color={BAD} h={compact ? 46 : 66} />}
    </Glass>
  );
}

/* ------------------------------------------------------------------ slide */

function WhySlide({ dept, year, missed, achieved, facts, reasons, accent }) {
  const hasRight = facts.length > 0 || reasons.length > 0;
  const compact = missed.length > 2;
  const wide = compact; // 3+ indikator: kartu 2 kolom, panel "Kenapa" di bawahnya
  return (
    <div>
      <SlideHead color={accent} eyebrow={`${dept.name} · ${year}`} title="Kenapa belum tercapai"
        right={<div style={{ display: "flex", gap: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: GOOD, background: `${GOOD}1f`, border: `1px solid ${GOOD}66`, borderRadius: 99, padding: "6px 14px" }}>{achieved.length} tercapai</span>
          <span style={{ fontSize: 15, fontWeight: 800, color: BAD, background: `${BAD}1f`, border: `1px solid ${BAD}66`, borderRadius: 99, padding: "6px 14px" }}>{missed.length} belum</span>
        </div>} />
      <div style={{ display: "grid", gridTemplateColumns: hasRight && !wide ? "1fr 1fr" : "1fr", gap: 14, alignItems: "start" }}>
        <div style={{ display: "grid", gridTemplateColumns: wide ? "1fr 1fr" : "1fr", gap: wide ? 10 : 12 }}>
          {missed.slice(0, 4).map((m) => <MissCard key={m.key} m={m} compact={compact} />)}
        </div>
        {hasRight && (
          <Glass accent={accent} style={{ display: "grid", gap: wide ? 8 : 12, padding: wide ? "14px 20px" : 24 }}>
            <div style={{ fontSize: 13, letterSpacing: 2.5, fontWeight: 800, color: BRAND.muted, textTransform: "uppercase" }}>Kenapa begitu</div>
            <div style={{ display: "grid", gridTemplateColumns: wide ? `repeat(${Math.max(1, Math.min(facts.length, 4))}, 1fr)` : "1fr", gap: wide ? 14 : 12 }}>
            {facts.map((f, i) => (
              <div key={i} style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <Icon name="alert" size={26} color={WARN} />
                <div style={{ minWidth: 0 }}>
                  <div><span style={{ fontSize: 30, fontWeight: 850, lineHeight: 1 }}>{f.big}</span> <span style={{ fontSize: 16, color: BRAND.muted }}>{f.unit}</span></div>
                  <div style={{ fontSize: 15, color: BRAND.muted, lineHeight: 1.35 }}>{f.text}</div>
                </div>
              </div>))}
            </div>
            {reasons.length > 0 && (
              <div style={{ display: "grid", gap: 8, borderTop: facts.length ? `1px solid ${BRAND.line}` : "none", paddingTop: facts.length ? 12 : 0 }}>
                {facts.length > 0 && <div style={{ fontSize: 12, letterSpacing: 2, color: BRAND.muted, fontWeight: 700, textTransform: "uppercase" }}>Keterangan divisi</div>}
                {reasons.slice(0, wide ? 2 : 3).map((s, i) => <div key={i} style={{ fontSize: wide || reasons.length > 2 ? 16 : 19, lineHeight: 1.4, borderLeft: `3px solid ${accent}`, paddingLeft: 12 }}>{s}</div>)}
              </div>)}
          </Glass>)}
      </div>
      {achieved.length > 0 && (
        <div style={{ marginTop: wide ? 10 : 16, fontSize: 16, color: GOOD, lineHeight: 1.4 }}>
          <Icon name="check" size={18} color={GOOD} /> <b>Tercapai:</b> <span style={{ color: BRAND.text }}>{clip(achieved.map((a) => a.label).join(" · "), 170)}</span>
        </div>)}
    </div>
  );
}

/** satu slide "Kenapa" untuk divisi d, atau [] bila tidak ada indikator yang meleset di tahun terbaru */
export function buildWhySlides(data, d, { accent }) {
  const mx = kpiMatrix(data, d.code, YEARS);
  const year = [...YEARS].reverse().find((y) => mx.rows.some((r) => r.cells[y]?.met != null));
  if (!year) return [];
  const missedRows = mx.rows.filter((r) => r.cells[year]?.met === false);
  if (!missedRows.length) return [];
  const spec = (k) => specOf(d.code, k);
  const missed = missedRows.map((r) => {
    const c = r.cells[year], sp = spec(r.key) || {};
    const target = sp.target ?? numFromLabel(r.targetLabel);
    const gapN = c.value != null && target != null ? Math.abs(c.value - target) : null;
    const unit = r.kind === "pct" ? " poin" : "";
    return { key: r.key, label: r.label, kind: r.kind, display: c.display, value: c.value, target, dir: sp.dir, targetLabel: r.targetLabel,
      gap: gapN != null && gapN > 0 ? `${sp.dir === "max" ? "lewat" : "kurang"} ${id1(gapN)}${unit}` : null,
      trend: YEARS.map((y) => (mx.rows.find((x) => x.key === r.key).cells[y]?.value ?? null)),
      months: monthsFor(d.code, r.key, data, year) };
  });
  const achieved = mx.rows.filter((r) => r.cells[year]?.met === true);
  const evKey = DEPT_KPIS[d.code]?.evaluationKey;
  const reasons = reasonSentences(data?.years?.[year]?.byDept?.[d.code]?.metrics?.[evKey]);
  const facts = factsFor(d.code, data, year, missedRows);
  return [{ id: `why-${d.code}`, label: `${d.short} · kenapa`, node: <WhySlide dept={d} year={year} missed={missed} achieved={achieved} facts={facts} reasons={reasons} accent={accent} /> }];
}