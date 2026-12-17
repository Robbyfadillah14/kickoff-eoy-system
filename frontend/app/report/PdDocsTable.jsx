"use client";
import React from "react";
import { pdNum } from "../../lib/presentation/ugoExcel";

/**
 * Tabel "Dokumen Market Access" Product Development (UGO): terisi otomatis dari upload Excel,
 * bisa dikoreksi / ditambah baris. Disimpan di metricsJson.pdDocs = [{ name, count, note, est }].
 */
export default function PdDocsTable({ form, setForm, show = false }) {
  const docs = Array.isArray(form.pdDocs) ? form.pdDocs : [];
  if (!show && !docs.length) return null;
  const total = docs.reduce((a, d) => a + (pdNum(d.count) || 0), 0);
  const est = docs.some((d) => d.est);
  const setDocs = (next) => setForm({ ...form, pdDocs: next, pdDocsTotal: String(next.reduce((a, d) => a + (pdNum(d.count) || 0), 0)) });
  const upd = (i, k, v) => setDocs(docs.map((d, j) => (j === i ? { ...d, [k]: v } : d)));
  return (
    <section className="bg-card border border-orange-500/40 rounded-xl p-4 space-y-3">
      <div>
        <h2 className="font-semibold text-sm text-orange-400">Dokumen Market Access {form.year || ""}</h2>
        <p className="text-xs text-sub mt-0.5">Jumlah dokumen baru yang terbit untuk proses penjualan distributor. Cara paling cepat: <b>upload file Excel</b> (sheet per tahun, mis. "PD {form.year || 2026}") — tabel ini terisi otomatis. Angka masih bisa dikoreksi di sini.</p>
      </div>
      {docs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[10px] text-slate-400 border-b border-line text-left">
                <th className="p-2 w-8">No</th><th className="p-2">Dokumen</th><th className="p-2 w-24 text-right">Jumlah</th>{est && <th className="p-2 w-24">Estimasi</th>}<th className="p-2">Keterangan</th><th className="p-2 w-8" />
              </tr>
            </thead>
            <tbody>
              {docs.map((d, i) => (
                <tr key={i} className="border-b border-line/60">
                  <td className="p-2 text-slate-400">{i + 1}</td>
                  <td className="p-1.5"><input value={d.name || ""} onChange={(e) => upd(i, "name", e.target.value)} className="w-full bg-bg border border-line rounded px-2 py-1 text-white" /></td>
                  <td className="p-1.5"><input value={d.count ?? ""} onChange={(e) => upd(i, "count", e.target.value)} inputMode="numeric" placeholder="-" className="w-full bg-bg border border-line rounded px-2 py-1 text-white text-right font-mono" /></td>
                  {est && <td className="p-1.5"><input value={d.est || ""} onChange={(e) => upd(i, "est", e.target.value)} className="w-full bg-bg border border-line rounded px-2 py-1 text-white font-mono" /></td>}
                  <td className="p-1.5"><input value={d.note || ""} onChange={(e) => upd(i, "note", e.target.value)} className="w-full bg-bg border border-line rounded px-2 py-1 text-white" /></td>
                  <td className="p-1.5 text-center"><button type="button" onClick={() => setDocs(docs.filter((_, j) => j !== i))} className="text-slate-500 hover:text-red-400" title="Hapus baris">✕</button></td>
                </tr>
              ))}
              <tr className="font-bold text-orange-300">
                <td /><td className="p-2">Total dokumen {est ? "(estimasi)" : "terbit"}</td><td className="p-2 text-right font-mono">{total}</td>{est && <td />}<td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <button type="button" onClick={() => setDocs([...docs, { name: "", count: "", note: "", est: "" }])} className="text-[11px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-orange-400 font-semibold px-3 py-1.5 rounded-lg">+ Tambah baris dokumen</button>
    </section>
  );
}
