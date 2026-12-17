/**
 * Pembaca Excel laporan bulanan Sales UGO Indonesia ("<Nama Sales> - Report <Bulan>.xlsx"), upload langsung di form Sales:
 *  - sheet "Rekap Project"  : No | PIC DSR | DSR NAME | NAMA PERUSAHAAN | Area | Win/Lost | KETERANGAN | % | NILAI QUO INCL PPN
 *  - sheet "Report <Bulan>" : DSR NAME | PIC DSR | MEETINGS ARRANGED | END USER NAME | PIC END USER | PRODUCT DESCRIPTION | ...
 * Hasil disimpan di metricsJson.ugoSales, TERPISAH dari salesPerformances:
 * nilai penawaran bukan penjualan, jadi tidak pernah dijumlah ke target / aktual.
 * Fungsi parse menerima sheets = [{ name, rows: any[][] }] supaya bisa diuji tanpa file.
 */
const txt = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const low = (v) => txt(v).toLowerCase();
const MONTHS = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
export const MONTH_LABEL = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export const STATUS_ORDER = ["win", "progress", "lost", "none"];
export const STATUS_LABEL = { win: "Win", progress: "On progress", lost: "Lost", none: "Belum ada status" };
const statusOf = (v) => {
  const s = low(v);
  if (!s) return "none";
  if (/^win|menang/.test(s)) return "win";
  if (/lost|kalah/.test(s)) return "lost";
  return "progress";
};

/** kegiatan internal (bukan kunjungan customer) */
const INTERNAL = /\b(office|cuti|meeting|road\s?show|training|sosialisasi|survey|fore?cast)\b|ekasurya/i;
/** "PT  Denso " dan "PT Denso" dihitung satu customer */
const custKey = (v) => low(v).replace(/\b(pt|tbk|cv)\b\.?/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const money = (v) => {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  const n = Number(txt(v).replace(/[^\d,]/g, "").replace(",", "."));
  return n > 0 ? Math.round(n) : null;
};
const serialYear = (n) => new Date(Math.round((n - 25569) * 864e5)).getUTCFullYear();
const yearOf = (v) => {
  if (typeof v === "number") return v > 40000 && v < 60000 ? serialYear(v) : null;
  const m = /\b(20\d{2})\b/.exec(txt(v));
  return m ? Number(m[1]) : null;
};
const findHeader = (rows, needs) => rows.findIndex((r) => { const c = (r || []).map(low); return needs.every((n) => c.includes(n)); });

function parseProjects(sheets) {
  for (const sh of sheets) {
    const hi = findHeader(sh.rows, ["nama perusahaan", "win/lost"]);
    if (hi < 0) continue;
    const head = sh.rows[hi].map(low);
    const col = { pic: head.indexOf("pic dsr"), dsr: head.indexOf("dsr name"), name: head.indexOf("nama perusahaan"), area: head.indexOf("area"), status: head.indexOf("win/lost"), note: head.indexOf("keterangan"), value: head.findIndex((h) => h.startsWith("nilai")) };
    const at = (r, k) => (col[k] >= 0 ? r[col[k]] : "");
    const out = [];
    let pic = "", dsr = "";
    for (const r of sh.rows.slice(hi + 1)) {
      if (txt(at(r, "pic"))) pic = txt(at(r, "pic")); // PIC & DSR hanya ditulis di baris pertama kelompoknya
      if (txt(at(r, "dsr"))) dsr = txt(at(r, "dsr"));
      const name = txt(at(r, "name"));
      if (!name) continue; // baris total / kosong
      const note = txt(at(r, "note"));
      out.push({ name, area: txt(at(r, "area")), status: statusOf(at(r, "status")), value: money(at(r, "value")), pic, dsr, note: /[a-z]/i.test(note) ? note : "" });
    }
    return out;
  }
  return null;
}

function parseActivities(sheets) {
  const months = {}, cust = new Map(), years = {};
  let rep = "", found = false, incomplete = 0;
  for (const sh of sheets) {
    const mm = /^\s*report\s+([a-z]{3})/i.exec(sh.name);
    const mi = mm ? MONTHS.indexOf(mm[1].toLowerCase()) : -1;
    const hi = findHeader(sh.rows, ["end user name", "meetings arranged"]);
    if (mi < 0 || hi < 0) continue;
    found = true;
    const ri = sh.rows.findIndex((r) => (r || []).some((c) => low(c) === "sales representative"));
    if (!rep && ri >= 0) rep = txt((sh.rows[ri + 1] || []).find((c) => txt(c)));
    const head = sh.rows[hi].map(low);
    const cEnd = head.indexOf("end user name"), cDate = head.indexOf("meetings arranged");
    const cDesc = head.map((h, i) => (h === "product description" ? i : -1)).filter((i) => i >= 0);
    const m = (months[mi + 1] = months[mi + 1] || { month: mi + 1, visits: 0, internal: 0 });
    for (const r of sh.rows.slice(hi + 1)) {
      const name = txt(r[cEnd]);
      if (!name) continue; // baris lanjutan produk / tanggal tanpa kunjungan
      const y = yearOf(r[cDate]);
      if (y) years[y] = (years[y] || 0) + 1;
      if (INTERNAL.test(name)) { m.internal++; continue; }
      if (!cDesc.some((i) => txt(r[i]))) { incomplete++; continue; } // hanya nama: kunjungan belum dilaporkan
      m.visits++;
      const k = custKey(name), c = cust.get(k) || { name, count: 0 };
      c.count++; cust.set(k, c);
    }
  }
  if (!found) return null;
  const year = Object.entries(years).sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    rep, incomplete, year: year ? Number(year) : null,
    months: Object.values(months).filter((m) => m.visits || m.internal).sort((a, b) => a.month - b.month),
    customers: [...cust.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

/** { year, rep, projects, months, customers, incomplete } atau null bila file bukan format ini */
export function parseUgoSales(sheets) {
  const projects = parseProjects(sheets), act = parseActivities(sheets);
  if (!projects?.length && !act) return null;
  return { year: act?.year ?? null, rep: act?.rep || "", projects: projects || [], months: act?.months || [], customers: act?.customers || [], incomplete: act?.incomplete || 0 };
}

/** angka ringkas untuk form, dashboard & slide; null bila tidak ada data */
export function ugoSalesSummary(d) {
  const projects = Array.isArray(d?.projects) ? d.projects : [], months = Array.isArray(d?.months) ? d.months : [];
  if (!projects.length && !months.length) return null;
  const by = Object.fromEntries(STATUS_ORDER.map((s) => {
    const list = projects.filter((p) => p.status === s);
    return [s, { count: list.length, value: list.reduce((a, p) => a + (p.value || 0), 0), noValue: list.filter((p) => !p.value).length, list: [...list].sort((a, b) => (b.value || 0) - (a.value || 0)) }];
  }));
  return { count: projects.length, by, visits: months.reduce((a, m) => a + m.visits, 0), internal: months.reduce((a, m) => a + m.internal, 0), customers: (d.customers || []).length };
}
