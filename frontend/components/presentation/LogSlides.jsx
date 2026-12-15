"use client";
import React, { useState } from "react";
import { INK, MUTE, GOOD as V5_GOOD, BAD as V5_BAD, WARNC as V5_WARN, ellipsis, V5Frame, col, colHead, Ladder, Big, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup, BarChart } from "./HrSlides.jsx";
import { BRAND, feedersOf, isEmptyValue } from "../../lib/presentation/index.js";
import { fmtInt, fmtDec, MONTH_LABEL, flowCompare, cancelStatus, targetText, logFieldsFrom } from "../../lib/presentation/logisticsExcel.js";

/**
 * Slide Admin Logistic dari file Excel (form.logData): poin penting, tren DO/INV, cancel invoice & alasannya.
 * Sengaja sederhana (permintaan Pak Gum). Tiap angka punya ⓘ -> popup: sumber file & baris Excel, cara hitung, tabel, peringatan.
 */

const GOOD = BRAND.emerald;
const BAD = BRAND.bad;
const WARN = BRAND.warn;
const MONTHS = MONTH_LABEL.slice(1);
const when = (iso) => { try { return iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : ""; } catch { return ""; } };
const sgn = (n, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmtDec(Math.abs(n), d)}%`;
const R = "right";

/* ------------------------------------------------------------------ data */

export function logOf(data) {
  // Excel bisa diunggah per tahun (tiap laporan tahun punya logData sendiri) ATAU satu file 3 tahun.
  // Semua digabung: untuk tiap tahun dipakai data dari laporan tahun itu sendiri; kalau tidak ada, dari laporan lain yang memuat tahun tsb.
  const found = [];
  for (const yr of [2027, 2026, 2025, 2024]) {
    const l = data?.years?.[yr]?.byDept?.ADM_LOG?.metrics?.logData;
    if (l && typeof l === "object" && (l.flow || l.cancel)) found.push({ yr, l });
  }
  if (!found.length) return null;
  const base = found[0].l; // laporan terbaru jadi dasar (file, KPI, peringatan)
  if (found.length === 1) return base;
  const pick = (year, get) => {
    const own = found.find((f) => f.yr === year && get(f.l)?.[year]);
    if (own) return get(own.l)[year];
    const any = found.find((f) => get(f.l)?.[year]);
    return any ? get(any.l)[year] : undefined;
  };
  const merge = (get, init) => {
    const ys = new Set();
    for (const f of found) Object.keys(get(f.l) || {}).forEach((y) => ys.add(Number(y)));
    const out = { ...init };
    for (const y of [...ys].sort()) { const v = pick(y, get); if (v !== undefined) out[y] = v; }
    return out;
  };
  const flow = {};
  for (const k of ["do", "inv"]) {
    const src = found.find((f) => f.l.flow?.[k]);
    if (src) flow[k] = { ...src.l.flow[k], byYear: merge((l) => l.flow?.[k]?.byYear, {}) };
  }
  const cancel = { ...(base.cancel || found.find((f) => f.l.cancel)?.l.cancel || {}), byYear: merge((l) => l.cancel?.byYear, {}) };
  const reasons = { ...(base.reasons || {}), byYear: merge((l) => l.reasons?.byYear, {}) };
  const years = [...new Set(found.flatMap((f) => (Array.isArray(f.l.years) ? f.l.years : [])).concat(Object.keys(cancel.byYear).map(Number), Object.keys(flow.do?.byYear || {}).map(Number)))].sort();
  const warnings = [...new Set(found.flatMap((f) => (Array.isArray(f.l.warnings) ? f.l.warnings : [])))];
  return { ...base, flow, cancel, reasons, years, warnings };
}

/**
 * Isi kolom KPI Admin Logistic (matriks / panel) untuk tahun yang laporannya belum menyimpan angkanya,
 * diambil dari data Excel gabungan. Nilai yang sudah diisi manual di laporan tahun itu TIDAK ditimpa.
 */
export function withLogBackfill(data) {
  const ds = logOf(data);
  if (!ds || !data?.years) return data;
  const dept = Object.values(data.years).map((b) => b?.byDept?.ADM_LOG?.dept).find(Boolean) || feedersOf(data.cluster).find((d) => d.code === "ADM_LOG");
  if (!dept) return data;
  // hanya isian yang memang punya data PER TAHUN di Excel (arsip PO / on-time tidak per tahun -> tidak diisi otomatis)
  const YEARLY = ["totalDoInvCreated", "cancelInvTarget", "cancelInvAnalysis"];
  const years = { ...data.years };
  let changed = false;
  for (const yr of [2024, 2025, 2026]) {
    const b = years[yr];
    if (!b) continue;
    const fields = logFieldsFrom(ds, yr);
    const cur = b.byDept?.ADM_LOG;
    const metrics = { ...(cur?.metrics || {}) };
    const add = YEARLY.filter((k) => fields[k] != null && isEmptyValue(metrics[k]));
    for (const k of add) metrics[k] = fields[k];
    // vonis cancel invoice memakai target TIAP TAHUN dari Excel (bukan angka tetap 150)
    const c = ds.cancel?.byYear?.[yr], st = c ? cancelStatus(c) : null;
    if (c && st?.ok != null) { metrics.logJudge = { ...(metrics.logJudge || {}), cancelInvTarget: { met: st.ok, targetLabel: targetText(c.target) } }; }
    if (!add.length && !metrics.logJudge) continue;
    years[yr] = { ...b, hasData: true, byDept: { ...b.byDept, ADM_LOG: { ...(cur || {}), dept, report: cur?.report, metrics, filledKeys: [...(cur?.filledKeys || []), ...add] } } };
    changed = true;
  }
  return changed ? { ...data, years } : data;
}

const LOG_YEARS = [2024, 2025, 2026];
const pctOf = (t) => { const m = String(t ?? "").match(/(\d+(?:[.,]\d+)?)\s*%/); return m ? Math.round(parseFloat(m[1].replace(",", "."))) : null; };
/** panel "Per indikator" Admin Logistic: DO, Invoice, Cancel tampil 3 tahun (bukan teks 2026 saja) */
export function logPanels(data) {
  const ds = logOf(data);
  if (!ds) return null;
  const mk = (key, title, icon, color, pick, tag) => {
    const values = LOG_YEARS.map((yy) => { const v = pick(yy); return v ? v.total : null; });
    if (!values.some((v) => v != null)) return null;
    const li = LOG_YEARS[values.map((v) => v != null).lastIndexOf(true)];
    const last = pick(li);
    return { key, title, icon, color, tag, numeric: true, values, max: Math.max(1, ...values.map((v) => v ?? 0)) * 1.15, fmt: (v) => fmtInt(v),
      label: `${li}${last?.partial ? ` · s/d ${last.lastLabel}` : ""}`, value: fmtInt(last.total) };
  };
  // Arsip PO softcopy & Customer service support: persen tiap tahun dari isian laporan masing-masing tahun
  const pctPanel = (key, title, icon, color, field) => {
    const values = LOG_YEARS.map((yy) => pctOf(data?.years?.[yy]?.byDept?.ADM_LOG?.metrics?.[field]));
    if (!values.some((v) => v != null)) return null;
    const li = LOG_YEARS[values.map((v) => v != null).lastIndexOf(true)];
    return { key, title, icon, color, tag: "target 100%", numeric: true, values, max: Math.max(100, ...values.map((v) => v ?? 0)), fmt: (v) => `${v}%`,
      label: `${li}`, value: `${values[LOG_YEARS.indexOf(li)]}%` };
  };
  return {
    poSoftcopyArch: [pctPanel("logArsip", "Arsip PO softcopy", "target", BRAND.cyan, "poSoftcopyArch")].filter(Boolean),
    csSupportStatus: [pctPanel("logCs", "Customer service support", "star", GOOD, "csSupportStatus")].filter(Boolean),
    totalDoInvCreated: [
      mk("logDo", "DO terbit per tahun", "box", BRAND.cyan, (yy) => ds.flow?.do?.byYear?.[yy], "total dokumen DO"),
      mk("logInv", "Invoice terbit per tahun", "file", "#a78bfa", (yy) => ds.flow?.inv?.byYear?.[yy], "total dokumen invoice"),
    ].filter(Boolean),
    cancelInvTarget: [mk("logCancel", "Cancel invoice per tahun", "alert", BRAND.warn, (yy) => ds.cancel?.byYear?.[yy], "target tiap tahun berbeda")].filter(Boolean),
  };
}

/** capaian Arsip PO / On-time per tahun, dibaca dari laporan tiap tahun (angka persen di teks isian) */
function kpiByYear(data) {
  const out = [];
  for (const yy of LOG_YEARS) {
    const m = data?.years?.[yy]?.byDept?.ADM_LOG?.metrics;
    if (!m) continue;
    const ap = pctOf(m.poSoftcopyArch), ot = pctOf(m.csSupportStatus);
    if (ap == null && ot == null) continue;
    out.push({ y: yy, v: [ap, ot].filter((x) => x != null).map((x) => `${x}%`).join(" · ") });
  }
  return out;
}

const YC = ["#94a3b8", "#F5B83D"];

const cancelYears = (ds) => Object.keys(ds?.cancel?.byYear || {}).map(Number).sort();
const cancelUpTo = (c, upTo) => c.months.filter((x) => x.m <= upTo).reduce((s, x) => s + x.tot, 0);

/* ------------------------------------------------------------------ popup */

function Source({ ds }) {
  const at = when(ds.importedAt);
  return (
    <Block title="Dari mana angka ini?">
      <div style={{ fontSize: 16, lineHeight: 1.55 }}>
        File <b>{ds.file || "—"}</b>{ds.sheet ? <> · lembar <b>“{ds.sheet}”</b></> : null}
        {at ? <span style={{ color: BRAND.muted }}> · diunggah {at}</span> : null}
        <div style={{ color: BRAND.muted, fontSize: 14, marginTop: 2 }}>Kolom “Baris Excel” menunjuk baris asal angka di file tersebut. Total dihitung ulang dari angka per bulan, bukan dari sel TOTAL di Excel.</div>
      </div>
    </Block>
  );
}
const How = ({ lines }) => <Block title="Cara hitung"><div style={{ display: "grid", gap: 4, fontSize: 17, lineHeight: 1.45 }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div></Block>;
const Warnings = ({ list }) => (list?.length ? (
  <Block title="Perlu dicek">
    <div style={{ display: "grid", gap: 6 }}>{list.map((w, i) => <div key={i} style={{ fontSize: 15, lineHeight: 1.4, padding: "8px 12px", borderRadius: 10, background: `${WARN}1f`, border: `1px solid ${WARN}66` }}>⚠ {w}</div>)}</div>
  </Block>
) : null);
const dim = (x) => <span style={{ color: BRAND.muted }}>{x}</span>;

/** isi popup per jenis (diekspor agar bisa diuji): kind = do | inv | cancel | reasons | kpi */
export function LogDetailContent({ kind, ds }) {
  if (kind === "do" || kind === "inv") {
    const f = ds.flow[kind], ys = Object.keys(f.byYear).map(Number).sort();
    const cmp = flowCompare(ds, kind);
    const latest = f.byYear[ys[ys.length - 1]];
    const rowsRef = latest.months;
    const warn = ds.warnings.filter((w) => w.includes(f.label) || w.includes("belum 12 bulan"));
    const lines = [
      `Total tiap tahun = jumlah angka per bulan (Jan sampai bulan terakhir yang terisi).`,
      ...ys.filter((y) => f.byYear[y].partial).map((y) => `${y}: baru terisi sampai ${f.byYear[y].lastLabel}. Bulan kosong = belum diisi / masih berjalan, bukan nol.`),
      cmp?.prev ? `Perbandingan adil: ${cmp.y} (${fmtInt(cmp.curSum)}) vs ${cmp.py} periode yang sama Jan–${cmp.upToLabel} (${fmtInt(cmp.prevSum)}) = ${cmp.diff >= 0 ? "+" : "−"}${fmtInt(Math.abs(cmp.diff))} (${sgn(cmp.pct)}).` : null,
      cmp ? `Rata-rata ${cmp.y}: ${fmtDec(cmp.avg, 0)} per bulan (${fmtInt(cmp.cur.total)} ÷ ${cmp.cur.months.length} bulan).` : null,
    ].filter(Boolean);
    return (<>
      <Source ds={ds} /><How lines={lines} />
      <Block title="Rincian per bulan">
        <Tbl align={["left", ...ys.map(() => R), R]} head={["Bulan", ...ys, "Baris Excel"]}
          rows={rowsRef.map((x) => [x.label, ...ys.map((y) => { const v = f.byYear[y].months.find((z) => z.m === x.m)?.v; return v == null ? dim("—") : fmtInt(v); }), dim(x.row)])}
          foot={["Total", ...ys.map((y) => `${fmtInt(f.byYear[y].total)}${f.byYear[y].partial ? ` (s/d ${f.byYear[y].lastLabel})` : ""}`), ""]} />
      </Block>
      <Warnings list={warn} />
    </>);
  }
  if (kind === "cancel") {
    const ys = cancelYears(ds), by = ds.cancel.byYear;
    const warn = ds.warnings.filter((w) => /cancel|target/i.test(w) && !/alasan/i.test(w));
    return (<>
      <Source ds={ds} />
      <How lines={[
        "Cancel per bulan = cancel internal + cancel eksternal. Total tahun = jumlah per bulan.",
        "Tiap tahun dinilai dengan target pada judul tabelnya sendiri (target 2026 berbeda dengan 2024/2025).",
        "Tahun berjalan dinilai berdasarkan realisasi sampai bulan terakhir yang terisi, jadi masih bisa berubah.",
      ]} />
      <Block title="Rekap per tahun">
        <Tbl align={["left", R, R, R, "left", "left", R]} head={["Tahun", "Internal", "Eksternal", "Total", "Target", "Status", "Baris Excel"]}
          rows={ys.map((y) => { const c = by[y], s = cancelStatus(c); return [y + (c.partial ? ` (s/d ${c.lastLabel})` : ""), c.int, c.ext, <b key="t">{c.total}</b>, targetText(c.target) + (s?.parts?.length ? ` → ${s.parts.map((p) => `${p.val}/${p.max}`).join(", ")}` : ""),
            s?.ok == null ? "—" : <b key="s" style={{ color: s.ok ? GOOD : BAD }}>{s.ok ? (c.partial ? "Dalam target" : "Tercapai") : "Melewati target"}</b>, dim(`${c.months[0].row}–${c.months[c.months.length - 1].row}`)]; })} />
      </Block>
      <Block title="Per bulan (internal / eksternal)">
        <Tbl align={["left", ...ys.map(() => R)]} head={["Bulan", ...ys]}
          rows={MONTHS.map((lab, i) => [lab, ...ys.map((y) => { const x = by[y].months.find((z) => z.m === i + 1); return x ? `${x.int} / ${x.ext}` : dim("—"); })])}
          foot={["Total", ...ys.map((y) => `${by[y].int} / ${by[y].ext}`)]} />
      </Block>
      <Warnings list={warn} />
    </>);
  }
  if (kind === "reasons") {
    const ys = Object.keys(ds.reasons.byYear).map(Number).sort();
    const warn = ds.warnings.filter((w) => /alasan|rincian/i.test(w));
    return (<>
      <Source ds={ds} />
      <How lines={["Jumlah per alasan dibaca dari tabel “Analisis & Rincian Cancel Invoice” tiap tahun. Persen = jumlah alasan ÷ total sisi itu (internal atau eksternal).", "Daftar alasan bisa berbeda antar tahun; alasan yang tidak ada di tahun lain tidak diberi angka."]} />
      {ys.map((y) => ["internal", "external"].map((side) => { const s = ds.reasons.byYear[y][side]; if (!s) return null; return (
        <Block key={`${y}${side}`} title={`${side === "internal" ? "Internal" : "Eksternal"} ${y}`}>
          <Tbl align={["left", R, R, R]} head={["Alasan", "Jumlah", "Porsi", "Baris Excel"]}
            rows={[...s.items].sort((a, b) => b.n - a.n).map((x) => [x.label, x.n, `${fmtDec((x.n / s.total) * 100, 0)}%`, dim(x.row)])}
            foot={["Total", s.total, "100%", ""]} />
        </Block>); }))}
      <Warnings list={warn} />
    </>);
  }
  // kpi
  return (<>
    <Source ds={ds} />
    <How lines={["Nilai dibaca dari sel di samping judul. Format persen di Excel (1 = 100%) dibaca sebagai persen.", "Catatan = baris “note” tepat di bawah judul."]} />
    <Block title="Rincian">
      <Tbl align={["left", R, "left", R]} head={["Indikator", "Hasil", "Catatan", "Baris Excel"]}
        rows={ds.kpis.map((k) => [k.label, k.pct == null ? "—" : `${Math.round(k.pct)}%`, k.note || "—", dim(k.row)])} />
    </Block>
  </>);
}

/* ------------------------------------------------------------------ elemen (gaya v5 operasional) */

const V5Legend = ({ items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: MUTE, marginTop: 8 }}>
    {items.map((x, i) => <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 8, background: x.c, display: "inline-block", borderRadius: 1 }} />{x.t}</span>)}
  </div>
);
const yearColor = (ys, i, accent) => { const back = ys.length - 1 - i; return back === 0 ? accent : YC[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };
const countRow = (cells) => ({ kind: "count", dir: null, target: null, targetLabel: "", cells });

/* ------------------------------------------------------------------ slide 1: poin penting */

function LogKeySlide({ ds, accent, entity, data }) {
  const [open, setOpen] = useState(null);
  const cols = [], heads = [];

  for (const k of ["do", "inv"]) {
    const c = flowCompare(ds, k);
    if (!c) continue;
    const name = k === "do" ? "DO" : "Invoice";
    const ys = Object.keys(ds.flow[k].byYear).map(Number).sort();
    const per = c.cur.partial ? `Jan–${c.upToLabel} ${c.y}` : `tahun ${c.y}`;
    cols.push({ cid: k, title: `${name} terbit`, sub: per, big: fmtInt(c.curSum), color: INK,
      line: c.pct == null ? null : <span style={{ color: c.pct >= 0 ? V5_GOOD : V5_WARN }}>{sgn(c.pct)} vs periode sama {c.py}</span>,
      note: `${c.prev ? `${c.py} periode sama: ${fmtInt(c.prevSum)} · ` : ""}rata-rata ${fmtInt(Math.round(c.avg))}/bulan`,
      row: countRow(Object.fromEntries(ys.map((yy) => { const b = ds.flow[k].byYear[yy]; return [yy, { value: b.total, met: null, display: `${fmtInt(b.total)}${b.partial ? "*" : ""}` }]; }))), ys });
    heads.push(`${heads.length && k === "inv" ? "invoice" : name} ${per} ${fmtInt(c.curSum)}${c.pct == null ? "" : ` (${sgn(c.pct)} vs ${c.py})`}`);
  }

  const cy = cancelYears(ds), y = cy[cy.length - 1];
  if (y) {
    const c = ds.cancel.byYear[y], s = cancelStatus(c), py = cy.length > 1 ? cy[cy.length - 2] : null, pc = py ? ds.cancel.byYear[py] : null;
    const prevSame = pc ? cancelUpTo(pc, c.last) : null, g = prevSame ? ((c.total - prevSame) / prevSame) * 100 : null;
    cols.push({ cid: "cancel", title: "Cancel invoice", sub: `${c.partial ? `Jan–${c.lastLabel} ` : ""}${y} · target ${targetText(c.target)}`, big: String(c.total), color: s?.ok === false ? V5_BAD : s?.ok ? V5_GOOD : INK,
      line: <span style={{ color: s?.ok === false ? V5_BAD : V5_GOOD }}>{s?.ok == null ? "" : s.ok ? (c.partial ? "Dalam target" : "Tercapai") : "Melewati target"}{g != null ? <span style={{ color: g <= 0 ? V5_GOOD : V5_WARN }}> · {sgn(g, 0)} vs {py}</span> : null}</span>,
      note: `${c.int} internal · ${c.ext} eksternal`,
      row: countRow(Object.fromEntries(cy.map((yy) => { const b = ds.cancel.byYear[yy], st = cancelStatus(b); return [yy, { value: b.total, met: st?.ok ?? null, display: `${b.total}${b.partial ? "*" : ""}` }]; }))), ys: cy });
    heads.push(`cancel invoice ${y} ${c.total}${s?.ok ? ", dalam target" : s?.ok === false ? ", melewati target" : ""}`);
  }

  const ap = ds.kpis?.find((k) => k.key === "arsipPo"), ot = ds.kpis?.find((k) => k.key === "onTime");
  const kpiLine = [ap?.pct != null ? `Arsip PO customer ${Math.round(ap.pct)}%` : null, ot?.pct != null ? `support on-time delivery ${Math.round(ot.pct)}%` : null].filter(Boolean);
  const ky = kpiByYear(data);
  const partialAny = cols.some((c) => Object.values(c.row.cells).some((x) => x.display.endsWith("*")));
  const n = Math.max(cols.length, 1);
  const head = heads.length ? `${heads.join("; ").replace(/^./, (m) => m.toUpperCase())}.` : "Poin penting Admin Logistic dari file Excel.";
  return (
    <V5Frame accent={accent} sub="Admin Logistic · poin penting · dihitung dari file Excel" entity={entity} head={head} cols={`repeat(${n}, 1fr)`}
      foot={(kpiLine.length || partialAny) ? <div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <span>{kpiLine.length ? <>{kpiLine.join(" · ")}{ky.length > 1 ? ` (${ky.map((x) => `${x.y}: ${x.v}`).join("; ")})` : ""}. <button type="button" className="hr-noprint" onClick={() => setOpen("kpi")} style={{ border: "none", background: "none", padding: 0, color: accent, fontWeight: 700, cursor: "pointer", fontSize: 14 }}>Rincian ⓘ</button></> : null}</span>
        {partialAny ? <span>* = belum setahun penuh</span> : null}
      </div> : null}>
      <PrintCss />
      {cols.map((c, i) => (
        <div key={c.cid} style={col(i, n)}>
          {colHead(c.title, c.sub, <InfoBtn onClick={() => setOpen(c.cid)} color={accent} />)}
          <Big color={c.color} size={72}>{c.big}</Big>
          <div style={{ fontSize: 15, fontWeight: 700, margin: "8px 0 2px" }}>{c.line}</div>
          <div style={{ fontSize: 14, color: MUTE, margin: "0 0 18px" }}>{c.note}</div>
          <Ladder row={c.row} years={c.ys} vw={84} />
        </div>
      ))}
      {open && <DetailPopup title={open === "kpi" ? "Arsip PO & on-time delivery" : cols.find((c) => c.cid === open)?.title} sub="Rincian sumber dan perhitungan" onClose={() => setOpen(null)}><LogDetailContent kind={open} ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 2: tren DO / INV */

function LogTrendSlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(null);
  const panels = [];
  for (const k of ["do", "inv"]) {
    const f = ds.flow?.[k]; if (!f) continue;
    const ys = Object.keys(f.byYear).map(Number).sort();
    const ly = ys[ys.length - 1], L = f.byYear[ly];
    const series = ys.map((yy, i) => ({ name: String(yy), color: yearColor(ys, i, accent), values: MONTHS.map((_, mi) => f.byYear[yy].months.find((x) => x.m === mi + 1)?.v ?? null) }));
    const hi = L.months.reduce((a, x) => (x.v > a.v ? x : a), L.months[0]), lo = L.months.reduce((a, x) => (x.v < a.v ? x : a), L.months[0]);
    panels.push({ k, name: k === "do" ? "DO" : "Invoice", ys, ly, L, hi, lo, series, legend: ys.map((yy, i) => ({ t: `${yy}${f.byYear[yy].partial ? ` (s/d ${f.byYear[yy].lastLabel})` : ""} · ${fmtInt(f.byYear[yy].total)}`, c: yearColor(ys, i, accent) })) });
  }
  const n = Math.max(panels.length, 1);
  const head = panels.map((p, i) => `${i && p.k === "inv" ? "invoice" : p.name} ${p.ly} paling ramai di ${p.hi.label} (${fmtInt(p.hi.v)}), paling sepi di ${p.lo.label} (${fmtInt(p.lo.v)})`).join("; ") + ".";
  const cur = panels.find((p) => p.k === open);
  return (
    <V5Frame accent={accent} sub="Admin Logistic · DO & invoice terbit per bulan · bulan kosong = belum diisi" entity={entity} head={head} cols={`repeat(${n}, 1fr)`}>
      <PrintCss />
      {panels.map((p, i) => (
        <div key={p.k} style={col(i, n)}>
          {colHead(`${p.name} terbit per bulan`, p.ys.join(" · "), <InfoBtn onClick={() => setOpen(p.k)} color={accent} />)}
          <BarChart h={300} w={n > 1 ? 560 : 1000} labels={MONTHS} series={p.series} fmtTick={(v) => fmtInt(Math.round(v))} fmtVal={(v) => fmtInt(v)} />
          <V5Legend items={p.legend} />
        </div>
      ))}
      {cur && <DetailPopup title={`${cur.name} terbit per bulan`} sub="Rincian per bulan" onClose={() => setOpen(null)}><LogDetailContent kind={cur.k} ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 3: cancel invoice */

const SIDE_C = { internal: null, external: "#F5B83D" };

function ReasonList({ side, label, color }) {
  const top = side ? [...side.items].sort((x, y) => y.n - x.n).slice(0, 3) : [];
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, fontWeight: 800, color, marginBottom: 2 }}>{label}{side ? ` · ${side.total}` : ""}</div>
      {top.length ? top.map((x) => (
        <div key={x.label} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 8, fontSize: 14, lineHeight: 1.45 }}>
          <span style={ellipsis} title={x.label}>{x.label}</span><b>{x.n}</b>
        </div>)) : <div style={{ fontSize: 13, color: MUTE }}>—</div>}
    </div>
  );
}

function LogCancelSlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(null);
  const ys = cancelYears(ds), by = ds.cancel.byYear;
  const extC = SIDE_C.external;
  const labels = ys.map((y) => `${y}${by[y].partial ? `*` : ""}`);
  const series = [
    { name: "Internal", color: accent, showValues: true, values: ys.map((y) => by[y].int) },
    { name: "Eksternal", color: extC, showValues: true, values: ys.map((y) => by[y].ext) },
  ];
  const ryears = Object.keys(ds.reasons?.byYear || {}).map(Number).sort();
  const ly = ys[ys.length - 1], lc = by[ly], st = cancelStatus(lc);
  const topOf = (yy, side) => { const it = ds.reasons?.byYear?.[yy]?.[side]?.items; return it?.length ? [...it].sort((x, y) => y.n - x.n)[0] : null; };
  const ti = topOf(ly, "internal"), te = topOf(ly, "external");
  const head = `Cancel invoice ${ly}${lc.partial ? ` s/d ${lc.lastLabel}` : ""} ${lc.total} (${lc.int} internal, ${lc.ext} eksternal)${st?.ok ? ", dalam target" : st?.ok === false ? ", melewati target" : ""}${ti || te ? `; penyebab terbanyak ${[ti ? `“${ti.label}”` : null, te ? `“${te.label}”` : null].filter(Boolean).join(" dan ")}` : ""}.`;
  return (
    <V5Frame accent={accent} sub="Admin Logistic · cancel invoice & penyebabnya · target tiap tahun berbeda" entity={entity} head={head} cols="0.95fr 1.25fr"
      foot={<div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>Target: {ys.map((y) => { const s2 = cancelStatus(by[y]); return `${y} ${targetText(by[y].target)}${s2?.ok == null ? "" : s2.ok ? " ✓" : " ✕"}`; }).join(" · ")}.{ys.some((y) => by[y].partial) ? " * = belum setahun penuh." : ""}</div>}>
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Cancel invoice per tahun", "internal dan eksternal", <InfoBtn onClick={() => setOpen("cancel")} color={accent} />)}
        <BarChart labels={labels} series={series} h={270} w={520} fmtTick={(v) => String(Math.round(v))} fmtVal={(v) => String(v)} />
        <V5Legend items={[{ t: "Internal", c: accent }, { t: "Eksternal", c: extC }]} />
      </div>
      <div style={col(1, 2)}>
        {colHead("Alasan cancel terbanyak", "3 teratas per tahun", ryears.length ? <InfoBtn onClick={() => setOpen("reasons")} color={accent} /> : null)}
        {ryears.length ? [...ryears].reverse().map((yy, i) => {
          const r = ds.reasons.byYear[yy];
          return (
            <div key={yy} style={{ ...hairRow, display: "grid", gridTemplateColumns: "58px minmax(0,1fr) minmax(0,1fr)", gap: 18, padding: "10px 0" }}>
              <div style={{ fontSize: 20, fontWeight: i === 0 ? 800 : 500, color: i === 0 ? INK : MUTE }}>{yy}</div>
              <ReasonList side={r.internal} label="Internal" color={accent} />
              <ReasonList side={r.external} label="Eksternal" color={V5_WARN} />
            </div>
          );
        }) : <div style={{ ...hairRow, paddingTop: 10, color: MUTE, fontSize: 15 }}>Rincian alasan belum ada di file.</div>}
      </div>
      {open && <DetailPopup title={open === "cancel" ? "Cancel invoice per tahun" : "Alasan cancel invoice"} sub="Rincian sumber dan perhitungan" onClose={() => setOpen(null)}><LogDetailContent kind={open} ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ pintu masuk dari KpiDeck */

/** [] bila belum ada file Excel Admin Logistic yang diunggah. Dipanggil KpiDeck tepat setelah slide matriks Admin Logistic. */
export function buildLogSlides(data, cfg = {}) {
  const ds = logOf(data);
  if (!ds) return [];
  const accent = cfg.v5accent || cfg.accent, entity = cfg.entity || "";
  const out = [];
  if (ds.flow?.do || ds.flow?.inv || cancelYears(ds).length || ds.kpis?.length) out.push({ id: "log-key", label: "Logistik · Poin penting", node: <LogKeySlide ds={ds} accent={accent} entity={entity} data={data} /> });
  if (ds.flow?.do || ds.flow?.inv) out.push({ id: "log-trend", label: "Logistik · DO & INV", node: <LogTrendSlide ds={ds} accent={accent} entity={entity} /> });
  if (cancelYears(ds).length) out.push({ id: "log-cancel", label: "Logistik · Cancel", node: <LogCancelSlide ds={ds} accent={accent} entity={entity} /> });
  return out;
}
