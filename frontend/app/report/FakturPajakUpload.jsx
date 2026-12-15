"use client";
import React, { useState } from "react";
import { matrixFrom } from "../../lib/presentation/excelImport";
import { parseFakturPajakSheets, fpFieldsFrom, fpStatus, fmtInt, fmtPct } from "../../lib/presentation/fakturPajakExcel";
import { FileSpreadsheet, Upload, Eye } from "lucide-react";

/**
 * Upload Excel "Sasaran Mutu Pajak" (faktur pajak batal & revisi per bulan) untuk Admin TF.
 * Satu file boleh berisi beberapa tahun (lembar 2024, 2025, 2026). Hasil disimpan di form.fpData;
 * kolom KPI tahun laporan yang sedang dibuka (fpBatalPct, fpRevisiPct) ikut terisi.
 * Slide membaca semua tahun di file, jadi cukup unggah file terbaru di laporan tahun terbaru.
 */
export default function FakturPajakUpload({ form, setForm }) {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const fp = form.fpData;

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
            const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", range: 0 });
            const fmt = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", range: 0 });
            return { name, matrix: matrixFrom(raw, fmt) };
          });
          const found = parseFakturPajakSheets(sheets, { fileName: file.name });
          if (!found) { messages.push({ level: "error", text: `${file.name}: bukan format Sasaran Mutu Pajak (butuh kolom Masa, faktur pajak batal, faktur pajak revisi, total faktur).` }); continue; }
          // gabung dengan file sebelumnya: tahun yang sama ditimpa file terbaru
          const prev = next.fpData?.byYear || {};
          const byYear = { ...prev, ...found.byYear };
          const years = Object.keys(byYear).map(Number).sort();
          next = { ...next, fpData: { kind: "fp", file: found.file, years, byYear } };
          const own = byYear[Number(form.year)];
          if (own) next = { ...next, ...fpFieldsFrom(own) };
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
            <h3 className="text-sm font-bold text-teal-400">Upload Excel Sasaran Mutu Pajak (faktur batal & revisi)</h3>
            <p className="text-xs text-slate-400">Satu file boleh berisi beberapa tahun (lembar 2024, 2025, 2026). Persen dihitung ulang dari angka per bulan; bulan yang total fakturnya kosong dianggap belum diisi.</p>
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

      {fp?.byYear ? (
        <div className="space-y-2 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider"><Eye size={14} /> Hasil pembacaan · {fp.file}</div>
          {fp.years.map((y) => { const d = fp.byYear[y], s = fpStatus(d); return (
            <div key={y} className="text-[11px] font-mono text-slate-300 space-y-0.5">
              <div className="text-white font-bold">{y}{d.partial ? ` (s/d ${d.lastLabel})` : ""} · {fmtInt(d.total)} faktur</div>
              <div>Batal <b className={cls(s.batalOk)}>{fmtPct(d.batalPct)}%</b> ({fmtInt(d.batal)}, maks {fmtPct(d.target.batal)}%) · Revisi <b className={cls(s.revisiOk)}>{fmtPct(d.revisiPct)}%</b> ({fmtInt(d.revisi)}, maks {fmtPct(d.target.revisi)}%)</div>
              {d.warnings.map((w, i) => <div key={i} className="text-amber-300">⚠ {w}</div>)}
            </div>); })}
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-xl p-6 text-center bg-slate-950/40">
          <p className="text-xs text-slate-400 font-medium">Belum ada file Sasaran Mutu Pajak.</p>
        </div>
      )}
    </section>
  );
}
