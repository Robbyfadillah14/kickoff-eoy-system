"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, GOOD, BAD, YEARS, V5Frame, col, colHead, Big, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup } from "./HrSlides.jsx";
import { feedersOf, isEmptyValue } from "../../lib/presentation/index.js";
import { MONTH_SHORT, monthStatus, finFieldsFrom } from "../../lib/presentation/finDeptExcel.js";

/**
 * Slide Finance Department dari Excel "DATA Kick of Meeting": dana cadangan dan ketepatan rilis
 * Sales Report & Budget Report (hutang & piutang) per bulan, 2024–2026. Data di form.finDeptData (satu file = semua tahun).
 */

/** gabungan semua tahun dari finDeptData di laporan Finance Department tiap tahun (tahun laporan terbaru menang) */
export function finDeptOf(data) {
  const by = {};
  for (const yr of YEARS) {
    const fd = data?.years?.[yr]?.byDept?.FIN_DEPT?.metrics?.finDeptData;
    if (fd?.byYear) for (const [y, d] of Object.entries(fd.byYear)) if (d) by[y] = d;
  }
  return Object.keys(by).length ? by : null;
}

/** kolom KPI Finance Department tiap tahun yang ada di file Excel diisi dari Excel (Excel lebih dipercaya daripada isian manual) */
export function withFinDeptBackfill(data) {
  const by = finDeptOf(data);
  if (!by || !data?.years) return data;
  const dept = Object.values(data.years).map((b) => b?.byDept?.FIN_DEPT?.dept).find(Boolean) || feedersOf(data.cluster).find((d) => d.code === "FIN_DEPT");
  if (!dept) return data;
  const years = { ...data.years };
  for (const yr of YEARS) {
    const d = by[yr], b = years[yr];
    if (!d || !b) continue;
    const cur = b.byDept?.FIN_DEPT;
    const metrics = { ...(cur?.metrics || {}) };
    const fields = finFieldsFrom(d);
    const add = Object.keys(fields).filter((k) => isEmptyValue(metrics[k]));
    for (const k of Object.keys(fields)) metrics[k] = fields[k];
    years[yr] = { ...b, hasData: true, byDept: { ...b.byDept, FIN_DEPT: { ...(cur || {}), dept, report: cur?.report, metrics, filledKeys: [...(cur?.filledKeys || []), ...add] } } };
  }
  return { ...data, years };
}

const pctTxt = (v) => (v == null ? "—" : `${String(Math.round(v * 10) / 10).replace(".", ",")}%`);
const dayOf = (t) => Number(String(t).slice(8, 10));
const monOf = (t) => Number(String(t).slice(5, 7));

function MonthGrid({ kind, ys, by, accent }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `52px repeat(12, minmax(0,1fr)) 64px`, gap: 4, alignItems: "center", fontSize: 13 }}>
      <span />
      {MONTH_SHORT.map((m) => <span key={m} style={{ textAlign: "center", color: MUTE, fontSize: 12 }}>{m}</span>)}
      <span />
      {ys.map((y, yi) => {
        const d = by[y], day = kind === "sales" ? d.rules.salesDay : d.rules.budgetDay;
        const st = monthStatus(kind, y, kind === "sales" ? d.sales : d.budget, day);
        const last = yi === ys.length - 1;
        return (
          <React.Fragment key={y}>
            <span style={{ fontWeight: last ? 800 : 600, color: last ? INK : MUTE, fontSize: 15 }}>{y}</span>
            {st.rows.map((r) => {
              if (!r.date) return <div key={r.m} style={{ height: 30, borderRadius: 4, border: `1px dashed ${HAIR}` }} />;
              const otherMonth = monOf(r.date) !== (kind === "sales" ? (r.m % 12) + 1 : r.m);
              return (
                <div key={r.m} title={`${r.name}: rilis ${r.date}${r.ok ? " (tepat waktu)" : ` (telat ${r.late} hari)`}`}
                  style={{ height: 30, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontVariantNumeric: "tabular-nums",
                    background: r.ok ? GOOD : BAD, color: "#fff", opacity: last ? 1 : 0.62 }}>
                  {dayOf(r.date)}{otherMonth ? "*" : ""}
                </div>
              );
            })}
            <span style={{ textAlign: "right", fontWeight: 800, color: st.lates.length ? BAD : GOOD, fontSize: 14 }}>{st.ok}/{st.filled}</span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function FinDeptSlide({ by, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = Object.keys(by).map(Number).sort(), ly = ys[ys.length - 1], L = by[ly];
  const s = monthStatus("sales", ly, L.sales, L.rules.salesDay), b = monthStatus("budget", ly, L.budget, L.rules.budgetDay);
  const r = L.reserve, rOk = r.achieved != null && r.target != null ? r.achieved >= r.target : null;
  const head = `${ly}: dana cadangan ${pctTxt(r.achieved)} dari ${r.basis} (target ${pctTxt(r.target)}); sales report ${s.lates.length ? `telat ${s.lates.length} bulan` : `${s.ok}/${s.filled} tepat waktu`}, budget report ${b.lates.length ? `telat ${b.lates.length} bulan` : `${b.ok}/${b.filled} tepat waktu`}.`;
  const lastMon = Math.max(...Object.keys(L.sales).map(Number), ...Object.keys(L.budget).map(Number));
  return (
    <V5Frame accent={accent} sub={`Finance Department · dana cadangan & ketepatan laporan · ${ys.join(", ")}`} entity={entity} head={head} cols="0.62fr 1.6fr"
      foot={<div style={{ ...hairRow, padding: "9px 0 0", fontSize: 13.5, color: MUTE, display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: GOOD, display: "inline-block", borderRadius: 2 }} />tepat waktu</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: BAD, display: "inline-block", borderRadius: 2 }} />telat</span>
        <span>· angka di kotak = tanggal rilis · * = rilis lewat bulan batasnya</span>
        {lastMon < 12 ? <span>· {ly} s/d {MONTH_SHORT[lastMon - 1]}</span> : null}
      </div>}>
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Dana cadangan", "target vs tercapai per tahun", <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <div style={{ fontSize: 14, color: MUTE }}>{ly} · dari {r.basis}</div>
        <Big color={rOk == null ? INK : rOk ? GOOD : BAD} size={76}>{pctTxt(r.achieved)}</Big>
        <div style={{ fontSize: 14, color: MUTE, marginTop: 4 }}>target {pctTxt(r.target)} {rOk ? "· tercapai" : rOk === false ? "· belum tercapai" : ""}</div>
        <div style={{ marginTop: 18, display: "grid", gap: 8 }}>
          {ys.filter((y) => y !== ly).reverse().map((y) => { const x = by[y].reserve, ok = x.achieved != null && x.target != null ? x.achieved >= x.target : null; return (
            <div key={y} style={{ ...hairRow, paddingTop: 8, display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 15 }}>
              <span style={{ color: MUTE }}>{y} · {x.basis}</span>
              <b style={{ color: ok == null ? INK : ok ? GOOD : BAD }}>{pctTxt(x.achieved)} <span style={{ color: MUTE, fontWeight: 500 }}>/ {pctTxt(x.target)}</span></b>
            </div>); })}
        </div>
      </div>
      <div style={col(1, 2)}>
        {colHead("Sales report ke manajemen", ys.map((y) => `${y}: maks tgl ${by[y].rules.salesDay} bln berikutnya`).filter((t, i, a) => a.indexOf(t) === i).join(" · "))}
        <MonthGrid kind="sales" ys={ys} by={by} accent={accent} />
        <div style={{ height: 16 }} />
        {colHead("Budget report hutang & piutang", `maks tgl ${L.rules.budgetDay} bulan berjalan`)}
        <MonthGrid kind="budget" ys={ys} by={by} accent={accent} />
      </div>
      {open && (
        <DetailPopup title="Finance Department" sub={`Dari file ${L.file || "Excel"}`} onClose={() => setOpen(false)}>
          {[...ys].reverse().map((y) => { const d = by[y]; return (
            <Block key={y} title={`${y} · dana cadangan ${d.reserve.target ?? "?"}% dari ${d.reserve.basis} · sales maks tgl ${d.rules.salesDay} · budget maks tgl ${d.rules.budgetDay}`}>
              <Tbl head={["Bulan", "Rilis sales report", "Status", "Rilis budget report", "Status"]}
                rows={MONTH_SHORT.map((m, i) => { const sr = monthStatus("sales", y, d.sales, d.rules.salesDay).rows[i], br = monthStatus("budget", y, d.budget, d.rules.budgetDay).rows[i];
                  const st = (x) => (!x.date ? "-" : x.ok ? <span key="o" style={{ color: GOOD }}>tepat waktu</span> : <span key="l" style={{ color: BAD }}>telat {x.late} hari</span>);
                  return [m, sr.date || "-", st(sr), br.date || "-", st(br)]; })} />
            </Block>); })}
        </DetailPopup>
      )}
    </V5Frame>
  );
}

export function buildFinDeptSlides(data, cfg = {}) {
  const by = finDeptOf(data);
  return by ? [{ id: "fin-dept-report", label: "Finance · Dana cadangan & laporan", node: <FinDeptSlide by={by} accent={cfg.accent} entity={cfg.entity || ""} /> }] : [];
}
