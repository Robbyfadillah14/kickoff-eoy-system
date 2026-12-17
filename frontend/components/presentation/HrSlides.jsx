"use client";
import React, { useEffect, useState } from "react";
import { BRAND, formatRupiah } from "../../lib/presentation/index.js";
import { fmtPct, fmtInt } from "../../lib/presentation/hrExcel.js";
import { isUgoPlant } from "../../lib/presentation/dmFigures.js";
import { INK, MUTE, GOOD as V5_GOOD, BAD as V5_BAD, WARNC as WARNC_V5, clamp, V5Frame, col, colHead, Ladder, Big, hairRow } from "./V5Kit.jsx";

/**
 * Slide HRD & MR dari data hasil upload Excel (form.hrData): poin penting, tren bulanan, riwayat beberapa tahun.
 * Setiap angka punya tombol ⓘ -> popup rincian: sumber file & baris Excel, cara hitung, tabel per bulan, peringatan data.
 * Popup memakai position:fixed — di dalam panggung (yang di-scale dengan transform) itu otomatis menutupi satu panggung penuh.
 */

const YEARS = [2024, 2025, 2026];
const GOOD = BRAND.emerald;
const BAD = BRAND.bad;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const dPt = (d) => `${d > 0 ? "+" : d < 0 ? "−" : "±"}${fmtPct(Math.abs(d))} poin`;
const when = (iso) => { try { return iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : ""; } catch { return ""; } };

/* ------------------------------------------------------------------ data */

const hrOf = (data, yr) => {
  const h = data?.years?.[yr]?.byDept?.HR_MR?.metrics?.hrData;
  return h && typeof h === "object" ? h : null;
};

function snapshot(data) {
  const by = {};
  for (const y of YEARS) by[y] = hrOf(data, y);
  const years = (k) => YEARS.filter((y) => by[y]?.[k]);
  const last = (k) => { const ys = years(k); return ys.length ? ys[ys.length - 1] : null; };
  const prevOf = (k) => { const ys = years(k); return ys.length > 1 ? ys[ys.length - 2] : null; };
  const hy = last("history");
  return { by, years, last, prevOf, hist: hy ? by[hy].history : null };
}

const metricOf = (hist, key) => hist?.metrics?.find((m) => m.key === key) || null;
const monthly = (ds) => { const a = Array(12).fill(null); for (const m of ds?.months || []) if (m.m >= 1 && m.m <= 12) a[m.m - 1] = m.pct; return a; };

/* ------------------------------------------------------------------ elemen kecil */

export const PrintCss = () => <style>{"@media print{.hr-noprint{display:none!important}}"}</style>;

export function InfoBtn({ onClick, color = BRAND.cyan }) {
  return (
    <button type="button" className="hr-noprint" onClick={onClick} aria-label="Lihat rincian angka ini" title="Dari mana angka ini? Klik untuk rincian"
      style={{ flex: "none", width: 36, height: 36, borderRadius: 99, border: `2px solid ${color}`, background: `${color}1a`, color, fontWeight: 800, fontSize: 18, fontFamily: "Georgia, serif", fontStyle: "italic", cursor: "pointer", lineHeight: 1 }}>i</button>
  );
}

export function Block({ title, children }) {
  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ fontSize: 12, letterSpacing: 2.5, fontWeight: 800, color: BRAND.muted, textTransform: "uppercase", marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  );
}

export function Tbl({ head, rows, foot, align = [] }) {
  const th = { fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: BRAND.muted, fontWeight: 800, padding: "8px 10px", borderBottom: `1px solid ${BRAND.line}`, whiteSpace: "nowrap" };
  const td = { fontSize: 15, padding: "7px 10px", borderBottom: `1px solid ${BRAND.line}`, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
  return (
    <table style={{ width: "100%", borderCollapse: "collapse" }}>
      <thead><tr>{head.map((h, i) => <th key={i} style={{ ...th, textAlign: align[i] || "left" }}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} style={{ ...td, textAlign: align[j] || "left" }}>{c}</td>)}</tr>)}</tbody>
      {foot && <tfoot><tr>{foot.map((c, j) => <td key={j} style={{ ...td, fontWeight: 800, background: BRAND.panel, textAlign: align[j] || "left" }}>{c}</td>)}</tr></tfoot>}
    </table>
  );
}

const Warnings = ({ list }) => (list?.length ? (
  <Block title="Perlu dicek">
    <div style={{ display: "grid", gap: 6 }}>
      {list.map((w, i) => <div key={i} style={{ fontSize: 15, lineHeight: 1.4, padding: "8px 12px", borderRadius: 10, background: `${BRAND.warn}1f`, border: `1px solid ${BRAND.warn}66` }}>⚠ {w}</div>)}
    </div>
  </Block>
) : null);

function Source({ ds, showYear }) {
  const at = when(ds.importedAt);
  return (
    <Block title="Dari mana angka ini?">
      <div style={{ fontSize: 16, lineHeight: 1.55 }}>
        File <b>{ds.file || "—"}</b>{ds.sheet ? <> · lembar <b>“{ds.sheet}”</b></> : null}{ds.headerRow ? <> · judul kolom di baris ke-<b>{ds.headerRow}</b></> : null}
        {showYear && ds.year ? <> · tahun <b>{ds.year}</b> <span style={{ color: BRAND.muted }}>(dari {ds.yearSource})</span></> : null}
        {at ? <span style={{ color: BRAND.muted }}> · diunggah {at}</span> : null}
        <div style={{ color: BRAND.muted, fontSize: 14, marginTop: 2 }}>Kolom “Baris Excel” di tabel menunjuk baris asal tiap angka di file tersebut.</div>
      </div>
    </Block>
  );
}

/** isi popup per jenis data (diekspor agar bisa diuji) */
export function HrDetailContent({ kind, ds }) {
  const R = "right";
  const how = <Block title="Cara hitung"><div style={{ display: "grid", gap: 4, fontSize: 17, lineHeight: 1.45 }}>{(ds.explain || []).map((l, i) => <div key={i}>{l}</div>)}</div></Block>;
  if (kind === "late") {
    return (<>
      <Source ds={ds} showYear />{how}
      <Block title="Rincian per bulan">
        <Tbl align={["left", R, R, R, R, R, R]} head={["Bulan", "Telat", "Karyawan", "Hari kerja", "Pembagi", "Hasil", "Baris Excel"]}
          rows={ds.months.map((x) => [x.label, fmtInt(x.late), x.emp ?? "-", x.days ?? "-", fmtInt(x.den), <b key="p" style={{ color: x.pct > ds.target.value ? BAD : GOOD }}>{fmtPct(x.pct)}%</b>, <span key="r" style={{ color: BRAND.muted }}>{x.row}</span>])}
          foot={["Total", fmtInt(ds.late), "", "", fmtInt(ds.den), `${fmtPct(ds.pct)}%`, ""]} />
      </Block>
      <Warnings list={ds.warnings} />
    </>);
  }
  if (kind === "absence") {
    return (<>
      <Source ds={ds} showYear />{how}
      <Block title="Rincian per bulan">
        <Tbl align={["left", R, R, R, R, R, R, R]} head={["Bulan", "Alpa", "Cuti", "Sakit", "Dihitung", "Pembagi", "Hasil", "Baris Excel"]}
          rows={ds.months.map((x) => [x.label, x.alpa, <span key="c" style={{ color: BRAND.muted }}>{x.cuti}</span>, x.sakit, fmtInt(x.count), fmtInt(x.den), <b key="p" style={{ color: x.pct > ds.target.value ? BAD : GOOD }}>{fmtPct(x.pct)}%</b>, <span key="r" style={{ color: BRAND.muted }}>{x.row}</span>])}
          foot={["Total", fmtInt(ds.alpa), fmtInt(ds.cuti), fmtInt(ds.sakit), fmtInt(ds.count), fmtInt(ds.den), `${fmtPct(ds.pct)}%`, ""]} />
      </Block>
      <Warnings list={ds.warnings} />
    </>);
  }
  if (kind === "training") {
    return (<>
      <Source ds={ds} showYear />{how}
      <Block title="Rincian per jenis">
        <Tbl align={["left", R, R, R, R]} head={["Jenis pelatihan", "Rencana", "Actual", "Hasil", "Baris Excel"]}
          rows={ds.items.map((x) => [x.name, fmtInt(x.plan), fmtInt(x.actual), x.pct == null ? "-" : `${fmtPct(x.pct, 0)}%`, <span key="r" style={{ color: BRAND.muted }}>{x.row}</span>])}
          foot={["Total", fmtInt(ds.plan), fmtInt(ds.actual), `${fmtPct(ds.pct, 0)}%`, ""]} />
      </Block>
      <Warnings list={ds.warnings} />
    </>);
  }
  if (kind === "csr") {
    return (<>
      <Source ds={ds} showYear />{how}
      <Block title="Rincian per baris">
        <Tbl align={["left", "left", R, R, R, R]} head={["Bulan", "Keterangan", "Denda masuk", "Dana keluar", "Saldo", "Baris Excel"]}
          rows={[
            ["", ds.openingLabel, "", "", `Rp${fmtInt(ds.opening)}`, ""],
            ...ds.entries.map((x) => [x.mLabel, x.label, x.inn ? `Rp${fmtInt(x.inn)}` : "-", x.out ? <b key="o" style={{ color: BAD }}>Rp{fmtInt(x.out)}</b> : "-", x.saldo != null ? `Rp${fmtInt(x.saldo)}` : "-", <span key="r" style={{ color: BRAND.muted }}>{x.row}</span>]),
          ]}
          foot={["Total", "", `Rp${fmtInt(ds.totalIn)}`, `Rp${fmtInt(ds.totalOut)}`, `Rp${fmtInt(ds.closing)}`, ""]} />
      </Block>
      <Warnings list={ds.warnings} />
    </>);
  }
  // history
  const cell = (m, y) => { const v = m.values[y]; return v == null ? "-" : m.key === "denda" ? formatRupiah(v) : m.key.startsWith("x:") ? fmtInt(v) : `${fmtPct(v, v > 0 && v < 1 ? 2 : v % 1 ? 1 : 0)}%`; };
  return (<>
    <Source ds={ds} />{how}
    <Block title="Rekap per tahun">
      <div style={{ overflowX: "auto" }}>
        <Tbl align={["left", R, ...ds.years.map(() => R), R]} head={["Keterangan", "Target", ...ds.years, "Baris"]}
          rows={ds.metrics.map((m) => [m.label, m.target == null ? "-" : `${fmtPct(m.target, m.target % 1 ? 2 : 0)}%`, ...ds.years.map((y) => cell(m, y)), <span key="r" style={{ color: BRAND.muted }}>{m.row}</span>])} />
      </div>
    </Block>
    <Warnings list={ds.warnings} />
  </>);
}

export function DetailPopup({ title, sub, onClose, children }) {
  useEffect(() => {
    // Esc menutup popup dulu (bukan menutup presentasi): listener fase-capture + stopPropagation
    const h = (e) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="hr-noprint" onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(2,6,14,.66)", display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 48px" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 1080, maxWidth: "100%", maxHeight: "100%", overflowY: "auto", background: BRAND.bg, color: BRAND.text, border: `1px solid ${BRAND.line}`, borderRadius: 22, boxShadow: "0 30px 80px -20px rgba(0,0,0,.75)", padding: "24px 30px 28px", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 850, letterSpacing: -0.5 }}>{title}</div>
            {sub && <div style={{ fontSize: 15, color: BRAND.muted, marginTop: 2 }}>{sub}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup rincian" style={{ flex: "none", border: `1px solid ${BRAND.line}`, background: BRAND.panel, color: BRAND.text, borderRadius: 12, padding: "8px 16px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Tutup ✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** grafik batang: kategori (bulan/tahun) x beberapa seri, garis target putus-putus */
export function BarChart({ labels, series, target, targetLabel, fmtTick, fmtVal, h = 262, w = 560 }) {
  const padL = 50, padR = 8, padT = 20, padB = 28;
  const vals = series.flatMap((s) => s.values.filter((v) => v != null));
  const mx = Math.max(target ?? 0, ...vals, 1e-9) * 1.18;
  const slot = (w - padL - padR) / labels.length;
  const gw = slot * 0.78, bw = gw / series.length;
  const Y = (v) => padT + (1 - v / mx) * (h - padT - padB);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: "block" }} role="img">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <g key={f}>
          <line x1={padL} x2={w - padR} y1={Y(mx * f)} y2={Y(mx * f)} stroke={BRAND.line} strokeWidth="1" />
          <text x={padL - 8} y={Y(mx * f) + 4} textAnchor="end" fontSize="11" fill={BRAND.muted}>{fmtTick(mx * f)}</text>
        </g>
      ))}
      {series.map((s, si) => s.values.map((v, i) => v == null ? null : (
        <g key={`${si}-${i}`}>
          <rect x={padL + i * slot + (slot - gw) / 2 + si * bw} y={Y(v)} width={Math.max(2, bw - 2)} height={Math.max(0, h - padB - Y(v))} rx="3" fill={s.colorOf ? s.colorOf(v) : s.color} opacity={s.opacity ?? 1}>
            <title>{`${s.name} · ${labels[i]}: ${fmtVal(v)}`}</title>
          </rect>
          {s.showValues && <text x={padL + i * slot + (slot - gw) / 2 + si * bw + (bw - 2) / 2} y={Y(v) - 5} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={BRAND.text}>{fmtVal(v)}</text>}
        </g>
      )))}
      {target != null && (
        <g>
          <line x1={padL} x2={w - padR} y1={Y(target)} y2={Y(target)} stroke={BRAND.warn} strokeWidth="2" strokeDasharray="7 5" />
          {targetLabel ? <text x={w - padR} y={Y(target) - 6} textAnchor="end" fontSize="12" fontWeight="800" fill={BRAND.warn} stroke={BRAND.panel} strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{targetLabel}</text> : null}
        </g>
      )}
      {labels.map((l, i) => <text key={i} x={padL + i * slot + slot / 2} y={h - 8} textAnchor="middle" fontSize="11.5" fill={BRAND.muted}>{l}</text>)}
    </svg>
  );
}

const V5Legend = ({ items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: MUTE, marginTop: 8 }}>
    {items.map((x, i) => <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: x.dash ? 16 : 12, height: x.dash ? 0 : 8, background: x.dash ? "transparent" : x.c, borderTop: x.dash ? `2px dashed ${x.c}` : "none", display: "inline-block", borderRadius: 1 }} />{x.t}</span>)}
  </div>
);
const OLDC = ["#94a3b8", "#F5B83D"];
/** warna seri tahun: tahun terbaru = aksen, sebelumnya kuning, lebih lama abu (sama dengan grafik DO Logistik) */
const yearColor = (ys, i, accent) => { const back = ys.length - 1 - i; return back === 0 ? accent : OLDC[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };
const rowOf = (ys, get, kind, target, dir, fmt) => ({ kind, dir, target, targetLabel: target != null ? String(target) : "", cells: Object.fromEntries(ys.map((y) => { const v = get(y); return v == null ? [y, null] : [y, { value: v.value, met: v.met ?? null, display: fmt(v.value) }]; }).filter((e) => e[1])) });
const pctTxt = (d) => (v) => `${fmtPct(v, d)}%`;
const rpJt = (v) => `Rp ${(v / 1e6).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Jt`;

/* ------------------------------------------------------------------ slide 1: poin penting (gaya v5 operasional) */

const KEY_META = {
  late: { label: "Keterlambatan", dec: 2, unitSub: (ds) => `${fmtInt(ds.late)} kejadian telat · terbaik ${ds.best.label}, terburuk ${ds.worst.label}` },
  absence: { label: "Ketidakhadiran", dec: 2, unitSub: (ds) => `${fmtInt(ds.count)} hari ${ds.formula.label}${ds.formula.countsCuti ? "" : " (cuti tidak dihitung)"}` },
  training: { label: "Pelatihan", dec: 0, unitSub: (ds) => `${fmtInt(ds.actual)} dari ${fmtInt(ds.plan)} pelatihan terprogram terlaksana` },
};

function HrKeySlide({ snap, accent, entity }) {
  const [open, setOpen] = useState(null);
  const kinds = ["late", "absence", "training"].filter((k) => snap.years(k).length);
  const items = kinds.map((k) => {
    const ys = snap.years(k), y = ys[ys.length - 1], ds = snap.by[y][k], M = KEY_META[k];
    const t = ds.target;
    return { k, y, ys, ds, M, row: rowOf(ys, (yy) => { const d = snap.by[yy][k]; return d.pct == null ? null : { value: d.pct, met: d.met }; }, "pct", t.value, t.dir, pctTxt(M.dec)) };
  });
  const hist = snap.hist, dm = metricOf(hist, "denda");
  const dys = dm ? hist.years.filter((y) => dm.values[y] != null) : [];
  const n = Math.max(items.length, 1);
  const bad = items.filter((x) => x.ds.met === false), good = items.filter((x) => x.ds.met === true);
  const say = (x) => `${x.M.label.toLowerCase()} ${x.y} ${fmtPct(x.ds.pct, x.M.dec)}%`;
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const head = !items.length ? "Ringkasan HRD dari file Excel." : bad.length === 0 ? `${cap(items.map(say).join(", "))}: semua memenuhi target.` : `${cap(bad.map(say).join(" dan "))} belum memenuhi target${good.length ? `; ${good.map((x) => x.M.label.toLowerCase()).join(" dan ")} tercapai` : ""}.`;
  const cur = items.find((x) => x.k === open);
  return (
    <V5Frame accent={accent} sub="HR & MR · poin penting HRD · dihitung dari file Excel HRD" entity={entity} head={head} cols={`repeat(${n}, 1fr)`}
      foot={dm && dys.length ? <div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>Denda karyawan {dys[dys.length - 1]}: <b style={{ color: INK }}>{rpJt(dm.values[dys[dys.length - 1]])}</b>{dys.length > 1 ? ` (${dys[dys.length - 2]}: ${rpJt(dm.values[dys[dys.length - 2]])})` : ""}. Rincian per tahun di slide Riwayat.</div> : null}>
      <PrintCss />
      {items.map((x, i) => {
        const prevY = x.ys.length > 1 ? x.ys[x.ys.length - 2] : null, pd = prevY ? snap.by[prevY][x.k] : null;
        const d = pd && pd.pct != null && x.ds.pct != null ? x.ds.pct - pd.pct : null;
        const better = d == null ? null : x.ds.target.dir === "max" ? d <= 0 : d >= 0;
        return (
          <div key={x.k} style={col(i, n)}>
            {colHead(`${x.M.label} ${x.y}`, `target ${x.ds.target.label}`, <InfoBtn onClick={() => setOpen(x.k)} color={accent} />)}
            <Big color={x.ds.met === false ? V5_BAD : x.ds.met ? V5_GOOD : INK} size={72}>{fmtPct(x.ds.pct, x.M.dec)}%</Big>
            <div style={{ fontSize: 15, fontWeight: 700, margin: "8px 0 2px", color: x.ds.met === false ? V5_BAD : V5_GOOD }}>{x.ds.met === false ? "Belum tercapai" : "Tercapai"}{d != null ? <span style={{ color: better ? V5_GOOD : V5_BAD }}> · {dPt(d)} vs {prevY}</span> : null}</div>
            <div style={{ fontSize: 14, color: MUTE, margin: "0 0 18px", lineHeight: 1.45 }}>{x.M.unitSub(x.ds)}</div>
            <Ladder row={x.row} years={x.ys} vw={84} />
            {x.k === "training" && x.ds.items?.length ? (
              <div style={{ marginTop: 16, display: "grid", fontSize: 14 }}>
                {x.ds.items.slice(0, 4).map((it) => <div key={it.name} style={{ ...hairRow, padding: "6px 0", display: "flex", gap: 8 }}><span style={{ flex: 1, minWidth: 0, ...clamp(1) }}>{it.name}</span><b style={{ color: it.actual >= it.plan ? INK : V5_BAD }}>{fmtInt(it.actual)}/{fmtInt(it.plan)}</b></div>)}
              </div>) : null}
          </div>
        );
      })}
      {cur && <DetailPopup title={`${cur.M.label} ${cur.y}`} sub="Rincian sumber dan perhitungan" onClose={() => setOpen(null)}><HrDetailContent kind={cur.k} ds={cur.ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 2: tren bulanan (gaya v5) */

function HrMonthlySlide({ snap, accent, entity }) {
  const [open, setOpen] = useState(null);
  const panels = [];
  for (const k of ["late", "absence"]) {
    const ys = snap.years(k);
    if (!ys.length) continue;
    const y = ys[ys.length - 1], ds = snap.by[y][k];
    const series = ys.map((yy, i) => {
      const last = yy === y, c = yearColor(ys, i, accent);
      return { name: String(yy), color: c, colorOf: last ? (v) => (v > ds.target.value ? "#DC2626" : c) : undefined, showValues: ys.length === 1, values: monthly(snap.by[yy][k]) };
    });
    const over = ds.months.filter((m) => m.pct > ds.target.value);
    panels.push({ k, y, ys, ds, series, over, label: k === "late" ? "Keterlambatan" : "Ketidakhadiran" });
  }
  const n = Math.max(panels.length, 1);
  const head = panels.map((p, i) => `${i ? p.label.toLowerCase() : p.label} ${p.y} ${p.over.length ? `melewati batas ${p.ds.target.value}% di ${p.over.length} bulan` : `di bawah batas ${p.ds.target.value}% setiap bulan`}`).join("; ") + ".";
  const cur = panels.find((p) => p.k === open);
  return (
    <V5Frame accent={accent} sub="HR & MR · tren bulanan kedisiplinan" entity={entity} head={head} cols={`repeat(${n}, 1fr)`}
      foot={<div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>{panels.map((p) => `${p.label} ${p.y}: tertinggi ${p.ds.worst.label} (${fmtPct(p.ds.worst.pct)}%), terendah ${p.ds.best.label} (${fmtPct(p.ds.best.pct)}%).`).join(" ")}</div>}>
      <PrintCss />
      {panels.map((p, i) => (
        <div key={p.k} style={col(i, n)}>
          {colHead(`${p.label} per bulan`, `${p.y}: ${fmtPct(p.ds.pct)}% setahun · batas ${p.ds.target.label}`, <InfoBtn onClick={() => setOpen(p.k)} color={accent} />)}
          <BarChart h={300} w={n > 1 ? 560 : 1000} labels={MONTHS} series={p.series} target={p.ds.target.value} targetLabel={`batas ${p.ds.target.label}`} fmtTick={(v) => `${v.toFixed(1).replace(".", ",")}%`} fmtVal={(v) => `${fmtPct(v, 2)}%`} />
          <V5Legend items={[...p.ys.map((yy, j) => ({ t: String(yy), c: yearColor(p.ys, j, accent) })), { t: "melewati batas", c: "#DC2626" }, { t: "batas", c: BRAND.warn, dash: true }]} />
          {p.over.length ? <div style={{ marginTop: 10, fontSize: 14, color: MUTE }}>Bulan di atas batas {p.y}: <b style={{ color: V5_BAD }}>{p.over.map((m) => `${m.label} ${fmtPct(m.pct)}%`).join(", ")}</b></div> : null}
        </div>
      ))}
      {cur && <DetailPopup title={`${cur.label} per bulan`} sub={`Tahun ${cur.y}`} onClose={() => setOpen(null)}><HrDetailContent kind={cur.k} ds={cur.ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 3: riwayat beberapa tahun (gaya v5) */

function HrHistorySlide({ snap, accent, entity }) {
  const [open, setOpen] = useState(false);
  const hist = snap.hist;
  const dm = metricOf(hist, "denda"), tm = metricOf(hist, "training");
  const others = hist.metrics.filter((m) => m.key !== "denda" && m.key !== "training");
  const cols = [];
  if (dm) {
    const ys = hist.years.filter((y) => dm.values[y] != null), Y = ys[ys.length - 1], P = ys[ys.length - 2];
    const g = P != null && dm.values[P] ? ((dm.values[Y] - dm.values[P]) / dm.values[P]) * 100 : null;
    cols.push({ key: "denda", title: "Denda karyawan", sub: `total per tahun · ${ys[0]}–${Y}`, big: rpJt(dm.values[Y]), bigSub: `${Y}${g != null ? ` · ${g >= 0 ? "naik" : "turun"} ${fmtPct(Math.abs(g), 0)}% dari ${P}` : ""}`, bigColor: INK,
      row: rowOf(ys, (y) => ({ value: dm.values[y], met: null }), "count", null, null, rpJt), ys, fact: g != null ? `Denda ${Y} ${rpJt(dm.values[Y])}, ${g >= 0 ? "naik" : "turun"} ${fmtPct(Math.abs(g), 0)}% dari ${P}` : null });
  }
  if (tm) {
    const ys = hist.years.filter((y) => tm.values[y] != null), Y = ys[ys.length - 1], t = tm.target ?? 100;
    const low = ys.reduce((a, y) => (tm.values[y] < tm.values[a] ? y : a), ys[0]);
    cols.push({ key: "training", title: "Pencapaian pelatihan", sub: `target ${fmtPct(t, 0)}%`, big: `${fmtPct(tm.values[Y], 0)}%`, bigSub: `${Y} · terendah ${fmtPct(tm.values[low], 0)}% pada ${low}`, bigColor: tm.values[Y] >= t ? V5_GOOD : V5_BAD,
      row: rowOf(ys, (y) => ({ value: tm.values[y], met: tm.values[y] >= t }), "pct", t, "min", pctTxt(0)), ys, fact: `pelatihan ${Y} ${fmtPct(tm.values[Y], 0)}%` });
  }
  const n = cols.length + (others.length ? 1 : 0);
  const facts = cols.map((c) => c.fact).filter(Boolean);
  const head = facts.length ? `${facts.join("; ")}.` : "Rekap HRD beberapa tahun.";
  const decOf = (m) => { const vs = Object.values(m.values).filter((v) => v != null); return vs.some((v) => v > 0 && v < 1 && v % 1) ? 2 : vs.some((v) => v % 1) ? 1 : 0; };
  const cell = (m, y) => { const v = m.values[y]; if (v == null) return "-"; const d = decOf(m); return m.key.startsWith("x:") ? (d ? fmtPct(v, d) : fmtInt(v)) : `${fmtPct(v, d)}%`; };
  const oys = hist.years.slice(-4);
  return (
    <V5Frame accent={accent} sub="HR & MR · riwayat beberapa tahun · dari file Review HRD" entity={entity} head={head} cols={others.length ? `${"1fr ".repeat(cols.length)}1.15fr` : `repeat(${n}, 1fr)`}
      foot={hist.warnings?.length ? <div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: WARNC_V5 }}>⚠ {hist.warnings.length} catatan data pada file ini. Klik ⓘ untuk melihatnya.</div> : null}>
      <PrintCss />
      {cols.map((c, i) => (
        <div key={c.key} style={col(i, n)}>
          {colHead(c.title, c.sub, i === 0 ? <InfoBtn onClick={() => setOpen(true)} color={accent} /> : null)}
          <Big color={c.bigColor} size={64}>{c.big}</Big>
          <div style={{ fontSize: 14, color: MUTE, margin: "8px 0 18px" }}>{c.bigSub}</div>
          <Ladder row={c.row} years={c.ys} vw={96} />
        </div>
      ))}
      {others.length > 0 && (
        <div style={col(cols.length, n)}>
          {colHead("Indikator lain", "angka apa adanya dari file", cols.length ? null : <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
          <div style={{ display: "grid", gridTemplateColumns: `minmax(0,1fr) ${oys.map(() => "66px").join(" ")}`, fontSize: 14, alignItems: "baseline" }}>
            <span />{oys.map((y) => <span key={y} style={{ textAlign: "right", color: MUTE, fontSize: 12, paddingBottom: 6 }}>{y}</span>)}
            {others.slice(0, 7).map((m) => (
              <React.Fragment key={m.label}>
                <span style={{ ...hairRow, padding: "7px 8px 7px 0", ...clamp(1) }}>{m.label}</span>
                {oys.map((y) => <b key={y} style={{ ...hairRow, padding: "7px 0", textAlign: "right", fontWeight: y === oys[oys.length - 1] ? 800 : 500 }}>{cell(m, y)}</b>)}
              </React.Fragment>
            ))}
          </div>
          {others.length > 7 && <div style={{ fontSize: 13, color: MUTE, paddingTop: 6 }}>+{others.length - 7} lainnya, lihat ⓘ</div>}
        </div>
      )}
      {open && <DetailPopup title="Review beberapa tahun" sub="Seluruh isi file, disamakan satuannya" onClose={() => setOpen(false)}><HrDetailContent kind="history" ds={hist} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 4: dana CSR karyawan (gaya v5 operasional) */

const jt = (v) => `Rp ${(v / 1e6).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Jt`;
const V5_OLD = ["#94a3b8", "#F5B83D"];
const ladderOf = (ys, by, pick) => ({ kind: "count", dir: null, target: null, targetLabel: "", cells: Object.fromEntries(ys.map((y) => [y, { value: pick(by[y].csr), met: null, display: jt(pick(by[y].csr)) }])) });

function HrCsrSlide({ snap, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = snap.years("csr");
  const ly = ys[ys.length - 1], L = snap.by[ly].csr;
  // UGO baru aktif sejak 2025: tahun sebelum plant aktif tidak disebut "belum diunggah"
  const firstYear = isUgoPlant(entity) ? 2025 : YEARS[0];
  const missing = YEARS.filter((y) => y >= firstYear && !ys.includes(y));
  const sty = (i) => { const back = ys.length - 1 - i; return back === 0 ? accent : V5_OLD[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };
  const series = ys.map((y, i) => ({ name: String(y), color: sty(i), showValues: ys.length === 1, values: snap.by[y].csr.months.map((m) => (m.has ? m.inn : null)) }));
  const filled = L.months.filter((m) => m.has);
  const top = filled.length ? filled.reduce((a, m) => (m.inn > a.inn ? m : a), filled[0]) : null;
  const low = filled.length ? filled.reduce((a, m) => (m.inn < a.inn ? m : a), filled[0]) : null;
  const avg = filled.length ? L.totalIn / filled.length : 0;
  const head = `Dana CSR per akhir ${ly} ${jt(L.closing)}, ${L.closing < L.opening ? "turun" : "bertambah"} ${jt(Math.abs(L.closing - L.opening))} dari ${L.openingLabel.toLowerCase()}${L.totalOut ? `; ${jt(L.totalOut)} sudah dipakai` : "; belum ada dana yang dipakai"}.`;
  const usesAll = ys.flatMap((y) => snap.by[y].csr.uses.map((u) => ({ y, ...u })));
  return (
    <V5Frame accent={accent} sub="HR & MR · dana CSR karyawan (terkumpul dari denda)" entity={entity} head={head} cols="0.95fr 1.55fr 0.85fr"
      foot={<div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>Saldo akhir = saldo awal + denda masuk − dana keluar, dihitung ulang dari tiap baris file.{missing.length ? ` File CSR ${missing.join(" & ")} belum diunggah.` : ""}</div>}>
      <PrintCss />
      <div style={col(0, 3)}>
        {colHead("Saldo akhir", `per ${["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][filled.length ? filled[filled.length - 1].m : 12]} ${ly}`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <Big size={64}>{jt(L.closing)}</Big>
        <div style={{ fontSize: 14, color: MUTE, margin: "8px 0 16px", lineHeight: 1.5 }}>
          {L.openingLabel} {jt(L.opening)}<br /><span style={{ color: V5_GOOD, fontWeight: 700 }}>+ denda {jt(L.totalIn)}</span> · <span style={{ color: L.totalOut ? V5_BAD : MUTE, fontWeight: 700 }}>− keluar {L.totalOut ? jt(L.totalOut) : "Rp 0"}</span>
        </div>
        {ys.length > 1 ? (<>
          <div style={{ fontSize: 13, color: MUTE, marginBottom: 8 }}>Saldo akhir per tahun</div>
          <Ladder row={ladderOf(ys, snap.by, (d) => d.closing)} years={ys} vw={92} />
          <div style={{ fontSize: 13, color: MUTE, margin: "16px 0 8px" }}>Denda masuk per tahun</div>
          <Ladder row={ladderOf(ys, snap.by, (d) => d.totalIn)} years={ys} vw={92} />
        </>) : (
          <Ladder row={{ kind: "count", dir: null, target: null, targetLabel: "", cells: { [ly - 1]: { value: L.opening, met: null, display: jt(L.opening) }, [ly]: { value: L.closing, met: null, display: jt(L.closing) } } }} years={[ly - 1, ly]} vw={92} />
        )}
      </div>
      <div style={col(1, 3)}>
        {colHead("Denda masuk per bulan", `Rp juta · rata-rata ${ly} ${jt(avg)}/bulan`)}
        <BarChart h={ys.length > 1 ? 262 : 300} w={620} labels={MONTHS} series={series} fmtTick={(v) => (v / 1e6).toFixed(1).replace(".", ",")} fmtVal={(v) => (v / 1e6).toFixed(1).replace(".", ",")} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: MUTE, marginTop: 8 }}>
          {ys.map((y, i) => <span key={y} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 8, background: sty(i), display: "inline-block", borderRadius: 1 }} />{y}</span>)}
          {top && <span style={{ marginLeft: "auto" }}>{ly}: tertinggi <b style={{ color: INK }}>{top.label} {jt(top.inn)}</b>, terendah <b style={{ color: INK }}>{low.label} {jt(low.inn)}</b></span>}
        </div>
      </div>
      <div style={col(2, 3)}>
        {colHead("Penggunaan dana", usesAll.length ? `${usesAll.length} kali sejak ${ys[0]}` : "kolom Kredit")}
        {usesAll.length ? (
          <div style={{ display: "grid", fontSize: 15 }}>
            {usesAll.slice(-7).reverse().map((u) => (
              <div key={`${u.y}-${u.row}`} style={{ ...hairRow, padding: "8px 0" }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}><span style={{ color: MUTE, width: 58, flex: "none" }}>{u.mLabel} {String(u.y).slice(2)}</span><b style={{ color: V5_BAD, marginLeft: "auto", whiteSpace: "nowrap" }}>{jt(u.out)}</b></div>
                <div style={{ ...clamp(2), lineHeight: 1.3, marginTop: 2 }}>{u.label}</div>
              </div>))}
            {usesAll.length > 7 && <div style={{ fontSize: 13, color: MUTE, paddingTop: 6 }}>+{usesAll.length - 7} lainnya, lihat ⓘ</div>}
          </div>
        ) : <div style={{ ...hairRow, paddingTop: 10, fontSize: 15, color: MUTE, lineHeight: 1.5 }}>Belum ada dana yang dipakai{ys.length > 1 ? ` sejak ${ys[0]}` : ` di ${ly}`}. Seluruh denda masih tersimpan sebagai saldo.</div>}
      </div>
      {open && (
        <DetailPopup title="Dana CSR karyawan" sub="Rincian per baris dari file Excel" onClose={() => setOpen(false)}>
          {[...ys].reverse().map((y) => <Block key={y} title={String(y)}><HrDetailContent kind="csr" ds={snap.by[y].csr} /></Block>)}
        </DetailPopup>)}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ pintu masuk dari KpiDeck */

/** [] bila belum ada data hasil upload Excel HR. Dipanggil KpiDeck tepat setelah slide matriks HRD & MR. */
export function buildHrSlides(data, cfg = {}) {
  const snap = snapshot(data);
  const accent = cfg.v5accent || cfg.accent, entity = cfg.entity || "";
  const hasKey = ["late", "absence", "training"].some((k) => snap.years(k).length);
  const hasHist = !!(snap.hist && snap.hist.metrics?.length);
  const out = [];
  if (hasKey) out.push({ id: "hr-key", label: "HRD · Poin penting", node: <HrKeySlide snap={snap} accent={accent} entity={entity} /> });
  if (snap.years("late").length || snap.years("absence").length) out.push({ id: "hr-monthly", label: "HRD · Tren bulanan", node: <HrMonthlySlide snap={snap} accent={accent} entity={entity} /> });
  if (hasHist) out.push({ id: "hr-history", label: "HRD · Riwayat", node: <HrHistorySlide snap={snap} accent={accent} entity={entity} /> });
  if (snap.years("csr").length) out.push({ id: "hr-csr", label: "HRD · Dana CSR", node: <HrCsrSlide snap={snap} accent={accent} entity={entity} /> });
  return out;
}
