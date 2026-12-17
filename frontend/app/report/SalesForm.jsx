"use client";
import React, { useState, useEffect } from "react";
import { parseExcelFile, applyExcelImport } from "../../lib/reportExcel";
import { FileSpreadsheet, Upload, CheckCircle2, Edit3, Eye } from "lucide-react";
import { profitWord } from "../../lib/presentation/kpi";
import { isUgoPlant } from "../../lib/presentation/dmFigures";
import { readSheets } from "../../lib/presentation/ugoExcel";
import { parseUgoSales } from "../../lib/presentation/ugoSalesExcel";
import UgoSalesPanel from "./UgoSalesPanel";

// Setiap sales / brand wajib punya minimal 3 top produk (tampil di presentasi: "Top 3 Produk per Sales")
const MIN_PRODUCTS = 3;
let uid = 0;
const newId = () => Date.now() * 1000 + (uid++ % 1000);
const blankProduct = () => ({ id: newId(), productName: "", totalQty: "", category: "", laluVal: "", jalanVal: "" });
const withMinProducts = (sp) => {
  const list = Array.isArray(sp.topProducts) ? sp.topProducts : [];
  return list.length >= MIN_PRODUCTS ? sp : { ...sp, topProducts: [...list, ...Array.from({ length: MIN_PRODUCTS - list.length }, blankProduct)] };
};
const filledCount = (sp) => (sp.topProducts || []).filter((p) => String(p?.productName || "").trim()).length;

/** Foto sales: diperkecil jadi 200x200 JPEG (±10 KB) di browser lalu disimpan bersama laporan; tampil di slide Tim Sales & detail sales */
function PhotoPicker({ value, name, onChange }) {
  const pick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) { alert("File harus berupa gambar (JPG/PNG)."); return; }
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const S = 200, m = Math.min(img.width, img.height);
      const c = document.createElement("canvas");
      c.width = S; c.height = S;
      // potong persegi; foto potret diambil agak ke atas supaya wajah tidak terpotong
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) * 0.2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(url);
      onChange(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); alert("Gambar tidak bisa dibaca. Coba file lain."); };
    img.src = url;
  };
  return (
    <div className="flex items-center gap-2">
      {value
        ? <img src={value} alt={`Foto ${name || "sales"}`} className="w-10 h-10 rounded-full object-cover border border-line" />
        : <div className="w-10 h-10 rounded-full bg-slate-800 border border-line grid place-items-center text-[10px] text-slate-500">Foto</div>}
      <label className="text-[11px] text-accent cursor-pointer hover:underline">
        {value ? "Ganti foto" : "Upload foto"}
        <input type="file" accept="image/*" className="hidden" onChange={pick} />
      </label>
      {value ? <button type="button" onClick={() => onChange("")} className="text-[11px] text-red-400 hover:underline cursor-pointer">Hapus</button> : null}
    </div>
  );
}

export default function SalesForm({ form, setForm, plantName }) {
  const pw = profitWord(plantName); // "Gross Profit" hanya Cikarang, plant lain "Profit"
  const isProfit = form.salesType === "PROFIT";
  const [fileName, setFileName] = useState("");
  const [successMsg, setSuccessMsg] = useState(false);

  // State untuk switch mode: "EXCEL" atau "MANUAL"
  const [inputMode, setInputMode] = useState("EXCEL");

  const rows = form.salesPerformances || [];
  const currentYear = Number(form.year || 2024);
  const prevYear = currentYear - 1;

  // baris lama / hasil upload Excel yang produknya < 3 otomatis dilengkapi baris kosong (belum terisi)
  useEffect(() => {
    if (rows.some((sp) => (sp.topProducts || []).length < MIN_PRODUCTS)) {
      setForm({ ...form, salesPerformances: rows.map(withMinProducts) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // Handler Upload & Parse File Excel Fleksibel
  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // UGO: laporan bulanan sales (Rekap Project + Report <Bulan>) -> pipeline & aktivitas; target/aktual tidak disentuh
      const ugo = isUgoPlant(plantName) ? parseUgoSales(await readSheets(file)) : null;
      if (ugo) {
        e.target.value = "";
        if (ugo.year && ugo.year !== currentYear) { alert(`File ini berisi kegiatan tahun ${ugo.year}, sedangkan form sedang di tahun ${currentYear}. Ganti tahun di kanan atas ke ${ugo.year}, lalu upload lagi.`); return; }
        setForm({ ...form, ugoSales: { ...ugo, fileName: file.name } });
        return;
      }
      setFileName(file.name);
      // kolom dikenali dari HEADER (Target/Aktual/Nama/Keterangan/Tahun), bukan urutan kolom
      const res = await parseExcelFile(file, { year: form.year, sales: true });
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
      <div className="bg-card border border-emerald-500/40 rounded-xl p-5 space-y-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-emerald-500/20 rounded-lg text-emerald-400 mt-0.5 shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-emerald-300">Pilih Metode Input Laporan Sales (Surabaya, EAM, & Cikarang)</h3>
            <p className="text-xs text-sub leading-relaxed">
              Staf dapat memilih apakah ingin langsung <b>Upload File Excel / Dokumen Rekap Sales</b> (otomatis diparse oleh sistem) atau <b>Input Manual Form</b> per Sales & Brand.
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
                ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-lg shadow-emerald-500/20"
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
                ? "bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-600/20"
                : "bg-bg2/60 text-sub border-line hover:text-white"
            }`}
          >
            <Edit3 size={16} />
            <span>Mode Input Manual Form</span>
          </button>
        </div>
      </div>

      {/* FOKUS OMZET / PROFIT — tampil di kedua mode (Excel & Manual) karena menentukan label di slide presentasi */}
      <section className="bg-card border border-accent/40 rounded-xl p-4 space-y-2.5">
        <h2 className="font-semibold text-sm text-accent">Fokus Strategi Target Komersial:</h2>
        <p className="text-xs text-sub">Pilih sesuai angka yang diisi pada laporan ini. Pilihan ini menentukan tulisan <b>Omzet</b> atau <b>{pw}</b> di seluruh slide presentasi Sales. Setelah mengubahnya, klik Simpan.</p>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-xs cursor-pointer bg-bg2/60 border border-line p-3 rounded-lg flex-1">
            <input type="radio" name="salesType" value="OMZET" checked={!isProfit} onChange={(e) => setForm({ ...form, salesType: e.target.value })} />
            <span><b>Omzet Oriented</b></span>
          </label>
          <label className="flex items-center gap-2 text-xs cursor-pointer bg-bg2/60 border border-line p-3 rounded-lg flex-1">
            <input type="radio" name="salesType" value="PROFIT" checked={form.salesType === "PROFIT"} onChange={(e) => setForm({ ...form, salesType: e.target.value })} />
            <span><b>{pw} Oriented</b></span>
          </label>
        </div>
        <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
          <label className="text-[11px] text-sub block font-medium">Data tahun ini sampai bulan apa?</label>
          <select
            value={form.dataUntilMonth || ""}
            onChange={(e) => setForm({ ...form, dataUntilMonth: e.target.value })}
            className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-xs text-white"
          >
            <option value="">Setahun penuh (Januari – Desember)</option>
            {["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November"].map((n, i) => (
              <option key={n} value={i + 1}>Sampai bulan {n}</option>
            ))}
          </select>
          <p className="text-[11px] text-sub">Kalau diisi, slide presentasi menulis <b>"s.d {"{bulan}"}"</b> di samping angka aktual tahun ini, supaya tidak terbaca sebagai total setahun.</p>
        </div>
      </section>

      {isUgoPlant(plantName) && <UgoSalesPanel form={form} setForm={setForm} />}

      {/* JIKA PILIH MODE EXCEL */}
      {inputMode === "EXCEL" && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-base shrink-0 mt-0.5">
                💡
              </div>
              <div className="space-y-1.5 flex-1">
                <h4 className="text-xs sm:text-sm font-bold text-amber-300 tracking-tight">
                  Panduan Pengunggahan Data Laporan Sales ({currentYear})
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Silakan unggah file Excel laporan kerja sales per unit (EIISBY, EAM, Cikarang). Sistem akan otomatis membaca target, omset/profit aktual, serta item brand untuk disajikan di live presentation Kick Off Meeting {currentYear}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  alert(`Panduan Format Excel:\nPastikan file Excel berisi data rekapitulasi Sales / Brand (Kolom 1: Nama Sales/Brand, Kolom 2: Target ${currentYear}, Kolom 3: Realisasi Penjualan/Gross Profit, Kolom 4: Keterangan/Ach %).\nSistem akan otomatis membaca data untuk Live Deck.`);
                }}
                className="text-[11px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 font-semibold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>📖</span> Lihat Ringkasan Format Excel
              </button>
            </div>
          </div>

          <section className="bg-slate-900 border border-emerald-500/40 p-5 rounded-xl space-y-4 shadow-xl">
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-lg border border-emerald-500/30">
                  <FileSpreadsheet size={24} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-emerald-400">Upload File Excel / Rekap Sales (.xlsx / .csv)</h3>
                  <p className="text-xs text-slate-400">Sistem otonom akan membaca dan menampilkan preview langsung di bawah.</p>
                </div>
              </div>

              <label className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer transition flex items-center gap-2 shadow-lg shadow-emerald-500/20">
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
                <div className="flex items-center justify-between bg-emerald-950/40 border border-emerald-500/30 px-3.5 py-2.5 rounded-lg text-xs font-mono">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <span>File aktif: <b>{fileName}</b></span>
                  </div>
                  {successMsg && (
                    <span className="text-emerald-400 font-bold animate-pulse">
                      ✔ Berhasil diparse! ({rows.length} Baris data)
                    </span>
                  )}
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 uppercase tracking-wider">
                      <Eye size={14} /> Preview Hasil Pembacaan Data Excel:
                    </span>
                    <span className="text-[10px] text-slate-400 italic">Data siap masuk ke Live Deck Presentation</span>
                  </div>

                  <div className="overflow-x-auto max-h-72">
                    <table className="w-full text-xs text-left font-mono">
                      <thead>
                        <tr className="bg-slate-900 text-slate-400 border-b border-slate-800 text-[10px]">
                          <th className="p-2.5">No</th>
                          <th className="p-2.5">Nama Item / Sales</th>
                          <th className="p-2.5">Target / Kolom 1</th>
                          <th className="p-2.5">Aktual / Kolom 2</th>
                          <th className="p-2.5">Catatan / Keterangan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className="border-b border-slate-900/80 hover:bg-slate-900/50 text-slate-300">
                            <td className="p-2.5 text-slate-500">{i + 1}</td>
                            <td className="p-2.5 font-bold text-white">{r.salesName || "-"}</td>
                            <td className="p-2.5 text-amber-300">{Number(r.targetVal) ? `Rp ${Number(r.targetVal).toLocaleString("id-ID")}` : (r.targetVal || "-")}</td>
                            <td className="p-2.5 text-cyan-300">{Number(r.actualVal) ? `Rp ${Number(r.actualVal).toLocaleString("id-ID")}` : (r.actualVal || "-")}</td>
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

      {/* JIKA PILIH MODE MANUAL */}
      {inputMode === "MANUAL" && (
        <div className="space-y-6 animate-fadeIn">

          <section className="bg-card border border-accent/40 rounded-xl p-4 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="font-semibold text-sm text-accent">Rincian Performa & Target Per Sales / Brand</h2>
                <p className="text-xs text-sub mt-0.5">Input target, performa aktual (omset/profit), dan daftar top produk per sales.</p>
              </div>
              <button 
                type="button" 
                onClick={() => {
                  setForm({
                    ...form,
                    salesPerformances: [
                      ...(rows || []),
                      { 
                        id: Date.now(), 
                        salesName: "", 
                        targetVal: "", 
                        actualVal: "", 
                        targetProfit: "", 
                        note: "",
                        topProducts: Array.from({ length: MIN_PRODUCTS }, blankProduct)
                      }
                    ]
                  });
                }}
                className="px-3 py-1.5 bg-accent/20 text-accent text-xs font-semibold rounded-lg hover:bg-accent/30 transition cursor-pointer"
              >
                + Tambah Personel Sales / Brand
              </button>
            </div>

            <div className="space-y-6">
              {rows.map((sp, idx) => (
                <div key={sp.id || idx} className="bg-bg2/60 border border-line/80 rounded-xl p-4 space-y-4">
                  <div className="flex justify-between items-center border-b border-line/60 pb-2">
                    <span className="text-xs font-bold text-accent font-mono">Sales Person / Item #{idx + 1}</span>
                    {rows.length > 1 && (
                      <button 
                        type="button" 
                        onClick={() => {
                          setForm({
                            ...form,
                            salesPerformances: rows.filter((_, i) => i !== idx)
                          });
                        }} 
                        className="text-red-400 text-xs hover:underline cursor-pointer"
                      >
                        Hapus Baris
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={sp.salesName || ""}
                      onChange={(e) => {
                        const updated = [...rows];
                        updated[idx].salesName = e.target.value;
                        setForm({ ...form, salesPerformances: updated });
                      }}
                      placeholder="Contoh: Martha Leeni / Dian Anggia / Elmer / Pulpies..."
                      className="w-full bg-bg border border-line rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-accent"
                    />

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-sub block mb-1">
                          {!isProfit ? "Target Omzet (Rp)" : `Target ${pw} (Rp)`}
                        </label>
                        <input 
                          type="text" 
                          value={sp.targetProfit || sp.targetVal || ""} 
                          onChange={(e) => {
                            const updated = [...rows];
                            const val = e.target.value;
                            updated[idx].targetProfit = val;
                            updated[idx].targetVal = val;
                            setForm({ ...form, salesPerformances: updated });
                          }} 
                          placeholder="Contoh: 4800000000" 
                          className="w-full bg-bg border border-line rounded px-2.5 py-1 text-white font-mono focus:outline-none focus:border-accent" 
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-sub block mb-1">
                          {!isProfit ? "Omzet Aktual (Rp)" : `${pw} Aktual (Rp)`}
                        </label>
                        <input 
                          type="text" 
                          value={sp.actualVal || ""} 
                          onChange={(e) => {
                            const updated = [...rows];
                            updated[idx].actualVal = e.target.value;
                            setForm({ ...form, salesPerformances: updated });
                          }} 
                          placeholder="Contoh: 17999983231" 
                          className="w-full bg-bg border border-line rounded px-2.5 py-1 text-white font-mono focus:outline-none focus:border-accent" 
                        />
                      </div>
                    </div>

                    <input 
                      type="text" 
                      value={sp.note || ""} 
                      onChange={(e) => {
                        const updated = [...rows];
                        updated[idx].note = e.target.value;
                        setForm({ ...form, salesPerformances: updated });
                      }} 
                      placeholder="Status Ach / Slogan (Contoh: Menyala Queen, Gas Terus, Ach 94%)..." 
                      className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-accent" 
                    />
                  </div>

                  {/* Sub-Section Top Produk Per Sales (Dinamis Sesuai Tahun Aktif) */}
                  <div className="bg-bg/60 border border-emerald-500/30 rounded-xl p-3 space-y-3 mt-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
                        Top {MIN_PRODUCTS} Produk / Item Group (Kimberly, Alpha, Haikou, Loctite, Panasonic, dll)
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${filledCount(sp) >= MIN_PRODUCTS ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" : "text-amber-300 border-amber-500/40 bg-amber-500/10"}`}>
                        {filledCount(sp)}/{MIN_PRODUCTS} terisi · minimal {MIN_PRODUCTS}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = [...rows];
                          if (!updated[idx].topProducts) updated[idx].topProducts = [];
                          updated[idx].topProducts.push(blankProduct());
                          setForm({ ...form, salesPerformances: updated });
                        }}
                        className="px-2 py-1 bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold rounded hover:bg-emerald-500/30 transition cursor-pointer"
                      >
                        + Tambah Produk Ini
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {(sp.topProducts || []).map((prod, pIdx) => (
                        <div key={prod.id || pIdx} className="bg-bg2 border border-line rounded-lg p-2.5 space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-mono text-slate-400">Produk / Item Group #{pIdx + 1}</span>
                            {(sp.topProducts || []).length > MIN_PRODUCTS && (
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = [...rows];
                                  updated[idx].topProducts = updated[idx].topProducts.filter((_, pi) => pi !== pIdx);
                                  setForm({ ...form, salesPerformances: updated });
                                }}
                                className="text-red-400 text-[10px] hover:underline cursor-pointer"
                              >
                                Hapus Produk
                              </button>
                            )}
                          </div>

                          <input
                            type="text"
                            value={prod.productName || ""}
                            onChange={(e) => {
                              const updated = [...rows];
                              updated[idx].topProducts[pIdx].productName = e.target.value;
                              setForm({ ...form, salesPerformances: updated });
                            }}
                            placeholder="Nama Item Group (Contoh: KIMBERLY CLARK, ALPHA, LOCTITE, ELMER...)"
                            className="w-full bg-bg border border-line rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                          />

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <label className="text-[9px] text-sub block mb-0.5">
                                Penjualan {prevYear} / Lalu (Rp)
                              </label>
                              <input
                                type="text"
                                value={prod.totalQty || prod.laluVal || ""}
                                onChange={(e) => {
                                  const updated = [...rows];
                                  const val = e.target.value;
                                  updated[idx].topProducts[pIdx].totalQty = val;
                                  updated[idx].topProducts[pIdx].laluVal = val;
                                  setForm({ ...form, salesPerformances: updated });
                                }}
                                placeholder={`Contoh: Penjualan ${prevYear}`}
                                className="w-full bg-bg border border-line rounded px-2 py-1 text-white font-mono text-[11px] focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="text-[9px] text-sub block mb-0.5">
                                Penjualan {currentYear} / Berjalan (Rp)
                              </label>
                              <input
                                type="text"
                                value={prod.category || prod.jalanVal || prod.actualVal || ""}
                                onChange={(e) => {
                                  const updated = [...rows];
                                  const val = e.target.value;
                                  updated[idx].topProducts[pIdx].category = val;
                                  updated[idx].topProducts[pIdx].jalanVal = val;
                                  updated[idx].topProducts[pIdx].actualVal = val;
                                  setForm({ ...form, salesPerformances: updated });
                                }}
                                placeholder={`Contoh: Penjualan ${currentYear}`}
                                className="w-full bg-bg border border-line rounded px-2 py-1 text-white font-mono text-[11px] focus:outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              ))}
            </div>
          </section>

          {rows.some((sp) => String(sp.salesName || "").trim()) && (
            <section className="bg-card border border-line rounded-xl p-4 space-y-3">
              <div>
                <h2 className="font-semibold text-sm text-white">Foto sales (opsional)</h2>
                <p className="text-xs text-sub mt-0.5">Tampil di slide Tim Sales dan saat nama sales diklik di mode presentasi. Cukup diunggah di salah satu tahun; slide memakai foto terbaru.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {rows.map((sp, idx) => String(sp.salesName || "").trim() ? (
                  <div key={sp.id ?? idx} className="flex items-center justify-between gap-3 bg-bg2/60 border border-line rounded-lg px-3 py-2">
                    <span className="text-xs text-white font-medium truncate">{sp.salesName}</span>
                    <PhotoPicker value={sp.photo || ""} name={sp.salesName} onChange={(v) => {
                      const updated = rows.map((r, i) => (i === idx ? { ...r, photo: v } : r));
                      setForm({ ...form, salesPerformances: updated });
                    }} />
                  </div>
                ) : null)}
              </div>
            </section>
          )}

          <section className="bg-card border border-purple-500/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-purple-400">Inovasi & Terobosan Komersial / Strategi {currentYear}</h2>
              <p className="text-xs text-sub mt-0.5">Tuliskan program baru, terobosan efisiensi, atau rencana aksi {currentYear}.</p>
            </div>
            <textarea
              rows={3}
              value={form.branchInnovations || ""}
              onChange={(e) => setForm({ ...form, branchInnovations: e.target.value })}
              placeholder="Contoh: Road show customer gathering, penambahan series item online shop..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500"
            />
          </section>

          <section className="bg-card border border-amber-500/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-amber-400">Sales Support & Operasional Pendukung</h2>
              <p className="text-xs text-sub mt-0.5">Input performa administrasi sales support, PO, dan kendala operasional.</p>
            </div>
            <div className="text-[11px] font-semibold text-amber-400 pt-1">Angka kinerja sales support (tahun laporan ini)</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Sales Quotation by System (SAP) — jumlah</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spQuotation || ""}
                  onChange={(e) => setForm({ ...form, spQuotation: e.target.value })}
                  placeholder="Contoh: 3344"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Catatan / faktor Quotation</label>
                <input
                  type="text"
                  value={form.spQuotationNote || ""}
                  onChange={(e) => setForm({ ...form, spQuotationNote: e.target.value })}
                  placeholder="Contoh: Quotation manual, new item general"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Sales Order — jumlah</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spSalesOrder || ""}
                  onChange={(e) => setForm({ ...form, spSalesOrder: e.target.value })}
                  placeholder="Contoh: 7110"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Hari kerja (HK) tahun ini</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spWorkDays || ""}
                  onChange={(e) => setForm({ ...form, spWorkDays: e.target.value })}
                  placeholder="Contoh: 253"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Purchase Request — jumlah</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spPurchaseRequest || ""}
                  onChange={(e) => setForm({ ...form, spPurchaseRequest: e.target.value })}
                  placeholder="Contoh: 956"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Sample Request — jumlah</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spSampleRequest || ""}
                  onChange={(e) => setForm({ ...form, spSampleRequest: e.target.value })}
                  placeholder="Contoh: 586"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Penambahan New Customer — jumlah</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.spNewCustomer || ""}
                  onChange={(e) => setForm({ ...form, spNewCustomer: e.target.value })}
                  placeholder="Contoh: 336"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
              <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5">
                <label className="text-[11px] text-sub block font-medium">Customer Satisfaction (hasil)</label>
                <input
                  type="text"
                  value={form.spSatisfaction || ""}
                  onChange={(e) => setForm({ ...form, spSatisfaction: e.target.value })}
                  placeholder="Contoh: Good / Excellent"
                  className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white"
                />
              </div>
            </div>
            <div className="bg-bg2/60 border border-line p-3 rounded-lg space-y-1.5 text-xs">
              <label className="text-[11px] text-sub block font-medium">Customer baru ditambahkan ke List Distribusi / Gudang Berikat (satu nama per baris)</label>
              <textarea
                rows={3}
                value={form.spDistribution || ""}
                onChange={(e) => setForm({ ...form, spDistribution: e.target.value })}
                placeholder={"PT. Contoh Satu\nPT. Contoh Dua"}
                className="w-full bg-bg border border-line rounded p-2.5 text-white"
              />
            </div>
            <div className="text-[11px] font-semibold text-amber-400 pt-1">Kendala & target sales support</div>
            <textarea
              rows={3}
              value={form.salesSupportEvaluation || ""}
              onChange={(e) => setForm({ ...form, salesSupportEvaluation: e.target.value })}
              placeholder="Tuliskan catatan evaluasi kendala internal/eksternal sales support..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500 mt-2"
            />
            <div className="text-[11px] text-sub pt-1">Target &amp; strategi sales support tahun berikutnya</div>
            <textarea
              rows={2}
              value={form.salesSupportTarget || ""}
              onChange={(e) => setForm({ ...form, salesSupportTarget: e.target.value })}
              placeholder="Target, strategi, atau fokus perbaikan sales support tahun berikutnya..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500 mt-2"
            />
          </section>

          <section className="bg-card border border-purple-500/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-purple-400">Strategic Outlook & Issue {currentYear + 1}</h2>
              <p className="text-xs text-sub mt-0.5">Input bayangan masa depan, isu-isu krusial, atau perbaikan strategis jangka panjang.</p>
            </div>
            <textarea
              rows={4}
              value={form.strategicOutlook2027 || ""}
              onChange={(e) => setForm({ ...form, strategicOutlook2027: e.target.value })}
              placeholder={`Tuliskan isu atau rencana perbaikan strategis ${currentYear + 1}...`}
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500"
            />
          </section>

          <section className="bg-card border border-accent/40 rounded-xl p-4 space-y-3">
            <div>
              <h2 className="font-semibold text-sm text-accent">Evaluasi Departemen</h2>
              <p className="text-xs text-sub mt-0.5">Tuliskan evaluasi divisi: apa yang sudah berjalan baik dan apa yang perlu diperbaiki.</p>
            </div>
            <textarea
              rows={3}
              value={form.generalNotes || ""}
              onChange={(e) => setForm({ ...form, generalNotes: e.target.value })}
              placeholder="Tuliskan evaluasi Sales: apa yang sudah berjalan baik dan apa yang perlu diperbaiki..."
              className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white focus:outline-none focus:border-accent"
            />
          </section>
        </div>
      )}

    </div>
  );
}