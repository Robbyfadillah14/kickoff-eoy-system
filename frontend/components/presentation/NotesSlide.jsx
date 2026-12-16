"use client";
import React, { useState } from "react";
import { MUTE, HAIR, V5Frame, col, hairRow } from "./V5Kit.jsx";
import { PrintCss, DetailPopup, Block } from "./HrSlides.jsx";
import { phaseOf, isEmptyValue } from "../../lib/presentation/index.js";
import { DEPT_KPIS, isSurabayaPlant } from "../../lib/presentation/kpi.js";
import { sortNotes, splitNote } from "../../lib/presentation/noteKind.js";

/**
 * "Catatan & isian divisi" — menampilkan SEMUA isian teks yang diketik staf (evaluasi, catatan,
 * kendala, peluang, dan isian teks lain) per tahun, agar tidak ada isian yang tidak tampil di presentasi.
 * Teks panjang dipotong di kartu; tombol "Lihat semua" membuka popup berisi teks lengkap.
 * Hanya untuk mode satu divisi (solo).
 */

const YEARS = [2024, 2025, 2026];

// isian terstruktur / sudah punya tampilan sendiri -> jangan dobel
const SKIP = new Set([
  "salesType", "kpiList", "salesPerformances", "salesSupportPerformances", "metrics", "weeklyRevenue", "targetAchievedPct",
  "branchInnovations", "challenges", "opportunities", "strategicOutlook2027", "nextYearOutlook", "logData", "sarmutData", "tfData", "vehicleData", "arData", "hrData", "dmFigures",
]);
const LABELS = {
  generalNotes: "Evaluasi", cancelInvAnalysis: "Analisis cancel invoice", hrEvaluation: "Evaluasi HR",
};
/** nama blok: kolom evaluasi divisi = "Kendala", catatan bebas = "Evaluasi" (semua divisi); Direktur Ops: ringkasan eksekutif */
const NOTE_LABELS = { OPS_DIR: { evaluation: "Executive summary" } };
const human = (k) => LABELS[k] || String(k).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
const clean = (v) => (isEmptyValue(v) ? "" : String(v).replace(/\s+/g, " ").trim());
const titles = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => clean(typeof x === "string" ? x : x?.title || x?.text)).filter(Boolean);
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** entri teks satu divisi untuk satu tahun: [{label, items:[string]}] */
export function notesFor(data, deptCode, yr) {
  const e = data?.years?.[yr]?.byDept?.[deptCode];
  if (!e) return [];
  const m = e.metrics || {}, rep = e.report || {};
  const spec = DEPT_KPIS[deptCode] || {};
  const kpiKeys = new Set((spec.kpis || []).map((k) => k.key));
  const out = [];
  // label sama digabung jadi satu blok (mis. Tax: isian evaluasi = "Kendala" + daftar kendala)
  const add = (label, items) => { const list = items.map(clean).filter(Boolean); if (!list.length) return; const ex = out.find((x) => x.label === label); if (ex) ex.items.push(...list); else out.push({ label, items: list }); };
  const lab = NOTE_LABELS[deptCode] || {};

  if (lab.evaluation) {
    // Direktur Ops: kolom utama = ringkasan eksekutif, tidak dipilah
    if (spec.evaluationKey) add(lab.evaluation, [m[spec.evaluationKey]]);
    add("Evaluasi", [m.generalNotes]);
  } else {
    // teks mentah (baris baru tetap ada) supaya tiap baris yang diketik staf jadi satu poin; tiap poin dirapikan di add()
    const raw = (v) => (typeof v === "string" ? v : ""), fromK = spec.evaluationKey ? raw(m[spec.evaluationKey]) : "", fromE = raw(m.generalNotes);
    if (isSurabayaPlant(data?.plantName)) {
      // Surabaya: judul mengikuti kotak tempat staf mengetik (permintaan Admin TF Surabaya, 16 Des 2026)
      add("Kendala", splitNote(fromK));
      add("Evaluasi", splitNote(fromE));
    } else {
      // plant lain: tiap kalimat dibaca maknanya (masalah → Kendala, langkah/perbaikan → Evaluasi); tidak jelas → ikut kotak asalnya
      const g = sortNotes([{ text: fromK, from: "kendala" }, { text: fromE, from: "evaluasi" }]);
      add("Kendala", g.kendala);
      add("Evaluasi", g.evaluasi);
    }
  }
  add("Kendala", titles(rep.challenges?.length ? rep.challenges : m.challenges));
  add("Peluang", titles(rep.opportunities?.length ? rep.opportunities : m.opportunities));
  for (const k of Object.keys(m)) {
    if (SKIP.has(k) || kpiKeys.has(k) || k === spec.evaluationKey || k === "generalNotes") continue;
    if (typeof m[k] === "string" && clean(m[k]).length >= 3) add(human(k), [m[k]]);
  }
  return out;
}

function NotesSlide({ data, dept, accent, entity }) {
  const [open, setOpen] = useState(false);
  const cols = YEARS.map((yr) => ({ yr, phase: phaseOf(yr)?.phase, label: phaseOf(yr)?.label, entries: notesFor(data, dept.code, yr) })).filter((c) => c.entries.length); // tahun tanpa isian tidak ditampilkan
  const total = cols.reduce((s, c) => s + c.entries.length, 0);
  const n = Math.max(1, cols.length);
  const head = `Isian teks ${dept.short}: ${total} catatan dari ${cols.length} tahun (${cols.map((c) => c.yr).join(", ")}).`;
  return (
    <V5Frame accent={accent} sub={`${dept.name} · catatan dan isian divisi`} entity={entity} head={head} cols={`repeat(${n}, 1fr)`}
      foot={<div style={{ flex: "none", borderTop: `1px solid ${HAIR}`, marginTop: 10, paddingTop: 9, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 14, color: MUTE }}>Semua yang diketik staf di form, per tahun.</span>
        <button type="button" className="hr-noprint" onClick={() => setOpen(true)} style={{ border: `2px solid ${accent}`, background: "transparent", color: accent, fontWeight: 700, fontSize: 14, borderRadius: 99, padding: "5px 16px", cursor: "pointer" }}>Lihat semua teks lengkap</button>
      </div>}>
      <PrintCss />
      {cols.map((c, i) => {
        const shown = c.entries.slice(0, 4), more = c.entries.length - shown.length;
        const cap = shown.length <= 2 ? 5 : 3; // kolom lega (1–2 blok) → sampai 5 poin
        const listFs = shown.reduce((t, en) => t + Math.min(en.items.length, cap), 0) > 6 ? 14 : 16; // banyak poin → huruf sedikit kecil supaya tidak terpotong
        const per = shown.length >= 4 ? 80 : shown.length === 3 ? 110 : shown.length === 2 ? 150 : 260;
        const fs = shown.length === 1 ? 20 : shown.length === 2 ? 18 : 16;
        const last = i === cols.length - 1;
        return (
          <div key={c.yr} style={col(i, n)}>
            <div style={{ fontSize: 44, fontWeight: 300, lineHeight: 1, letterSpacing: -1.5, color: last ? accent : MUTE, marginBottom: 14 }}>{c.yr}</div>
            <div style={{ display: "grid", gap: 12 }}>
              {shown.map((en, k) => (
                <div key={k} style={{ ...hairRow, paddingTop: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: MUTE, marginBottom: 2 }}>{en.label}</div>
                  {en.items.length === 1
                    ? <div style={{ fontSize: fs, lineHeight: 1.4 }}>{cut(en.items[0], per)}</div>
                    : <ol style={{ listStyle: "decimal", margin: 0, paddingLeft: 22, fontSize: listFs, lineHeight: 1.3 }}>{en.items.slice(0, cap).map((t, j) => <li key={j}>{cut(t, Math.max(90, per))}</li>)}{en.items.length > cap ? <li style={{ color: MUTE, listStyle: "none" }}>+{en.items.length - cap} lainnya</li> : null}</ol>}
                </div>))}
              {more > 0 && <div style={{ fontSize: 14, color: MUTE }}>+{more} isian lain (lihat semua teks lengkap)</div>}
            </div>
          </div>);
      })}
      {open && (
        <DetailPopup title={`Isian ${dept.name}`} sub={`${total} isian teks, ditampilkan lengkap`} onClose={() => setOpen(false)}>
          {cols.map((c) => c.entries.length ? (
            <Block key={c.yr} title={`${c.yr}`}>
              <div style={{ display: "grid", gap: 10 }}>
                {c.entries.map((en, i) => (
                  <div key={i} style={{ fontSize: 16, lineHeight: 1.5 }}>
                    <b>{en.label}: </b>
                    {en.items.length === 1 ? en.items[0] : <ol style={{ listStyle: "decimal", margin: "4px 0 0", paddingLeft: 24 }}>{en.items.map((t, k) => <li key={k}>{t}</li>)}</ol>}
                  </div>
                ))}
              </div>
            </Block>
          ) : null)}
        </DetailPopup>
      )}
    </V5Frame>
  );
}

/** [] bila tidak ada isian teks sama sekali. Mode satu divisi: 1 slide; mode klaster (depts): 1 slide per departemen yang punya isian. */
export function buildNotesSlides(data, { solo, depts, accent, entity = "" } = {}) {
  const has = (d) => YEARS.some((yr) => notesFor(data, d.code, yr).length);
  if (solo) return has(solo) ? [{ id: "notes", label: "Catatan & isian", node: <NotesSlide data={data} dept={solo} accent={accent} entity={entity} /> }] : [];
  return (depts || []).filter(has).map((d) => ({ id: `notes-${d.code}`, label: `Catatan · ${d.short}`, node: <NotesSlide data={data} dept={d} accent={accent} entity={entity} /> }));
}