// lib/presentation/placeholders.js
// Data contoh (seed) yang tersimpan di database bersama isian asli. Tidak pernah dihapus dari database;
// di sini hanya disaring supaya TIDAK dianggap isian divisi dan TIDAK tampil di presentasi.

const SEED_WEEKLY = ["120M", "135M", "148M", "160M", "175M", "190M"];
const SEED_TEXT = [
  /^otomasi workflow\s*&\s*peningkatan efisiensi kerja\.?$/i,
  /^dinamika operasional\s*&\s*penyesuaian target\b/i,
];
const SEED_KPI_TITLE = /^kinerja utama\b/i;

// ringkasan otomatis yang dibuat sistem / seed, bukan tulisan divisi
const SEED_SUMMARY = [/^laporan .+ tahun \d{4} telah disimpan\.?$/i, /^laporan (resmi )?operasional dan strategis divisi .+ periode tahun \d{4}\.?$/i];
export const isSeedSummary = (s) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return SEED_SUMMARY.some((re) => re.test(t)); };

// Run / Grow / Transform bawaan: ada di semua laporan yang dibuat otomatis, termasuk yang belum pernah diisi divisi
const SEED_RGT = [/^penguatan operasional harian divisi .+$/i, /^perluasan efisiensi dan pengembangan cakupan .+$/i, /^digitalisasi sistem terintegrasi sap erp\.?$/i];
export const isSeedRgt = (s) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return SEED_RGT.some((re) => re.test(t)); };

export const isPlaceholderText = (s) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return SEED_TEXT.some((re) => re.test(t)); };

const textOf = (x) => (typeof x === "string" ? x : x?.title || x?.text || "");
/** daftar peluang/tantangan tanpa kalimat bawaan */
export const cleanList = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter((x) => { const t = textOf(x); return t && !isPlaceholderText(t); });

const isSeedWeekly = (w) => Array.isArray(w) && w.length === SEED_WEEKLY.length && w.every((x, i) => String(x).trim() === SEED_WEEKLY[i]);
const isSeedKpiList = (l) => Array.isArray(l) && l.length > 0 && l.every((k) => SEED_KPI_TITLE.test(String(k?.title ?? "")) && /^capaian tahun \d{4}$/i.test(String(k?.note ?? "")));

/** metricsJson tanpa angka/teks contoh. Isian asli tidak diubah. */
export function sanitizeMetrics(m) {
  if (!m || typeof m !== "object") return m;
  const o = { ...m };
  const seedRow = isSeedWeekly(o.weeklyRevenue);
  if (seedRow) { delete o.weeklyRevenue; delete o.targetAchievedPct; }      // capaian 92,5/94,8/96/98 hanyalah contoh
  if (isSeedKpiList(o.kpiList)) { delete o.kpiList; delete o.metrics; }
  if (seedRow || isSeedKpiList(m.kpiList)) {
    if (/^rp 3\.8 m$/i.test(String(o.cac ?? "").trim())) delete o.cac;
    if (/^rp 12\.5 m$/i.test(String(o.clv ?? "").trim())) delete o.clv;
    if (/^rp 1\.4 m \/ client$/i.test(String(o.arpu ?? "").trim())) delete o.arpu;
  }
  for (const k of ["challenges", "opportunities"]) if (k in o) { const c = cleanList(o[k]); if (c.length) o[k] = c; else delete o[k]; }
  return o;
}