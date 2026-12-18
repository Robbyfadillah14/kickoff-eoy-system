"use client";
import React from "react";
import { rpShort, fmtDec } from "../../lib/presentation/gpBrandExcel";
import { achOf, MON_LABEL } from "../../lib/presentation/opsSummaryExcel";

/** Preview ringkasan grup (semua plant) dari Excel Direktur Operasional. Disimpan di metricsJson.opsSummary. */
export default function OpsSummaryPanel({ form, setForm }) {
  const d = form.opsSummary;
  if (!d?.companies?.length) return null;
  return (
    <section className="bg-slate-900 border border-emerald-500/40 rounded-xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-emerald-400">Ringkasan Ekasurya Group · {d.companies.length} perusahaan{d.month ? ` · s.d. ${MON_LABEL[d.month - 1]} ${d.year}` : ""}</h3>
          <p className="text-xs text-slate-400 mt-0.5">Dari file <b>{d.fileName}</b>. Tampil sebagai data grup, hanya terlihat oleh direktur dan super admin. Isian lain tidak berubah. Periksa dulu, lalu klik Simpan.</p>
        </div>
        <button type="button" onClick={() => { if (window.confirm("Hapus ringkasan grup dari laporan ini?")) setForm({ ...form, opsSummary: null }); }} className="text-[11px] text-red-400 hover:underline cursor-pointer shrink-0">Hapus data</button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead><tr className="text-[10px] text-slate-400 border-b border-slate-800"><th className="p-2">Perusahaan</th><th className="p-2 text-right">Penjualan</th><th className="p-2 text-right">Capaian</th><th className="p-2 text-right">Piutang</th><th className="p-2 text-right">Persediaan</th><th className="p-2 text-right">Karyawan</th></tr></thead>
          <tbody>
            {d.companies.map((c) => { const a = achOf(c); return (
              <tr key={c.plant} className="border-b border-slate-800/60"><td className="p-2"><b className="text-white">{c.plant}</b><div className="text-[10px] text-slate-500">{c.name}</div></td><td className="p-2 text-right font-mono">{rpShort(c.sales)}</td><td className="p-2 text-right font-mono">{a ? `${fmtDec(a.pct, 1)}%` : "-"}<div className="text-[10px] text-slate-500">{a?.basis}{a?.gp ? `, gross profit ${fmtDec(a.gp.pct, 1)}%` : ""}</div></td><td className="p-2 text-right font-mono">{rpShort(c.piutang)}</td><td className="p-2 text-right font-mono">{rpShort(c.inventory)}</td><td className="p-2 text-right font-mono">{c.employees ?? "-"}</td></tr>
            ); })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
