import React from "react";
import { INK, MUTE, HAIR, TRACK, GOOD, BAD, WARNC, YEARS as V5Y, ellipsis, clamp, idNum, V5Frame, col, colHead, Ladder, Big } from "./V5Kit.jsx";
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

const YEARS = V5Y;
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
      if (v != null && total > 0 && v < 100) { const said = String(m[tot]).match(/(\d+)\s*telat/i), late = said ? Number(said[1]) : Math.round(total * (1 - v / 100)); /* jumlah yang ditulis divisi didahulukan */ if (late > 0) out.push({ big: String(late), unit: `dari ${total} invoice`, text: `${row.label || label} belum tepat waktu (${id1(100 - v)}%)` }); }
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

/* ------------------------------------------------------------------ slide (gaya editorial) */

const MON = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function HeatStrip({ months }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4, marginTop: 14 }}>
      {months.values.map((v, i) => {
        const over = v != null && months.limit != null && v > months.limit;
        return (
          <div key={i} style={{ textAlign: "center" }}>
            <div title={v == null ? "" : `${id1(v)}%`} style={{ height: 18, borderRadius: 2, background: v == null ? TRACK : over ? BAD : GOOD, opacity: v == null || over ? 1 : 0.4 }} />
            <div style={{ fontSize: 11, color: MUTE, marginTop: 2 }}>{MON[i]}</div>
          </div>);
      })}
    </div>
  );
}

/** baris sintetis untuk Ladder dari deret nilai per tahun */
function ladderRow(m) {
  const cells = {};
  YEARS.forEach((y, i) => {
    const v = m.trend[i];
    if (v == null) return;
    const met = m.target != null ? (m.dir === "max" ? v <= m.target : v >= m.target) : null;
    cells[y] = { value: v, met, display: m.kind === "pct" ? `${id1(v)}%` : id1(v) };
  });
  return { kind: m.kind, dir: m.dir, target: m.target, targetLabel: m.targetLabel, cells };
}

function WhySlide({ dept, year, missed, achieved, facts, reasons, accent, entity }) {
  const cols = missed.slice(0, 3);
  const rest = missed.slice(3);
  const hasRight = facts.length > 0 || reasons.length > 0 || rest.length > 0;
  const n = cols.length + (hasRight ? 1 : 0);
  const big = cols.length >= 3 ? 56 : cols.length === 2 ? 72 : 84;
  const names = missed.slice(0, 2).map((m) => m.label).join(" dan ");
  const head = `${missed.length} dari ${missed.length + achieved.length} indikator ${dept.short} belum tercapai di ${year}: ${names}${missed.length > 2 ? `, dan ${missed.length - 2} lainnya` : ""}.`;
  return (
    <V5Frame accent={accent} sub={`${dept.name} · kenapa belum tercapai`} entity={entity} head={head} cols={cols.length === 1 && hasRight ? "1.1fr 1fr" : `repeat(${n}, 1fr)`}
      foot={achieved.length ? <div style={{ flex: "none", borderTop: `1px solid ${HAIR}`, marginTop: 10, paddingTop: 9, fontSize: 15, lineHeight: 1.4, color: MUTE }}><b style={{ color: GOOD }}>Tercapai</b>&nbsp; {clip(achieved.map((a) => a.label).join(", "), 190)}</div> : null}>
      {cols.map((m, i) => (
        <div key={m.key} style={col(i, n)}>
          {colHead(m.label, m.targetLabel ? `target ${m.targetLabel}` : "")}
          <Big size={String(m.display).length > 7 ? Math.min(big, 40) : big} color={BAD} title={m.display}>{idNum(m.display)}</Big>
          <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 18px" }}>belum memenuhi target{m.gap ? <span style={{ color: BAD }}>, {m.gap}</span> : null}</div>
          {m.months ? <HeatStrip months={m.months} /> : <Ladder row={ladderRow(m)} years={YEARS} />}
        </div>))}
      {hasRight ? (
        <div style={{ ...col(cols.length, n), paddingRight: 0 }}>
          {colHead("Kenapa begitu", String(year))}
          <div style={{ display: "grid", gap: 14 }}>
            {facts.map((f, i) => (
              <div key={i} style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                  <span style={{ fontSize: facts.length > 2 ? 34 : 44, fontWeight: 300, lineHeight: 1, letterSpacing: -1.5, color: WARNC }}>{f.big}</span>
                  <span style={{ fontSize: 15, color: MUTE, ...ellipsis }}>{f.unit}</span>
                </div>
                <div style={{ fontSize: 15, color: INK, lineHeight: 1.35, marginTop: 2, ...clamp(2) }}>{f.text}</div>
              </div>))}
            {reasons.length ? (
              <div style={facts.length ? { paddingTop: 12, borderTop: `1px solid ${HAIR}` } : undefined}>
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Keterangan divisi</div>
                {reasons.slice(0, cols.length >= 3 || facts.length ? 2 : 3).map((t, i) => <div key={i} style={{ fontSize: cols.length >= 3 || facts.length > 1 ? 15 : 17, lineHeight: 1.4, marginBottom: 6 }}>{t}</div>)}
              </div>) : null}
            {rest.length ? (
              <div style={{ paddingTop: 12, borderTop: `1px solid ${HAIR}`, fontSize: 15, lineHeight: 1.4 }}>
                <b>Belum tercapai juga</b>&nbsp; {rest.map((r) => `${r.label} ${idNum(r.display)}`).join(", ")}
              </div>) : null}
          </div>
        </div>) : null}
    </V5Frame>
  );
}

/** satu slide "Kenapa" untuk divisi d, atau [] bila tidak ada indikator yang meleset di tahun terbaru */
export function buildWhySlides(data, d, { accent, entity = "" }) {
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
      gap: gapN != null && gapN > 0 ? `${sp.dir === "max" ? "lewat" : "kurang"} ${gapN < 0.1 ? String(Math.max(0.01, Math.round(gapN * 100) / 100)).replace(".", ",") : id1(gapN)}${unit}` : null,
      trend: YEARS.map((y) => (mx.rows.find((x) => x.key === r.key).cells[y]?.value ?? null)),
      months: monthsFor(d.code, r.key, data, year) };
  });
  const achieved = mx.rows.filter((r) => r.cells[year]?.met === true);
  const evKey = DEPT_KPIS[d.code]?.evaluationKey;
  // keterangan divisi (teks evaluasi) sudah tampil utuh di slide "Catatan & isian" -> tidak diulang di sini
  const reasons = evKey ? [] : [];
  const facts = factsFor(d.code, data, year, missedRows);
  // tanpa fakta, tanpa keterangan divisi, tanpa peta bulanan: isinya sama dengan slide divisi, jadi tidak perlu slide sendiri
  if (!facts.length && !reasons.length && !missed.some((m) => m.months) && missed.length <= 3) return [];
  return [{ id: `why-${d.code}`, label: `${d.short} · kenapa`, node: <WhySlide dept={d} year={year} missed={missed} achieved={achieved} facts={facts} reasons={reasons} accent={accent} entity={entity} /> }];
}