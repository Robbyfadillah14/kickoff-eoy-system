// lib/presentation/gpBrandExcel.js — baca Excel Accounting "Analisa Gross Profit with Cost Center by Brand".
// Sumber angka = lembar SAP "Cost Accounting Summary Report" (Cost Center | G/L Acct | Cost Total(LC)),
// bukan lembar analisa buatan tangan, supaya label brand dan total selalu sesuai SAP.
//   penjualan   = akun 4010101xx (nilai SAP negatif -> dibalik)
//   retur       = akun 4010201xx
//   HPP         = akun 5010101xx kecuali 501010199 (akun tampungan mutasi persediaan, dicatat terpisah)
//   beban jual  = akun 5010201xx (komisi, iklan, allowance, akomodasi, entertainment, lainnya)
//   GP          = penjualan − retur − HPP ; GP setelah beban jual = GP − beban jual
// Murni fungsi: terima matriks teks hasil matrixFrom() di excelImport.js.

import { num, fmtInt, fmtDec } from "./logisticsExcel.js";
export { fmtInt, fmtDec };

const txt = (v) => String(v ?? "").trim();
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const MON = { jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agustus: 8, aug: 8, sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12 };
const MONTH_LABEL = ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "per Nov 2026" dari nama file / judul */
function periodOf(s) {
  const m = String(s || "").match(/per[\s_-]+([A-Za-z]+)[\s_-]+(20\d\d)/i);
  if (!m) { const y = String(s || "").match(/20\d\d/); return y ? { year: Number(y[0]), month: null } : null; }
  return { year: Number(m[2]), month: MON[m[1].toLowerCase()] || null };
}

/** "Rp 34,61 M" / "Rp 784,2 jt" */
export function rpShort(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  const a = Math.abs(n), s = n < 0 ? "−" : "";
  if (a >= 1e9) return `${s}Rp ${fmtDec(a / 1e9, 2)} M`;
  if (a >= 1e6) return `${s}Rp ${fmtDec(a / 1e6, 1)} jt`;
  return `${s}Rp ${fmtInt(a)}`;
}

function parseSap(m) {
  let hr = -1, c = {};
  for (let r = 0; r < Math.min(m.length, 15); r++) {
    const row = (m[r] || []).map(norm);
    const cc = row.findIndex((x) => x === "costcenter"), gl = row.findIndex((x) => x.startsWith("glacct")), amt = row.findIndex((x) => x.startsWith("costtotal"));
    if (cc >= 0 && gl >= 0 && amt >= 0) { hr = r; c = { cc, gl, amt }; break; }
  }
  if (hr < 0) return null;
  const brands = [];
  let cur = null;
  for (let r = hr + 1; r < m.length; r++) {
    const row = m[r] || [];
    const ccName = txt(row[c.cc]), gl = txt(row[c.gl]), v = num(txt(row[c.amt]));
    if (ccName) {
      const [code, ...rest] = ccName.split(" - ");
      cur = { code: code.trim(), name: (rest.join(" - ") || code).trim(), sales: 0, retur: 0, hpp: 0, mutasi: 0, selling: 0, sellingBy: {}, accounts: [], row: r + 1 };
      brands.push(cur);
    }
    if (!cur || !gl || v == null) continue;
    const acct = gl.split(" - ")[0].replace(/\D/g, ""), label = gl.split(" - ").slice(1).join(" - ").trim() || gl;
    cur.accounts.push({ acct, label, v, row: r + 1 });
    if (acct.startsWith("40101")) cur.sales += -v;
    else if (acct.startsWith("4010201")) cur.retur += Math.abs(v);
    else if (acct === "501010199") cur.mutasi += v;
    else if (acct.startsWith("50101")) cur.hpp += v;
    else if (acct.startsWith("5010201")) { cur.selling += v; cur.sellingBy[label] = (cur.sellingBy[label] || 0) + v; }
  }
  return brands;
}

/** nama kolom lembar analisa -> kode & nama brand di SAP, supaya brand yang sama bisa dibandingkan antar tahun */
const ANALISA_BRAND = { alpha: ["ALPHA", "ALPHA METAL"], instrumen: ["HAIKOU", "INSTRUMEN"], inout: ["INOUT", "INOUT SG"], jackson: ["JACKSON", "JACKSON SAFETY"], mtive: ["MTIVE", "MOMENTIVE"], panasonic: ["PANA", "PANASONIC"], tesa: ["TESA", "TESA TAPE"], ugo: ["UGO", "UGO SAFETY"], ugotape: ["UGO TAPE", "UGO TAPE"] };

/**
 * Cadangan bila file tidak punya lembar SAP: lembar "analisa <tahun>" (brand = kolom). Tidak ada beban penjualan di sini,
 * jadi hasilnya hanya sampai gross profit (noSelling: true) dan dipakai untuk slide antar tahun.
 */
export function parseGpAnalisa(sheets, year) {
  const s = (sheets || []).find((x) => /analisa/i.test(x.name) && String(x.name).includes(String(year)));
  if (!s || !year) return null;
  const m = s.matrix || [], first = (r) => norm((m[r] || [])[0]);
  const rowOf = (t) => m.findIndex((_, r) => t(first(r)));
  const hr = m.findIndex((row) => (row || []).some((c) => norm(c) === "crosscheck"));
  const rn = rowOf((x) => x === "netsales"), rh = rowOf((x) => x.startsWith("total5010101")), rs = rowOf((x) => x.startsWith("total40101")), rr = rowOf((x) => x.startsWith("total4010201")), ri = rowOf((x) => x.startsWith("endinginventoryper"));
  if (hr < 0 || rn < 0 || rh < 0) return null;
  const at = (r, c) => (r < 0 ? 0 : num(txt((m[r] || [])[c])) || 0);
  const end = m[hr].findIndex((c) => norm(c) === "crosscheck"), brands = [];
  for (let c = 1; c < end; c++) {
    const label = txt(m[hr][c]);
    if (!label) continue;
    const [code, name] = ANALISA_BRAND[norm(label)] || [label.toUpperCase(), label.toUpperCase()];
    const net = at(rn, c), hpp = at(rh, c), gp = net - hpp;
    if (net || hpp) brands.push({ code, name, sales: at(rs, c), retur: at(rr, c), hpp, net, gp, margin: net > 0 ? (gp / net) * 100 : null });
  }
  if (!brands.length) return null;
  const sum = (k) => brands.reduce((a, b) => a + b[k], 0), net = sum("net"), hpp = sum("hpp"), gp = net - hpp;
  const mon = MON[(txt((m[ri] || [])[0]).match(/per\s+([A-Za-z]+)/i)?.[1] || "").toLowerCase()] || null;
  const distRow = m.findIndex((_, r) => first(r).includes("hpppembeliandistributor")), distSales = m.findIndex((_, r) => first(r).includes("penjualandistributor"));
  const sumRow = (r) => { let t = 0; for (let c = 1; c < end; c++) t += at(r, c); return t; };
  const warnings = sumRow(distSales) > 0 && !sumRow(distRow) ? [`HPP distributor ${year} tidak diisi di file, jadi gross profit dihitung tanpa HPP distributor.`] : [];
  return { kind: "gpBrand", noSelling: true, sheet: s.name, year: Number(year), month: mon, monthLabel: mon ? MONTH_LABEL[mon] : "", brands: brands.sort((a, b) => b.gp - a.gp), others: [], total: { net, hpp, gp, retur: sum("retur"), margin: net ? (gp / net) * 100 : null }, warnings };
}

/** satu file bisa berisi beberapa lembar "analisa <tahun>" sekaligus -> { 2024: ds, 2025: ds, ... } */
export function parseGpHistory(sheets) {
  const out = {};
  for (const s of sheets || []) {
    const y = /analisa/i.test(s.name) ? Number(String(s.name).match(/20\d\d/)?.[0]) : 0, d = y && !out[y] ? parseGpAnalisa(sheets, y) : null;
    if (d) out[y] = d;
  }
  return out;
}

/** hasil: { kind:"gpBrand", file, year, month, monthLabel, brands:[...], total:{...}, warnings } */
export function parseGpBrandSheets(sheets, { fileName = "", year = null } = {}) {
  let brands = null, sheetName = "";
  for (const s of sheets || []) { const b = parseSap(s.matrix || []); if (b && b.length) { brands = b; sheetName = s.name; break; } }
  if (!brands) { const a = parseGpAnalisa(sheets, year); return a && { ...a, file: fileName }; }
  const per = periodOf(fileName) || periodOf(sheets.map((s) => s.name).join(" "));
  const list = brands.map((b) => {
    const net = b.sales - b.retur, gp = net - b.hpp, after = gp - b.selling;
    return { ...b, net, gp, margin: net > 0 ? (gp / net) * 100 : null, after, afterMargin: net > 0 ? (after / net) * 100 : null };
  });
  const active = list.filter((b) => b.net !== 0 || b.hpp !== 0);
  const sum = (k) => active.reduce((s, b) => s + b[k], 0);
  const total = { net: sum("net"), hpp: sum("hpp"), gp: sum("gp"), selling: list.reduce((s, b) => s + b.selling, 0), retur: sum("retur") };
  total.after = total.gp - total.selling;
  total.margin = total.net ? (total.gp / total.net) * 100 : null;
  total.afterMargin = total.net ? (total.after / total.net) * 100 : null;
  const warnings = [];
  const onlyCost = list.filter((b) => b.net === 0 && b.selling > 0);
  if (onlyCost.length) warnings.push(`Ada beban penjualan tanpa penjualan: ${onlyCost.map((b) => `${b.name} (${rpShort(b.selling)})`).join(", ")}. Tetap dihitung di total beban penjualan.`);
  const heavy = active.filter((b) => b.gp > 0 && b.selling > b.gp * 0.5);
  if (heavy.length) warnings.push(`Beban penjualan lebih dari separuh GP: ${heavy.map((b) => `${b.name} (beban ${rpShort(b.selling)} dari GP ${rpShort(b.gp)})`).join("; ")}. Margin GP brand ini terlihat tinggi, tetapi sisa setelah beban penjualan jauh lebih kecil.`);
  return { kind: "gpBrand", file: fileName, sheet: sheetName, year: per?.year ?? null, month: per?.month ?? null, monthLabel: per?.month ? MONTH_LABEL[per.month] : "", brands: active.sort((a, b) => b.gp - a.gp), others: list.filter((b) => !(b.net !== 0 || b.hpp !== 0)), total, warnings };
}
