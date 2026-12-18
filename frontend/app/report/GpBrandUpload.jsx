"use client";
import React, { useState } from "react";
import { matrixFrom } from "../../lib/presentation/excelImport";
import { parseGpBrandSheets, parseGpHistory, rpShort, fmtDec } from "../../lib/presentation/gpBrandExcel";
import { FileSpreadsheet, Upload, Eye } from "lucide-react";

/**
 * Upload Excel "Analisa Gross Profit with Cost Center by Brand" untuk Accounting.
 * Yang dibaca lembar SAP (Cost Accounting Summary Report). Satu file = satu tahun,
 * jadi file 2024 diunggah di laporan 2024, file 2025 di laporan 2025, dst. Hasil disimpan di form.gpBrandData.
 */
export default function GpBrandUpload({ form, setForm }) {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const gp = form.gpBrandData;

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    const messages = [];
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheets = wb.SheetNames.map((name) => {
        const ws = wb.Sheets[name];
        const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", range: 0 });
        const fmt = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", range: 0 });
        return { name, matrix: matrixFrom(raw, fmt) };
      });
      const found = parseGpBrandSheets(sheets, { fileName: file.name, year: Number(form.year) || null });
      // file gabungan (analisa 2024, 2025, 2026 dalam satu file): semua tahun disimpan di laporan ini dan dipakai slide. File terakhir yang diunggah yang berlaku
      const hist = parseGpHistory(sheets);
      const years = Object.keys(hist), merged = { ...(form.gpHistory || {}), ...hist };
      if (found && !found.noSelling) delete merged[form.year]; // file SAP baru: kembali memakai data SAP untuk tahun ini
      const next = { gpHistory: merged };
      const keepSap = found?.noSelling && gp && !gp.noSelling; // data SAP lama tetap disimpan, tetapi slide memakai lembar analisa yang baru diunggah
      if (keepSap || (!found && years.length)) {
        setForm({ ...form, ...next, ...(keepSap && !gp.month && found.month ? { gpBrandData: { ...gp, month: found.month, monthLabel: found.monthLabel } } : {}) }); // periode kosong diisi dari file
        messages.push({ level: "ok", text: `${file.name}: ${years.length ? `data ${years.join(", ")} terbaca dan dipakai di slide. ` : ""}${keepSap ? "Klik simpan laporan supaya slide berubah." : ""}` });
      } else if (!found) {
        messages.push({ level: "error", text: `${file.name}: lembar SAP "Cost Accounting Summary Report" atau lembar "analisa ${form.year}" tidak ditemukan.` });
      } else {
        // simpan tanpa rincian akun per baris supaya data laporan tidak terlalu besar
        const slim = { ...found, brands: found.brands.map(({ accounts, ...b }) => b), others: (found.others || []).map(({ accounts, ...b }) => b) };
        if (!slim.year) slim.year = Number(form.year) || null;
        setForm({ ...form, ...next, gpBrandData: slim });
        const other = found.year && Number(form.year) && found.year !== Number(form.year);
        messages.push({ level: other ? "error" : "ok", text: `${file.name}: terbaca ${found.brands.length} brand${found.monthLabel ? `, s.d. ${found.monthLabel} ${found.year}` : ""}.${other ? ` Perhatian: file ini tahun ${found.year}, tapi laporan yang dibuka tahun ${form.year}. Sebaiknya diunggah di laporan ${found.year}.` : ""}${years.length ? ` Data ${years.join(", ")} dipakai di slide.` : ""}` });
      }
    } catch (err) {
      console.error("Gagal membaca file:", err);
      messages.push({ level: "error", text: `${file.name}: tidak bisa dibaca (${err?.message || "format tidak valid"}).` });
    } finally {
      setLog(messages);
      setBusy(false);
    }
  };

  const T = gp?.total;
  return (
    <section className="bg-slate-900 border border-teal-500/40 p-5 rounded-xl space-y-4 shadow-xl">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-teal-500/20 text-teal-400 rounded-lg border border-teal-500/30"><FileSpreadsheet size={24} /></div>
          <div>
            <h3 className="text-sm font-bold text-teal-400">Upload Excel Analisa Gross Profit per Brand (Accounting)</h3>
            <p className="text-xs text-slate-400">Angka diambil dari lembar SAP per cost center. Kalau tidak ada, dipakai lembar “analisa” tahun yang sama. Satu file berisi beberapa tahun cukup diunggah sekali di laporan 2026.</p>
          </div>
        </div>
        <label className={`px-4 py-2.5 ${busy ? "bg-slate-700 text-slate-400" : "bg-teal-500 hover:bg-teal-400 text-slate-950"} font-bold text-xs rounded-xl cursor-pointer transition flex items-center gap-2 shadow-lg shadow-teal-500/20`}>
          <Upload size={16} /><span>{busy ? "Membaca file…" : "Pilih & Upload File"}</span>
          <input type="file" accept=".xlsx,.xls" onChange={handleFile} disabled={busy} className="hidden" />
        </label>
      </div>

      {log.length > 0 && (
        <ul className="space-y-1.5">
          {log.map((l, i) => <li key={i} className={`text-[11px] rounded-lg px-3 py-2 border ${l.level === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"}`}>{l.level === "ok" ? "✔ " : "✖ "}{l.text}</li>)}
        </ul>
      )}

      {T ? (
        <div className="space-y-1 pt-3 border-t border-slate-800 text-[11px] font-mono text-slate-300">
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider font-sans"><Eye size={14} /> Hasil pembacaan · {gp.file}</div>
          <div className="text-white font-bold">{gp.year || form.year}{gp.monthLabel ? ` (s/d ${gp.monthLabel})` : ""} · {gp.brands.length} brand</div>
          <div>Net sales {rpShort(T.net)} · HPP {rpShort(T.hpp)} · GP <b className="text-white">{rpShort(T.gp)} ({fmtDec(T.margin, 1)}%)</b></div>
          {gp.noSelling
            ? <div>Dari lembar “{gp.sheet}”. Tanpa beban penjualan, dipakai untuk slide antar tahun.</div>
            : <div>Beban penjualan {rpShort(T.selling)} · Sisa <b className="text-emerald-300">{rpShort(T.after)} ({fmtDec(T.afterMargin, 1)}%)</b></div>}
          {Object.entries(form.gpHistory || {}).map(([y, h]) => <div key={y}>{y}{h.month && h.month < 12 ? ` (s/d ${h.monthLabel})` : ""} · {h.brands.length} brand · Net sales {rpShort(h.total.net)} · GP <b className="text-white">{rpShort(h.total.gp)} ({fmtDec(h.total.margin, 1)}%)</b></div>)}
          {gp.warnings.map((w, i) => <div key={i} className="text-amber-300">⚠ {w}</div>)}
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-xl p-6 text-center bg-slate-950/40">
          <p className="text-xs text-slate-400 font-medium">Belum ada file Analisa Gross Profit per Brand.</p>
        </div>
      )}
    </section>
  );
}
