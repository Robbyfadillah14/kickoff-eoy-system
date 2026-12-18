/**
 * Pembaca Excel Direktur Operasional "Data untuk Aplikasi Kick off": ringkasan SELURUH perusahaan grup.
 *  - tabel "Summary Achievement by Company": Total Sales, Total Gross profit, Target GP, Target Omset
 *  - tabel "Summary Review Operation by Company": piutang, bad debt, inventory, dead stock, karyawan
 * Dua tabel digabung per nama perusahaan -> metricsJson.opsSummary. Persentase dihitung ulang dari nilai rupiah
 * (baris Grand Total di Excel tidak dipakai). Menerima sheets = [{ name, rows: any[][] }].
 */
const txt = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const low = (v) => txt(v).toLowerCase();
const num = (v) => (typeof v === "number" ? (Number.isFinite(v) ? v : null) : /^\d+$/.test(txt(v)) ? Number(txt(v)) : null); // jumlah karyawan kadang tersimpan sebagai teks
const MON = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
export const MON_LABEL = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** nama badan hukum di Excel -> nama plant di sistem (dicocokkan lewat total penjualan laporan Sales 2026) */
const PLANTS = [[/ckrg|cikarang/i, "Ekasurya Cikarang"], [/smrg|semarang/i, "Ekasurya Semarang"], [/ekasurya internusa/i, "Ekasurya Surabaya"], [/asasta mandiri/i, "Ekasurya Bali"], [/ugo/i, "Ugo Indonesia"], [/internusa/i, "Internusa"]];
export const plantOf = (name) => (PLANTS.find(([re]) => re.test(name)) || [null, txt(name)])[1];

const FIELDS = [
  ["targetGp", (h) => h === "target gp"], ["targetSales", (h) => /^target oms?z?s?et/.test(h)], ["sales", (h) => h === "total sales"], ["gp", (h) => /^total gross ?profit/.test(h)],
  ["piutang", (h) => h === "total piutang"], ["badDebt", (h) => h === "total bad debt"], ["inventory", (h) => h === "total inventory"], ["deadStock", (h) => h === "total dead stock"], ["employees", (h) => h === "total karyawan"],
];

/** { year, month, companies: [...] } atau null bila file bukan format ini */
export function parseOpsSummary(sheets) {
  for (const sh of sheets || []) {
    const rows = sh.rows || [], map = new Map();
    let col = null, year = null, month = null, review = false;
    for (const r of rows) {
      const c = (r || []).map(low), line = c.join(" ");
      const cut = /off\s*:\s*\d+\s+([a-z]+)\s+(20\d{2})/.exec(line);
      if (cut) { month = MON.indexOf(cut[1].slice(0, 3)) + 1 || null; year = Number(cut[2]); }
      const cn = c.indexOf("nama perusahaan");
      if (cn >= 0) {
        col = { name: cn };
        for (const [k, test] of FIELDS) { const i = c.findIndex(test); if (i >= 0) col[k] = i; }
        review = col.piutang != null;
        continue;
      }
      if (!col) continue;
      const name = txt(r?.[col.name]);
      if (!name || /^(grand )?total/i.test(name)) { if (name) col = null; continue; }
      const key = plantOf(name), cur = map.get(key) || { name, plant: key };
      for (const k of Object.keys(col)) {
        if (k === "name") continue;
        const v = num(r[col[k]]);
        if (v == null || (v === 0 && /^target/.test(k))) continue;
        if (k === "sales" && cur.sales != null && !review) continue;
        cur[k] = v; // penjualan di tabel kedua lebih rinci (tabel pertama dibulatkan)
      }
      map.set(key, cur);
    }
    const companies = [...map.values()];
    if (companies.length && companies.some((x) => x.piutang != null || x.targetSales != null || x.targetGp != null)) return { year, month, companies };
  }
  return null;
}

/** pencapaian: target omzet; perusahaan tanpa target omzet (Cikarang) dinilai dari gross profit. Bila dua-duanya ada, gross profit ikut di `gp` */
export function achOf(c) {
  const gp = c.gp != null && c.targetGp ? { basis: "Gross profit", actual: c.gp, target: c.targetGp, pct: (c.gp / c.targetGp) * 100 } : null;
  if (c.sales != null && c.targetSales) return { basis: "Omzet", actual: c.sales, target: c.targetSales, pct: (c.sales / c.targetSales) * 100, gp };
  return gp;
}
