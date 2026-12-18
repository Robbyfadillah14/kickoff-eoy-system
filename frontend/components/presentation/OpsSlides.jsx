"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, TRACK, GOOD, BAD, WARNC, V5Frame, ellipsis } from "./V5Kit.jsx";
import { PrintCss } from "./HrSlides.jsx";
import { rpShort, fmtDec } from "../../lib/presentation/gpBrandExcel.js";
import { achOf, MON_LABEL } from "../../lib/presentation/opsSummaryExcel.js";

/** Slide Direktur Operasional dari Excel ringkasan grup (metricsJson.opsSummary): pencapaian & kesehatan operasional 6 perusahaan. */
export const GROUP_NAME = "Ekasurya Group";
const GROUP = GROUP_NAME;
const yearOf = (data) => [2026, 2025, 2024].find((y) => data?.years?.[y]?.byDept?.OPS_DIR?.metrics?.opsSummary?.companies?.length);
export const hasOpsSummary = (data) => !!yearOf(data);
const sum = (l, k) => l.reduce((a, c) => a + (c[k] || 0), 0);
const words = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} dan ${l[l.length - 1]}`);
/** nama perusahaan di slide direktur (permintaan Bu Rina: "Internusa Indonesia" lengkap) */
const coName = (p) => (p === "Internusa" ? "Internusa Indonesia" : p);
const short = (p) => p.replace(/^Ekasurya /, "").replace(/ Indonesia$/, "");

function AchSlide({ d, accent }) {
  const rows = d.companies.map((c) => ({ ...c, a: achOf(c) })).filter((c) => c.a).sort((x, y) => y.a.pct - x.a.pct);
  const pace = d.month && d.month < 12 ? (d.month / 12) * 100 : 100;
  const over = rows.filter((c) => c.a.pct >= 100), late = rows.filter((c) => c.a.pct < pace);
  // total pencapaian omzet: perusahaan yang dinilai dari gross profit (Cikarang) tidak ikut, sama seperti Grand Total di Excel direktur
  const om = rows.filter((c) => c.a.basis === "Omzet"), tot = om.length ? (om.reduce((a, c) => a + c.a.actual, 0) / om.reduce((a, c) => a + c.a.target, 0)) * 100 : null, gpOnly = rows.filter((c) => c.a.basis !== "Omzet");
  const W = 120, w = (p) => `${(Math.min(p, W) / W) * 100}%`;
  const colorOf = (p) => (p >= 100 ? GOOD : p >= pace ? accent : BAD);
  const head = `${over.length ? `${words(over.map((c) => short(c.plant)))} sudah melewati target` : "Belum ada yang melewati target"}${late.length ? `; ${words(late.map((c) => short(c.plant)))} perlu dikejar.` : "."}`;
  return (
    <V5Frame accent={accent} sub={`Direktur Operasional · pencapaian target · Jan–${MON_LABEL[(d.month || 12) - 1]} ${d.year}`} entity={GROUP} head={head} cols="1fr"
      foot={<div style={{ borderTop: `1px solid ${HAIR}`, paddingTop: 12, fontSize: 16.5, color: MUTE, display: "flex", justifyContent: "space-between", gap: 20 }}>
        <span>Total penjualan grup <b style={{ color: INK }}>{rpShort(sum(d.companies, "sales"))}</b>{tot != null && <> · Pencapaian target omzet <b style={{ color: INK }}>{fmtDec(tot, 1)}%</b>{gpOnly.length ? ` (tanpa ${words(gpOnly.map((c) => short(c.plant)))})` : ""}</>}</span>
        {pace < 100 && <span>Garis putus-putus = posisi ideal akhir {MON_LABEL[d.month - 1]} ({fmtDec(pace, 0)}%)</span>}
      </div>}>
      <PrintCss />
      <div style={{ padding: "14px 0 8px", display: "flex", flexDirection: "column", justifyContent: "space-evenly", minHeight: 0 }}>
        {rows.map((c) => (
          <div key={c.plant} style={{ display: "grid", gridTemplateColumns: "290px minmax(0,1fr) 150px", gap: 22, alignItems: "center" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.2, ...ellipsis }}>{coName(c.plant)}</div>
              <div style={{ fontSize: 14.5, color: MUTE, ...ellipsis }}>{c.a.basis} {rpShort(c.a.actual)} dari {rpShort(c.a.target)}</div>
              {c.a.gp && <div style={{ fontSize: 14.5, color: MUTE, whiteSpace: "nowrap" }}>Gross profit {rpShort(c.a.gp.actual)} ({fmtDec(c.a.gp.pct, 1)}%)</div>}
            </div>
            <div style={{ position: "relative", height: 30 }}>
              <div style={{ position: "absolute", inset: 0, width: w(100), background: TRACK, borderRadius: 8 }} />
              <div style={{ position: "absolute", inset: 0, width: w(c.a.pct), background: colorOf(c.a.pct), borderRadius: 8 }} />
              {c.a.pct > W && <div title="Batang dipotong" style={{ position: "absolute", right: 34, top: -4, bottom: -4, width: 8, background: "var(--v5-bg, #FBFAF8)", transform: "skewX(-18deg)" }} />}
              {pace < 100 && <div style={{ position: "absolute", left: w(pace), top: -7, bottom: -7, borderLeft: `2px dashed ${INK}`, opacity: 0.55 }} />}
            </div>
            <div style={{ fontSize: 38, fontWeight: 850, letterSpacing: -1, textAlign: "right", color: colorOf(c.a.pct) }}>{fmtDec(c.a.pct, 1)}%</div>
          </div>
        ))}
      </div>
    </V5Frame>
  );
}

function HealthSlide({ d, accent }) {
  const n = d.month || 12, list = d.companies.filter((c) => c.piutang != null || c.inventory != null);
  const per = (c) => (c.sales || 0) / n;
  const cols = [
    { t: "Persediaan", s: "setara bulan penjualan", raw: "inventory", v: (c) => (per(c) ? c.inventory / per(c) : null), f: (v) => `${fmtDec(v, 1)} bln` },
    { t: "Dead stock", s: "% dari persediaan", raw: "deadStock", v: (c) => (c.inventory ? (c.deadStock / c.inventory) * 100 : null), f: (v) => `${fmtDec(v, v ? 1 : 0)}%` },
    { t: "Piutang", s: "setara bulan penjualan", raw: "piutang", v: (c) => (per(c) ? c.piutang / per(c) : null), f: (v) => `${fmtDec(v, 1)} bln` },
    { t: "Bad debt", s: "% dari piutang", raw: "badDebt", v: (c) => (c.piutang ? (c.badDebt / c.piutang) * 100 : null), f: (v) => `${fmtDec(v, v ? 1 : 0)}%` },
  ].map((k) => { const vals = list.map((c) => k.v(c) || 0); return { ...k, max: Math.max(...vals, 0.0001) }; });
  const worst = (k) => list.reduce((a, c) => ((k.v(c) || 0) > (k.v(a) || 0) ? c : a), list[0]);
  const wi = worst(cols[0]), wb = worst(cols[3]);
  const head = `Persediaan ${short(wi.plant)} setara ${fmtDec(cols[0].v(wi), 1)} bulan penjualan; bad debt ${short(wb.plant)} mencapai ${fmtDec(cols[3].v(wb), 1)}% dari piutangnya.`;
  const tot = [["Piutang", rpShort(sum(list, "piutang"))], ["Bad debt", rpShort(sum(list, "badDebt"))], ["Persediaan", rpShort(sum(list, "inventory"))], ["Dead stock", rpShort(sum(list, "deadStock"))], ["Karyawan", `${sum(list, "employees")} orang`]];
  return (
    <V5Frame accent={accent} sub={`Direktur Operasional · kesehatan operasional · per akhir ${MON_LABEL[n - 1]} ${d.year}`} entity={GROUP} head={head} cols="1fr">
      <PrintCss />
      <div style={{ padding: "16px 0 0", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 14, borderBottom: `1px solid ${HAIR}`, flex: "none" }}>
          {tot.map(([l, v]) => <div key={l}><div style={{ fontSize: 15, color: MUTE }}>{l}</div><div style={{ fontSize: 30, fontWeight: 800, letterSpacing: -0.7, lineHeight: 1.15 }}>{v}</div></div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "190px repeat(4, minmax(0,1fr))", columnGap: 26, padding: "12px 0 2px", flex: "none" }}>
          <span />{cols.map((k) => <div key={k.t}><div style={{ fontSize: 18, fontWeight: 800 }}>{k.t}</div><div style={{ fontSize: 14, color: MUTE }}>{k.s}</div></div>)}
        </div>
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "space-evenly" }}>
          {list.map((c) => (
            <div key={c.plant} style={{ display: "grid", gridTemplateColumns: "190px repeat(4, minmax(0,1fr))", columnGap: 26, alignItems: "center" }}>
              <div style={{ minWidth: 0 }}><div style={{ fontSize: 17.5, fontWeight: 750, ...ellipsis }}>{coName(c.plant)}</div><div style={{ fontSize: 13.5, color: MUTE }}>{c.employees != null ? `${c.employees} karyawan` : ""}</div></div>
              {cols.map((k) => {
                const v = k.v(c) || 0, hot = worst(k) === c && v > 0;
                return (
                  <div key={k.t}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <b style={{ fontSize: 18, color: hot ? BAD : INK }}>{k.f(v)}</b><span style={{ fontSize: 13.5, color: MUTE, whiteSpace: "nowrap" }}>{rpShort(c[k.raw] || 0)}</span>
                    </div>
                    <div style={{ height: 9, borderRadius: 99, background: TRACK, marginTop: 2 }}><div style={{ width: `${(v / k.max) * 100}%`, height: "100%", borderRadius: 99, background: hot ? BAD : accent }} /></div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </V5Frame>
  );
}

/** "1. a 2.b" atau per baris -> daftar poin; "-" dianggap kosong */
const points = (t) => String(t || "").replace(/\r/g, "").split(/\n+|(?:^|\s)(?=\d{1,2}[.)]\s*[A-Za-z])/).map((x) => x.replace(/^\s*\d{1,2}[.)]\s*/, "").trim()).filter((x) => x && !/^[-–—]+$/.test(x)).map((x) => x.charAt(0).toUpperCase() + x.slice(1));
const BLOCKS = [["keyMilestones", "Pencapaian utama"], ["strategicInitiatives", "Inisiatif strategis"], ["supplyChainMetrics", "Supply chain & stok"], ["riskManagement", "Risiko & kendala"]];
const hasNotes = (m) => [...BLOCKS.map((b) => b[0]), "nextYearOutlook"].some((k) => points(m?.[k]).length);

function NotesSlide({ byYear, accent }) {
  const yrs = Object.keys(byYear).map(Number).sort();
  const [yr, setYr] = useState(yrs[yrs.length - 1]);
  const m = byYear[yr], blocks = BLOCKS.map(([k, t]) => [t, points(m[k]), k === "riskManagement"]).filter((b) => b[1].length), next = points(m.nextYearOutlook);
  const len = blocks.reduce((a, b) => Math.max(a, b[1].join(" ").length), 0), fs = len > 260 ? 16 : len > 150 ? 18 : 20;
  const item = (x, i, c, size) => <div key={i} style={{ display: "grid", gridTemplateColumns: "18px 1fr", fontSize: size, lineHeight: 1.4, marginTop: 7 }}><span style={{ width: 7, height: 7, borderRadius: 99, background: c, marginTop: size * 0.5 }} /><span style={{ overflowWrap: "anywhere" }}>{x}</span></div>;
  return (
    <V5Frame accent={accent} sub="Direktur Operasional · catatan dan arahan" entity={GROUP} head={`Catatan ${yr} dan arahan untuk ${yr + 1}.`} cols={next.length ? "1.7fr 1fr" : "1fr"}>
      <PrintCss />
      <div style={{ paddingRight: next.length ? 34 : 0, paddingTop: 18, display: "flex", flexDirection: "column", minHeight: 0 }}>
        {yrs.length > 1 && <div className="hr-noprint" style={{ display: "flex", gap: 8, marginBottom: 16, flex: "none" }}>{yrs.map((y) => <button type="button" key={y} onClick={() => setYr(y)} aria-pressed={y === yr} style={{ border: `1px solid ${y === yr ? accent : HAIR}`, background: y === yr ? accent : "transparent", color: y === yr ? "#fff" : MUTE, borderRadius: 99, padding: "6px 20px", fontSize: 16, fontWeight: 800, cursor: "pointer" }}>{y}</button>)}</div>}
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gridAutoRows: "1fr", columnGap: 34, rowGap: 14 }}>
          {blocks.map(([t, l, risk]) => <div key={t} style={{ minWidth: 0 }}><div style={{ fontSize: 22, fontWeight: 800, color: risk ? WARNC : INK }}>{t}</div>{l.map((x, i) => item(x, i, risk ? WARNC : accent, fs))}</div>)}
        </div>
      </div>
      {next.length > 0 && (
        <div style={{ margin: "18px 0 0", background: accent, color: "#fff", borderRadius: 20, padding: "26px 28px", boxSizing: "border-box" }}>
          <div style={{ fontSize: 46, fontWeight: 850, letterSpacing: -1.4, lineHeight: 1 }}>{yr + 1}</div>
          <div style={{ fontSize: 18, opacity: 0.85, margin: "4px 0 10px" }}>Arahan direktur</div>
          {next.map((x, i) => item(x, i, "#fff", next.join(" ").length > 320 ? 18 : 20))}
        </div>
      )}
    </V5Frame>
  );
}

export function buildOpsSlides(data, { accent } = {}) {
  const yr = yearOf(data);
  if (!yr) return [];
  const notes = Object.fromEntries([2024, 2025, 2026].map((y) => [y, data.years[y]?.byDept?.OPS_DIR?.metrics]).filter(([, m]) => hasNotes(m)));
  const d = { year: yr, ...data.years[yr].byDept.OPS_DIR.metrics.opsSummary };
  return [
    ...(d.companies.some((c) => achOf(c)) ? [{ id: "ops-ach", label: "Pencapaian grup", node: <AchSlide d={d} accent={accent} /> }] : []),
    ...(d.companies.some((c) => c.piutang != null) ? [{ id: "ops-health", label: "Kesehatan operasional", node: <HealthSlide d={d} accent={accent} /> }] : []),
    ...(Object.keys(notes).length ? [{ id: "ops-notes", label: "Catatan & arahan", node: <NotesSlide byYear={notes} accent={accent} /> }] : []),
  ];
}
