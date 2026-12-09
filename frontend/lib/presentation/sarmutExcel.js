// lib/presentation/sarmutExcel.js — baca tiga jenis file Logistik / Admin TF:
//   1. SARMUT_LOG<tahun>.xls          sasaran mutu logistik: total DO, late delivery, error delivery per bulan (lembar "Kesalahan")
//   2. TF_<tahun>.xlsx                tukar faktur Admin TF: total invoice & telat TF per bulan (lembar "RESULT") + lembar detail per bulan
//   3. MONITORING KENDARAAN DELIVERY  km, hari kerja, BBM per kendaraan + DO per hari kerja
// Murni fungsi (tanpa React/xlsx): terima matriks teks hasil matrixFrom() di excelImport.js.
// Prinsip sama dengan logisticsExcel.js: blok dikenali dari judul/header, persentase DIHITUNG ULANG dari angka,
// angka di Excel hanya dipakai untuk pengecekan, bulan yang belum terisi = belum diisi (bukan nol).
import { num, fmtInt, fmtDec, MONTH_LABEL } from "./logisticsExcel.js";

export { fmtInt, fmtDec, MONTH_LABEL };

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const txt = (v) => String(v ?? "").trim();
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, augt: 8, agu: 8, agt: 8, sep: 9, sept: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
const monthOf = (s) => MON[norm(s)] || 0;
const cellAt = (m, r, c) => txt((m[r] || [])[c]);
const yearFrom = (s) => { const y = String(s ?? "").match(/20\d\d/); return y ? Number(y[0]) : null; };

/** "99,98" tanpa nol di belakang koma: 100 -> "100", 99.9 -> "99,9" */
export const fmtPct = (v, d = 2) => (v == null || !Number.isFinite(v) ? "-" : String(Number(v.toFixed(d))).replace(".", ","));

/** bulan terakhir yang terisi jauh lebih kecil dari rata-rata bulan sebelumnya -> kemungkinan bulan berjalan */
function sparseLast(months, key) {
  if (months.length < 3) return false;
  const last = months[months.length - 1];
  const prev = months.slice(0, -1);
  const avg = prev.reduce((s, x) => s + x[key], 0) / prev.length;
  return avg > 0 && last[key] < avg * 0.5;
}

function period(months, key) {
  const last = months[months.length - 1];
  const sparse = sparseLast(months, key);
  return { lastM: last?.m ?? null, lastLabel: last ? MONTH_LABEL[last.m] : "", sparseLast: sparse, partial: months.length < 12 || sparse };
}

/* ------------------------------------------------------------------ SARMUT logistik */

export function parseSarmutSheets(sheets, { fileName = "" } = {}) {
  const sh = (sheets || []).find((s) => norm(s.name).includes("kesalahan"));
  if (!sh) return null;
  const m = sh.matrix || [];
  let h = -1, cm = -1, cd = -1, cl = -1, ce = -1;
  for (let r = 0; r < Math.min(m.length, 30) && h < 0; r++) {
    const cells = (m[r] || []).map(norm);
    const a = cells.indexOf("month"), b = cells.indexOf("totaldo");
    if (a >= 0 && b >= 0) { h = r; cm = a; cd = b; cl = cells.findIndex((x) => x.includes("late")); ce = cells.findIndex((x) => x.startsWith("errordelivery")); }
  }
  if (h < 0 || cl < 0 || ce < 0) return null;
  let year = null;
  for (let r = 0; r < Math.min(m.length, 12) && !year; r++) for (const c of m[r] || []) { const t = txt(c); if (/periode/i.test(t)) year = yearFrom(t); }
  year = year || yearFrom(fileName);
  if (!year) return null;

  const months = [];
  let sheetTotal = null;
  for (let r = h + 1; r < m.length; r++) {
    const label = cellAt(m, r, cm), n = norm(label);
    if (n === "total") { sheetTotal = { row: r + 1, totalDo: num(cellAt(m, r, cd)), late: num(cellAt(m, r, cl)), error: num(cellAt(m, r, ce)) }; break; }
    const mo = monthOf(label);
    if (!mo) continue;
    const totalDo = num(cellAt(m, r, cd));
    if (totalDo == null || totalDo <= 0) continue; // bulan kosong = belum diisi
    months.push({ m: mo, label: MONTH_LABEL[mo], row: r + 1, totalDo, late: num(cellAt(m, r, cl)) ?? 0, error: num(cellAt(m, r, ce)) ?? 0 });
  }
  if (!months.length) return null;
  months.forEach((x) => { x.onTime = ((x.totalDo - x.late) / x.totalDo) * 100; x.errorPct = (x.error / x.totalDo) * 100; });

  let tOn = 99, tErr = 0;
  for (const row of m) for (const c of row) {
    const t = txt(c), a = t.match(/on\s*time\s*:\s*(\d+(?:[.,]\d+)?)/i), b = t.match(/error\s*:\s*(\d+(?:[.,]\d+)?)/i);
    if (a) tOn = num(a[1]); if (b) tErr = num(b[1]);
  }
  const total = months.reduce((s, x) => s + x.totalDo, 0), late = months.reduce((s, x) => s + x.late, 0), error = months.reduce((s, x) => s + x.error, 0);
  const warnings = [];
  const p = period(months, "totalDo");
  if (p.sparseLast) warnings.push(`${year}: ${MONTH_LABEL[p.lastM]} baru ${fmtInt(months[months.length - 1].totalDo)} DO, jauh di bawah rata-rata bulan sebelumnya (${fmtInt(months.slice(0, -1).reduce((s, x) => s + x.totalDo, 0) / (months.length - 1))}). Kemungkinan bulan masih berjalan, jadi total ${year} belum bisa dibandingkan penuh dengan tahun lain.`);
  if (sheetTotal && sheetTotal.totalDo != null && sheetTotal.totalDo !== total) warnings.push(`Total DO di Excel (${fmtInt(sheetTotal.totalDo)}) berbeda dari jumlah per bulan (${fmtInt(total)}). Dipakai jumlah per bulan.`);
  // lembar "TOTAL DO" sering menyimpan angka lama: bandingkan bulan per bulan
  const td = (sheets || []).find((s) => norm(s.name).startsWith("totaldo"));
  if (td) {
    const tm = td.matrix || [];
    for (let r = 0; r < tm.length; r++) {
      const cells = (tm[r] || []).map(norm);
      const c = cells.indexOf(`totaldo${year}`);
      if (c < 0) continue;
      const diffs = [];
      for (let k = r + 1; k < Math.min(tm.length, r + 14); k++) {
        const mo = monthOf(cellAt(tm, k, 0)); if (!mo) continue;
        const v = num(cellAt(tm, k, c)), mine = months.find((x) => x.m === mo);
        if (v != null && mine && v !== mine.totalDo) diffs.push(`${MONTH_LABEL[mo]} ${fmtInt(v)} (lembar Kesalahan ${fmtInt(mine.totalDo)})`);
      }
      if (diffs.length) warnings.push(`Lembar “TOTAL DO” tidak sama dengan lembar “Kesalahan”: ${diffs.join(", ")}. Dipakai lembar “Kesalahan”.`);
      break;
    }
  }
  return {
    kind: "sarmut", file: fileName, sheet: sh.name, year, months, total, late, error,
    onTimePct: ((total - late) / total) * 100, errorPct: (error / total) * 100,
    target: { onTime: tOn, error: tErr }, ...p, warnings,
  };
}

/** vonis tahun: { onTimeOk, errorOk } */
export function sarmutStatus(ds) {
  if (!ds) return null;
  return { onTimeOk: ds.onTimePct >= ds.target.onTime, errorOk: ds.errorPct <= ds.target.error };
}

/** jumlah DO periode yang sama antar dua tahun (bulan yang terisi penuh di tahun terbaru) */
export function sarmutCompare(ds, prev) {
  if (!ds || !prev) return null;
  const upto = ds.sparseLast ? ds.months.length - 1 : ds.months.length;
  const ms = ds.months.slice(0, upto).map((x) => x.m);
  if (!ms.length) return null;
  const sum = (d) => d.months.filter((x) => ms.includes(x.m)).reduce((s, x) => s + x.totalDo, 0);
  const a = sum(ds), b = sum(prev);
  if (!b) return null;
  return { from: MONTH_LABEL[ms[0]], to: MONTH_LABEL[ms[ms.length - 1]], a, b, pct: ((a - b) / b) * 100, prevYear: prev.year };
}

export function sarmutFieldsFrom(ds) {
  if (!ds) return {};
  return {
    logisticOtd: `${fmtPct(ds.onTimePct, 2)}%`,
    logisticError: `${fmtPct(ds.errorPct, 3)}%`,
    totalDo: `${fmtInt(ds.total)} DO${ds.partial ? ` (Jan–${ds.lastLabel}${ds.sparseLast ? ", bulan terakhir belum penuh" : ""})` : ""}`,
  };
}

/* ------------------------------------------------------------------ TF (tukar faktur) */

export function parseTfSheets(sheets, { fileName = "" } = {}) {
  const res = (sheets || []).find((s) => norm(s.name) === "result");
  if (!res) return null;
  const m = res.matrix || [];
  let h = -1, cm = -1, ci = -1, cl = -1;
  for (let r = 0; r < Math.min(m.length, 30) && h < 0; r++) {
    const cells = (m[r] || []).map(norm);
    const a = cells.indexOf("month"), b = cells.indexOf("totalinvoice"), c = cells.findIndex((x) => x.startsWith("telat"));
    if (a >= 0 && b >= 0 && c >= 0) { h = r; cm = a; ci = b; cl = c; }
  }
  if (h < 0) return null;
  const detail = (sheets || []).filter((s) => /'\d{2}\s*$/.test(String(s.name)));
  const year = (() => { const n = detail.map((s) => String(s.name).match(/'(\d{2})\s*$/)).find(Boolean); return n ? 2000 + Number(n[1]) : yearFrom(fileName); })();
  if (!year) return null;

  const months = [];
  for (let r = h + 1; r < m.length; r++) {
    const label = cellAt(m, r, cm), n = norm(label);
    if (n === "total") break;
    const mo = monthOf(label);
    if (!mo) continue;
    const total = num(cellAt(m, r, ci)), late = num(cellAt(m, r, cl)) ?? 0;
    if (total == null || total <= 0) continue;
    months.push({ m: mo, label: MONTH_LABEL[mo], row: r + 1, total, late });
  }
  if (!months.length) return null;
  months.forEach((x) => { x.pct = ((x.total - x.late) / x.total) * 100; });

  let target = 99, closing = null;
  for (const row of m) for (const c of row) {
    const t = txt(c), a = t.match(/target\s*tf\s*:\s*(\d+(?:[.,]\d+)?)\s*%/i), b = t.match(/closing\s*:\s*tgl\s*(\d+)/i);
    if (a) target = num(a[1]); if (b) closing = Number(b[1]);
  }
  // jumlah baris invoice di lembar detail tiap bulan, untuk cek silang dengan RESULT
  const counts = {};
  for (const d of detail) {
    const mo = monthOf(String(d.name).replace(/'\d{2}\s*$/, ""));
    if (!mo) continue;
    if (typeof d.count === "number") { counts[mo] = d.count; continue; } // bentuk ringkas (hanya dipakai di fixture tes)
    const dm = d.matrix || [];
    let hr = -1, ic = -1;
    for (let r = 0; r < Math.min(dm.length, 8) && hr < 0; r++) { const c = (dm[r] || []).map(norm).indexOf("invoice"); if (c >= 0) { hr = r; ic = c; } }
    if (hr < 0) continue;
    let n = 0; for (let r = hr + 1; r < dm.length; r++) if (cellAt(dm, r, ic)) n++;
    counts[mo] = n;
  }

  const total = months.reduce((s, x) => s + x.total, 0), late = months.reduce((s, x) => s + x.late, 0);
  const p = period(months, "total");
  const warnings = [];
  const diffs = months.filter((x) => counts[x.m] != null && Math.abs(counts[x.m] - x.total) >= 3).map((x) => `${x.label}: RESULT ${fmtInt(x.total)}, lembar detail ${fmtInt(counts[x.m])} baris`);
  if (diffs.length) warnings.push(`Jumlah invoice di RESULT tidak sama dengan baris di lembar detail (${diffs.join("; ")}). Dipakai angka RESULT.`);
  if (p.sparseLast) warnings.push(`${year}: ${MONTH_LABEL[p.lastM]} baru ${fmtInt(months[months.length - 1].total)} invoice, jauh di bawah rata-rata bulan sebelumnya. Kemungkinan bulan masih berjalan.`);
  const pct = ((total - late) / total) * 100;
  // tepat di sekitar target: tampilkan agar tidak salah baca karena pembulatan
  if (Math.abs(pct - target) < 0.05) warnings.push(`Capaian ${year} ${fmtPct(pct, 3)}% sangat dekat dengan target ${fmtPct(target, 0)}%. Periksa lagi angka telat TF.`);
  return { kind: "tf", file: fileName, sheet: res.name, year, months, total, late, pct, target, closingDay: closing, counts, ...p, warnings };
}

export function tfStatus(ds) { return ds ? { ok: ds.pct >= ds.target } : null; }
export const tfBelow = (ds) => (ds ? ds.months.filter((x) => x.pct < ds.target) : []);

export function tfFieldsFrom(ds) {
  if (!ds) return {};
  return {
    tfOnTimeAch: `${fmtPct(ds.pct, 2)}%`,
    totalInvTf: `${fmtInt(ds.total)} invoice, ${fmtInt(ds.late)} telat TF${ds.partial ? ` (Jan–${ds.lastLabel}${ds.sparseLast ? ", bulan terakhir belum penuh" : ""})` : ""}`,
  };
}

/* ------------------------------------------------------------------ kendaraan delivery */

export function parseVehicleSheets(sheets, { fileName = "" } = {}) {
  const sh = (sheets || []).find((s) => norm(s.name).startsWith("monitoring"));
  if (!sh) return null;
  const m = sh.matrix || [];
  let h = -1; const col = {};
  for (let r = 0; r < Math.min(m.length, 40) && h < 0; r++) {
    const cells = (m[r] || []).map(norm);
    if (cells.includes("driver") && cells.includes("kmawal")) {
      h = r;
      cells.forEach((x, c) => { if (x === "driver") col.driver = c; else if (x === "kmawal") col.kmStart = c; else if (x === "kmakhir") col.kmEnd = c; else if (x === "harikerja") col.days = c; else if (x === "kmhari") col.kmDay = c; else if (x === "totalkm") col.totalKm = c; else if (x === "kmltrs") col.kmL = c; else if (x === "ltrhari") col.lDay = c; else if (x === "jumlahltrs") col.liters = c; else if (x.startsWith("n0pol") || x.startsWith("nopol")) col.plate = c; });
    }
  }
  if (h < 0 || col.totalKm == null) return null;
  const vehicles = [];
  for (let r = h + 1; r < m.length; r++) {
    const driver = cellAt(m, r, col.driver);
    if (!driver || /total|perhitungan/i.test(driver)) break;
    const totalKm = num(cellAt(m, r, col.totalKm)), kmStart = num(cellAt(m, r, col.kmStart)), kmEnd = num(cellAt(m, r, col.kmEnd));
    if (totalKm == null) continue;
    vehicles.push({ driver, plate: cellAt(m, r, col.plate), kmStart, kmEnd, days: num(cellAt(m, r, col.days)), totalKm, kmDay: num(cellAt(m, r, col.kmDay)), kmL: num(cellAt(m, r, col.kmL)), lDay: num(cellAt(m, r, col.lDay)), liters: num(cellAt(m, r, col.liters)), row: r + 1 });
  }
  if (!vehicles.length) return null;
  // perbandingan dengan tahun sebelumnya: header DRIVER | Total KM 2023 | Total KM 2024 | Percentage
  let year = yearFrom(sh.name) || yearFrom(fileName), prevYear = null;
  for (let r = h; r < m.length; r++) {
    const cells = (m[r] || []).map(norm);
    const d = cells.indexOf("driver");
    if (d < 0 || r === h) continue;
    const ys = cells.map((x, c) => ({ c, y: /^totalkm(20\d\d)$/.exec(x)?.[1] })).filter((x) => x.y);
    if (ys.length < 2) continue;
    prevYear = Number(ys[0].y); year = Number(ys[ys.length - 1].y);
    for (let k = r + 1; k < m.length; k++) {
      const name = cellAt(m, k, d); if (!name || norm(name) === "total") break;
      const v = vehicles.find((x) => norm(x.driver) === norm(name));
      if (v) { v.prevKm = num(cellAt(m, k, ys[0].c)); v.growthPct = v.prevKm ? ((v.totalKm - v.prevKm) / v.prevKm) * 100 : null; }
    }
    break;
  }
  if (!year) return null;
  let workingDays = null;
  for (const row of m) for (const c of row) { const t = txt(c).match(/total\s*hari\s*kerja\s*=\s*(\d+)/i); if (t) workingDays = Number(t[1]); }
  workingDays = workingDays ?? vehicles[0].days;
  const totalKm = vehicles.reduce((s, v) => s + v.totalKm, 0);
  const prevKm = vehicles.every((v) => v.prevKm != null) ? vehicles.reduce((s, v) => s + v.prevKm, 0) : null;
  const liters = vehicles.every((v) => v.liters != null) ? vehicles.reduce((s, v) => s + v.liters, 0) : null;

  const da = (sheets || []).find((s) => norm(s.name).startsWith("daily"));
  const daily = [];
  if (da) {
    const dm = da.matrix || [];
    for (let r = 1; r < dm.length; r++) {
      const mo = monthOf(cellAt(dm, r, 0)); if (!mo) continue;
      const totalDo = num(cellAt(dm, r, 1)), wd = num(cellAt(dm, r, 2));
      if (totalDo != null && wd) daily.push({ m: mo, label: MONTH_LABEL[mo], totalDo, workDays: wd, doPerDay: totalDo / wd });
    }
  }
  const warnings = [];
  const sheetKm = (() => { for (let r = 0; r < m.length; r++) if (norm(cellAt(m, r, 1)) === "total" && num(cellAt(m, r, 3)) != null) return num(cellAt(m, r, 3)); return null; })();
  if (sheetKm != null && Math.round(sheetKm) !== Math.round(totalKm)) warnings.push(`Total km di Excel (${fmtInt(sheetKm)}) berbeda dari jumlah per kendaraan (${fmtInt(totalKm)}). Dipakai jumlah per kendaraan.`);
  for (const v of vehicles) if (v.kmStart != null && v.kmEnd != null && Math.round(v.kmEnd - v.kmStart) !== Math.round(v.totalKm)) warnings.push(`${v.driver}: km akhir − km awal (${fmtInt(v.kmEnd - v.kmStart)}) tidak sama dengan total km (${fmtInt(v.totalKm)}).`);
  return { kind: "vehicle", file: fileName, sheet: sh.name, year, prevYear, vehicles, workingDays, totalKm, prevKm, growthPct: prevKm ? ((totalKm - prevKm) / prevKm) * 100 : null, liters, daily, warnings };
}

/* ------------------------------------------------------------------ pintu masuk */

/** kenali jenis file dari nama lembar. null bila bukan salah satu dari tiga jenis. */
export function parseLogisticsFile(sheets, opts = {}) {
  const names = (sheets || []).map((s) => norm(s.name));
  if (names.some((n) => n.includes("kesalahan"))) return parseSarmutSheets(sheets, opts);
  if (names.includes("result") && (sheets || []).some((s) => /'\d{2}\s*$/.test(String(s.name)))) return parseTfSheets(sheets, opts);
  if (names.some((n) => n.startsWith("monitoring"))) return parseVehicleSheets(sheets, opts);
  return null;
}

export const KIND_LABEL = { sarmut: "SARMUT Logistik (DO, late, error)", tf: "TF Admin TF (tukar faktur)", vehicle: "Monitoring kendaraan delivery" };
/** kolom form yang diisi otomatis dari hasil bacaan */
export function fieldsOf(ds) {
  if (!ds) return {};
  return ds.kind === "sarmut" ? sarmutFieldsFrom(ds) : ds.kind === "tf" ? tfFieldsFrom(ds) : {};
}
/** nama kolom form tempat hasil bacaan disimpan */
export const STORE_KEY = { sarmut: "sarmutData", tf: "tfData", vehicle: "vehicleData" };