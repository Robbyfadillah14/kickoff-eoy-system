"use client";
import React from "react";
import { formatRupiah } from "../../lib/presentation/numbers";
import { MONTH_LABEL, STATUS_LABEL, STATUS_ORDER, ugoSalesSummary } from "../../lib/presentation/ugoSalesExcel";

/** Preview laporan bulanan Sales UGO (pipeline project & aktivitas), terisi dari upload Excel. Disimpan di metricsJson.ugoSales. */
export default function UgoSalesPanel({ form, setForm }) {
  const d = form.ugoSales, s = ugoSalesSummary(d);
  if (!s) return null;
  return (
    <section className="bg-card border border-sky-500/40 rounded-xl p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-sm text-sky-300">Pipeline Project & Aktivitas Sales {form.year}</h2>
          <p className="text-xs text-sub mt-0.5">Dari file <b>{d.fileName || "laporan bulanan"}</b>{d.rep ? ` (${d.rep})` : ""}. Target, aktual, dan isian lain di form ini tidak berubah. Klik Simpan supaya tampil di dashboard dan presentasi.</p>
        </div>
        <button type="button" onClick={() => { if (window.confirm("Hapus data pipeline & aktivitas dari laporan ini?")) setForm({ ...form, ugoSales: null }); }} className="text-[11px] text-red-400 hover:underline cursor-pointer shrink-0">Hapus data</button>
      </div>
      {s.count > 0 && (
        <table className="w-full text-xs text-left">
          <thead><tr className="text-[10px] text-slate-400 border-b border-line"><th className="p-2">Status project</th><th className="p-2 text-right">Jumlah</th><th className="p-2 text-right">Nilai penawaran</th><th className="p-2 text-right">Belum ada nilai</th></tr></thead>
          <tbody>
            {STATUS_ORDER.filter((k) => s.by[k].count).map((k) => (
              <tr key={k} className="border-b border-line/60"><td className="p-2 font-semibold text-white">{STATUS_LABEL[k]}</td><td className="p-2 text-right font-mono">{s.by[k].count}</td><td className="p-2 text-right font-mono">{s.by[k].value ? formatRupiah(s.by[k].value) : "-"}</td><td className="p-2 text-right font-mono">{s.by[k].noValue || "-"}</td></tr>
            ))}
          </tbody>
        </table>
      )}
      {s.visits > 0 && <p className="text-xs text-slate-300"><b>{s.visits} kunjungan customer</b>: {d.months.filter((m) => m.visits).map((m) => `${MONTH_LABEL[m.month - 1]} ${m.visits}`).join(", ")}. {s.internal} kegiatan internal (office, training, cuti, dll.) tidak dihitung.</p>}
      {d.incomplete > 0 && <p className="text-xs text-amber-300">{d.incomplete} baris baru berisi nama customer tanpa keterangan, jadi belum dihitung sebagai kunjungan.</p>}
    </section>
  );
}
