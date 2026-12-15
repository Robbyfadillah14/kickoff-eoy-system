"use client";
import React from "react";
import { kpiMatrix, DEPT_KPIS, clip } from "../../lib/presentation/kpi.js";
import { isEmptyValue } from "../../lib/presentation/index.js";
import { reasonSentences } from "./WhySlides.jsx";

/**
 * Slide divisi gaya "editorial" (Operational & Financial).
 * Semua isi dihitung dari isian divisi (kpiMatrix = angka form/Excel yang sama dengan matriks lama).
 * Tidak ada kalimat karangan: judul dibuat dari hasil indikator, bagian tanpa data tidak ditampilkan.
 */

import { INK, MUTE, HAIR, TRACK, GOOD, BAD, YEARS, ellipsis, clamp, idNum, metColor, V5Frame, col, colHead, scaleOf, Ladder } from "./V5Kit.jsx";

const cellTxt = (r, c, max = 120) => (r.kind === "text" || r.kind === "info" ? clip(String(isEmptyValue(c.raw) ? c.display : c.raw), max) : idNum(c.display));

/** satu slide untuk satu divisi. Mengembalikan null bila tidak ada isian. */
export function buildV5DeptSlide(data, dept, { accent, entity = "" } = {}) {
  const spec = DEPT_KPIS[dept.code];
  if (!spec) return null;
  const m = kpiMatrix(data, dept.code, YEARS);
  const rows = m.rows.filter((r) => YEARS.some((y) => r.cells[y]));
  if (!rows.length) return null;
  const years = YEARS.filter((y) => rows.some((r) => r.cells[y]));
  const L = years[years.length - 1];
  const evalText = spec.evaluationKey ? data?.years?.[L]?.byDept?.[dept.code]?.metrics?.[spec.evaluationKey] : null;
  // evaluasi divisi tampil utuh di slide "Catatan & isian" -> tidak dikutip ulang (dan dipotong) di sini
  const evalSents = evalText ? [] : [];

  const numRows = rows.filter((r) => (r.kind === "pct" || r.kind === "count") && years.some((y) => r.cells[y]?.value != null));
  const textRows = rows.filter((r) => !numRows.includes(r) && years.some((y) => r.cells[y]));
  const textMulti = textRows.some((r) => years.some((y) => y !== L && r.cells[y]) || !r.cells[L]);
  const judged = rows.filter((r) => r.cells[L]?.met != null);
  const okN = judged.filter((r) => r.cells[L].met === true).length, badRows = judged.filter((r) => r.cells[L].met === false);

  let head;
  if (judged.length) {
    const only = judged.length === 1 ? judged[0] : null;
    head = only ? `${only.label} ${idNum(only.cells[L].display)} di ${L}, ${only.cells[L].met ? "memenuhi" : "belum memenuhi"} target${only.targetLabel ? ` ${only.targetLabel}` : ""}.`
      : badRows.length === 0 ? `Semua ${judged.length} indikator ${dept.short} tercapai di ${L}.`
      : `${okN} dari ${judged.length} indikator ${dept.short} tercapai di ${L}. ${badRows[0].label} ${badRows[0].kind === "text" ? String(badRows[0].cells[L].raw ?? badRows[0].cells[L].display).trim().replace(/\.$/, "") : idNum(badRows[0].cells[L].display)}${badRows[0].targetLabel ? `, target ${badRows[0].targetLabel}` : ""}.`; // isian teks tampil utuh, tidak dipotong
  } else if (evalSents.length) head = evalSents[0];
  else head = `${dept.name}: isian divisi ${L}.`;

  const sub = dept.name;
  const hybrid = textMulti && numRows.length >= 1 && numRows.length <= 3 && textRows.length >= 1 && textRows.length <= 4;
  const useTable = !hybrid && (numRows.length === 0 || textMulti || numRows.length + (textRows.length || evalSents.length ? 1 : 0) > 4);

  if (hybrid) {
    const nn = numRows.length;
    const lines = textRows.length <= 1 ? 5 : textRows.length === 2 ? 3 : 2;
    return (
      <V5Frame accent={accent} sub={sub} entity={entity} head={head} cols="1fr">
        <div style={{ ...col(0, 1), display: "flex", flexDirection: "column", gap: 0 }}>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${nn}, minmax(0,1fr))`, flex: "none" }}>
            {numRows.map((r, i) => {
              const c = r.cells[L], met = c?.met;
              return (
                <div key={r.key} style={{ padding: `0 ${i === nn - 1 ? 0 : 26}px 0 ${i === 0 ? 0 : 28}px`, borderLeft: i ? `1px solid ${HAIR}` : "none", minWidth: 0 }}>
                  <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.2, ...clamp(2) }}>{r.label}</div>
                  <div style={{ fontSize: 13, color: MUTE, marginBottom: 6 }}>{r.targetLabel ? `target ${r.targetLabel}` : ""}</div>
                  <div title={c?.raw} style={{ fontSize: 60, lineHeight: 1, fontWeight: 300, letterSpacing: -2, color: met == null ? accent : metColor(met), whiteSpace: "nowrap" }}>{c ? idNum(c.display) : "–"}</div>
                  <div style={{ fontSize: 14, color: MUTE, margin: "4px 0 12px", minHeight: 18 }}>{met === true ? "memenuhi target" : met === false ? "belum memenuhi target" : ""}</div>
                  <Ladder row={r} years={years} vw={84} />
                </div>);
            })}
          </div>
          <div style={{ marginTop: 18, paddingTop: 10, borderTop: `1px solid ${HAIR}`, display: "grid", gridTemplateColumns: `minmax(0,1.3fr) repeat(${years.length}, minmax(0,1fr))`, fontSize: 15, flex: "none" }}>
            <span />{years.map((y) => <b key={y} style={{ fontWeight: y === L ? 800 : 500, color: y === L ? INK : MUTE, paddingBottom: 4 }}>{y}</b>)}
            {textRows.map((r) => (
              <React.Fragment key={r.key}>
                <span style={{ padding: "7px 12px 7px 0", borderTop: `1px solid ${HAIR}`, fontWeight: 600, lineHeight: 1.25, ...clamp(2) }}>{r.label}</span>
                {years.map((y) => { const c = r.cells[y]; return (<span key={y} title={c?.raw} style={{ padding: "7px 12px 7px 0", borderTop: `1px solid ${HAIR}`, lineHeight: 1.25, color: c ? metColor(c.met) : MUTE, fontWeight: c?.met != null ? 700 : 400, fontSize: lines >= 3 ? 14 : 15, ...clamp(lines) }}>{c ? `${c.met === true ? "✓ " : c.met === false ? "✕ " : ""}${cellTxt(r, c, 260)}` : "–"}</span>); })}
              </React.Fragment>))}
          </div>
          {evalSents.length ? (<div style={{ marginTop: "auto", paddingTop: 8, fontSize: 16, lineHeight: 1.35 }}><b>Evaluasi divisi</b>&nbsp; {evalSents.join(" ")}</div>) : null}
        </div>
      </V5Frame>
    );
  }

  if (useTable) {
    const shown = rows.slice(0, 10);
    const fs = shown.length > 7 ? 15 : shown.length > 5 ? 16 : 18;
    return (
      <V5Frame accent={accent} sub={sub} entity={entity} head={head} cols="1fr">
        <div style={col(0, 1)}>
          {colHead(`Indikator ${years.length > 1 ? `${years[0]} sampai ${L}` : L}`, "hijau = tercapai, merah = belum, hitam = informasi")}
          <div style={{ display: "grid", gridTemplateColumns: `minmax(0,1.6fr) 120px repeat(${years.length}, minmax(0,1fr))`, gap: 0, alignItems: "stretch", fontSize: fs }}>
            <span /><span style={{ fontSize: 13, color: MUTE, paddingBottom: 6 }}>Target</span>
            {years.map((y) => <b key={y} style={{ fontWeight: y === L ? 800 : 500, color: y === L ? INK : MUTE, paddingBottom: 6 }}>{y}</b>)}
            {shown.map((r) => (
              <React.Fragment key={r.key}>
                <span style={{ padding: "10px 12px 10px 0", borderTop: `1px solid ${HAIR}`, fontWeight: 600, lineHeight: 1.25, ...clamp(2) }}>{r.label}</span>
                <span style={{ padding: "10px 8px 10px 0", borderTop: `1px solid ${HAIR}`, color: MUTE, fontSize: 15 }}>{r.targetLabel || ""}</span>
                {years.map((y) => { const c = r.cells[y]; return (
                  <span key={y} title={c?.raw} style={{ padding: "10px 12px 10px 0", borderTop: `1px solid ${HAIR}`, color: c ? metColor(c.met) : MUTE, fontWeight: c?.met != null ? 700 : 400, lineHeight: 1.25, fontSize: c && c.display.length > 24 ? 15 : fs, ...clamp(2) }}>
                    {c ? `${c.met === true ? "✓ " : c.met === false ? "✕ " : ""}${cellTxt(r, c)}` : "–"}
                  </span>); })}
              </React.Fragment>))}
          </div>
          {rows.length > shown.length ? <div style={{ fontSize: 14, color: MUTE, marginTop: 8 }}>+{rows.length - shown.length} indikator lainnya</div> : null}
          {evalSents.length ? (<div style={{ marginTop: 14, paddingTop: 10, borderTop: `1px solid ${HAIR}`, fontSize: 17, lineHeight: 1.4 }}><b>Evaluasi divisi</b>&nbsp; {evalSents.join(" ")}</div>) : null}
        </div>
      </V5Frame>
    );
  }

  const hasRight = textRows.length > 0 || evalSents.length > 0;
  const n = numRows.length + (hasRight ? 1 : 0);
  return (
    <V5Frame accent={accent} sub={sub} entity={entity} head={head} cols={numRows.length === 1 ? "1.1fr 1fr" : `repeat(${n}, 1fr)`}>
      {numRows.map((r, i) => {
        const c = r.cells[L], met = c?.met;
        return (
          <div key={r.key} style={col(i, n)}>
            {colHead(r.label, r.targetLabel ? `target ${r.targetLabel}` : "")}
            <div title={c?.raw} style={{ fontSize: 84, lineHeight: 1, fontWeight: 300, letterSpacing: -3, color: met == null ? accent : metColor(met), whiteSpace: "nowrap" }}>{c ? idNum(c.display) : "–"}</div>
            <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 20px", minHeight: 20 }}>{met === true ? `memenuhi target ${r.targetLabel}` : met === false ? `belum memenuhi target ${r.targetLabel}` : ""}</div>
            <Ladder row={r} years={years} vw={84} />
          </div>);
      })}
      {hasRight ? (
        <div style={{ ...col(numRows.length, n), paddingRight: 0 }}>
          {textRows.length ? colHead("Isian divisi", String(L)) : null}
          <div style={{ display: "grid", gap: 14 }}>
            {textRows.slice(0, 5).map((r) => { const c = r.cells[L]; return (
              <div key={r.key}>
                <div style={{ fontSize: 15, fontWeight: 700, color: c.met == null ? INK : metColor(c.met) }}>{c.met === true ? "✓ " : c.met === false ? "✕ " : ""}{r.label}</div>
                <div title={c.raw} style={{ fontSize: 17, lineHeight: 1.4, color: INK, ...clamp(3) }}>{clip(String(isEmptyValue(c.raw) ? c.display : c.raw), 170)}</div>
              </div>); })}
            {evalSents.length ? (
              <div style={textRows.length ? { paddingTop: 12, borderTop: `1px solid ${HAIR}` } : undefined}>
                <div style={{ fontSize: 15, fontWeight: 700 }}>Evaluasi divisi</div>
                <div style={{ fontSize: 17, lineHeight: 1.45, ...clamp(textRows.length ? 4 : 8) }}>{evalSents.join(" ")}</div>
              </div>) : null}
          </div>
        </div>) : null}
    </V5Frame>
  );
}

export { V5Frame };
export const V5_STAGE_BG = "var(--v5-paper, #FBFAF8)";
export const V5_ACCENT = { FINANCIAL: "var(--v5-acc-fin, #0E7490)", OPERATIONAL_HOSPITALITY: "var(--v5-acc-ops, #047857)" };
export { isEmptyValue };