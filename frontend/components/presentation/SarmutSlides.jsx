"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, GOOD, BAD, WARNC, YEARS, ellipsis, clamp, V5Frame, col, colHead, Ladder, Big, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup, BarChart } from "./HrSlides.jsx";
import { feedersOf, isEmptyValue } from "../../lib/presentation/index.js";
import { plantKpiTarget } from "../../lib/presentation/kpi.js";
import { fmtInt, fmtDec, fmtPct, MONTH_LABEL, sarmutStatus, sarmutCompare, sarmutFieldsFrom, tfStatus, tfBelow, tfFieldsFrom } from "../../lib/presentation/sarmutExcel.js";

/**
 * Slide dari Excel sasaran mutu:
 *  - Logistic & Warehouse (form.sarmutData, form.tfData, form.vehicleData): on-time & error delivery, DO per bulan, kendaraan delivery
 *  - Tukar faktur (form.tfData, juga milik Logistic & Warehouse): tepat waktu per tahun dan per bulan
 * Tiap laporan tahun menyimpan data tahunnya sendiri; slide membaca dari laporan tiap tahun.
 */

const YC = ["#94a3b8", "#F5B83D"];
const MONTHS = MONTH_LABEL.slice(1);
const sgn = (n, d = 1) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmtDec(Math.abs(n), d)}%`;
const isObj = (o) => o && typeof o === "object" && Array.isArray(o.months);

/* ------------------------------------------------------------------ data */

export function sarmutOf(data) {
  const by = {};
  for (const yr of YEARS) {
    const m = data?.years?.[yr]?.byDept?.LOG_WH?.metrics?.sarmutData;
    if (!isObj(m)) continue;
    const pt = plantKpiTarget(data?.plantName, "LOG_WH", "logisticOtd", yr); // mis. Bali 95/96/97%
    by[yr] = pt != null ? { ...m, target: { ...(m.target || {}), onTime: pt } } : m;
  }
  return Object.keys(by).length ? by : null;
}
export function tfOf(data) {
  const by = {};
  for (const yr of YEARS) { const m = data?.years?.[yr]?.byDept?.LOG_WH?.metrics?.tfData; if (isObj(m)) by[yr] = m; }
  return Object.keys(by).length ? by : null;
}
export function vehicleOf(data) {
  for (const yr of [2027, 2026, 2025, 2024]) { const m = data?.years?.[yr]?.byDept?.LOG_WH?.metrics?.vehicleData; if (m && Array.isArray(m.vehicles)) return m; }
  return null;
}

/** isi kolom KPI yang kosong + vonis per tahun (target TF berbeda tiap tahun) dari Excel; isian manual tidak ditimpa */
function backfill(data, code, byYear, fieldsFor, judgeFor) {
  if (!byYear || !data?.years) return data;
  const dept = Object.values(data.years).map((b) => b?.byDept?.[code]?.dept).find(Boolean) || feedersOf(data.cluster).find((d) => d.code === code);
  if (!dept) return data;
  const years = { ...data.years };
  let changed = false;
  for (const yr of YEARS) {
    const ds = byYear[yr], b = years[yr];
    if (!ds || !b) continue;
    const cur = b.byDept?.[code];
    const metrics = { ...(cur?.metrics || {}) };
    const fields = fieldsFor(ds);
    const add = Object.keys(fields).filter((k) => fields[k] != null && isEmptyValue(metrics[k]));
    for (const k of add) metrics[k] = fields[k];
    metrics.logJudge = { ...(metrics.logJudge || {}), ...judgeFor(ds) };
    years[yr] = { ...b, hasData: true, byDept: { ...b.byDept, [code]: { ...(cur || {}), dept, report: cur?.report, metrics, filledKeys: [...(cur?.filledKeys || []), ...add] } } };
    changed = true;
  }
  return changed ? { ...data, years } : data;
}
export function withSarmutBackfill(data) {
  let d = backfill(data, "LOG_WH", sarmutOf(data), sarmutFieldsFrom, (ds) => {
    const s = sarmutStatus(ds);
    return { logisticOtd: { met: s.onTimeOk, targetLabel: `≥ ${ds.target.onTime}%` }, logisticError: { met: s.errorOk, targetLabel: `maks ${ds.target.error}%` } };
  });
  d = backfill(d, "LOG_WH", tfOf(d), tfFieldsFrom, (ds) => ({ tfOnTimeAch: { met: tfStatus(ds).ok, targetLabel: `≥ ${fmtPct(ds.target, 0)}%` } }));
  return d;
}

const lastOf = (by) => { const ys = Object.keys(by).map(Number).sort(); return ys[ys.length - 1]; };
const synth = (items, kind, target, dir) => ({ kind, dir, target, targetLabel: target != null ? String(target) : "", cells: Object.fromEntries(items.map((x) => [x.y, { value: x.v, met: x.ok ?? null, display: x.text }])) });
const Legend = ({ items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 13, color: MUTE, marginTop: 8 }}>
    {items.map((x, i) => <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 12, height: 8, background: x.c, display: "inline-block", borderRadius: 1 }} />{x.t}</span>)}
  </div>
);
const Warn = ({ list }) => (list?.length ? <Block title="Perlu dicek"><div style={{ display: "grid", gap: 6, fontSize: 15 }}>{list.map((w, i) => <div key={i}>⚠ {w}</div>)}</div></Block> : null);
const Source = ({ ds }) => <div style={{ fontSize: 13, color: MUTE, marginBottom: 8 }}>{ds.file} · lembar “{ds.sheet}”</div>;

/* ------------------------------------------------------------------ Logistic: on-time & error */

function DeliverySlide({ by, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = Object.keys(by).map(Number).sort(), ly = lastOf(by), L = by[ly], st = sarmutStatus(L);
  const part = L.partial ? ` s/d ${L.lastLabel}` : "";
  const cmp = by[ly - 1] ? sarmutCompare(L, by[ly - 1]) : null;
  const head = `Pengiriman ${ly}${part}: ${fmtInt(L.total)} DO, ${L.late === 0 ? "tidak ada yang telat" : `${L.late} telat`}, ${L.error === 0 ? "tanpa error" : `${L.error} error pengiriman`}.`;
  const otd = synth(ys.map((y) => { const s = sarmutStatus(by[y]); return { y, v: by[y].onTimePct, ok: s.onTimeOk, text: `${fmtPct(by[y].onTimePct, 2)}%` }; }), "pct", L.target.onTime, "min");
  const err = synth(ys.map((y) => { const s = sarmutStatus(by[y]); return { y, v: by[y].errorPct, ok: s.errorOk, text: `${by[y].error} DO` }; }), "pct", L.target.error, "max");
  const vol = synth(ys.map((y) => ({ y, v: by[y].total, ok: null, text: fmtInt(by[y].total) + (by[y].partial ? "*" : "") })), "count", null, null);
  return (
    <V5Frame accent={accent} sub={`Logistic & Warehouse · on-time dan error delivery · target ≥ ${L.target.onTime}%`} entity={entity} head={head} cols="1fr 1fr 1fr"
      foot={cmp ? <div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>Periode sama {cmp.from}–{cmp.to}: {fmtInt(cmp.a)} DO di {ly} vs {fmtInt(cmp.b)} di {cmp.prevYear} (<b style={{ color: INK }}>{sgn(cmp.pct)}</b>).{ys.some((y) => by[y].partial) ? " * = belum setahun penuh." : ""}</div> : null}>
      <PrintCss />
      <div style={col(0, 3)}>
        {colHead("Tepat waktu", `target ≥ ${L.target.onTime}%`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <Big color={st.onTimeOk ? GOOD : BAD} size={72}>{fmtPct(L.onTimePct, 2)}%</Big>
        <div style={{ fontSize: 14, color: MUTE, margin: "6px 0 18px" }}>{fmtInt(L.total - L.late)} dari {fmtInt(L.total)} DO sampai tepat waktu</div>
        <Ladder row={otd} years={ys} vw={84} />
      </div>
      <div style={col(1, 3)}>
        {colHead("Error pengiriman", `target ${L.target.error}% (tanpa error)`)}
        <Big color={st.errorOk ? GOOD : BAD} size={72}>{L.error}</Big>
        <div style={{ fontSize: 14, color: MUTE, margin: "6px 0 18px" }}>DO bermasalah ({fmtPct(L.errorPct, 3)}%){L.error ? ` · ${L.months.filter((m) => m.error).map((m) => `${m.label} ${m.error}`).join(", ")}` : ""}</div>
        <Ladder row={err} years={ys} vw={84} />
      </div>
      <div style={col(2, 3)}>
        {colHead("Jumlah DO", "dokumen terkirim per tahun")}
        <Ladder row={vol} years={ys} vw={84} />
        <div style={{ marginTop: 16, fontSize: 14, color: MUTE, lineHeight: 1.5 }}>Satu error saja membuat indikator ini belum tercapai karena targetnya 0%.</div>
      </div>
      {open && (
        <DetailPopup title="Pengiriman per bulan" sub="Total DO, telat dan error" onClose={() => setOpen(false)}>
          {ys.map((y) => (
            <Block key={y} title={`${y}${by[y].partial ? ` (s/d ${by[y].lastLabel})` : ""}`}>
              <Source ds={by[y]} />
              <Tbl head={["Bulan", "Total DO", "Telat", "Error", "Tepat waktu"]} align={[null, "right", "right", "right", "right"]}
                rows={by[y].months.map((m) => [`${m.label} · baris ${m.row}`, fmtInt(m.totalDo), m.late, m.error, `${fmtPct(m.onTime, 2)}%`])}
                foot={["Jumlah", fmtInt(by[y].total), by[y].late, by[y].error, `${fmtPct(by[y].onTimePct, 2)}%`]} />
              <Warn list={by[y].warnings} />
            </Block>))}
          <Block title="Cara hitung"><div style={{ fontSize: 16, lineHeight: 1.45 }}>Tepat waktu = (total DO − telat) ÷ total DO. Error = DO error ÷ total DO. Dihitung ulang dari angka per bulan; bulan kosong dianggap belum diisi.</div></Block>
        </DetailPopup>)}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ Logistic: DO per bulan */

function VolumeSlide({ by, accent, entity }) {
  const ys = Object.keys(by).map(Number).sort(), ly = lastOf(by), L = by[ly];
  const sty = (i) => { const back = ys.length - 1 - i; return back === 0 ? accent : YC[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };
  const series = ys.map((y, i) => ({ name: String(y), color: sty(i), values: MONTHS.map((_, mi) => by[y].months.find((m) => m.m === mi + 1)?.totalDo ?? null) }));
  const peak = [...L.months].filter((m) => !(L.sparseLast && m === L.months[L.months.length - 1])).sort((a, b) => b.totalDo - a.totalDo);
  const hi = peak[0], lo = peak[peak.length - 1];
  const issues = ys.flatMap((y) => by[y].months.filter((m) => m.late || m.error).map((m) => ({ y, ...m })));
  const head = hi ? `DO ${ly} paling ramai di ${hi.label} (${fmtInt(hi.totalDo)}), paling sepi di ${lo.label} (${fmtInt(lo.totalDo)}).` : `DO per bulan ${ly}.`;
  return (
    <V5Frame accent={accent} sub="Logistic & Warehouse · DO per bulan" entity={entity} head={head} cols="1.5fr 0.8fr">
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Jumlah DO per bulan", ys.join(" · "))}
        <BarChart h={230} labels={MONTHS} series={series} fmtTick={(v) => fmtInt(Math.round(v))} fmtVal={(v) => fmtInt(v)} />
        <Legend items={ys.map((y, i) => ({ t: `${y}${by[y].partial ? ` (s/d ${by[y].lastLabel})` : ""}`, c: sty(i) }))} />
      </div>
      <div style={col(1, 2)}>
        {colHead("Bulan yang ada telat atau error", issues.length ? undefined : "tidak ada")}
        {issues.length ? (
          <div style={{ display: "grid", fontSize: 15 }}>
            {issues.map((m) => (
              <div key={`${m.y}-${m.m}`} style={{ ...hairRow, padding: "8px 0", display: "flex", gap: 10, alignItems: "baseline" }}>
                <b style={{ width: 70 }}>{m.label} {String(m.y).slice(2)}</b>
                <span style={{ flex: 1, color: MUTE }}>{fmtInt(m.totalDo)} DO</span>
                <b style={{ color: BAD }}>{[m.late ? `${m.late} telat` : "", m.error ? `${m.error} error` : ""].filter(Boolean).join(", ")}</b>
              </div>))}
          </div>
        ) : <div style={{ fontSize: 15, color: MUTE }}>Semua bulan tepat waktu dan tanpa error.</div>}
        {L.sparseLast && <div style={{ marginTop: 14, fontSize: 13, color: WARNC }}>{L.lastLabel} {ly} baru {fmtInt(L.months[L.months.length - 1].totalDo)} DO (bulan berjalan), tidak dihitung sebagai paling sepi.</div>}
      </div>
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ Logistic: kendaraan */

function VehicleSlide({ v, accent, entity }) {
  const [open, setOpen] = useState(false);
  const top = [...v.vehicles].sort((a, b) => b.totalKm - a.totalKm);
  const max = Math.max(...top.map((x) => Math.max(x.totalKm, x.prevKm || 0)), 1);
  const best = top[0];
  const km = v.totalKm / Math.max(1, v.vehicles.length);
  const head = `Kendaraan delivery ${v.year}: ${fmtInt(v.totalKm)} km${v.growthPct != null ? `, ${sgn(v.growthPct)} dari ${v.prevYear}` : ""}, ${v.vehicles.length} unit.`;
  const doDay = v.daily.length ? v.daily.reduce((s, d) => s + d.totalDo, 0) / v.daily.reduce((s, d) => s + d.workDays, 0) : null;
  return (
    <V5Frame accent={accent} sub="Logistic & Warehouse · monitoring kendaraan" entity={entity} head={head} cols="1.5fr 0.8fr">
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Total km per kendaraan", v.prevYear ? `${v.year} dibanding ${v.prevYear}` : String(v.year), <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <div style={{ display: "grid", gridTemplateColumns: "150px minmax(0,1fr) 120px", gap: "9px 12px", alignItems: "center", fontSize: 15 }}>
          {top.map((x) => (
            <React.Fragment key={x.driver}>
              <span style={{ ...ellipsis }}>{x.driver}{x.plate ? <span style={{ color: MUTE, fontSize: 12 }}> {x.plate}</span> : null}</span>
              <div style={{ position: "relative", height: 18, background: "var(--v5-track, #EFEBE7)", borderRadius: 2 }}>
                {x.prevKm ? <div style={{ position: "absolute", inset: 0, width: `${(x.prevKm / max) * 100}%`, borderRight: `2px solid ${INK}` }} /> : null}
                <div style={{ width: `${(x.totalKm / max) * 100}%`, height: "100%", background: accent, borderRadius: 2 }} />
              </div>
              <span style={{ textAlign: "right" }}><b>{fmtInt(x.totalKm)}</b>{x.growthPct != null ? <span style={{ color: x.growthPct >= 0 ? MUTE : BAD }}> {sgn(x.growthPct, 0)}</span> : null}</span>
            </React.Fragment>))}
        </div>
        {v.prevYear ? <div style={{ fontSize: 13, color: MUTE, marginTop: 10 }}>Garis hitam = total km {v.prevYear}.</div> : null}
      </div>
      <div style={col(1, 2)}>
        {colHead("Ringkas", `${v.workingDays} hari kerja`)}
        <Big size={64}>{fmtInt(Math.round(v.totalKm / v.workingDays))}</Big>
        <div style={{ fontSize: 14, color: MUTE, margin: "6px 0 14px" }}>km per hari kerja untuk seluruh armada</div>
        {[
          ["Rata-rata per kendaraan", `${fmtInt(km)} km`],
          ["Terjauh", `${best.driver} · ${fmtInt(best.totalKm)} km`],
          v.liters != null ? ["BBM", `${fmtInt(v.liters)} liter`] : null,
          doDay != null ? ["DO per hari kerja", fmtDec(doDay, 1)] : null,
        ].filter(Boolean).map(([a, b]) => <div key={a} style={{ ...hairRow, padding: "7px 0", display: "flex", justifyContent: "space-between", gap: 10, fontSize: 15 }}><span style={{ color: MUTE }}>{a}</span><b style={{ ...ellipsis }}>{b}</b></div>)}
      </div>
      {open && (
        <DetailPopup title="Monitoring kendaraan" sub={`${v.file} · lembar “${v.sheet}”`} onClose={() => setOpen(false)}>
          <Tbl head={["Driver", "Hari", "Km awal", "Km akhir", "Total km", "Km/L", "Liter"]} align={[null, "right", "right", "right", "right", "right", "right"]}
            rows={top.map((x) => [`${x.driver} · baris ${x.row}`, x.days ?? "—", x.kmStart != null ? fmtInt(x.kmStart) : "—", x.kmEnd != null ? fmtInt(x.kmEnd) : "—", fmtInt(x.totalKm), x.kmL != null ? fmtDec(x.kmL, 1) : "—", x.liters != null ? fmtInt(x.liters) : "—"])}
            foot={["Jumlah", "", "", "", fmtInt(v.totalKm), "", v.liters != null ? fmtInt(v.liters) : ""]} />
          <Warn list={v.warnings} />
        </DetailPopup>)}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ Admin TF */

/** 12 bulan, skala 90–100% supaya selisih kecil terlihat; garis hitam = bulan yang sama tahun lalu, garis oranye = target */
function MonthBars({ L, prev, ly, accent }) {
  const lo = 90, hi = 100, pos = (v) => `${Math.min(Math.max((v - lo) / (hi - lo), 0), 1) * 100}%`;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "40px minmax(0,1fr) 62px 56px", gap: "5px 10px", alignItems: "center", fontSize: 14 }}>
      <span /><span style={{ color: MUTE, fontSize: 12, display: "flex", justifyContent: "space-between" }}><span>{lo}%</span><span>{hi}%</span></span><span style={{ color: MUTE, textAlign: "right", fontSize: 12 }}>tepat waktu</span><span style={{ color: MUTE, textAlign: "right", fontSize: 12 }}>telat</span>
      {MONTHS.map((label, i) => {
        const m = L.months.find((x) => x.m === i + 1), p = prev?.months.find((x) => x.m === i + 1);
        if (!m) return <React.Fragment key={label}><span style={{ color: MUTE }}>{label}</span><span /><span /><span /></React.Fragment>;
        const ok = m.pct >= L.target;
        return (
          <React.Fragment key={label}>
            <span style={{ color: MUTE }}>{label}</span>
            <div style={{ position: "relative", height: 16, background: "var(--v5-track, #EFEBE7)", borderRadius: 2 }}>
              <div style={{ width: pos(m.pct), height: "100%", background: ok ? GOOD : BAD, opacity: ok ? 0.85 : 1, borderRadius: 2 }} />
              {p ? <div title={`${label} ${prev.year}: ${fmtPct(p.pct, 1)}%`} style={{ position: "absolute", left: pos(p.pct), top: -2, bottom: -2, width: 2, background: INK, opacity: 0.55 }} /> : null}
              <div style={{ position: "absolute", left: pos(L.target), top: -3, bottom: -3, width: 2, background: WARNC }} />
            </div>
            <b style={{ textAlign: "right", color: ok ? INK : BAD }}>{fmtPct(m.pct, 2)}%</b>
            <span style={{ textAlign: "right", color: MUTE }}>{m.late}</span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function TfSlide({ by, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = Object.keys(by).map(Number).sort(), ly = lastOf(by), L = by[ly], st = tfStatus(L);
  const part = L.partial ? ` s/d ${L.lastLabel}` : "";
  const below = tfBelow(L);
  const head = `Tukar faktur ${ly}${part} ${fmtPct(L.pct, 2)}% tepat waktu, ${st.ok ? "memenuhi" : "belum memenuhi"} target ${fmtPct(L.target, 0)}%.`;
  const ach = synth(ys.map((y) => ({ y, v: by[y].pct, ok: tfStatus(by[y]).ok, text: `${fmtPct(by[y].pct, 2)}%` })), "pct", L.target, "min");
  const late = synth(ys.map((y) => ({ y, v: by[y].late, ok: null, text: `${fmtInt(by[y].late)} telat` })), "count", null, null);
  const targetsDiffer = new Set(ys.map((y) => by[y].target)).size > 1;
  return (
    <V5Frame accent={accent} sub={`Logistic & Warehouse · tukar faktur · target tahun ini ≥ ${fmtPct(L.target, 0)}%`} entity={entity} head={head} cols="0.9fr 1.3fr"
      foot={targetsDiffer ? <div style={{ ...hairRow, padding: "10px 0 0", fontSize: 14, color: MUTE }}>Target per tahun: {ys.map((y) => `${y} ≥ ${fmtPct(by[y].target, 0)}%`).join(", ")}. Tiap tahun dinilai dengan targetnya sendiri.</div> : null}>
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Tepat waktu per tahun", `${fmtInt(L.total)} invoice di ${ly}${part}`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <Big color={st.ok ? GOOD : BAD} size={72}>{fmtPct(L.pct, 2)}%</Big>
        <div style={{ fontSize: 14, color: MUTE, margin: "6px 0 18px" }}>{fmtInt(L.total - L.late)} dari {fmtInt(L.total)} invoice, {fmtInt(L.late)} telat tukar faktur</div>
        <Ladder row={ach} years={ys} vw={84} />
        <div style={{ marginTop: 18 }}><Ladder row={late} years={ys} vw={84} /></div>
      </div>
      <div style={col(1, 2)}>
        {colHead(`Tepat waktu per bulan ${ly}`, below.length ? `${below.length} bulan di bawah target ${ly}: ${below.map((m) => `${m.label} ${fmtPct(m.pct, 2)}%`).join(", ")}` : `semua bulan ${ly} memenuhi target`)}
        <MonthBars L={L} prev={by[ly - 1]} ly={ly} accent={accent} />
      </div>
      {open && (
        <DetailPopup title="Tukar faktur per bulan" sub="Total invoice dan telat TF" onClose={() => setOpen(false)}>
          {ys.map((y) => (
            <Block key={y} title={`${y} · target ≥ ${fmtPct(by[y].target, 0)}%${by[y].partial ? ` (s/d ${by[y].lastLabel})` : ""}`}>
              <Source ds={by[y]} />
              <Tbl head={["Bulan", "Total invoice", "Telat TF", "Tepat waktu"]} align={[null, "right", "right", "right"]}
                rows={by[y].months.map((m) => [`${m.label} · baris ${m.row}`, fmtInt(m.total), m.late, `${fmtPct(m.pct, 2)}%`])}
                foot={["Jumlah", fmtInt(by[y].total), fmtInt(by[y].late), `${fmtPct(by[y].pct, 2)}%`]} />
              <Warn list={by[y].warnings} />
            </Block>))}
          <Block title="Cara hitung"><div style={{ fontSize: 16, lineHeight: 1.45 }}>Tepat waktu = (total invoice − telat TF) ÷ total invoice, dihitung ulang dari angka per bulan. Bulan kosong dianggap belum diisi.</div></Block>
        </DetailPopup>)}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ builders */

export function buildSarmutSlides(data, cfg = {}) {
  const { accent, entity = "" } = cfg, out = [];
  const by = sarmutOf(data), v = vehicleOf(data);
  if (by) {
    out.push({ id: "log-delivery", label: "Logistik · On-time & error", node: <DeliverySlide by={by} accent={accent} entity={entity} /> });
    out.push({ id: "log-volume", label: "Logistik · DO per bulan", node: <VolumeSlide by={by} accent={accent} entity={entity} /> });
  }
  if (v) out.push({ id: "log-vehicle", label: "Logistik · Kendaraan", node: <VehicleSlide v={v} accent={accent} entity={entity} /> });
  return out;
}
export function buildTfSlides(data, cfg = {}) {
  const by = tfOf(data);
  return by ? [{ id: "log-tf", label: "Logistik · Tukar faktur", node: <TfSlide by={by} accent={cfg.accent} entity={cfg.entity || ""} /> }] : [];
}