/**
 * Pembaca Excel format UGO Indonesia (upload langsung di form, tanpa isi manual):
 *  - Product Development: "Laporan Kick Off Product Dev" — sheet per tahun ("PD 2025", "PD 2026", "PD 2027"),
 *    tabel No | Dokumen | Total Dokumen | (keterangan / estimasi)  ->  pdDocs: [{ name, count, note }]
 *  - Digital Marketing: "UGO Indonesia Digital Marketing Exposure" — sheet IG Overview, TikTok Overview, Web Traffic
 *    ->  field dmUgoIg*, dmUgoTt*, dmGsc*, dmUgoWaChat (+ periode) untuk tahun laporan.
 * Fungsi parse menerima sheets = [{ name, rows: any[][] }] supaya bisa diuji tanpa file.
 */

export async function readSheets(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  return wb.SheetNames.map((name) => ({ name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: "" }) }));
}

const txt = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const low = (v) => txt(v).toLowerCase();
const cells = (row) => (row || []).map(txt);
function toNum(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = txt(v).replace(/%/g, "").replace(/\s/g, "");
  if (!s || s === "-" || s === "--") return null;
  const k = /^([\d.,]+)k$/i.exec(s); // 35.6K
  if (k) return Number(k[1].replace(",", ".")) * 1000;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
const yearsIn = (s) => (String(s).match(/20\d{2}/g) || []).map(Number);

/* ------------------------------------------------------------ Product Development: dokumen market access */

/** { docs, total, sheetName, estimate } untuk tahun laporan, atau null bila file bukan format ini / tahun tidak ada */
export function parsePdDocs(sheets, year) {
  const Y = Number(year);
  const isDocSheet = (sh) => sh.rows.some((r) => { const c = cells(r).map((x) => x.toLowerCase()); return c.includes("dokumen") && c.some((x) => x.startsWith("total dokumen")); });
  const cands = sheets.filter(isDocSheet);
  if (!cands.length) return null;
  // sheet bernama tahun laporan ("PD 2026"); judul di dalam sheet bisa salah tahun, jadi nama sheet yang dipakai
  const sh = cands.find((s) => yearsIn(s.name).includes(Y)) || (cands.length === 1 && !yearsIn(cands[0].name).length ? cands[0] : null);
  if (!sh) return { docs: [], total: null, sheetName: null, missing: true, years: cands.flatMap((s) => yearsIn(s.name)) };
  const hi = sh.rows.findIndex((r) => cells(r).some((x) => low(x) === "dokumen"));
  const head = cells(sh.rows[hi]).map((x) => x.toLowerCase());
  const cName = head.indexOf("dokumen"), cCount = head.findIndex((x) => x.startsWith("total dokumen"));
  const cEst = head.findIndex((x) => x.startsWith("estimasi") || x.startsWith("target"));
  const docs = [];
  let total = null;
  for (const r of sh.rows.slice(hi + 1)) {
    const c = cells(r);
    const name = c[cName];
    if (!name) continue;
    if (/^total/i.test(name) || c.some((x) => /^total dokumen terbit/i.test(x))) {
      const t = (r || []).map(toNum).filter((n) => n != null);
      total = t.length ? t[t.length - 1] : null;
      continue;
    }
    const count = toNum(r[cCount]);
    // kolom sesudahnya: keterangan (2026) atau estimasi (2027)
    const rest = c.filter((x, i) => i > cCount && x);
    const est = cEst >= 0 ? c[cEst] : "";
    const note = cEst >= 0 ? c.filter((x, i) => i > cCount && i !== cEst && x).join(" · ") : rest.join(" · ");
    docs.push({ name, count: count == null ? "" : String(count), note: note || "", est: est || "" });
  }
  if (!docs.length) return null;
  const sum = docs.reduce((a, d) => a + (toNum(d.count) || 0), 0);
  return { docs, total: total ?? sum, sum, sheetName: sh.name, estimate: cEst >= 0 };
}

/** semua tahun di file sekaligus: { [tahun]: { docs, total, estimate, sheetName } } atau null bila bukan format ini */
export function parsePdDocsAll(sheets) {
  const years = [...new Set(sheets.flatMap((s) => yearsIn(s.name)))].filter((y) => y >= 2020 && y <= 2040).sort();
  if (!years.length) { const r = parsePdDocs(sheets, 0); return r && !r.missing ? { 0: r } : r ? {} : null; }
  const out = {};
  let fmt = false;
  for (const y of years) { const r = parsePdDocs(sheets, y); if (r) fmt = true; if (r && !r.missing && r.docs.length) out[y] = r; }
  return fmt ? out : null;
}

/** form diperbarui dari hasil parsePdDocsAll: semua tahun disimpan di pdDocsAll, tahun laporan ini juga di pdDocs */
export function applyPdDocsAll(form, all) {
  const pack = {};
  for (const [y, r] of Object.entries(all)) pack[y] = { docs: r.docs, total: String(r.total ?? r.sum), estimate: !!r.estimate };
  const cur = all[Number(form.year)];
  return { ...form, pdDocsAll: pack, ...(cur ? { pdDocs: cur.docs, pdDocsTotal: String(cur.total ?? cur.sum) } : {}) };
}
/** versi satu tahun (dipakai uji) */
export const applyPdDocs = (form, res) => ({ ...form, pdDocs: res.docs, pdDocsTotal: String(res.total ?? res.sum) });

export const pdDocsTotal = (m) => {
  const list = Array.isArray(m?.pdDocs) ? m.pdDocs : [];
  if (!list.length) return null;
  const t = toNum(m.pdDocsTotal);
  return t != null ? t : list.reduce((a, d) => a + (toNum(d.count) || 0), 0);
};
export { toNum as pdNum };

/* ------------------------------------------------------------ Digital Marketing UGO: IG, TikTok, website */

const fmtPeriod = (s) => txt(s).replace(/^.*?(period[e]?|reporting period)\s*:?\s*/i, "").replace(/\s*\|.*$/, "").replace(/\s*\(\d+\s*days?\)/i, "").replace(/\bDec\b/g, "Des");

/** { fields:{key:value}, found:[...], skipped:[...] } atau null bila file bukan format ini */
export function parseDmUgo(sheets, year) {
  const Y = Number(year);
  const fields = {}, found = [], skipped = [];
  const flat = (sh) => sh.rows.map(cells);
  // nilai = sel pertama yang terisi sesudah sel label (tabel boleh mulai di kolom mana pun)
  const valOf = (sh, label) => {
    for (const r of sh.rows) { const i = (r || []).findIndex((x) => low(x) === label.toLowerCase()); if (i >= 0) { const v = r.slice(i + 1).find((x) => txt(x) !== ""); if (v !== undefined) return v; } }
    return undefined;
  };
  const lineText = (r) => cells(r).filter(Boolean).join(" ");

  // Instagram: baris Year | Posts | Total Views | Avg
  const ig = sheets.find((s) => /\binstagram\b|^ig\b/i.test(s.name) || s.rows.some((r) => /instagram/i.test(lineText(r)) && /views/i.test(lineText(r))));
  if (ig) {
    const hi = ig.rows.findIndex((r) => { const c = cells(r).map((x) => x.toLowerCase()); return c[0] === "year" && c.some((x) => x.includes("views")); });
    if (hi >= 0) {
      const head = cells(ig.rows[hi]).map((x) => x.toLowerCase());
      const cP = head.findIndex((x) => x.startsWith("post")), cV = head.findIndex((x) => x.startsWith("total views"));
      const row = ig.rows.slice(hi + 1).find((r) => Number(r[0]) === Y);
      if (row) {
        if (cP >= 0 && toNum(row[cP]) != null) fields.dmUgoIgPosts = String(toNum(row[cP]));
        if (cV >= 0 && toNum(row[cV]) != null) fields.dmUgoIgViews = String(toNum(row[cV]));
        fields.dmUgoIgPeriod = `Jan – Des ${Y}, views organik`;
        found.push("Instagram");
      } else skipped.push(`Instagram (tidak ada baris ${Y})`);
    }
  }

  // TikTok: Reporting Period ... | metric rows
  const tt = sheets.find((s) => /tiktok/i.test(s.name));
  if (tt) {
    const per = tt.rows.map(lineText).find((x) => /period/i.test(x)) || "";
    const ys = yearsIn(per);
    const endY = ys.length ? ys[ys.length - 1] : null;
    if (!endY || endY === Y) {
      const map = { dmUgoTtViews: "Video Views", dmUgoTtLikes: "Likes", dmUgoTtComments: "Comments", dmUgoTtShares: "Shares", dmUgoTtProfile: "Profile Views" };
      for (const [k, label] of Object.entries(map)) { const v = toNum(valOf(tt, label)); if (v != null) fields[k] = String(v); }
      if (per) fields.dmUgoTtPeriod = fmtPeriod(per);
      found.push("TikTok");
    } else skipped.push(`TikTok (periode ${fmtPeriod(per)})`);
  }

  // Website: Google Search Console + chat WhatsApp
  const web = sheets.find((s) => /web|search console|gsc/i.test(s.name));
  if (web) {
    const head = web.rows.slice(0, 4).map(lineText).join(" ");
    const ys = yearsIn(head);
    if (!ys.length || ys.includes(Y)) {
      const clicks = toNum(valOf(web, "Total Clicks")), impr = toNum(valOf(web, "Total Impressions"));
      let ctr = toNum(valOf(web, "Average CTR"));
      if (ctr != null && ctr <= 1) ctr = Math.round(ctr * 10000) / 100; // 0.059 -> 5.9
      const pos = toNum(valOf(web, "Average Position")), wa = toNum(valOf(web, "Whatsapp Chat"));
      if (clicks != null) fields.dmGscClicks = String(clicks);
      if (impr != null) fields.dmGscImpr = String(impr);
      if (ctr != null) fields.dmGscCtr = String(ctr).replace(".", ",");
      if (pos != null) fields.dmGscPos = String(pos).replace(".", ",");
      if (wa != null) fields.dmUgoWaChat = String(wa);
      const pm = /\(([^)]*20\d{2}[^)]*)\)/.exec(head);
      fields.dmGscPeriod = pm ? pm[1] : `${Y}`;
      found.push("Website");
    } else skipped.push(`Website (data ${[...new Set(ys)].join(", ")})`);
  }

  if (!ig && !tt && !web) return null;
  return { fields, found, skipped };
}

/** semua tahun di file sekaligus: { [tahun]: { fields, found } } (tahun yang tidak punya angka dilewati) atau null */
export function parseDmUgoAll(sheets) {
  const years = [...new Set(sheets.flatMap((s) => s.rows.flatMap((r) => (r || []).flatMap((c) => (typeof c === "number" && c >= 2020 && c <= 2040 && Number.isInteger(c) ? [c] : yearsIn(c))))))].filter((y) => y >= 2020 && y <= 2040).sort();
  let fmt = false;
  const out = {};
  for (const y of years) {
    const r = parseDmUgo(sheets, y);
    if (!r) continue;
    fmt = true;
    if (Object.keys(r.fields).some((k) => !/Period$/.test(k))) out[y] = { fields: r.fields, found: r.found };
  }
  return fmt ? out : null;
}
