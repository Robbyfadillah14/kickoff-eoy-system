// lib/presentation/fakturPajakExcel.js — baca Excel "Sasaran Mutu Pajak" (faktur pajak batal & revisi per bulan) milik Admin TF.
// Murni fungsi (tanpa React/xlsx): terima matriks teks hasil matrixFrom() di excelImport.js.
//
// Bentuk file yang dikenali:
//   judul  "SASARAN MUTU TAHUN 2026"            (atau nama lembar "2026")
//   target "faktur pajak batal | 1%"  "faktur pajak revisi | 2%"   (di atas tabel)
//   tabel  No | Masa | faktur pajak batal | % | faktur pajak revisi | % | total faktur | KETERANGAN
// Satu file boleh berisi beberapa lembar tahun (mis. 2024, 2025, 2026). Lembar "Grafik"/"rekap" dilewati.
// Persentase DIHITUNG ULANG = jumlah faktur ÷ total faktur; angka % dan TOTAL di Excel hanya untuk pengecekan.
// Bulan yang total fakturnya kosong = belum diisi (bukan nol).

import { num, fmtInt, fmtDec, MONTH_LABEL } from "./logisticsExcel.js";
export { fmtInt, fmtDec, MONTH_LABEL };

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const txt = (v) => String(v ?? "").trim();
const cellAt = (m, r, c) => (c >= 0 ? txt((m[r] || [])[c]) : "");
const MON = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const monthOf = (s) => MON[norm(s)] || 0;
const yearFrom = (s) => { const y = String(s ?? "").match(/\b(20[2-3]\d)\b/); return y ? Number(y[1]) : null; };

/** "1%" -> 1 ; "0.01" -> 1 ; "2" -> 2 */
function pctTarget(v) {
  const s = txt(v);
  if (!s) return null;
  const n = num(s.replace("%", ""));
  if (n == null) return null;
  if (/%/.test(s)) return n;
  return n > 0 && n <= 1 ? n * 100 : n;
}
/** persen dengan koma, tanpa nol berlebih: 1.3376 -> "1,34" */
export const fmtPct = (v, d = 2) => (v == null || !Number.isFinite(v) ? "-" : String(Number(v.toFixed(d))).replace(".", ","));

function parseYearSheet(name, m, fileName) {
  // header: baris yang memuat "Masa" + kolom batal + revisi + total
  let hr = -1, c = {};
  for (let r = 0; r < Math.min(m.length, 30); r++) {
    const row = (m[r] || []).map(norm);
    const masa = row.findIndex((x) => x === "masa" || x === "bulan");
    const batal = row.findIndex((x) => x.includes("batal"));
    const revisi = row.findIndex((x) => x.includes("revisi"));
    const total = row.findIndex((x) => x.startsWith("totalfaktur") || x === "total");
    if (masa >= 0 && batal >= 0 && revisi >= 0 && total >= 0) { hr = r; c = { masa, batal, revisi, total, note: row.findIndex((x) => x.startsWith("keterangan") || x === "ket") }; break; }
  }
  if (hr < 0) return null;
  const title = m.slice(0, hr).flat().map(txt).join(" ");
  const year = yearFrom(title) || yearFrom(name);
  if (!year) return null;

  // target di atas tabel
  const target = { batal: null, revisi: null };
  for (let r = 0; r < hr; r++) {
    const row = m[r] || [];
    row.forEach((v, k) => {
      const n = norm(v);
      if (!n.includes("faktur")) return;
      const val = row.slice(k + 1).map(pctTarget).find((x) => x != null);
      if (val == null) return;
      if (n.includes("batal") && target.batal == null) target.batal = val;
      if (n.includes("revisi") && target.revisi == null) target.revisi = val;
    });
  }
  const warnings = [];
  if (target.batal == null) { target.batal = 1; warnings.push(`${year}: target faktur batal tidak ditemukan di file, dipakai 1%.`); }
  if (target.revisi == null) { target.revisi = 2; warnings.push(`${year}: target faktur revisi tidak ditemukan di file, dipakai 2%.`); }

  const months = [];
  let xlTotal = null;
  for (let r = hr + 1; r < m.length; r++) {
    const first = (m[r] || []).map(txt).find(Boolean) || "";
    if (/^total/i.test(first)) { xlTotal = { batal: num(cellAt(m, r, c.batal)), revisi: num(cellAt(m, r, c.revisi)), total: num(cellAt(m, r, c.total)), row: r + 1 }; break; }
    const mo = monthOf(cellAt(m, r, c.masa));
    if (!mo) continue;
    const total = num(cellAt(m, r, c.total));
    if (total == null || total <= 0) continue; // bulan belum diisi
    const batal = num(cellAt(m, r, c.batal)) ?? 0, revisi = num(cellAt(m, r, c.revisi)) ?? 0;
    months.push({ m: mo, label: MONTH_LABEL[mo], batal, revisi, total, batalPct: (batal / total) * 100, revisiPct: (revisi / total) * 100, note: cellAt(m, r, c.note), row: r + 1 });
  }
  if (!months.length) return null;
  months.sort((a, b) => a.m - b.m);
  const sum = (k) => months.reduce((s, x) => s + x[k], 0);
  const batal = sum("batal"), revisi = sum("revisi"), total = sum("total");
  const last = months[months.length - 1].m;
  if (xlTotal?.total != null && Math.abs(xlTotal.total - total) > 0.5) warnings.push(`${year}: TOTAL faktur di Excel (${fmtInt(xlTotal.total)}) berbeda dari jumlah per bulan (${fmtInt(total)}). Yang dipakai: jumlah per bulan.`);
  if (xlTotal?.batal != null && Math.abs(xlTotal.batal - batal) > 0.5) warnings.push(`${year}: TOTAL faktur batal di Excel (${fmtInt(xlTotal.batal)}) berbeda dari jumlah per bulan (${fmtInt(batal)}).`);
  if (xlTotal?.revisi != null && Math.abs(xlTotal.revisi - revisi) > 0.5) warnings.push(`${year}: TOTAL faktur revisi di Excel (${fmtInt(xlTotal.revisi)}) berbeda dari jumlah per bulan (${fmtInt(revisi)}).`);
  if (months.length < 12) warnings.push(`${year}: baru terisi sampai ${MONTH_LABEL[last]} (${months.length} bulan). Bulan kosong dianggap belum diisi.`);
  return {
    year, sheet: name, file: fileName, target, months, batal, revisi, total,
    batalPct: (batal / total) * 100, revisiPct: (revisi / total) * 100,
    last, lastLabel: MONTH_LABEL[last], partial: months.length < 12, notes: months.filter((x) => x.note), warnings,
  };
}

/** hasil: { kind:"fp", file, years:[...], byYear:{2024:{...},...} } atau null bila bukan file sasaran mutu pajak */
export function parseFakturPajakSheets(sheets, { fileName = "" } = {}) {
  const byYear = {};
  for (const s of sheets || []) {
    const ds = parseYearSheet(s.name, s.matrix || [], fileName);
    if (ds) byYear[ds.year] = ds;
  }
  const years = Object.keys(byYear).map(Number).sort();
  return years.length ? { kind: "fp", file: fileName, years, byYear } : null;
}

export function fpStatus(d) {
  if (!d) return null;
  return { batalOk: d.batalPct <= d.target.batal, revisiOk: d.revisiPct <= d.target.revisi };
}

/** kolom KPI (titik desimal agar terbaca sebagai persen oleh matriks KPI) */
export function fpFieldsFrom(d) {
  if (!d) return {};
  const part = d.partial ? ` s/d ${d.lastLabel}` : "";
  return {
    fpBatalPct: `${d.batalPct.toFixed(2)}% (${fmtInt(d.batal)} dari ${fmtInt(d.total)} faktur${part})`,
    fpRevisiPct: `${d.revisiPct.toFixed(2)}% (${fmtInt(d.revisi)} dari ${fmtInt(d.total)} faktur${part})`,
  };
}
