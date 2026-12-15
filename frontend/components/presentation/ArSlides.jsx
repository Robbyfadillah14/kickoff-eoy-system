"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, GOOD as V5GOOD, BAD as V5BAD, WARNC, YEARS, ellipsis, clamp, V5Frame, col, colHead, Ladder, Big, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup, BarChart } from "./HrSlides.jsx";
import { BRAND, feedersOf, isEmptyValue, toNum } from "../../lib/presentation/index.js";
import { fmtDec, MONTH_LABEL, rpShort, pct1, collectStatus, badDebtStatus, arFieldsFrom } from "../../lib/presentation/arExcel.js";

/**
 * Slide Finance AR dari file Excel (form.arData): pencapaian piutang IDR/USD per bulan (target tertagih), bad debt per tahun.
 * Tiap angka punya ⓘ -> popup: sumber file & baris Excel, cara hitung, tabel, peringatan.
 */

const GOOD = V5GOOD, BAD = V5BAD, WARN = BRAND.warn;
const AR_YEARS = [2024, 2025, 2026];
const YC = ["#94a3b8", "#F5B83D"];
const R = "right";
const when = (iso) => { try { return iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : ""; } catch { return ""; } };
const dim = (x) => <span style={{ color: BRAND.muted }}>{x}</span>;
const clipTxt = (s, n) => { const t = String(s ?? ""); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const yearChips = (items, latestColor) => items.map((x, i) => ({ ...x, c: i === items.length - 1 ? latestColor : YC[Math.max(0, YC.length - (items.length - 1 - i))] || YC[0] }));

/* ------------------------------------------------------------------ data */

/** gabung arData dari semua laporan Finance AR (tiap tahun boleh diunggah sendiri-sendiri atau satu file 3 tahun) */
function arOfExcel(data) {
  const found = [];
  for (const yr of [2027, 2026, 2025, 2024]) {
    const l = data?.years?.[yr]?.byDept?.FIN_AR?.metrics?.arData;
    if (l && typeof l === "object" && (l.collect || l.badDebt)) found.push({ yr, l });
  }
  if (!found.length) return null;
  const base = found[0].l;
  if (found.length === 1) return base;
  const merge = (get) => {
    const out = {};
    const ys = new Set();
    for (const f of found) Object.keys(get(f.l) || {}).forEach((y) => ys.add(Number(y)));
    for (const y of [...ys].sort()) {
      const own = found.find((f) => f.yr === y && get(f.l)?.[y]);
      const any = own || found.find((f) => get(f.l)?.[y]);
      if (any) out[y] = get(any.l)[y];
    }
    return out;
  };
  const collect = { byYear: merge((l) => l.collect?.byYear) }, badDebt = { byYear: merge((l) => l.badDebt?.byYear) };
  const years = [...new Set([...Object.keys(collect.byYear), ...Object.keys(badDebt.byYear)].map(Number))].sort();
  const warnings = [...new Set(found.flatMap((f) => (Array.isArray(f.l.warnings) ? f.l.warnings : [])))];
  return { ...base, collect, badDebt, years, warnings };
}


/** bad debt yang diketik manual (daftar customer per tahun) dianggap sumber utama: Excel sering tidak terbaca utuh. Excel tetap dipakai untuk pencapaian piutang, total piutang & target. */
export function arOf(data) {
  const ds = arOfExcel(data);
  if (!ds) return null;
  const by = { ...(ds.badDebt?.byYear || {}) };
  let changed = false;
  for (const yr of AR_YEARS) {
    const m = data?.years?.[yr]?.byDept?.FIN_AR?.metrics;
    const list = (Array.isArray(m?.badDebtList) ? m.badDebtList : []).map((b) => ({ name: String(b?.customerName ?? "").trim(), amount: toNum(b?.amount), pic: String(b?.salesPic ?? "").trim(), remark: String(b?.remarks ?? "").trim() })).filter((b) => b.name || b.amount);
    if (!list.length) continue;
    const old = by[yr] || {};
    const total = list.reduce((t, b) => t + b.amount, 0);
    const outstanding = old.outstanding ?? (toNum(m?.arOutstanding) || null);
    const customers = list.slice().sort((a, b) => b.amount - a.amount).map((b) => ({ name: b.name || "—", amount: b.amount, pic: b.pic, remarks: b.remark ? [b.remark] : [], rowsAt: ["input manual"], n: 1 }));
    const rows = list.map((b, i) => ({ customer: b.name || "—", invoice: "", po: "", amount: b.amount, pic: b.pic, remark: b.remark, row: "input manual" }));
    by[yr] = { ...old, year: yr, sheet: "input manual", rows, total, customers, outstanding, bdPct: outstanding > 0 ? (total / outstanding) * 100 : null };
    changed = true;
  }
  if (!changed) return ds;
  const badDebt = { ...(ds.badDebt || {}), byYear: by };
  const years = [...new Set([...(ds.years || []), ...Object.keys(by).map(Number)])].sort();
  return { ...ds, badDebt, years };
}

const emptyVal = (v) => (Array.isArray(v) ? v.length === 0 : isEmptyValue(v));

/** isi kolom KPI Finance AR (matriks / panel) untuk tahun yang laporannya belum menyimpan angkanya + vonis per tahun dari target di Excel */
export function withArBackfill(data) {
  const ds = arOf(data);
  if (!ds || !data?.years) return data;
  const dept = Object.values(data.years).map((b) => b?.byDept?.FIN_AR?.dept).find(Boolean) || feedersOf(data.cluster).find((d) => d.code === "FIN_AR");
  if (!dept) return data;
  const KEYS = ["arIdrAch", "arUsdAch", "badDebtControl", "arOutstanding", "badDebtList"];
  const years = { ...data.years };
  let changed = false;
  for (const yr of AR_YEARS) {
    const b = years[yr];
    if (!b) continue;
    const fields = arFieldsFrom(ds, yr);
    const cur = b.byDept?.FIN_AR;
    const metrics = { ...(cur?.metrics || {}) };
    const add = KEYS.filter((k) => fields[k] != null && emptyVal(metrics[k]));
    for (const k of add) metrics[k] = fields[k];
    const c = ds.collect?.byYear?.[yr], bd = ds.badDebt?.byYear?.[yr];
    const judge = { ...(metrics.logJudge || {}) };
    for (const [k, cur2] of [["arIdrAch", "idr"], ["arUsdAch", "usd"]]) { const s = collectStatus(c, cur2); if (s?.ok != null) judge[k] = { met: s.ok, targetLabel: `≥ ${s.target}%` }; }
    const bs = badDebtStatus(bd); if (bs?.ok != null) judge.badDebtControl = { met: bs.ok, targetLabel: `maks ${bs.target}%` };
    const hasJudge = Object.keys(judge).length > 0;
    if (hasJudge) metrics.logJudge = judge;
    if (!add.length && !hasJudge) continue;
    years[yr] = { ...b, hasData: true, byDept: { ...b.byDept, FIN_AR: { ...(cur || {}), dept, report: cur?.report, metrics, filledKeys: [...(cur?.filledKeys || []), ...add] } } };
    changed = true;
  }
  return changed ? { ...data, years } : data;
}

const cyc = (ds) => Object.keys(ds?.collect?.byYear || {}).map(Number).sort();
const byc = (ds) => Object.keys(ds?.badDebt?.byYear || {}).map(Number).sort();
const sgnPt = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmtDec(Math.abs(n), 1)} poin`;

/* ------------------------------------------------------------------ popup */

function Source({ ds, sheet }) {
  const at = when(ds.importedAt);
  return (
    <Block title="Dari mana angka ini?">
      <div style={{ fontSize: 16, lineHeight: 1.55 }}>
        File <b>{ds.file || "—"}</b>{sheet ? <> · lembar <b>“{sheet}”</b></> : null}{at ? <span style={{ color: BRAND.muted }}> · diunggah {at}</span> : null}
        <div style={{ color: BRAND.muted, fontSize: 14, marginTop: 2 }}>Kolom “Baris Excel” menunjuk baris asal angka di file tersebut. Rata-rata dan total dihitung ulang dari angka di tabel, bukan dari sel rata-rata/TOTAL di Excel.</div>
      </div>
    </Block>
  );
}
const How = ({ lines }) => <Block title="Cara hitung"><div style={{ display: "grid", gap: 4, fontSize: 17, lineHeight: 1.45 }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div></Block>;
const Warnings = ({ list }) => (list?.length ? (
  <Block title="Perlu dicek">
    <div style={{ display: "grid", gap: 6 }}>{list.map((w, i) => <div key={i} style={{ fontSize: 15, lineHeight: 1.4, padding: "8px 12px", borderRadius: 10, background: `${WARN}1f`, border: `1px solid ${WARN}66` }}>⚠ {w}</div>)}</div>
  </Block>
) : null);

/** kind = collect | baddebt | customers */
export function ArDetailContent({ kind, ds }) {
  if (kind === "collect") {
    const ys = cyc(ds), by = ds.collect.byYear;
    const warn = ds.warnings.filter((w) => /rata-rata|target|baru terisi|keterangan|tercapai/i.test(w) && !/bad debt|bad_debt|write-off/i.test(w));
    return (<>
      <Source ds={ds} sheet={ys.map((y) => by[y].sheet).join(", ")} />
      <How lines={[
        "Angka per bulan = persen tertagih (realisasi penagihan ÷ piutang yang jatuh tempo bulan itu), dibaca apa adanya dari Excel.",
        "Rata-rata tahun = rata-rata bulan yang sudah terisi. Bulan kosong dianggap belum diisi (bukan nol), jadi tahun berjalan masih bisa berubah.",
        "Tercapai bila angka ≥ target tertagih pada lembar tahun itu. Penilaian memakai angka, bukan tulisan keterangan di Excel.",
      ]} />
      {["idr", "usd"].map((cur) => (
        <Block key={cur} title={`Pencapaian ${cur.toUpperCase()} per bulan`}>
          <Tbl align={["left", ...ys.map(() => R), R]} head={["Bulan", ...ys.map((y) => `${y} (target ${by[y].target}%)`), "Baris Excel"]}
            rows={MONTH_LABEL.slice(1).map((lab, i) => [lab, ...ys.map((y) => { const x = by[y].months.find((z) => z.m === i + 1); if (!x || x[cur] == null) return ""; const ok = x[cur] >= by[y].target; return <span key={y} style={{ color: ok ? GOOD : BAD, fontWeight: 700 }}>{fmtDec(x[cur], 2)}% {ok ? "✓" : "✕"}</span>; }), dim(ys.map((y) => by[y].months.find((z) => z.m === i + 1)?.row).filter(Boolean).join(" / ") || "—")])}
            foot={["Rata-rata", ...ys.map((y) => { const s = collectStatus(by[y], cur); return s ? `${fmtDec(s.avg, 2)}% · ${s.okMonths}/${s.n} bln` : "—"; }), ""]} />
        </Block>
      ))}
      {ys.some((y) => by[y].conclusion) && (
        <Block title="Kesimpulan di Excel">
          <div style={{ display: "grid", gap: 4, fontSize: 16 }}>{ys.filter((y) => by[y].conclusion).map((y) => <div key={y}><b>{y}:</b> {by[y].conclusion.replace(/^kesimpulan\s*/i, "")}</div>)}</div>
        </Block>
      )}
      <Warnings list={warn} />
    </>);
  }
  if (kind === "baddebt") {
    const ys = byc(ds), by = ds.badDebt.byYear;
    const warn = ds.warnings.filter((w) => /bad debt|write-off|total piutang|target bad|persentase/i.test(w));
    return (<>
      <Source ds={ds} sheet={ys.map((y) => by[y].sheet).join(", ")} />
      <How lines={[
        "Total bad debt = jumlah AMOUNT semua baris invoice bermasalah pada lembar tahun itu.",
        "Persentase bad debt = total bad debt ÷ total piutang (s.d. tanggal yang tertulis di Excel). Dinilai terhadap target maksimum tahun itu.",
        "Tahun tanpa total piutang di file tidak bisa dinilai persentasenya; totalnya tetap ditampilkan.",
      ]} />
      <Block title="Rekap per tahun">
        <Tbl align={["left", R, R, R, "left", "left", "left"]} head={["Tahun", "Total bad debt", "Customer", "Total piutang", "% bad debt", "Target maks", "Status"]}
          rows={ys.map((y) => { const b = by[y], s = badDebtStatus(b); return [y, <b key="t">{rpShort(b.total)}</b>, b.customers.length, b.outstanding != null ? rpShort(b.outstanding) : "", b.bdPct != null ? pct1(b.bdPct) : "", b.targetPct != null ? `${b.targetPct}%` : "",
            s?.ok == null ? "" : <b key="s" style={{ color: s.ok ? GOOD : BAD }}>{s.ok ? "Tercapai" : "Tidak tercapai"}</b>]; })} />
      </Block>
      {ys.map((y) => (
        <Block key={y} title={`Rincian invoice bad debt ${y}`}>
          <Tbl align={["left", "left", "left", R, "left", "left", R]} head={["Customer", "Invoice", "PO", "Amount (Rp)", "PIC Sales", "Keterangan", "Baris Excel"]}
            rows={by[y].rows.map((x) => [x.customer, x.invoice, x.po, `${new Intl.NumberFormat("id-ID").format(Math.round(x.amount))}`, x.pic, x.remark || "", dim(x.row)])}
            foot={["Total", "", "", new Intl.NumberFormat("id-ID").format(Math.round(by[y].total)), "", "", ""]} />
        </Block>
      ))}
      <Warnings list={warn} />
    </>);
  }
  // customers per tahun
  const ys = byc(ds), by = ds.badDebt.byYear;
  return (<>
    <Source ds={ds} sheet={ys.map((y) => by[y].sheet).join(", ")} />
    <How lines={["Baris invoice customer yang sama digabung (kolom CODE/CUSTOMER yang kosong dibaca sebagai customer di atasnya).", "Porsi = amount customer ÷ total bad debt tahun itu."]} />
    {ys.map((y) => (
      <Block key={y} title={`Customer bad debt ${y}`}>
        <Tbl align={["left", R, R, "left", "left", R]} head={["Customer", "Amount", "Porsi", "PIC Sales", "Keterangan", "Baris Excel"]}
          rows={by[y].customers.map((x) => [x.name, rpShort(x.amount), `${fmtDec((x.amount / by[y].total) * 100, 0)}%`, x.pic, x.remarks.join("; ") || "", dim(x.rowsAt.join(", "))])}
          foot={["Total", rpShort(by[y].total), "100%", "", "", ""]} />
      </Block>
    ))}
  </>);
}

/* ------------------------------------------------------------------ elemen (gaya editorial) */

const Legend = ({ items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", fontSize: 13, color: MUTE }}>
    {items.map((it) => <span key={it.t} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: it.dash ? 16 : 11, height: it.dash ? 0 : 11, borderRadius: 2, background: it.dash ? "transparent" : it.c, borderTop: it.dash ? `2px dashed ${it.c}` : "none" }} />{it.t}</span>)}
  </div>
);

const metWord = (ok) => (ok ? "memenuhi target" : "belum memenuhi target");
/** baris sintetis untuk Ladder: items [{y, v, ok, text}] */
const synth = (items, kind, target, dir) => ({ kind, dir, target, targetLabel: target != null ? String(target) : "", cells: Object.fromEntries(items.map((x) => [x.y, { value: x.v, met: x.ok ?? null, display: x.text }])) });

/* ------------------------------------------------------------------ slide 1: poin penting */

function ArKeySlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(null);
  const cy = cyc(ds), ly = cy[cy.length - 1];
  const cols = [];

  for (const cur of ["idr", "usd"]) {
    const c = ds.collect.byYear[ly], s = collectStatus(c, cur);
    if (!s) continue;
    const items = cy.map((yy) => { const sy = collectStatus(ds.collect.byYear[yy], cur); return sy ? { y: yy, v: sy.avg, ok: sy.ok, text: `${fmtDec(sy.avg, 1)}%` } : null; }).filter(Boolean);
    cols.push({ cid: cur, kind: "collect", short: cur.toUpperCase(), title: `Piutang ${cur.toUpperCase()} tertagih`, sub: `${ly}${c.partial ? ` s/d ${c.lastLabel}` : ""} · target ≥ ${s.target}%`,
      big: `${fmtDec(s.avg, 1)}%`, ok: s.ok, status: `${metWord(s.ok)}, ${sgnPt(s.gap)}`, note: `${s.okMonths} dari ${s.n} bulan ≥ ${s.target}% · terendah ${s.worst.label} ${fmtDec(s.worst[cur], 1)}%`,
      row: synth(items, "pct", s.target, "min"), vw: 64 });
  }

  const by = ds.badDebt.byYear, bys = byc(ds), bl = bys[bys.length - 1];
  let conc = null;
  if (bl) {
    const b = by[bl], st = badDebtStatus(b);
    const items = bys.map((yy) => ({ y: yy, v: by[yy].total, ok: badDebtStatus(by[yy])?.ok ?? null, text: rpShort(by[yy].total).replace("Rp ", "") }));
    cols.push({ cid: "bd", kind: "baddebt", short: "Bad debt", title: "Bad debt", sub: `${bl} · ${b.customers.length} customer · ${b.rows.length} invoice`, big: rpShort(b.total), ok: st?.ok ?? null,
      status: st?.ok == null ? (b.bdPct != null ? `${fmtDec(b.bdPct, 1)}% dari piutang` : "") : `${metWord(st.ok)}${b.bdPct != null && b.targetPct != null ? `, ${fmtDec(b.bdPct, 1)}% dari piutang (maks ${b.targetPct}%)` : ""}`,
      note: "", row: synth(items, "count", null, null), vw: 84, warn: true });
    const top = (yy) => by[yy].customers[0];
    conc = { kind: "customers", text: bys.map((yy) => `${yy} ${fmtDec((top(yy).amount / by[yy].total) * 100, 0)}% ${clipTxt(top(yy).name.split(",")[0], 18)}`), lead: `${clipTxt(top(bl).name, 30)} memegang ${fmtDec((top(bl).amount / by[bl].total) * 100, 0)}% bad debt ${bl}${top(bl).remarks[0] ? `: ${clipTxt(top(bl).remarks[0], 60)}` : ""}` };
  }

  const head = [...cols.filter((c) => c.kind === "collect").map((c, i) => `${i ? "piutang" : "Piutang"} ${c.short} tertagih ${c.big} ${c.ok ? "memenuhi" : "belum memenuhi"} target`), ...cols.filter((c) => c.kind === "baddebt").map((c) => `bad debt ${c.big}`)].join(", ").replace(/, bad debt/, "; bad debt") + ".";
  const n = cols.length;
  const cur = cols.find((c) => c.cid === open) || (open === "cust" ? { kind: "customers", title: "Customer bad debt per tahun" } : null);
  return (
    <V5Frame accent={accent} sub="Finance AR · poin penting" entity={entity} head={head} cols={`repeat(${Math.max(1, n)}, 1fr)`}>
      <PrintCss />
      {cols.map((c, i) => (
        <div key={c.cid} style={col(i, n)}>
          {colHead(c.title, c.sub, <InfoBtn onClick={() => setOpen(c.cid)} color={accent} />)}
          <Big size={n > 2 ? 64 : 76} color={c.warn ? (c.ok === false ? BAD : WARNC) : c.ok ? GOOD : BAD}>{c.big}</Big>
          <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 4px", minHeight: 20 }}>{c.status}</div>
          {c.note ? <div style={{ fontSize: 14, color: MUTE, marginBottom: 14 }}>{c.note}</div> : <div style={{ height: 14 }} />}
          <Ladder row={c.row} years={cy.length ? YEARS.filter((y) => c.row.cells[y]) : YEARS} vw={c.vw} />
          {c.kind === "baddebt" && conc ? (
            <div style={{ marginTop: 18, paddingTop: 10, borderTop: `1px solid ${HAIR}`, fontSize: 14, lineHeight: 1.4 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2, display: "flex", justifyContent: "space-between", gap: 8 }}>Konsentrasi customer <InfoBtn onClick={() => setOpen("cust")} color={accent} /></div>
              <div style={clamp(2)}>{conc.lead}</div>
              <div style={{ color: MUTE, marginTop: 4, ...clamp(2) }}>{conc.text.join(" · ")}</div>
            </div>) : null}
        </div>))}
      {cur && <DetailPopup title={cur.title} sub="Rincian sumber dan perhitungan" onClose={() => setOpen(null)}><ArDetailContent kind={cur.kind} ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 2: tren per bulan */

function ArTrendSlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(false);
  const ys = cyc(ds), by = ds.collect.byYear, ly = ys[ys.length - 1];
  const YEAR_COLORS = ["#94a3b8", "#D97706"];
  const sty = (i, latest) => { const back = ys.length - 1 - i; return back === 0 ? latest : YEAR_COLORS[Math.max(0, 1 - (back - 1))] || "#94a3b8"; };
  const labels = MONTH_LABEL.slice(1);
  const panels = ["idr", "usd"].map((cur) => {
    const latestColor = cur === "idr" ? accent : "#7C5CBF";
    const series = ys.map((y, i) => ({ name: String(y), color: sty(i, latestColor), values: labels.map((_, mi) => by[y].months.find((x) => x.m === mi + 1)?.[cur] ?? null) }));
    const legend = ys.map((y, i) => { const s = collectStatus(by[y], cur); return { t: `${y}${by[y].partial ? ` (s/d ${by[y].lastLabel})` : ""} · rata-rata ${s ? `${fmtDec(s.avg, 1)}%` : "—"}`, c: sty(i, latestColor) }; });
    const per = ys.map((y) => { const s = collectStatus(by[y], cur); return s ? { y, best: `${s.best.label} ${fmtDec(s.best[cur], 1)}%`, worst: `${s.worst.label} ${fmtDec(s.worst[cur], 1)}%` } : null; }).filter(Boolean);
    return { cur, series, legend, per, latestColor, avg: collectStatus(by[ly], cur) };
  }).filter((p) => p.series.some((s) => s.values.some((v) => v != null)));
  const tg = by[ly]?.target ?? 98;
  const head = `Piutang ${panels.map((p) => `${p.cur.toUpperCase()} rata-rata ${p.avg ? fmtDec(p.avg.avg, 1) : "—"}%`).join(", ")} di ${ly}${by[ly]?.partial ? ` (s/d ${by[ly].lastLabel})` : ""}, target ${tg}%.`;
  return (
    <V5Frame accent={accent} sub="Finance AR · pencapaian per bulan" entity={entity} head={head} cols={panels.length > 1 ? "1fr 1fr" : "1fr"}>
      <PrintCss />
      {panels.map((p, i) => (
        <div key={p.cur} style={col(i, panels.length)}>
          {colHead(`Piutang ${p.cur.toUpperCase()} tertagih per bulan (%)`, `dibanding target ${tg}%`, <InfoBtn onClick={() => setOpen(true)} color={p.latestColor} />)}
          <BarChart h={190} labels={labels} series={p.series} target={tg} targetLabel={`Target ${tg}%`} fmtTick={(v) => `${Math.round(v)}`} fmtVal={(v) => `${fmtDec(v, 1)}%`} />
          <Legend items={[...p.legend, { t: `target ${tg}%`, c: WARNC, dash: true }]} />
          <div style={{ marginTop: 10, display: "grid", gridTemplateColumns: "44px 1fr 1fr", fontSize: 14, columnGap: 10 }}>
            <span /><span style={{ color: MUTE, paddingBottom: 3 }}>tertinggi</span><span style={{ color: MUTE, paddingBottom: 3 }}>terendah</span>
            {p.per.map((r) => (
              <React.Fragment key={r.y}>
                <b style={{ ...hairRow, padding: "4px 0" }}>{r.y}</b><span style={{ ...hairRow, padding: "4px 0" }}>{r.best}</span><span style={{ ...hairRow, padding: "4px 0" }}>{r.worst}</span>
              </React.Fragment>))}
          </div>
        </div>))}
      {open && <DetailPopup title="Piutang tertagih per bulan" sub="Rincian per bulan, IDR dan USD" onClose={() => setOpen(false)}><ArDetailContent kind="collect" ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ slide 3: bad debt */

function ArBadDebtSlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(null);
  const ys = byc(ds), by = ds.badDebt.byYear, ly = ys[ys.length - 1], b = by[ly];
  const n = b.customers.length;
  const fs = n > 8 ? 13 : n > 6 ? 14 : 15;
  const lead = b.customers[0];
  let head = `Bad debt ${ly} ${rpShort(b.total)} dari ${n} customer, ${fmtDec((lead.amount / b.total) * 100, 0)}% di ${lead.name.split(",")[0]}.`;
  const tail = b.bdPct != null && b.targetPct != null ? ` Rasio ${fmtDec(b.bdPct, 1)}% dari piutang, target maks ${b.targetPct}%.` : "";
  if ((head + tail).length <= 125) head += tail;
  const items = ys.map((y) => ({ y, v: by[y].total, ok: badDebtStatus(by[y])?.ok ?? null, text: rpShort(by[y].total).replace("Rp ", "") }));
  return (
    <V5Frame accent={accent} sub="Finance AR · bad debt dan customer bermasalah" entity={entity} head={head} cols="0.85fr 1.5fr">
      <PrintCss />
      <div style={col(0, 2)}>
        {colHead("Total bad debt per tahun", "angka penuh ada di ⓘ", <InfoBtn onClick={() => setOpen("baddebt")} color={accent} />)}
        <Ladder row={synth(items, "count", null, null)} years={YEARS.filter((y) => ys.includes(y))} vw={84} />
        <div style={{ marginTop: 18, display: "grid", gap: 0 }}>
          {ys.map((y) => { const st = badDebtStatus(by[y]); const bits = [by[y].bdPct != null ? `${fmtDec(by[y].bdPct, 1)}% dari piutang` : "", by[y].targetPct != null ? `target maks ${by[y].targetPct}%` : ""].filter(Boolean);
            if (!bits.length && st?.ok == null) return null;
            return (
              <div key={y} style={{ ...hairRow, padding: "7px 0", display: "flex", gap: 10, alignItems: "baseline", fontSize: 14 }}>
                <b style={{ width: 44 }}>{y}</b><span style={{ flex: 1, color: MUTE }}>{bits.join(" · ")}</span>
                {st?.ok != null && <b style={{ color: st.ok ? GOOD : BAD }}>{st.ok ? "tercapai" : "tidak tercapai"}</b>}
              </div>); })}
        </div>
        {b.wo != null ? <div style={{ marginTop: 10, fontSize: 14, color: MUTE }}>Write-off {ly}: {rpShort(b.wo)}{b.woNote ? ` (${b.woNote})` : ""}.</div> : null}
      </div>
      <div style={{ ...col(1, 2), paddingRight: 0 }}>
        {colHead(`Customer bermasalah ${ly}`, rpShort(b.total), <InfoBtn onClick={() => setOpen("customers")} color={accent} />)}
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.7fr) 92px 44px minmax(0,0.8fr) minmax(0,1.9fr)", gap: "0 12px", fontSize: fs, alignItems: "start" }}>
          {["Customer", "Amount", "Porsi", "PIC", "Keterangan"].map((h, i) => <div key={h} style={{ fontSize: 13, color: MUTE, paddingBottom: 5, textAlign: i === 1 || i === 2 ? "right" : "left" }}>{h}</div>)}
          {b.customers.map((x) => (
            <React.Fragment key={x.name}>
              <div style={{ ...hairRow, padding: "6px 0", fontWeight: 700, ...ellipsis }} title={x.name}>{x.name}</div>
              <div style={{ ...hairRow, padding: "6px 0", textAlign: "right", fontWeight: 800 }}>{rpShort(x.amount)}</div>
              <div style={{ ...hairRow, padding: "6px 0", textAlign: "right", color: MUTE }}>{fmtDec((x.amount / b.total) * 100, 0)}%</div>
              <div style={{ ...hairRow, padding: "6px 0", color: MUTE, ...ellipsis }} title={x.pic}>{x.pic}</div>
              <div style={{ ...hairRow, padding: "6px 0" }} title={x.remarks.join("; ")}><div style={{ lineHeight: 1.25, ...clamp(n > 8 ? 1 : 2) }}>{x.remarks.join("; ") || "—"}</div></div>
            </React.Fragment>))}
        </div>
      </div>
      {open && <DetailPopup title={open === "baddebt" ? "Bad debt per tahun" : "Customer bad debt per tahun"} sub="Rincian sumber dan perhitungan" onClose={() => setOpen(null)}><ArDetailContent kind={open} ds={ds} /></DetailPopup>}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ panel "Capaian per indikator" */

export function arPanels(data) {
  const ds = arOf(data);
  if (!ds) return null;
  const cy = cyc(ds);
  const mk = (key, title, icon, color, cur) => {
    const vals = AR_YEARS.map((y) => collectStatus(ds.collect.byYear[y], cur)?.avg ?? null);
    if (!vals.some((v) => v != null)) return null;
    const li = AR_YEARS[vals.map((v) => v != null).lastIndexOf(true)];
    const c = ds.collect.byYear[li];
    return { key, title, icon, color, tag: `target ≥${c?.target ?? 98}%`, numeric: true, values: vals, max: Math.max(100, ...vals.map((v) => v ?? 0)) * 1.05, fmt: (v) => `${fmtDec(v, 1)}%`, label: `${li}${c?.partial ? ` · s/d ${c.lastLabel}` : ""}`, value: `${fmtDec(vals[AR_YEARS.indexOf(li)], 1)}%` };
  };
  const bys = byc(ds);
  const bvals = AR_YEARS.map((y) => ds.badDebt.byYear[y]?.total ?? null);
  const bl = AR_YEARS[bvals.map((v) => v != null).lastIndexOf(true)];
  return {
    arIdrAch: [mk("arIdr", "Piutang IDR tertagih", "file", BRAND.cyan, "idr")].filter(Boolean),
    arUsdAch: [mk("arUsd", "Piutang USD tertagih", "star", "#a78bfa", "usd")].filter(Boolean),
    badDebtControl: bys.length ? [{ key: "arBd", title: "Bad debt per tahun", icon: "alert", color: "#F59E0B", tag: ds.badDebt.byYear[bl]?.targetPct != null ? `target maks ${ds.badDebt.byYear[bl].targetPct}%` : "total tiap tahun", numeric: true, values: bvals, max: Math.max(1, ...bvals.map((v) => v ?? 0)) * 1.15, fmt: (v) => rpShort(v).replace("Rp ", ""), label: `${bl}`, value: rpShort(bvals[AR_YEARS.indexOf(bl)]) }] : [],
  };
}

/* ------------------------------------------------------------------ pintu masuk dari KpiDeck */

/** [] bila belum ada file Excel Finance AR yang diunggah. Dipanggil KpiDeck tepat setelah slide matriks Finance AR. */
export function buildArSlides(data, cfg = {}) {
  const entity = cfg.entity || "";
  const ds = arOf(data);
  if (!ds) return [];
  const out = [];
  if (cyc(ds).length || byc(ds).length) out.push({ id: "ar-key", label: "Piutang · Poin penting", node: <ArKeySlide ds={ds} accent={cfg.accent} entity={entity} /> });
  if (cyc(ds).length) out.push({ id: "ar-trend", label: "Piutang · Per bulan", node: <ArTrendSlide ds={ds} accent={cfg.accent} entity={entity} /> });
  if (byc(ds).length) out.push({ id: "ar-baddebt", label: "Piutang · Bad debt", node: <ArBadDebtSlide ds={ds} accent={cfg.accent} entity={entity} /> });
  return out;
}