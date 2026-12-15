"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, GOOD, BAD, WARNC, YEARS, ellipsis, V5Frame, col, colHead, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, Block, Tbl, DetailPopup } from "./HrSlides.jsx";
import { rpShort, fmtInt, fmtDec } from "../../lib/presentation/gpBrandExcel.js";

/**
 * Slide Accounting dari Excel "Analisa Gross Profit with Cost Center by Brand" (form.gpBrandData).
 * Angka diambil dari lembar SAP (Cost Accounting Summary Report), bukan dari lembar analisa manual.
 * Menampilkan GP per brand + GP setelah beban penjualan (komisi, allowance, dll) supaya margin tidak menyesatkan.
 */

export function gpBrandOf(data) {
  for (const yr of [...YEARS].reverse()) {
    const bd = data?.years?.[yr]?.byDept, d = bd?.ACCT?.metrics?.gpBrandData || bd?.TAX?.metrics?.gpBrandData;
    if (d && Array.isArray(d.brands)) return d;
  }
  return null;
}

/** semua tahun yang punya data GP per brand → { 2024: ds, 2025: ds, ... } */
export function gpBrandAll(data) {
  const out = {};
  for (const yr of YEARS) {
    const bd = data?.years?.[yr]?.byDept, d = bd?.ACCT?.metrics?.gpBrandData || bd?.TAX?.metrics?.gpBrandData;
    if (d && Array.isArray(d.brands)) out[yr] = d;
  }
  return out;
}

const pct = (v, d = 1) => (v == null ? "—" : `${fmtDec(v, d)}%`);

const M = (v) => rpShort(v).replace("Rp ", ""); // "34,19 M"
const SELL_C = "#F5B83D";

/** Popup rincian yang sama untuk kedua slide */
function GpDetail({ ds, per, onClose }) {
  const T = ds.total;
  return (
    <DetailPopup title="Gross profit per brand" sub={`${ds.file} · lembar “${ds.sheet}”`} onClose={onClose}>
      <Block title={`Semua brand · ${per}`}>
        <Tbl head={["Brand (cost center)", "Penjualan", "Retur", "HPP", "GP", "Margin", "Beban jual", "Sisa"]} align={[null, "right", "right", "right", "right", "right", "right", "right"]}
          rows={ds.brands.map((b) => [`${b.code} · ${b.name}`, fmtInt(b.sales), b.retur ? fmtInt(b.retur) : "-", fmtInt(b.hpp), fmtInt(b.gp), pct(b.margin), fmtInt(b.selling), <b key="s" style={{ color: b.after < 0 ? BAD : INK }}>{fmtInt(b.after)}</b>])}
          foot={["Total", fmtInt(T.net + T.retur), fmtInt(T.retur), fmtInt(T.hpp), fmtInt(T.gp), pct(T.margin), fmtInt(T.selling), fmtInt(T.after)]} />
      </Block>
      {ds.warnings.length ? <Block title="Perlu dicek"><div style={{ display: "grid", gap: 6, fontSize: 15 }}>{ds.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}</div></Block> : null}
      <Block title="Cara hitung"><div style={{ fontSize: 16, lineHeight: 1.45 }}>Dari lembar SAP per cost center: penjualan = akun 40101xxx; retur = 4010201xx; HPP = 50101xxx (termasuk HPP pembelian distributor, tanpa akun tampungan mutasi 501010199); beban penjualan = 5010201xx. GP = penjualan − retur − HPP. Sisa = GP − beban penjualan.</div></Block>
    </DetailPopup>
  );
}

/* ---------------------------------------------------------------- slide 1: ringkasan (waterfall + sorotan) */

function Waterfall({ T, accent }) {
  const H = 210, max = T.net || 1, y = (v) => (v / max) * H;
  const steps = [
    { k: "Net sales", v: T.net, from: 0, to: T.net, c: INK },
    { k: "HPP", v: -T.hpp, from: T.gp, to: T.net, c: "#94a3b8" },
    { k: "Gross profit", v: T.gp, from: 0, to: T.gp, c: accent, light: true },
    { k: "Beban penjualan", v: -T.selling, from: T.after, to: T.gp, c: SELL_C },
    { k: "Sisa", v: T.after, from: 0, to: T.after, c: accent },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 26, alignItems: "end", height: H + 70, position: "relative" }}>
      {steps.map((s, i) => (
        <div key={s.k} style={{ position: "relative", height: H + 70 }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 44 + y(s.to) + 6, textAlign: "center", fontSize: 22, fontWeight: 800, color: s.v < 0 ? MUTE : INK, fontVariantNumeric: "tabular-nums" }}>{s.v < 0 ? "−" : ""}{M(Math.abs(s.v))}</div>
          <div style={{ position: "absolute", left: "8%", right: "8%", bottom: 44 + y(s.from), height: Math.max(2, y(s.to) - y(s.from)), background: s.c, opacity: s.light ? 0.55 : 1, borderRadius: 3 }} />
          {i < steps.length - 1 && <div style={{ position: "absolute", left: "92%", width: "calc(16% + 26px)", bottom: 44 + y(i === 0 ? T.net : i === 1 ? T.gp : i === 2 ? T.gp : T.after), borderTop: `1.5px dashed ${HAIR}` }} />}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 40, ...hairRow, paddingTop: 8, textAlign: "center", fontSize: 14, color: MUTE, fontWeight: i === 2 || i === 4 ? 700 : 500 }}>{s.k}{i === 2 ? ` · ${pct(T.margin)}` : i === 4 ? ` · ${pct(T.afterMargin)}` : ""}</div>
        </div>
      ))}
    </div>
  );
}

function GpSummarySlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(false);
  const T = ds.total, per = `Jan–${ds.monthLabel || "?"} ${ds.year || ""}`.trim();
  const rows = ds.brands.filter((b) => b.net > 0);
  const byAfter = [...rows].sort((a, b) => b.after - a.after);
  const bestMargin = [...rows].filter((b) => b.net >= T.net * 0.02).sort((a, b) => b.afterMargin - a.afterMargin)[0];
  const heavy = rows.filter((b) => b.gp > 0 && b.selling > b.gp * 0.5);
  const neg = rows.filter((b) => b.after < 0);
  const head = `Dari net sales ${rpShort(T.net)}, gross profit ${rpShort(T.gp)} (${pct(T.margin)}); setelah beban penjualan tersisa ${rpShort(T.after)} (${pct(T.afterMargin)}).`;
  const card = (label, color, title, body) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, letterSpacing: 1.6, fontWeight: 800, color, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 800, margin: "4px 0 2px", ...ellipsis }}>{title}</div>
      <div style={{ fontSize: 14.5, color: MUTE, lineHeight: 1.45 }}>{body}</div>
    </div>
  );
  return (
    <V5Frame accent={accent} sub={`Accounting · gross profit per brand · ${per} · sumber: SAP`} entity={entity} head={head} cols="1fr"
      foot={<div style={{ ...hairRow, padding: "14px 0 0", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 32 }}>
        {card("Sisa terbesar", GOOD, byAfter[0].name, `${rpShort(byAfter[0].after)} setelah beban penjualan (${pct(byAfter[0].afterMargin, 0)} dari net sales).`)}
        {card("Margin sisa tertinggi", accent, bestMargin.name, `${pct(bestMargin.afterMargin, 0)} dari net sales ${rpShort(bestMargin.net)} tetap jadi sisa.`)}
        {card("Perlu perhatian", BAD, [...heavy, ...neg].filter((b, i, a) => a.indexOf(b) === i).map((b) => b.name).join(" & ") || "—",
          [heavy[0] ? `${heavy[0].name}: GP ${rpShort(heavy[0].gp)} (${pct(heavy[0].margin, 0)}) tapi beban penjualan ${rpShort(heavy[0].selling)}.` : "", neg[0] ? ` ${neg[0].name} minus ${rpShort(Math.abs(neg[0].after))} setelah beban penjualan.` : ""].join(""))}
      </div>}>
      <PrintCss />
      <div style={col(0, 1)}>
        {colHead("Dari penjualan ke sisa", "semua brand · Rupiah", <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <Waterfall T={T} accent={accent} />
      </div>
      {open && <GpDetail ds={ds} per={per} onClose={() => setOpen(false)} />}
    </V5Frame>
  );
}

/* ---------------------------------------------------------------- slide 2: per brand */

function GpBrandSlide({ ds, accent, entity }) {
  const [open, setOpen] = useState(false);
  const T = ds.total, per = `Jan–${ds.monthLabel || "?"} ${ds.year || ""}`.trim();
  const rows = [...ds.brands.filter((b) => b.net > 0)].sort((a, b) => b.after - a.after);
  const maxV = Math.max(...rows.map((b) => b.gp), 1), minV = Math.min(0, ...rows.map((b) => b.after));
  const span = maxV - minV, x = (v) => ((v - minV) / span) * 100, zero = x(0);
  const heavy = rows.filter((b) => b.gp > 0 && b.selling > b.gp * 0.5);
  const top3 = rows.slice(0, 3), share = top3.reduce((a, b) => a + b.after, 0) / T.after * 100;
  const head = `${top3.map((b) => b.name).join(", ")} menyumbang ${pct(share, 0)} dari sisa setelah beban penjualan.`;
  const rowH = Math.min(26, Math.floor(372 / rows.length)); // semua brand muat satu layar
  return (
    <V5Frame accent={accent} sub={`Accounting · per brand · ${per} · urut dari sisa terbesar`} entity={entity} head={head} cols="1fr"
      foot={<div style={{ ...hairRow, padding: "10px 0 0", fontSize: 13.5, color: MUTE, display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: accent, display: "inline-block", borderRadius: 2 }} />sisa setelah beban penjualan</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: SELL_C, display: "inline-block", borderRadius: 2 }} />beban penjualan (GP = sisa + beban)</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: BAD, display: "inline-block", borderRadius: 2 }} />minus</span>
        <span>· angka kanan = sisa (Rp) · margin GP → margin sisa</span>
      </div>}>
      <PrintCss />
      <div style={col(0, 1)}>
        {colHead(`${rows.length} brand berpenjualan`, `GP total ${rpShort(T.gp)} · sisa ${rpShort(T.after)}`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <div style={{ display: "grid", gridTemplateColumns: "190px minmax(0,1fr) 96px 132px", columnGap: 14, alignItems: "center", fontSize: rows.length > 14 ? 13.5 : 14.5 }}>
          {rows.map((b) => {
            const neg = b.after < 0, warn = heavy.includes(b);
            return (
              <React.Fragment key={b.code}>
                <div style={{ height: rowH, display: "flex", alignItems: "center", fontWeight: 700, ...ellipsis }} title={b.name}>{b.name}{warn ? <span style={{ color: WARNC, marginLeft: 6 }}>●</span> : null}</div>
                <div style={{ position: "relative", height: rowH - 9 }}>
                  <div style={{ position: "absolute", left: `${zero}%`, top: -4, bottom: -4, width: 1, background: HAIR }} />
                  {neg ? (
                    <>
                      <div style={{ position: "absolute", left: `${x(b.after)}%`, width: `${zero - x(b.after)}%`, top: 0, bottom: 0, background: BAD, borderRadius: 2 }} />
                      <div style={{ position: "absolute", left: `${zero}%`, width: `${x(b.gp) - zero}%`, top: 0, bottom: 0, background: SELL_C, opacity: 0.75, borderRadius: 2 }} />
                    </>
                  ) : (
                    <>
                      <div style={{ position: "absolute", left: `${zero}%`, width: `${x(b.after) - zero}%`, top: 0, bottom: 0, background: accent, borderRadius: "2px 0 0 2px" }} />
                      <div style={{ position: "absolute", left: `${x(b.after)}%`, width: `${x(b.gp) - x(b.after)}%`, top: 0, bottom: 0, background: SELL_C, opacity: 0.75, borderRadius: "0 2px 2px 0" }} />
                    </>
                  )}
                </div>
                <div style={{ textAlign: "right", fontWeight: 800, color: neg ? BAD : INK, fontVariantNumeric: "tabular-nums" }}>{neg ? "−" : ""}{M(Math.abs(b.after))}</div>
                <div style={{ textAlign: "right", color: MUTE, fontSize: 13.5, fontVariantNumeric: "tabular-nums" }}>{pct(b.margin, 0)} → <b style={{ color: neg ? BAD : INK }}>{pct(b.afterMargin, 0)}</b></div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
      {open && <GpDetail ds={ds} per={per} onClose={() => setOpen(false)} />}
    </V5Frame>
  );
}


/* ---------------------------------------------------------------- slide 3: tren antar tahun */

/* ---------------------------------------------------------------- slide 3: antar tahun (kartu tahun + tabel warna per brand) */

function GpTrendSlide({ all, accent, entity }) {
  const [open, setOpen] = useState(false);
  const yrs = Object.keys(all).map(Number).sort();
  const last = yrs[yrs.length - 1], prev = yrs[yrs.length - 2];
  const perOf = (y) => (all[y].month && all[y].month < 12 ? `Jan–${all[y].monthLabel}` : "setahun");
  const L = all[last].total, P = all[prev].total;
  const val = (y, n) => all[y].brands.find((b) => b.name === n);
  const names = [...new Set(yrs.flatMap((y) => all[y].brands.map((b) => b.name)))];
  const ranked = names.filter((n) => val(last, n)).sort((a, b) => val(last, b).after - val(last, a).after);
  const negs = names.filter((n) => yrs.some((y) => (val(y, n)?.after ?? 0) < 0));
  const show = [...new Set([...ranked.slice(0, 8), ...negs])].slice(0, 9);
  const amax = Math.max(...show.flatMap((n) => yrs.map((y) => val(y, n)?.afterMargin ?? 0)), 1);
  const up = ranked.filter((n) => val(prev, n) && val(last, n).afterMargin > val(prev, n).afterMargin).length;
  const head = `Sisa setelah beban penjualan ${rpShort(L.after)} (${pct(L.afterMargin, 0)}); ${up} dari ${ranked.filter((n) => val(prev, n)).length} brand marginnya membaik dibanding ${prev}.`;
  const cell = (b) => {
    if (!b) return { bg: "transparent", fg: MUTE, t: "—" };
    const m = b.afterMargin;
    if (m < 0) return { bg: BAD, fg: "#fff", t: pct(m, 0) };
    const k = 0.12 + 0.88 * Math.min(m / amax, 1);
    return { bg: `color-mix(in srgb, ${accent} ${Math.round(k * 100)}%, #FBFAF8)`, fg: k > 0.5 ? "#fff" : INK, t: pct(m, 0) };
  };
  return (
    <V5Frame accent={accent} sub={`Accounting · gross profit ${yrs[0]}–${last} · ${yrs.map((y) => `${y}: ${perOf(y)}`).join(" · ")}`} entity={entity} head={head} cols="1fr"
      foot={<div style={{ ...hairRow, padding: "10px 0 0", fontSize: 13.5, color: MUTE, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <span>Kotak = margin sisa (sisa ÷ net sales). Makin tua makin sehat ·</span>
        <span style={{ display: "inline-flex", gap: 2 }}>{[0.15, 0.4, 0.7, 1].map((k) => <i key={k} style={{ width: 22, height: 10, background: `color-mix(in srgb, ${accent} ${k * 100}%, #FBFAF8)`, display: "inline-block" }} />)}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><i style={{ width: 14, height: 10, background: BAD, display: "inline-block" }} />minus</span>
        <span>· {last} s.d. {all[last].monthLabel}</span>
      </div>}>
      <PrintCss />
      <div style={col(0, 1)}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${yrs.length}, 1fr)`, gap: 14, marginBottom: 16 }}>
          {yrs.map((y, i) => {
            const t = all[y].total, isL = y === last, pv = i ? all[yrs[i - 1]].total : null, dd = pv ? t.afterMargin - pv.afterMargin : null;
            return (
              <div key={y} style={{ borderRadius: 10, padding: "12px 16px", background: isL ? accent : "transparent", color: isL ? "#fff" : INK, border: isL ? "none" : `1px solid ${HAIR}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5, fontWeight: 700, opacity: isL ? 0.9 : 0.7 }}>
                  <span>{y} · {perOf(y)}</span>
                  {dd != null && <span style={{ color: isL ? "#fff" : dd < 0 ? BAD : GOOD }}>{dd < 0 ? "▼" : "▲"} {fmtDec(Math.abs(dd), 1)} poin</span>}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 4 }}>
                  <span style={{ fontSize: 40, fontWeight: 300, letterSpacing: -1.5, lineHeight: 1.05 }}>{M(t.after)}</span>
                  <span style={{ fontSize: 18, fontWeight: 800 }}>{pct(t.afterMargin, 0)}</span>
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.75, marginTop: 2 }}>sisa · net sales {rpShort(t.net)} · GP {pct(t.margin, 0)}</div>
              </div>
            );
          })}
        </div>
        {colHead("Margin sisa per brand", `urut dari sisa ${last} terbesar`, <InfoBtn onClick={() => setOpen(true)} color={accent} />)}
        <div style={{ display: "grid", gridTemplateColumns: `170px repeat(${yrs.length}, 1fr) 120px 1.2fr`, columnGap: 6, rowGap: 4, alignItems: "center", fontSize: 13.5 }}>
          <span />{yrs.map((y) => <span key={y} style={{ textAlign: "center", fontSize: 12.5, fontWeight: 700, color: y === last ? INK : MUTE }}>{y}</span>)}
          <span style={{ textAlign: "right", fontSize: 12.5, color: MUTE, fontWeight: 700 }}>sisa {last}</span><span />
          {show.map((n) => {
            const b = val(last, n), pb = val(prev, n), dd = b && pb ? b.afterMargin - pb.afterMargin : null;
            return (
              <React.Fragment key={n}>
                <div style={{ fontWeight: 700, ...ellipsis }}>{n}</div>
                {yrs.map((y) => { const c = cell(val(y, n)); return <div key={y} style={{ background: c.bg, color: c.fg, textAlign: "center", fontWeight: 700, padding: "3px 0", borderRadius: 3, fontVariantNumeric: "tabular-nums" }}>{c.t}</div>; })}
                <div style={{ textAlign: "right", fontWeight: 800, color: b && b.after < 0 ? BAD : INK, fontVariantNumeric: "tabular-nums" }}>{b ? `${b.after < 0 ? "−" : ""}${M(Math.abs(b.after))}` : "—"}</div>
                <div style={{ paddingLeft: 14, fontSize: 12.5, color: dd == null ? MUTE : dd < 0 ? BAD : GOOD, fontWeight: 700 }}>{dd == null ? "baru" : `${dd < 0 ? "▼" : "▲"} ${fmtDec(Math.abs(dd), 1)} poin vs ${prev}`}</div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
      {open && (
        <DetailPopup title="Gross profit per tahun" sub="dari file Analisa Gross Profit per brand tiap tahun" onClose={() => setOpen(false)}>
          <Block title="Sisa per brand (Rp)">
            <Tbl head={["Brand", ...yrs.map(String)]} align={[null, ...yrs.map(() => "right")]}
              rows={ranked.map((n) => [n, ...yrs.map((y) => { const b = val(y, n); return b ? <span key={y} style={{ color: b.after < 0 ? BAD : INK }}>{fmtInt(b.after)}</span> : "-"; })])} />
          </Block>
        </DetailPopup>
      )}
    </V5Frame>
  );
}

export function buildGpBrandSlides(data, cfg = {}) {
  const ds = gpBrandOf(data);
  if (!ds) return [];
  const out = [
    { id: "acct-gp-summary", label: "Accounting · GP ringkasan", node: <GpSummarySlide ds={ds} accent={cfg.accent} entity={cfg.entity || ""} /> },
    { id: "acct-gp-brand", label: "Accounting · GP per brand", node: <GpBrandSlide ds={ds} accent={cfg.accent} entity={cfg.entity || ""} /> },
  ];
  const all = gpBrandAll(data);
  if (Object.keys(all).length >= 2) out.push({ id: "acct-gp-trend", label: "Accounting · GP antar tahun", node: <GpTrendSlide all={all} accent={cfg.accent} entity={cfg.entity || ""} /> });
  return out;
}
