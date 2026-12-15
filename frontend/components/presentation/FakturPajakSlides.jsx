"use client";
import React, { useState } from "react";
import { INK, MUTE, GOOD, BAD, YEARS, V5Frame, col, colHead, Ladder, Big, hairRow, ellipsis } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup, BarChart } from "./HrSlides.jsx";
import { feedersOf, isEmptyValue } from "../../lib/presentation/index.js";
import { fmtInt, fmtPct, MONTH_LABEL, fpStatus, fpFieldsFrom } from "../../lib/presentation/fakturPajakExcel.js";

/**
 * Slide Tax dari Excel "Sasaran Mutu Pajak": faktur pajak batal & revisi (persen dari total faktur), per tahun dan per bulan.
 * Data disimpan di form.fpData (satu file boleh berisi beberapa tahun). Laporan tahun yang lebih baru menimpa tahun yang sama.
 */

const MONTHS = MONTH_LABEL.slice(1);
const OLDC = ["#94a3b8", "#F5B83D"];
const yearColor = (ys, i, accent) => { const back = ys.length - 1 - i; return back === 0 ? accent : OLDC[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };

/** gabungan semua tahun dari fpData di laporan Tax tiap tahun */
export function fpOf(data) {
  const by = {};
  for (const yr of YEARS) {
    const fp = data?.years?.[yr]?.byDept?.TAX?.metrics?.fpData;
    if (fp && fp.byYear) for (const [y, d] of Object.entries(fp.byYear)) if (d && Array.isArray(d.months)) by[y] = d;
  }
  return Object.keys(by).length ? by : null;
}

/** isi kolom KPI Tax yang kosong + vonis per tahun; isian manual tidak ditimpa */
export function withFpBackfill(data) {
  const by = fpOf(data);
  if (!by || !data?.years) return data;
  const dept = Object.values(data.years).map((b) => b?.byDept?.TAX?.dept).find(Boolean) || feedersOf(data.cluster).find((d) => d.code === "TAX");
  if (!dept) return data;
  const years = { ...data.years };
  for (const yr of YEARS) {
    const d = by[yr], b = years[yr];
    if (!d || !b) continue;
    const cur = b.byDept?.TAX;
    const metrics = { ...(cur?.metrics || {}) };
    const fields = fpFieldsFrom(d);
    const add = Object.keys(fields).filter((k) => isEmptyValue(metrics[k]));
    for (const k of add) metrics[k] = fields[k];
    const st = fpStatus(d);
    metrics.logJudge = { ...(metrics.logJudge || {}), taxBatal: { met: st.batalOk, targetLabel: `maks ${fmtPct(d.target.batal)}%` }, taxRevisi: { met: st.revisiOk, targetLabel: `maks ${fmtPct(d.target.revisi)}%` } };
    years[yr] = { ...b, hasData: true, byDept: { ...b.byDept, TAX: { ...(cur || {}), dept, report: cur?.report, metrics, filledKeys: [...(cur?.filledKeys || []), ...add] } } };
  }
  return { ...data, years };
}

const ladderOf = (ys, by, key, tKey) => ({
  kind: "pct", dir: "max", target: by[ys[ys.length - 1]].target[tKey], targetLabel: String(by[ys[ys.length - 1]].target[tKey]),
  cells: Object.fromEntries(ys.map((y) => { const d = by[y], v = d[key]; return [y, { value: v, met: v <= d.target[tKey], display: `${fmtPct(v)}%${d.partial ? "*" : ""}` }]; })),
});

function FpSlide({ by, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = Object.keys(by).map(Number).sort(), ly = ys[ys.length - 1], L = by[ly], st = fpStatus(L);
  const part = L.partial ? ` s/d ${L.lastLabel}` : "";
  const word = (ok) => (ok ? "di bawah batas" : "melewati batas");
  const head = `Faktur pajak ${ly}${part}: batal ${fmtPct(L.batalPct)}% (${word(st.batalOk)} ${fmtPct(L.target.batal)}%), revisi ${fmtPct(L.revisiPct)}% (${word(st.revisiOk)} ${fmtPct(L.target.revisi)}%).`;
  const chart = (key, tKey) => ({
    series: ys.map((y, i) => ({ name: String(y), color: yearColor(ys, i, accent), colorOf: y === ly ? (v) => (v > L.target[tKey] ? "#DC2626" : yearColor(ys, i, accent)) : undefined, values: MONTHS.map((_, k) => by[y].months.find((x) => x.m === k + 1)?.[key] ?? null) })),
    over: L.months.filter((x) => x[key] > L.target[tKey]),
  });
  const cb = chart("batalPct", "batal"), cr = chart("revisiPct", "revisi");
  const notes = ys.flatMap((y) => by[y].notes.map((x) => ({ y, ...x })));
  const stat = (lab, v, tgt, ok, cnt) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 13, color: MUTE }}>{lab} · maks {fmtPct(tgt)}%</div>
      <Big color={ok ? GOOD : BAD} size={44}>{fmtPct(v)}%</Big>
      <div style={{ fontSize: 13, color: MUTE, marginTop: 2 }}>{fmtInt(cnt)} dari {fmtInt(L.total)} faktur</div>
    </div>
  );
  const miniChart = (title, c, tKey) => (
    <div style={{ marginBottom: 2 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 14, marginBottom: 0 }}>
        <b>{title}</b>
        <span style={{ color: MUTE, fontSize: 13 }}>{c.over.length ? `${ly}: ${c.over.length} bulan lewat batas (${c.over.map((x) => x.label).join(", ")})` : `${ly}: semua bulan di bawah batas`}</span>
      </div>
      <BarChart h={112} w={640} labels={MONTHS} series={c.series} target={L.target[tKey]} targetLabel={`maks ${fmtPct(L.target[tKey])}%`} fmtTick={(v) => `${fmtPct(v, 1)}%`} fmtVal={(v) => `${fmtPct(v, 1)}`} />
    </div>
  );
  return (
    <V5Frame accent={accent} sub="Tax · sasaran mutu pajak · persen dari total faktur" entity={entity} head={head} cols="0.85fr 1.4fr"
      foot={<div style={{ ...hairRow, padding: "8px 0 0", fontSize: 13.5, color: MUTE, display: "flex", gap: 12 }}>
        <span style={{ ...ellipsis, flex: 1, minWidth: 0 }}>{notes.length ? `Keterangan: ${notes.map((x) => `${x.label} ${x.y} — ${x.note}`).join(" · ")}` : "Persen = jumlah faktur batal/revisi ÷ total faktur, dihitung ulang dari angka per bulan."}</span>
        <span style={{ flex: "none" }}>{notes.length ? "rincian di ⓘ" : ""}{ys.some((y) => by[y].partial) ? `${notes.length ? " · " : ""}* belum setahun penuh` : ""}</span>
      </div>}>
      <PrintCss />
      <style>{`.fp-tight>div{row-gap:7px!important}`}</style>
      <div style={col(0, 2)}>
        {colHead(`Tahun ${ly}${part}`, `${fmtInt(L.total)} faktur terbit`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 10 }}>
          {stat("Faktur batal", L.batalPct, L.target.batal, st.batalOk, L.batal)}
          {stat("Faktur revisi", L.revisiPct, L.target.revisi, st.revisiOk, L.revisi)}
        </div>
        <div style={{ fontSize: 13, color: MUTE, marginBottom: 4 }}>Faktur batal per tahun</div>
        <div className="fp-tight"><Ladder row={ladderOf(ys, by, "batalPct", "batal")} years={ys} vw={80} /></div>
        <div style={{ fontSize: 13, color: MUTE, margin: "8px 0 4px" }}>Faktur revisi per tahun</div>
        <div className="fp-tight"><Ladder row={ladderOf(ys, by, "revisiPct", "revisi")} years={ys} vw={80} /></div>
      </div>
      <div style={col(1, 2)}>
        {colHead("Per bulan (%)", ys.join(" · "))}
        {miniChart("Faktur batal", cb, "batal")}
        {miniChart("Faktur revisi", cr, "revisi")}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: MUTE }}>
          {ys.map((y, i) => <span key={y} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 8, background: yearColor(ys, i, accent), display: "inline-block", borderRadius: 1 }} />{y}</span>)}
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 8, background: "#DC2626", display: "inline-block", borderRadius: 1 }} />lewat batas ({ly})</span>
        </div>
      </div>
      {open && (
        <DetailPopup title="Faktur pajak batal & revisi" sub="Rincian per bulan dari file Excel" onClose={() => setOpen(false)}>
          {[...ys].reverse().map((y) => { const d = by[y]; return (
            <Block key={y} title={`${y} · batas batal ${fmtPct(d.target.batal)}%, revisi ${fmtPct(d.target.revisi)}%${d.partial ? ` (s/d ${d.lastLabel})` : ""}`}>
              <div style={{ fontSize: 13, color: MUTE, marginBottom: 8 }}>{d.file} · lembar “{d.sheet}”</div>
              <Tbl head={["Bulan", "Total faktur", "Batal", "% batal", "Revisi", "% revisi", "Keterangan"]} align={[null, "right", "right", "right", "right", "right", null]}
                rows={d.months.map((x) => [`${x.label} · baris ${x.row}`, fmtInt(x.total), x.batal, <b key="b" style={{ color: x.batalPct > d.target.batal ? BAD : INK }}>{fmtPct(x.batalPct)}%</b>, x.revisi, <b key="r" style={{ color: x.revisiPct > d.target.revisi ? BAD : INK }}>{fmtPct(x.revisiPct)}%</b>, x.note || ""])}
                foot={["Jumlah", fmtInt(d.total), fmtInt(d.batal), `${fmtPct(d.batalPct)}%`, fmtInt(d.revisi), `${fmtPct(d.revisiPct)}%`, ""]} />
              {d.warnings.length ? <div style={{ fontSize: 14, marginTop: 8 }}>{d.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}</div> : null}
            </Block>); })}
          <Block title="Cara hitung"><div style={{ fontSize: 16, lineHeight: 1.45 }}>% batal = faktur pajak batal ÷ total faktur; % revisi = faktur pajak revisi ÷ total faktur. Dihitung ulang dari angka per bulan; tahun = jumlah setahun ÷ total faktur setahun. Bulan yang total fakturnya kosong dianggap belum diisi. Tercapai bila persen ≤ batas.</div></Block>
        </DetailPopup>)}
    </V5Frame>
  );
}

export function buildFpSlides(data, cfg = {}) {
  const by = fpOf(data);
  return by ? [{ id: "tax-pajak", label: "Tax · Faktur pajak", node: <FpSlide by={by} accent={cfg.accent} entity={cfg.entity || ""} /> }] : [];
}
