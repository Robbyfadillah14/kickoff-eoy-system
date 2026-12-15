// lib/presentation/finDeptExcel.js — baca Excel Finance Department ("DATA Kick of Meeting"):
// tiap lembar = satu tahun: dana cadangan (target vs tercapai), tanggal rilis Sales Report & Budget Report per bulan.
// Aturan dibaca dari judul lembar: "cadangan dana 3% dari omset" / "10% dari net profit", "sales setiap tgl 12/16", budget "tgl 5".

export const MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const MON = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7,
  agu: 8, agt: 8, agus: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
const monthOf = (s) => MON[String(s || "").toLowerCase().replace(/[^a-z]/g, "")] || null;

const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** sel tanggal: nomor seri Excel, Date, "15-Feb-24", "04 Maret 2024", "07 Okt 2024", "2024-02-15" → "YYYY-MM-DD" */
export function dateCell(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) return iso(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === "number" && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[\s\-/.]+([A-Za-z]+)[\s\-/.,]+(\d{2,4})$/);
  if (m && monthOf(m[2])) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, monthOf(m[2]), +m[1]); }
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return iso(y, +m[2], +m[1]); }
  return null;
}

const pctOf = (v) => { const m = String(v ?? "").replace(",", ".").match(/-?\d+(?:\.\d+)?/); if (!m) return null; const n = Number(m[0]); return typeof v === "number" && n <= 1 ? n * 100 : n; };

/** batas waktu: sales bulan m → tgl D bulan berikutnya; budget bulan m → tgl D bulan itu */
export function dueOf(kind, y, m, day) {
  return kind === "sales" ? new Date(Date.UTC(y, m, day)) : new Date(Date.UTC(y, m - 1, day));
}

/** status per bulan untuk satu jenis laporan */
export function monthStatus(kind, y, dates = {}, day) {
  const rows = MONTHS_ID.map((name, i) => {
    const m = i + 1, t = dates[m];
    if (!t) return { m, name, date: null };
    const d = new Date(`${t}T00:00:00Z`), due = dueOf(kind, y, m, day);
    const late = Math.round((d - due) / 86400000);
    return { m, name, date: t, late, ok: late <= 0 };
  });
  const filled = rows.filter((r) => r.date), lates = filled.filter((r) => !r.ok);
  return { rows, filled: filled.length, ok: filled.length - lates.length, lates };
}

/** teks kolom KPI: "tepat waktu" → tercapai, "telat" → belum (dibaca matriks KPI) */
export function statusText(kind, y, dates, day) {
  const s = monthStatus(kind, y, dates, day);
  if (!s.filled) return "";
  const rule = `maks tgl ${day}`;
  if (!s.lates.length) return `${s.ok}/${s.filled} bulan tepat waktu (${rule})`;
  return `${s.ok}/${s.filled} tepat waktu, telat ${s.lates.map((r) => MONTH_SHORT[r.m - 1]).join(", ")} (${rule})`;
}

export function reserveLine(r) {
  if (!r || r.achieved == null) return "";
  const t = r.target ?? (r.basis === "net profit" ? 10 : 3);
  return `${r.achieved >= t ? "Tercapai" : "Belum tercapai"} ${String(r.achieved).replace(".", ",")}% dari ${r.basis || "omset"} (target ${String(t).replace(".", ",")}%)`;
}

/** kolom KPI Finance Department dari data satu tahun */
export function finFieldsFrom(d) {
  if (!d) return {};
  const out = {};
  const r = reserveLine(d.reserve); if (r) out.danaCadangan = r;
  const s = statusText("sales", d.year, d.sales, d.rules.salesDay); if (s) out.salesReportDate = s;
  const b = statusText("budget", d.year, d.budget, d.rules.budgetDay); if (b) out.budgetReportDate = b;
  return out;
}

/** satu lembar → data tahun itu, atau null */
function parseSheet(name, m) {
  const flat = m.map((r) => (r || []).map((c) => String(c ?? "").trim()));
  const all = flat.map((r) => r.join(" ")).join("\n");
  const yMatch = String(name).match(/20\d{2}/) || all.match(/20\d{2}/);
  if (!yMatch) return null;
  const year = Number(yMatch[0]);
  const rules = { salesDay: 12, budgetDay: 5 };
  const sd = all.match(/sales\s+setiap\s+tgl\.?\s*(\d{1,2})/i); if (sd) rules.salesDay = +sd[1];
  const bd = all.match(/budget[^\n]*?tgl\.?\s*(\d{1,2})/i); if (bd) rules.budgetDay = +bd[1];
  const reserve = { target: null, achieved: null, basis: /net\s*profit/i.test(all) ? "net profit" : "omset" };
  const rp = all.match(/cadangan\s+dana\s*(\d+(?:[.,]\d+)?)\s*%/i); if (rp) reserve.target = Number(rp[1].replace(",", "."));

  // kolom tanggal rilis: dicari dari judul "Release date Sales Report" / "Realease date Budget Report"
  let head = -1, sCol = -1, bCol = -1, tCol = -1, aCol = -1;
  flat.forEach((r, i) => r.forEach((c, j) => {
    if (/re+a?lease\s*date\s*sales/i.test(c)) { head = i; sCol = j; }
    if (/re+a?lease\s*date\s*budget/i.test(c)) { head = i; bCol = j; }
    if (/^target$/i.test(c) && tCol < 0) { tCol = j; }
    if (/^tercapai$/i.test(c) && aCol < 0) { aCol = j; reserve._row = i; }
  }));
  if (head < 0 || (sCol < 0 && bCol < 0)) return null;
  if (reserve._row != null) {
    const v = m[reserve._row + 1] || [];
    const t = pctOf(v[tCol]), a = pctOf(v[aCol]);
    if (t != null) reserve.target = t;
    if (a != null) reserve.achieved = a;
  }
  delete reserve._row;
  const read = (col) => {
    const out = {};
    if (col < 0) return out;
    for (let i = head + 1; i < m.length; i++) {
      const mon = monthOf((m[i] || [])[col - 1]);
      if (!mon) continue;
      const t = dateCell((m[i] || [])[col]);
      if (t) out[mon] = t;
    }
    return out;
  };
  return { year, sheet: name, rules, reserve, sales: read(sCol), budget: read(bCol) };
}

/** semua lembar → { byYear:{2024:{...}}, years:[...] } atau null */
export function parseFinDeptSheets(sheets, { fileName = "" } = {}) {
  const byYear = {};
  for (const s of sheets || []) { const d = parseSheet(s.name, s.matrix || []); if (d) byYear[d.year] = { ...d, file: fileName }; }
  const years = Object.keys(byYear).map(Number).sort();
  return years.length ? { kind: "finDept", file: fileName, years, byYear } : null;
}
