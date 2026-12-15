"use client";
import React from "react";

/**
 * Isian Finance Department untuk laporan 2024 & 2025 (format berbeda dengan 2026, sesuai Excel Finance):
 *  - Alokasi cadangan dana 3% dari omset (target vs tercapai)
 *  - Reporting sales: tanggal rilis laporan tiap bulan, maks tgl 12 bulan berikutnya
 *  - Reporting budget hutang & piutang: tanggal rilis tiap bulan, maks tgl 5 bulan berjalan
 * Hasil hitungan ditulis ke kolom teks yang sudah dipakai slide (danaCadangan, salesReportDate, budgetReportDate);
 * tanggal mentah disimpan di form.finLegacy.
 */

export const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const LEGACY_RULES = {
  sales: { day: 12, nextMonth: true, label: "Reporting sales", rule: "maks tgl 12 bulan berikutnya" },
  budget: { day: 5, nextMonth: false, label: "Reporting budget hutang & piutang", rule: "maks tgl 5 bulan berjalan" },
};

/** batas waktu laporan bulan ke-m (1..12) tahun y */
export function deadlineOf(kind, y, m) {
  const r = LEGACY_RULES[kind];
  const mm = r.nextMonth ? m : m - 1; // Date bulan 0-based: bulan berikutnya = m
  return new Date(Date.UTC(y, mm, r.day));
}

const parseDate = (s) => { const t = String(s || ""); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null; const d = new Date(`${t}T00:00:00Z`); return Number.isNaN(d.getTime()) ? null : d; };
const fmtDate = (d) => `${d.getUTCDate()} ${SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

/** status tiap bulan + ringkasan */
export function legacyStatus(kind, y, dates = {}) {
  const rows = MONTHS_ID.map((name, i) => {
    const m = i + 1, d = parseDate(dates[m]);
    if (!d) return { m, name, date: null };
    const due = deadlineOf(kind, y, m);
    const late = Math.round((d - due) / 86400000);
    return { m, name, date: d, due, late, ok: late <= 0 };
  });
  const filled = rows.filter((r) => r.date);
  const lates = filled.filter((r) => !r.ok);
  return { rows, filled: filled.length, ok: filled.length - lates.length, lates };
}

/** teks untuk kolom KPI (dibaca slide). Kata "telat" -> belum tercapai, "tepat waktu" -> tercapai. */
export function legacyText(kind, y, dates) {
  const s = legacyStatus(kind, y, dates);
  if (!s.filled) return "";
  const rule = kind === "sales" ? "maks tgl 12" : "maks tgl 5";
  if (!s.lates.length) return `${s.ok}/${s.filled} bulan tepat waktu (${rule})`;
  return `${s.ok}/${s.filled} tepat waktu, telat ${s.lates.map((r) => SHORT[r.m - 1]).join(", ")} (${rule})`;
}

const pctNum = (v) => { const m = String(v ?? "").replace(",", ".").match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
export function reserveText(target, ach) {
  const t = pctNum(target), a = pctNum(ach);
  if (a == null) return "";
  const tt = t ?? 3;
  return `${a >= tt ? "Tercapai" : "Belum tercapai"} ${String(ach).trim().replace(/%?$/, "%")} dari omset (target ${tt}%)`;
}

function LegacyTable({ kind, y, L, update }) {
  const r = LEGACY_RULES[kind];
  const st = legacyStatus(kind, y, L[kind]);
  return (
    <div className="bg-bg2/60 border border-line rounded-lg p-3 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="text-[12px] font-bold text-white">{r.label}</div>
          <div className="text-[11px] text-sub">Isi tanggal laporan dirilis. Batas: {r.rule}.</div>
        </div>
        {st.filled > 0 && (
          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${st.lates.length ? "bg-rose-500/15 text-rose-300 border-rose-500/40" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"}`}>
            {st.ok}/{st.filled} tepat waktu
          </span>
        )}
      </div>
      <table className="w-full text-[11px]">
        <thead><tr className="text-sub border-b border-line"><th className="text-left p-1.5 font-semibold">Bulan</th><th className="text-left p-1.5 font-semibold">Tanggal rilis</th><th className="text-left p-1.5 font-semibold">Batas</th><th className="text-left p-1.5 font-semibold">Status</th></tr></thead>
        <tbody>
          {st.rows.map((row) => (
            <tr key={row.m} className="border-b border-line/50">
              <td className="p-1.5 text-white">{row.name}</td>
              <td className="p-1.5">
                <input type="date" value={(L[kind] || {})[row.m] || ""} onChange={(e) => update({ [kind]: { [row.m]: e.target.value } })}
                  className="bg-bg border border-line rounded px-2 py-1 text-white font-mono text-[11px]" />
              </td>
              <td className="p-1.5 text-sub font-mono">{fmtDate(deadlineOf(kind, y, row.m))}</td>
              <td className="p-1.5">
                {!row.date ? <span className="text-sub">—</span>
                  : row.ok ? <span className="text-emerald-300 font-semibold">Tepat waktu</span>
                  : <span className="text-rose-300 font-semibold">Telat {row.late} hari</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FinanceLegacyFields({ form, setForm }) {
  const y = Number(form.year);
  const L = form.finLegacy || {};
  const update = (patch) => {
    const next = { ...L, ...patch, sales: { ...(L.sales || {}), ...(patch.sales || {}) }, budget: { ...(L.budget || {}), ...(patch.budget || {}) } };
    setForm({
      ...form,
      finLegacy: next,
      danaCadangan: reserveText(next.reserveTarget, next.reserveAch) || form.danaCadangan || "",
      salesReportDate: legacyText("sales", y, next.sales) || "",
      budgetReportDate: legacyText("budget", y, next.budget) || "",
    });
  };
  const reserve = reserveText(L.reserveTarget, L.reserveAch);
  const met = reserve ? !reserve.startsWith("Belum") : null;

  return (
    <section className="bg-card border border-amber-500/40 rounded-xl p-4 space-y-3">
      <div>
        <h2 className="font-semibold text-sm text-amber-400">Parameter & Target Finance Department {y}</h2>
        <p className="text-xs text-sub mt-0.5">Format {y} mengikuti Excel Finance: cadangan dana 3% dari omset, reporting sales maks tgl 12, reporting budget hutang & piutang maks tgl 5. Status tepat waktu / telat dihitung otomatis.</p>
      </div>

      <div className="bg-bg2/60 border border-line rounded-lg p-3 space-y-2">
        <div className="text-[12px] font-bold text-white">Alokasi cadangan dana dari omset</div>
        <div className="grid grid-cols-3 gap-3 text-xs items-end">
          <label className="space-y-1"><span className="text-[11px] text-sub block">Target</span>
            <input type="text" value={L.reserveTarget ?? ""} placeholder="3%" onChange={(e) => update({ reserveTarget: e.target.value })} className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white font-mono" /></label>
          <label className="space-y-1"><span className="text-[11px] text-sub block">Tercapai</span>
            <input type="text" value={L.reserveAch ?? ""} placeholder="3%" onChange={(e) => update({ reserveAch: e.target.value })} className="w-full bg-bg border border-line rounded px-2.5 py-1.5 text-white font-mono" /></label>
          <div className="pb-1.5">
            {met == null ? <span className="text-[11px] text-sub">Isi target & tercapai</span>
              : <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${met ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40" : "bg-rose-500/15 text-rose-300 border-rose-500/40"}`}>{met ? "Achieved" : "Belum tercapai"}</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <LegacyTable kind="sales" y={y} L={L} update={update} />
        <LegacyTable kind="budget" y={y} L={L} update={update} />
      </div>

      {(form.salesReportDate || form.budgetReportDate || form.danaCadangan) && (
        <div className="text-[10px] text-emerald-400 font-mono space-y-0.5">
          {form.danaCadangan && <div>✔ Slide · dana cadangan: {form.danaCadangan}</div>}
          {form.salesReportDate && <div>✔ Slide · reporting sales: {form.salesReportDate}</div>}
          {form.budgetReportDate && <div>✔ Slide · reporting budget: {form.budgetReportDate}</div>}
        </div>
      )}
    </section>
  );
}
