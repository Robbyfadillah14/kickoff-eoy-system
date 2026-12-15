"use client";
import React, { useState } from "react";
import { parseFinDeptSheets, finFieldsFrom, monthStatus } from "../../lib/presentation/finDeptExcel";
import { FileSpreadsheet, Upload, Eye } from "lucide-react";

/**
 * Upload Excel Finance Department ("DATA Kick of Meeting"): tiap lembar = satu tahun (2024, 2025, 2026).
 * Dana cadangan, tanggal rilis Sales Report & Budget Report per bulan. Hasil disimpan di form.finDeptData;
 * kolom KPI tahun laporan yang sedang dibuka ikut terisi. Cukup unggah file terbaru di laporan tahun terbaru.
 */
export default function FinDeptUpload({ form, setForm }) {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const fd = form.finDeptData;

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    const messages = [];
    let next = { ...form };
    try {
      const XLSX = await import("xlsx");
      for (const file of files) {
        try {
          const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
          const sheets = wb.SheetNames.map((name) => {
            const ws = wb.Sheets[name];
            return { name, matrix: XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", range: 0 }) };
          });
          const found = parseFinDeptSheets(sheets, { fileName: file.name });
          if (!found) { messages.push({ level: "error", text: `${file.name}: bukan format data Finance Department (butuh kolom Release date Sales Report / Budget Report).` }); continue; }
          // gabung dengan file sebelumnya: tahun yang sama ditimpa file terbaru
          const prev = next.finDeptData?.byYear || {};
          const byYear = { ...prev, ...found.byYear };
          const years = Object.keys(byYear).map(Number).sort();
          next = { ...next, finDeptData: { kind: "finDept", file: found.file, years, byYear } };
          const own = byYear[Number(form.year)];
          if (own) next = { ...next, ...finFieldsFrom(own) };
          messages.push({ level: "ok", text: `${file.name}: terbaca, tahun ${found.years.join(", ")}.${own ? "" : ` Tahun laporan ini (${form.year}) tidak ada di file, jadi kolom KPI ${form.year} tidak diisi.`}` });
        } catch (err) {
          console.error("Gagal membaca file:", err);
          messages.push({ level: "error", text: `${file.name}: tidak bisa dibaca (${err?.message || "format tidak valid"}).` });
        }
      }
      setForm(next);
    } finally {
      setLog(messages);
      setBusy(false);
    }
  };

  const cls = (ok) => (ok ? "text-emerald-300" : "text-rose-300");
  return (
    <section className="bg-slate-900 border border-teal-500/40 p-5 rounded-xl space-y-4 shadow-xl">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-teal-500/20 text-teal-400 rounded-lg border border-teal-500/30"><FileSpreadsheet size={24} /></div>
          <div>
            <h3 className="text-sm font-bold text-teal-400">Upload Excel Data Finance Department (dana cadangan & tanggal laporan)</h3>
            <p className="text-xs text-slate-400">Satu file boleh berisi beberapa tahun (lembar 2024, 2025, 2026). Status tepat waktu / telat dihitung otomatis dari aturan di judul tiap lembar (mis. sales maks tgl 12 atau 16, budget maks tgl 5).</p>
          </div>
        </div>
        <label className={`px-4 py-2.5 ${busy ? "bg-slate-700 text-slate-400" : "bg-teal-500 hover:bg-teal-400 text-slate-950"} font-bold text-xs rounded-xl cursor-pointer transition flex items-center gap-2 shadow-lg shadow-teal-500/20`}>
          <Upload size={16} /><span>{busy ? "Membaca file…" : "Pilih & Upload File"}</span>
          <input type="file" multiple accept=".xlsx,.xls" onChange={handleFiles} disabled={busy} className="hidden" />
        </label>
      </div>

      {log.length > 0 && (
        <ul className="space-y-1.5">
          {log.map((l, i) => <li key={i} className={`text-[11px] rounded-lg px-3 py-2 border ${l.level === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"}`}>{l.level === "ok" ? "✔ " : "✖ "}{l.text}</li>)}
        </ul>
      )}

      {fd?.byYear ? (
        <div className="space-y-2 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider"><Eye size={14} /> Hasil pembacaan · {fd.file}</div>
          {fd.years.map((y) => { const d = fd.byYear[y], f = finFieldsFrom(d), s = monthStatus("sales", y, d.sales, d.rules.salesDay), b = monthStatus("budget", y, d.budget, d.rules.budgetDay); return (
            <div key={y} className="text-[11px] font-mono text-slate-300 space-y-0.5">
              <div className="text-white font-bold">{y}</div>
              <div>Dana cadangan: <b className="text-white">{f.danaCadangan || "-"}</b></div>
              <div>Sales report: <b className={cls(!s.lates.length)}>{f.salesReportDate || "-"}</b></div>
              <div>Budget report: <b className={cls(!b.lates.length)}>{f.budgetReportDate || "-"}</b></div>
            </div>); })}
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-xl p-6 text-center bg-slate-950/40">
          <p className="text-xs text-slate-400 font-medium">Belum ada file data Finance Department.</p>
        </div>
      )}
    </section>
  );
}
