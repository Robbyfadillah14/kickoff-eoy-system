"use client";
import React, { useLayoutEffect, useRef, useState } from "react";
import { INK, MUTE, HAIR, WARNC, V5Frame, hairRow } from "./V5Kit.jsx";
import { isEmptyValue } from "../../lib/presentation/index.js";
import { DEPT_KPIS, isSurabayaPlant } from "../../lib/presentation/kpi.js";
import { sortNotes, splitNote } from "../../lib/presentation/noteKind.js";

/**
 * "Catatan & isian divisi" — menampilkan SEMUA isian teks yang diketik staf (evaluasi, catatan,
 * kendala, peluang, dan isian teks lain) per tahun, agar tidak ada isian yang tidak tampil di presentasi.
 * Satu tahun per tampilan (tombol tahun di atas), teks tidak dipotong: huruf mengecil otomatis sampai muat.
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
    if (spec.evaluationKey) add(lab.evaluation, splitNote(m[spec.evaluationKey] || ""));
    add("Evaluasi", String(m.generalNotes || "").split(/\n+/));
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

/** angka singkat (mis. "Ar Overdue 159.638.142") bukan cerita: ditaruh di baris bawah */
const isFigure = (en) => en.items.length === 1 && en.items[0].length < 40 && /\d/.test(en.items[0]) && !["Kendala", "Evaluasi", "Peluang", "Executive summary"].includes(en.label);

/** teks satu tahun: kolom per judul, huruf sebesar mungkin yang masih muat (tanpa dipotong) */
function YearText({ entries, accent }) {
  const ref = useRef(null);
  const story = entries.filter((e) => !isFigure(e)), figs = entries.filter(isFigure);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    let fs = 25; el.style.fontSize = `${fs}px`;
    while (fs > 12 && el.scrollHeight > el.clientHeight) { fs -= 0.5; el.style.fontSize = `${fs}px`; }
  });
  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <div ref={ref} style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "grid", gridTemplateColumns: story.length > 1 ? "1fr 1fr" : "1fr", gap: "18px 44px", alignContent: "start", lineHeight: 1.38 }}>
        {story.map((en) => {
          const c = en.label === "Kendala" ? WARNC : accent;
          return (
            <div key={en.label} style={{ minWidth: 0 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: c, marginBottom: 4 }}>{en.label}</div>
              {en.items.map((t, k) => (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "1.3em 1fr", marginTop: "0.42em" }}>
                  <i style={{ width: 8, height: 8, borderRadius: 99, background: c, marginTop: "0.5em" }} /><span style={{ overflowWrap: "anywhere" }}>{t}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {figs.length > 0 && <div style={{ flex: "none", display: "flex", flexWrap: "wrap", gap: "2px 28px", paddingTop: 10, fontSize: 16, color: MUTE }}>{figs.map((f) => <span key={f.label}>{f.label}: <b style={{ color: INK }}>{f.items[0]}</b></span>)}</div>}
    </div>
  );
}

function NotesSlide({ data, dept, accent, entity }) {
  const cols = YEARS.map((yr) => ({ yr, entries: notesFor(data, dept.code, yr) })).filter((c) => c.entries.length); // tahun tanpa isian tidak ditampilkan
  const [yr, setYr] = useState(cols[cols.length - 1]?.yr);
  const cur = cols.find((c) => c.yr === yr) || cols[cols.length - 1];
  if (!cur) return null;
  const labels = cur.entries.filter((e) => !isFigure(e)).map((e) => e.label.toLowerCase());
  const head = `${(labels.slice(0, 2).join(" dan ") || "catatan").replace(/^./, (c) => c.toUpperCase())} ${dept.name} ${cur.yr}.`;
  const len = Math.max(...cols.map((c) => c.entries.reduce((a, e) => a + e.items.join(" ").length + e.items.length * 20, 0)));
  const printFs = len > 1300 ? 10.5 : len > 900 ? 12 : len > 600 ? 13.5 : 15;
  return (
    <V5Frame accent={accent} sub={`${dept.name} · catatan divisi`} entity={entity} head={head} cols="1fr">
      <style>{"@media print{.nt-screen{display:none!important}.nt-print{display:grid!important}}"}</style>
      <div className="nt-screen" style={{ paddingTop: 16, display: "flex", flexDirection: "column", minHeight: 0, height: "100%", boxSizing: "border-box" }}>
        {cols.length > 1 && <div style={{ display: "flex", gap: 8, marginBottom: 16, flex: "none" }}>{cols.map((c) => <button type="button" key={c.yr} onClick={() => setYr(c.yr)} aria-pressed={c === cur} style={{ border: `1px solid ${c === cur ? accent : HAIR}`, background: c === cur ? accent : "transparent", color: c === cur ? "#fff" : MUTE, borderRadius: 99, padding: "6px 20px", fontSize: 16, fontWeight: 800, cursor: "pointer" }}>{c.yr}</button>)}</div>}
        <YearText key={cur.yr} entries={cur.entries} accent={accent} />
      </div>
      {/* PDF: semua tahun sekaligus, teks lengkap */}
      <div className="nt-print" style={{ display: "none", gridTemplateColumns: `repeat(${cols.length}, 1fr)`, gap: 26, paddingTop: 14, fontSize: printFs, lineHeight: 1.32 }}>
        {cols.map((c) => (
          <div key={c.yr} style={{ minWidth: 0 }}>
            <div style={{ fontSize: 30, fontWeight: 300, lineHeight: 1 }}>{c.yr}</div>
            {c.entries.map((en) => <div key={en.label} style={{ ...hairRow, marginTop: 8, paddingTop: 5 }}><b>{en.label}</b>{en.items.map((t, k) => <div key={k} style={{ marginTop: 2, overflowWrap: "anywhere" }}>{en.items.length > 1 ? `${k + 1}. ` : ""}{t}</div>)}</div>)}
          </div>
        ))}
      </div>
    </V5Frame>
  );
}

/** [] bila tidak ada isian teks sama sekali. Mode satu divisi: 1 slide; mode klaster (depts): 1 slide per departemen yang punya isian. */
export function buildNotesSlides(data, { solo, depts, accent, entity = "" } = {}) {
  const has = (d) => YEARS.some((yr) => notesFor(data, d.code, yr).length);
  if (solo) return has(solo) ? [{ id: "notes", label: "Catatan & isian", node: <NotesSlide data={data} dept={solo} accent={accent} entity={entity} /> }] : [];
  return (depts || []).filter(has).map((d) => ({ id: `notes-${d.code}`, label: `Catatan · ${d.short}`, node: <NotesSlide data={data} dept={d} accent={accent} entity={entity} /> }));
}