"use client";
import React, { useState } from "react";
import { parseExcelFile, applyExcelImport } from "../../lib/reportExcel";
import { isInternusaPlant } from "../../lib/presentation/kpi";
import { FileSpreadsheet, Upload, CheckCircle2, Edit3, Eye } from "lucide-react";

export default function PurchasingForm({ form, setForm, plantName }) {
  const stoTimes = isInternusaPlant(plantName) ? 2 : 4; // Internusa: STO 2x per tahun
  const [fileName, setFileName] = useState("");
  const [successMsg, setSuccessMsg] = useState(false);

  // State untuk switch mode: "EXCEL" atau "MANUAL"
  const [inputMode, setInputMode] = useState("EXCEL");

  const rows = form.salesPerformances || [];

  // Handler Upload & Parse File Excel Fleksibel untuk Purchasing
  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    try {
      // kolom dikenali dari HEADER (Target/Aktual/Nama/Keterangan/Tahun), bukan urutan kolom
      const res = await parseExcelFile(file, { year: form.year, sales: false });
      setForm(applyExcelImport(form, res));
      setSuccessMsg(true);
      setTimeout(() => setSuccessMsg(false), 4000);
    } catch (err) {
      console.error("Gagal membaca file Excel:", err);
      alert("File Excel tidak bisa dibaca: " + (err?.message || "format tidak valid"));
    }
    e.target.value = "";
  };

  return (
    <div className="space-y-6 text-white font-sans">
      
      {/* BANNER Panduan & MODE SWITCHER (PILIHAN CARA INPUT) */}
      <div className="bg-card border border-blue-500/40 rounded-xl p-5 space-y-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400 mt-0.5 shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-blue-300">Pilih Metode Input Laporan Purchasing</h3>
            <p className="text-xs text-sub leading-relaxed">
              Staf dapat memilih apakah ingin langsung <b>Upload File Excel / Dokumen</b> (otomatis diparse oleh sistem) atau <b>Input Manual</b> melalui form parameter di bawah.
            </p>
          </div>
        </div>

        {/* Tombol Switch Mode */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => setInputMode("EXCEL")}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer border ${
              inputMode === "EXCEL"
                ? "bg-blue-500 text-slate-950 border-blue-400 shadow-lg shadow-blue-500/20"
                : "bg-bg2/60 text-sub border-line hover:text-white"
            }`}
          >
            <FileSpreadsheet size={16} />
            <span>Mode Upload Excel (Otomatis)</span>
          </button>

          <button
            type="button"
            onClick={() => setInputMode("MANUAL")}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer border ${
              inputMode === "MANUAL"
                ? "bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-600/20"
                : "bg-bg2/60 text-sub border-line hover:text-white"
            }`}
          >
            <Edit3 size={16} />
            <span>Mode Input Manual Form</span>
          </button>
        </div>
      </div>

      {/* ---------------------------------------------------- */}
      {/* JIKA PILIH MODE EXCEL: TAMPILKAN BANNER PANDUAN & UPLOADER */}
      {/* ---------------------------------------------------- */}
      {inputMode === "EXCEL" && (
        <div className="space-y-4">
          
          {/* BANNER PEMBERITAHUAN & PANDUAN FLEKSIBEL EXCEL */}
          <div className="bg-gradient-to-r from-blue-950/40 via-slate-900 to-slate-900 border border-blue-500/40 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded-xl text-blue-400 text-base shrink-0 mt-0.5">
                💡
              </div>
              <div className="space-y-1.5 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-blue-300 tracking-tight">
                  Panduan Pengunggahan Data Purchasing
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Silakan unggah file Excel rekapitulasi kinerja purchasing. Sistem otonom akan membaca dan merangkum poin-poin parameter agar langsung terintegrasi dengan dashboard presentasi tahun terkait.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  alert("Panduan Format Excel:\n- Pastikan file Excel berisi data rekap material/supplier.\n- Sistem akan otomatis membaca kolom target dan aktual untuk ditampilkan ke Live Presentation.");
                }}
                className="text-[11px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-blue-400 font-semibold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>📖</span> Lihat Ringkasan Format Excel
              </button>
            </div>
          </div>

          {/* SECTION UPLOAD EXCEL UTAMA */}
          <section className="bg-slate-900 border border-blue-500/40 p-5 rounded-xl space-y-4 shadow-xl">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
                  <FileSpreadsheet size={24} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-blue-400">Upload File Excel / Laporan Kerja (.xlsx / .csv)</h3>
                  <p className="text-xs text-slate-400">Sistem otonom akan membaca dan menampilkan preview langsung di bawah.</p>
                </div>
              </div>

              <label className="px-4 py-2.5 bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer transition flex items-center gap-2 shadow-lg shadow-blue-500/20">
                <Upload size={16} />
                <span>Pilih & Upload File</span>
                <input 
                  type="file" 
                  accept=".xlsx, .xls, .csv" 
                  onChange={handleExcelUpload} 
                  className="hidden" 
                />
              </label>
            </div>

            {fileName ? (
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between bg-blue-950/40 border border-blue-500/30 px-3.5 py-2.5 rounded-lg text-xs font-mono">
                  <div className="flex items-center gap-2 text-blue-300">
                    <CheckCircle2 size={16} className="text-blue-400" />
                    <span>File aktif: <b>{fileName}</b></span>
                  </div>
                  {successMsg && (
                    <span className="text-blue-400 font-bold animate-pulse">
                      ✔ Berhasil diparse! ({rows.length} Baris data)
                    </span>
                  )}
                </div>

                {/* PREVIEW HASIL PARSE EXCEL */}
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5 uppercase tracking-wider">
                      <Eye size={14} /> Preview Hasil Pembacaan Data Excel:
                    </span>
                    <span className="text-[10px] text-slate-400 italic">Data siap masuk ke Live Deck Presentation</span>
                  </div>

                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-xs text-left font-mono">
                      <thead>
                        <tr className="bg-slate-900 text-slate-400 border-b border-slate-800 text-[10px]">
                          <th className="p-2.5">No</th>
                          <th className="p-2.5">Nama Item / Material</th>
                          <th className="p-2.5">Target</th>
                          <th className="p-2.5">Realisasi / Aktual</th>
                          <th className="p-2.5">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className="border-b border-slate-900/80 hover:bg-slate-900/50 text-slate-300">
                            <td className="p-2.5 text-slate-500">{i + 1}</td>
                            <td className="p-2.5 font-bold text-white">{r.salesName || "-"}</td>
                            <td className="p-2.5 text-amber-300">{r.targetVal || "-"}</td>
                            <td className="p-2.5 text-cyan-300">{r.actualVal || "-"}</td>
                            <td className="p-2.5 text-slate-400">{r.note || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-800 rounded-xl p-8 text-center space-y-2 bg-slate-950/40">
                <FileSpreadsheet className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-400 font-medium">Belum ada file Excel yang di-upload.</p>
                <p className="text-[11px] text-slate-600">Klik tombol "Pilih & Upload File" di atas untuk memasukkan data laporan Anda.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* JIKA PILIH MODE MANUAL: TAMPILKAN FORM PARAMETER PURCHASING */}
      {/* ---------------------------------------------------- */}
      {inputMode === "MANUAL" && (
        <div className="space-y-6 animate-fadeIn">
          {/* SECTION TARGET & PENCAPAIAN PURCHASING */}
          <section className="bg-card border border-blue-500/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-blue-400">Parameter & Kepatuhan Purchasing</h2>
              <p className="text-xs text-sub mt-0.5">5 target Purchasing. Isi kolom <b>realisasi</b> untuk tiap target (target tertera di judul kartu).</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-white block font-semibold">1. Top Supplier 30 Days</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-300 whitespace-nowrap">Target min. 2 supplier</span>
                </div>
                <input
                  type="text"
                  value={form.topSupplier30d || ""}
                  onChange={(e) => setForm({ ...form, topSupplier30d: e.target.value })}
                  placeholder="Contoh: Realisasi 3 supplier"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-white block font-semibold">2. Supplier On-Time Delivery</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-300 whitespace-nowrap">Target 98%</span>
                </div>
                <input
                  type="text"
                  value={form.supplierOtd || ""}
                  onChange={(e) => setForm({ ...form, supplierOtd: e.target.value })}
                  placeholder="Contoh: Realisasi 99%"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-white block font-semibold">3. Sourcing Supplier Baru</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-300 whitespace-nowrap">Target min. 2 supplier</span>
                </div>
                <input
                  type="text"
                  value={form.newSupplierDev || ""}
                  onChange={(e) => setForm({ ...form, newSupplierDev: e.target.value })}
                  placeholder="Contoh: Realisasi 2 supplier"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-white block font-semibold">4. Update Landing Cost (LC)</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-300 whitespace-nowrap">Target maks. 1 hari</span>
                </div>
                <input
                  type="text"
                  value={form.updateLc || ""}
                  onChange={(e) => setForm({ ...form, updateLc: e.target.value })}
                  placeholder="Contoh: Tercapai ontime"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] text-white block font-semibold">5. STO (Stock Opname)</label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/40 bg-blue-500/10 text-blue-300 whitespace-nowrap">Target {stoTimes}× per tahun</span>
                </div>
                <input
                  type="text"
                  value={form.stoSchedule || ""}
                  onChange={(e) => setForm({ ...form, stoSchedule: e.target.value })}
                  placeholder={stoTimes === 2 ? "Contoh: 2× — Juni, Desember" : "Contoh: 4× — Maret, Juni, September, Desember"}
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            <label className="text-[11px] text-sub block font-medium mt-2">Kendala</label>
            <textarea
              rows={3}
              value={form.purchasingEvaluation || ""}
              onChange={(e) => setForm({ ...form, purchasingEvaluation: e.target.value })}
              placeholder="Tuliskan kendala purchasing (mis. cek stock minimum deviation di SAP, follow up email supplier)..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-blue-500 mt-2"
            />
          </section>

          {/* CATATAN & EVALUASI BEBAS DEPARTEMEN */}
          <section className="bg-card border border-blue-500/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-blue-400">Evaluasi Departemen</h2>
              <p className="text-xs text-sub mt-0.5">Tuliskan evaluasi divisi: apa yang sudah berjalan baik dan apa yang perlu diperbaiki.</p>
            </div>
            <textarea
              rows={3}
              value={form.generalNotes || ""}
              onChange={(e) => setForm({ ...form, generalNotes: e.target.value })}
              placeholder="Tuliskan evaluasi Purchasing: apa yang sudah berjalan baik dan apa yang perlu diperbaiki..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-blue-500"
            />
          </section>
        </div>
      )}

    </div>
  );
}