/**
 * Ringkasan semua laporan untuk sesi review direktur: satu baris per plant, satu kartu per divisi.
 * Tidak ada angka baru: pencapaian plant dari ringkasan Direktur Operasional (opsSummary), skor divisi dari kpiMatrix (sama dengan slide divisi).
 */
import { resolveDepartment } from "./registry.js";
import { reportFilled, isEmptyValue } from "./numbers.js";
import { buildClusterData } from "./buildClusterData.js";
import { kpiMatrix, DEPT_KPIS, OUTLOOK_KEYS, salesModeOf } from "./kpi.js";
import { achOf } from "./opsSummaryExcel.js";

const YEARS = [2026, 2025, 2024];
const pid = (r) => String(r.plantId ?? r.plant?.id ?? "");
const line = (v) => { const t = isEmptyValue(v) ? "" : String(v).replace(/\s+/g, " ").trim(); return /^[-–—.]*$/.test(t) ? "" : t; };

function deptCard(reports, plantId, code) {
  const d = resolveDepartment(code), data = buildClusterData(reports, { cluster: d.cluster, plantId });
  const rows = DEPT_KPIS[code] ? kpiMatrix(data, code, [2024, 2025, 2026]).rows : [];
  const year = YEARS.find((y) => rows.some((r) => r.cells[y]?.met != null)) || null;
  const judged = year ? rows.filter((r) => r.cells[year]?.met != null) : [];
  const missed = judged.filter((r) => r.cells[year].met === false).map((r) => ({ label: r.label, value: r.kind === "text" ? "" : r.cells[year].display, target: r.targetLabel }));
  const m27 = data.years[2027]?.byDept?.[code]?.metrics || {};
  const plan = (OUTLOOK_KEYS.map((k) => line(m27[k])).find(Boolean) || "").replace(/^((target|harapan)[^:]{0,24}2027|harapan)\s*:\s*/i, "").replace(/^(-|\d{1,2}[.)])\s*/, ""); // label "Target utama kami di 2027:" tidak diulang
  return { code, name: d.name, year, total: judged.length, ok: judged.length - missed.length, missed, plan };
}

/** @returns {{ source: {year, month}|null, plants: [{ id, name, company, ach, reports, mode, depts, ok, total }] }} */
export function buildReview(plants, reports, order) {
  let source = null, companies = [];
  for (const y of YEARS) {
    const r = reports.filter((x) => Number(x.year) === y && x.metricsJson?.opsSummary?.companies?.length && resolveDepartment(x.department)?.code === "OPS_DIR").sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))[0];
    if (r) { const s = r.metricsJson.opsSummary; source = { year: s.year || y, month: s.month || 12 }; companies = s.companies; break; }
  }
  const list = plants.map((p) => {
    const mine = reports.filter((r) => pid(r) === String(p.id)), codes = new Set(mine.filter(reportFilled).map((r) => resolveDepartment(r.department)?.code));
    const depts = order.filter((d) => codes.has(d.code)).map((d) => deptCard(mine, p.id, d.code));
    const company = companies.find((c) => c.plant === p.name) || null;
    return { id: p.id, name: p.name, company, ach: company ? achOf(company) : null, reports: mine, mode: salesModeOf(mine.filter((r) => resolveDepartment(r.department)?.code === "SALES")), depts,
      ok: depts.reduce((a, d) => a + d.ok, 0), total: depts.reduce((a, d) => a + d.total, 0) };
  }).filter((p) => p.depts.length);
  return { source, plants: list.sort((a, b) => (b.ach?.pct ?? -1) - (a.ach?.pct ?? -1)) };
}
