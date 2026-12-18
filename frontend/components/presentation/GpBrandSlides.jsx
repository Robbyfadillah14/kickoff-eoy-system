"use client";
import React, { useState } from "react";
import { INK, MUTE, TRACK, BAD, WARNC, YEARS, ellipsis, V5Frame, col, hairRow } from "./V5Kit.jsx";
import { PrintCss, InfoBtn, DetailPopup } from "./HrSlides.jsx";
import { rpShort, fmtInt, fmtDec } from "../../lib/presentation/gpBrandExcel.js";

/**
 * Slide Accounting dari Excel "Analisa Gross Profit with Cost Center by Brand" (form.gpBrandData).
 * Data dari lembar analisa Accounting (noSelling) berhenti di gross profit; data SAP juga memuat beban penjualan.
 * Menampilkan GP per brand + GP setelah beban penjualan (komisi, allowance, dll) supaya margin tidak menyesatkan.
 */

// Accounting menamai kelompok HAIKOU sebagai INSTRUMEN (data yang sudah tersimpan ikut berganti nama saat ditampilkan)
const rename = (ds) => ({ ...ds, warnings: (ds.warnings || []).map((w) => w.replace(/HAIKOU/g, "INSTRUMEN")), brands: ds.brands.map((b) => (b.code === "HAIKOU" ? { ...b, name: "INSTRUMEN" } : b)) });

/** semua tahun yang punya data GP per brand → { 2024: ds, 2025: ds, ... }. File gabungan dari Accounting (gpHistory) didahulukan; tanpa itu dipakai data laporan tahunnya sendiri */
export function gpBrandAll(data) {
  const out = {};
  for (const yr of [...YEARS].reverse()) {
    const bd = data?.years?.[yr]?.byDept, h = bd?.ACCT?.metrics?.gpHistory || bd?.TAX?.metrics?.gpHistory || {};
    for (const y of YEARS) if (!out[y] && Array.isArray(h[y]?.brands)) out[y] = rename(h[y]);
  }
  for (const yr of YEARS) {
    const bd = data?.years?.[yr]?.byDept, d = bd?.ACCT?.metrics?.gpBrandData || bd?.TAX?.metrics?.gpBrandData;
    if (!out[yr] && d && Array.isArray(d.brands)) out[yr] = rename(d);
  }
  return out;
}
/** pilih tahun untuk slide ringkasan, per brand, dan popup rinciannya; tidak ikut tercetak (PDF = tahun terbaru) */
function YearPick({ years, y, setY, accent }) {
  if (years.length < 2) return null;
  return (
    <span className="hr-noprint" role="group" aria-label="Pilih tahun" style={{ display: "inline-flex", gap: 6, margin: "-7px 0", flex: "none" }}>
      {years.map((v) => <button type="button" key={v} onClick={() => setY(v)} aria-pressed={v === y} style={{ border: `1.5px solid ${accent}`, background: v === y ? accent : "transparent", color: v === y ? "#fff" : accent, borderRadius: 99, padding: "5px 18px", font: "inherit", fontSize: 17, lineHeight: 1.2, fontWeight: 800, cursor: "pointer" }}>{v}</button>)}
    </span>
  );
}
const subRow = { display: "inline-flex", alignItems: "center", gap: 18 };
const yearsOf = (all) => Object.keys(all).map(Number).sort();

const srcOf = (ds) => (ds.noSelling ? "Accounting" : "SAP");
const pct = (v, d = 1) => (v == null ? "—" : `${fmtDec(v, d)}%`);

const M = (v) => rpShort(v).replace("Rp ", ""); // "34,19 M"
const SELL_C = "#ffffff"; // beban penjualan = putih bergaris tepi warna aksen

/** Popup rincian yang sama untuk kedua slide */

/** Popup: daftar brand (kiri) + cerita satu brand (kanan). Klik brand untuk ganti. */
function GpDetail({ ds, per, accent, onClose, pick }) {
  const T = ds.total;
  const only = !!ds.noSelling, val = (x) => (only ? x.gp : x.after); // only = tanpa beban penjualan
  const list = [...ds.brands].sort((a, b) => val(b) - val(a));
  const [code, setCode] = useState(() => [...ds.brands].sort((a, b) => b.gp - a.gp)[0]?.code);
  const [how, setHow] = useState(false);
  const b = list.find((x) => x.code === code) || list[0];
  const maxGp = Math.max(...list.map((x) => x.gp), 1);
  const steps = [
    ["Penjualan bersih", b.net, INK, b.net], ["HPP", -b.hpp, "#94a3b8", b.hpp], ["Gross profit", b.gp, b.gp < 0 ? BAD : accent, Math.abs(b.gp)],
    ...(only ? [] : [["Beban penjualan", -b.selling, SELL_C, b.selling], ["Sisa", b.after, b.after < 0 ? BAD : accent, Math.abs(b.after)]]),
  ];
  const stepMax = Math.max(b.net, b.hpp, b.selling || 0, 1);
  const rowH = Math.min(38, Math.floor(512 / list.length));
  return (
    <DetailPopup title="Rincian per brand" sub={<span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px", marginTop: 4 }}>{`${per} · ${list.length} brand · total ${only ? "gross profit" : "sisa"} ${rpShort(only ? T.gp : T.after)} · klik brand untuk rinciannya`}{pick}</span>} onClose={onClose}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.12fr)", gap: 22, marginTop: 16 }}>
        <div>
          {list.map((x) => {
            const on = x.code === b.code;
            return (
              <button type="button" key={x.code} onClick={() => { setCode(x.code); setHow(false); }} aria-pressed={on}
                style={{ width: "100%", height: rowH, display: "grid", gridTemplateColumns: "150px minmax(0,1fr) 84px", gap: 12, alignItems: "center", padding: "0 10px", border: 0, borderRadius: 9, background: on ? `color-mix(in srgb, ${accent} 16%, transparent)` : "transparent", color: INK, font: "inherit", cursor: "pointer", textAlign: "left" }}>
                <span style={{ fontSize: 14.5, fontWeight: on ? 800 : 600, ...ellipsis }}>{x.name}</span>
                <span style={{ display: "flex", height: 10, width: `${Math.max(1, (x.gp / maxGp) * 100)}%`, borderRadius: 99, overflow: "hidden" }}>
                  <i style={{ width: `${Math.max(0, Math.min(1, only ? 1 : x.gp > 0 ? x.after / x.gp : 0)) * 100}%`, background: accent }} />{!only && <i style={{ flex: 1, background: x.after < 0 ? BAD : SELL_C, boxShadow: x.after < 0 ? "none" : `inset 0 0 0 1.5px ${accent}`, borderRadius: "0 99px 99px 0" }} />}
                </span>
                <span style={{ fontSize: 15, fontWeight: 800, textAlign: "right", whiteSpace: "nowrap", color: val(x) < 0 ? BAD : INK }}>{val(x) < 0 ? "−" : ""}{M(Math.abs(val(x)))}</span>
              </button>
            );
          })}
        </div>
        <div style={{ background: `color-mix(in srgb, ${accent} 7%, transparent)`, borderRadius: 18, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14, boxSizing: "border-box" }}>
          {how ? (
            <div style={{ fontSize: 16, lineHeight: 1.5, flex: 1 }}>
              <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Cara hitung</div>
              <p>Gross profit = penjualan − retur − HPP.{only ? "" : " Sisa = gross profit − beban penjualan."}</p>
              <p style={{ marginTop: 10 }}>{only ? `Sumber: lembar “${ds.sheet}” dari Accounting.` : `Sumber: lembar SAP “${ds.sheet}”. HPP termasuk pembelian distributor, tanpa akun tampungan mutasi persediaan (501010199).`}</p>
              {(ds.warnings || []).map((w, i) => <p key={i} style={{ marginTop: 10, color: WARNC }}>{w}</p>)}
            </div>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 28, fontWeight: 850, letterSpacing: -0.5, lineHeight: 1.1, ...ellipsis }}>{b.name}</div>
                  <div style={{ fontSize: 15, color: MUTE, marginTop: 4 }}>Margin {pct(b.margin, 0)}{only ? "" : `, setelah beban ${pct(b.afterMargin, 0)}`}</div>
                </div>
                <div style={{ textAlign: "right", flex: "none" }}>
                  <div style={{ fontSize: 15, color: MUTE }}>{only ? "Gross profit" : "Sisa"}</div>
                  <div style={{ fontSize: 38, fontWeight: 850, letterSpacing: -1, lineHeight: 1.05, whiteSpace: "nowrap", color: val(b) < 0 ? BAD : accent }}>{val(b) < 0 ? "−" : ""}{rpShort(Math.abs(val(b)))}</div>
                </div>
              </div>
              <div style={{ display: "grid", gap: 20, marginTop: 10 }}>
                {steps.map(([l, v, c, w]) => (
                  <div key={l}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 17, lineHeight: 1.3 }}>
                      <span style={{ fontWeight: 600 }}>{l}</span><span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>{v < 0 ? "−" : ""}Rp {fmtInt(Math.abs(v))}</span>
                    </div>
                    <div style={{ height: 14, borderRadius: 99, background: TRACK, marginTop: 5 }}><div style={{ width: `${(w / stepMax) * 100}%`, height: "100%", borderRadius: 99, background: c, boxShadow: c === SELL_C ? `inset 0 0 0 2px ${accent}` : "none", transition: "width .35s" }} /></div>
                  </div>
                ))}
              </div>
            </>
          )}
          <button type="button" onClick={() => setHow((x) => !x)} style={{ marginTop: "auto", alignSelf: "flex-start", border: 0, background: "none", padding: 0, font: "inherit", fontSize: 14.5, fontWeight: 700, color: accent, cursor: "pointer" }}>{how ? `← Kembali ke ${b.name}` : "Cara hitung & catatan"}</button>
        </div>
      </div>
    </DetailPopup>
  );
}

/* ---------------------------------------------------------------- slide 1: ringkasan (aliran penjualan + sorotan) */

const HPP_C = "#94a3b8";
/** animasi masuk sekali saat slide dibuka; saat dicetak / reduced motion langsung tampil utuh */
const GpCss = () => <style>{`
@keyframes gpWipe { from { clip-path: inset(0 100% 0 0) } to { clip-path: inset(0 0 0 0) } }
@keyframes gpRise { from { transform: scaleY(0) } to { transform: scaleY(1) } }
.gp-wipe { animation: gpWipe 1.1s cubic-bezier(.3,.7,.2,1) both }
.gp-rise { transform-origin: bottom; animation: gpRise .9s cubic-bezier(.3,.7,.2,1) both }
@media print { .gp-wipe, .gp-rise { animation: none } }
@media (prefers-reduced-motion: reduce) { .gp-wipe, .gp-rise { animation: none } }`}</style>;

/** aliran: net sales -> HPP + gross profit -> beban penjualan + sisa; tebal aliran = nilai rupiah */
function Flow({ T, accent }) {
  const W = 1248, H = 345, S = 235, h = (v) => (Math.max(0, v) / T.net) * S;
  const hG = h(T.gp), hH = h(T.hpp), hS = h(T.after), hB = h(T.selling);
  const x0 = 218, x1 = 600, x2 = 930, n = 22, y0 = 52, yG = 18, yH = H - hH - 6, yS = 18, yB = yS + hS + 66;
  const band = (xa, ya, xb, yb, t) => { const m = (xa + xb) / 2; return `M${xa},${ya} C${m},${ya} ${m},${yb} ${xb},${yb} L${xb},${yb + t} C${m},${yb + t} ${m},${ya + t} ${xa},${ya + t} Z`; };
  const label = (x, y, k, v, c, big = 34, anchor = "start") => (
    <g textAnchor={anchor}>
      <text x={x} y={y} fontSize="18" style={{ fill: MUTE }}>{k}</text>
      <text x={x} y={y + big} fontSize={big} fontWeight="800" letterSpacing="-0.8" style={{ fill: c }}>{v}</text>
    </g>
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "100%", display: "block", overflow: "visible" }} role="img" aria-label="Aliran net sales ke HPP, beban penjualan, dan sisa">
      <g className="gp-wipe">
        <path d={band(x0 + n, y0, x1, yG, hG)} style={{ fill: accent }} opacity="0.28" />
        <path d={band(x0 + n, y0 + hG, x1, yH, hH)} fill={HPP_C} opacity="0.34" />
        <path d={band(x1 + n, yG, x2, yS, hS)} style={{ fill: accent }} opacity="0.5" />
        <path d={band(x1 + n, yG + hS, x2, yB, hB)} fill={SELL_C} style={{ stroke: accent }} strokeWidth="1.5" strokeOpacity="0.6" />
        <rect x={x0} y={y0} width={n} height={S} rx="5" style={{ fill: INK }} />
        <rect x={x1} y={yG} width={n} height={hG} rx="5" style={{ fill: accent }} opacity="0.75" />
        <rect x={x1} y={yH} width={n} height={hH} rx="5" fill={HPP_C} />
        <rect x={x2} y={yS} width={n} height={hS} rx="5" style={{ fill: accent }} />
        <rect x={x2 + 1} y={yB} width={n - 2} height={hB} rx="5" fill={SELL_C} style={{ stroke: accent }} strokeWidth="2" />
      </g>
      {label(0, y0 + S / 2 - 14, "Net sales", rpShort(T.net), INK, 40)}
      {label(x1 - 18, yG + hG / 2 - 10, `Gross profit · ${pct(T.margin)}`, rpShort(T.gp), INK, 34, "end")}
      {label(x1 + n + 20, yH + hH / 2 - 12, `HPP · ${pct((T.hpp / T.net) * 100)}`, rpShort(T.hpp), INK)}
      {label(x2 + n + 20, yS + hS / 2 - 22, `Sisa · ${pct(T.afterMargin)}`, rpShort(T.after), accent, 48)}
      {label(x2 + n + 20, yB + hB / 2 - 12, `Beban penjualan · ${pct((T.selling / T.net) * 100)}`, rpShort(T.selling), INK)}
    </svg>
  );
}

/** aliran tanpa beban penjualan: net sales -> gross profit + HPP */
function FlowGp({ T, accent }) {
  const W = 1248, H = 345, S = 250, hG = (Math.max(0, T.gp) / T.net) * S, hH = S - hG, x0 = 282, x1 = 770, n = 26, y0 = 48, yG = 14, yH = H - hH - 6;
  const band = (ya, yb, t) => { const a = x0 + n, m = (a + x1) / 2; return `M${a},${ya} C${m},${ya} ${m},${yb} ${x1},${yb} L${x1},${yb + t} C${m},${yb + t} ${m},${ya + t} ${a},${ya + t} Z`; };
  const label = (x, y, k, v, c, big) => <g><text x={x} y={y} fontSize="20" style={{ fill: MUTE }}>{k}</text><text x={x} y={y + big} fontSize={big} fontWeight="800" letterSpacing="-1" style={{ fill: c }}>{v}</text></g>;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "100%", display: "block", overflow: "visible" }} role="img" aria-label="Aliran net sales ke gross profit dan HPP">
      <g className="gp-wipe">
        <path d={band(y0, yG, hG)} style={{ fill: accent }} opacity="0.42" /><path d={band(y0 + hG, yH, hH)} fill={HPP_C} opacity="0.34" />
        <rect x={x0} y={y0} width={n} height={S} rx="5" style={{ fill: INK }} /><rect x={x1} y={yG} width={n} height={hG} rx="5" style={{ fill: accent }} /><rect x={x1} y={yH} width={n} height={hH} rx="5" fill={HPP_C} />
      </g>
      {label(0, y0 + S / 2 - 16, "Net sales", rpShort(T.net), INK, 40)}
      {label(x1 + n + 26, yG + hG / 2 - 26, `Gross profit · ${pct(T.margin)}`, rpShort(T.gp), accent, 64)}
      {label(x1 + n + 26, yH + hH / 2 - 16, `HPP · ${pct((T.hpp / T.net) * 100)}`, rpShort(T.hpp), INK, 43)}
    </svg>
  );
}

function GpSummarySlide({ all, accent, entity }) {
  const years = yearsOf(all), [y, setY] = useState(years[years.length - 1]), ds = all[y] || all[years[years.length - 1]];
  const [open, setOpen] = useState(false), pick = <YearPick years={years} y={y} setY={setY} accent={accent} />;
  const T = ds.total, only = !!ds.noSelling, per = `${ds.monthLabel ? `Jan–${ds.monthLabel} ` : ""}${ds.year || ""}`.trim();
  const rows = ds.brands.filter((b) => b.net > 0);
  const byAfter = [...rows].sort((a, b) => b.after - a.after), byGp = [...rows].sort((a, b) => b.gp - a.gp);
  const bestMargin = [...rows].filter((b) => b.net >= T.net * 0.02).sort((a, b) => (only ? b.margin - a.margin : b.afterMargin - a.afterMargin))[0], byNet = [...rows].sort((a, b) => b.net - a.net);
  const head = only ? `Dari setiap Rp 100 penjualan, Rp ${fmtInt(Math.round(T.margin))} menjadi gross profit.` : `Dari setiap Rp 100 penjualan, tersisa Rp ${fmtInt(Math.round(T.afterMargin))} setelah HPP dan beban penjualan.`;
  const fact = (label, value, body) => (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 16, color: MUTE }}>{label}</div>
      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.6, lineHeight: 1.2, ...ellipsis }}>{value}</div>
      <div style={{ fontSize: 16, color: MUTE, lineHeight: 1.4 }}>{body}</div>
    </div>
  );
  return (
    <V5Frame accent={accent} sub={<span style={subRow}>{`Accounting · gross profit · ${per} · sumber: ${srcOf(ds)}`}{pick}</span>} entity={entity} head={head} cols="1fr"
      foot={<div style={{ ...hairRow, padding: "18px 0 0", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 32 }}>
        {fact("Gross profit terbesar", byGp[0].name, only ? `${rpShort(byGp[0].gp)}, ${pct((byGp[0].gp / T.gp) * 100, 0)} dari total` : `${rpShort(byGp[0].gp)} sebelum beban penjualan`)}
        {only ? fact("Penjualan terbesar", byNet[0].name, `${rpShort(byNet[0].net)}, margin ${pct(byNet[0].margin, 0)}`) : fact("Sisa terbesar", byAfter[0].name, `${rpShort(byAfter[0].after)} setelah beban penjualan`)}
        {fact(only ? "Margin tertinggi" : "Margin sisa tertinggi", bestMargin.name, `${pct(only ? bestMargin.margin : bestMargin.afterMargin, 0)} dari net sales ${rpShort(bestMargin.net)}`)}
      </div>}>
      <PrintCss />
      <GpCss />
      <div style={{ ...col(0, 1), padding: "14px 0 10px", position: "relative" }}>
        <div style={{ position: "absolute", right: 0, bottom: 10, zIndex: 2 }}><InfoBtn onClick={() => setOpen(true)} color={accent} /></div>
        {only ? <FlowGp T={T} accent={accent} /> : <Flow T={T} accent={accent} />}
      </div>
      {open && <GpDetail ds={ds} per={per} accent={accent} pick={pick} onClose={() => setOpen(false)} />}
    </V5Frame>
  );
}

/* ---------------------------------------------------------------- slide 2: per brand */

const TOP_N = 8, MAP_W = 1248, MAP_H = 372;
/** treemap "squarified": luas kotak sebanding dengan v. items terurut besar -> kecil; hasil { x, y, w, h } dalam px */
export function squarify(items, W, H) {
  const tot = items.reduce((a, b) => a + b.v, 0), out = [];
  let list = items.map((b) => ({ ...b, a: (b.v / tot) * W * H })), x = 0, y = 0, w = W, h = H;
  const worst = (row, side) => { const s = row.reduce((a, b) => a + b.a, 0); return Math.max(...row.map((b) => Math.max((side * side * b.a) / (s * s), (s * s) / (side * side * b.a)))); };
  while (list.length) {
    const side = Math.min(w, h), row = [list[0]];
    let k = 1;
    while (k < list.length && worst([...row, list[k]], side) <= worst(row, side)) row.push(list[k++]);
    const t = row.reduce((a, b) => a + b.a, 0) / side;
    let o = 0;
    for (const b of row) { const l = b.a / t; out.push(w >= h ? { ...b, x, y: y + o, w: t, h: l } : { ...b, x: x + o, y, w: l, h: t }); o += l; }
    if (w >= h) { x += t; w -= t; } else { y += t; h -= t; }
    list = list.slice(k);
  }
  return out;
}

function GpBrandSlide({ all: data, accent, entity }) {
  const years = yearsOf(data), [y, setY] = useState(years[years.length - 1]), ds = data[y] || data[years[years.length - 1]];
  const [open, setOpen] = useState(false), pick = <YearPick years={years} y={y} setY={setY} accent={accent} />;
  const T = ds.total, only = !!ds.noSelling, per = `${ds.monthLabel ? `Jan–${ds.monthLabel} ` : ""}${ds.year || ""}`.trim();
  const all = [...ds.brands.filter((b) => b.net > 0 && b.gp > 0)].sort((a, b) => b.gp - a.gp);
  const rest = all.length > TOP_N + 1 ? all.slice(TOP_N) : [], top = rest.length ? all.slice(0, TOP_N) : all;
  const sum = (k) => rest.reduce((a, b) => a + b[k], 0);
  const tiles = squarify([...top, ...(rest.length ? [{ code: "_rest", name: `${rest.length} brand lain`, gp: sum("gp"), after: sum("after"), selling: sum("selling"), net: sum("net"), rest: true }] : [])].map((b) => ({ ...b, v: b.gp })).sort((a, b) => b.v - a.v), MAP_W, MAP_H);
  const big = all[0], top3 = [...all].sort((a, b) => b.after - a.after).slice(0, 3), minus = ds.brands.filter((b) => b.net > 0 && (only ? b.gp < 0 : b.after < 0)), top3gp = all.slice(0, 3);
  const head = only
    ? `${top3gp.slice(0, -1).map((b) => b.name).join(", ")}, dan ${top3gp[top3gp.length - 1].name} menyumbang ${pct((top3gp.reduce((a, b) => a + b.gp, 0) / T.gp) * 100, 0)} gross profit.`
    : big.selling > big.gp * 0.5
    ? `${big.name} penyumbang gross profit terbesar, tetapi ${pct((big.selling / big.gp) * 100, 0)}-nya habis untuk beban penjualan.`
    : `${top3.map((b) => b.name).join(", ")} menyumbang ${pct((top3.reduce((a, b) => a + b.after, 0) / T.after) * 100, 0)} dari sisa setelah beban penjualan.`;
  const key = (c, t) => <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><i style={{ width: 18, height: 13, background: c, boxSizing: "border-box", border: `2px solid ${accent}`, display: "inline-block", borderRadius: 3 }} />{t}</span>;
  return (
    <V5Frame accent={accent} sub={<span style={subRow}>{`Accounting · per brand · ${per} · sumber: ${srcOf(ds)}`}{pick}</span>} entity={entity} head={head} cols="1fr"
      foot={<div style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 16.5, color: MUTE, paddingTop: 12 }}>
        {!only && <>{key(accent, "Sisa")}{key(SELL_C, "Beban penjualan")}</>}<span>Luas kotak = gross profit{only ? ", persen = margin" : ""}</span><InfoBtn onClick={() => setOpen(true)} color={accent} />
        {minus.length > 0 && <span style={{ marginLeft: "auto", color: BAD, fontWeight: 700 }}>{minus.map((b) => `${b.name} minus ${rpShort(Math.abs(only ? b.gp : b.after))}`).join(", ")}{only ? "" : ": beban lebih besar dari gross profit"}</span>}
      </div>}>
      <PrintCss /><GpCss />
      <div style={{ ...col(0, 1), padding: "16px 0 0", position: "relative" }}>
        <div style={{ position: "relative", width: "100%", height: "100%" }}>
          {tiles.map((b, i) => {
            const share = only ? 1 : Math.max(0, Math.min(1, b.after / b.gp)), inH = b.h - 5, fillH = inH * share, onFill = fillH >= 58;
            const fs = Math.min(26, Math.max(18, b.w / 7));
            return (
              <div key={b.code} style={{ position: "absolute", left: `${(b.x / MAP_W) * 100}%`, top: `${(b.y / MAP_H) * 100}%`, width: `calc(${(b.w / MAP_W) * 100}% - 5px)`, height: `calc(${(b.h / MAP_H) * 100}% - 5px)`, background: SELL_C, border: `2px solid ${accent}`, boxSizing: "border-box", borderRadius: 10, overflow: "hidden", opacity: b.rest ? 0.78 : 1 }}>
                <div className="gp-rise" style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: `calc(${share * 100}% + 1px)`, background: accent, animationDelay: `${i * 0.06}s` }} />
                {!only && b.selling > b.gp * 0.5 && b.w > 220 && b.h > 200 && (
                  <div style={{ position: "absolute", left: 18, top: 14, color: "#1a1a1a" }}>
                    <div style={{ fontSize: 18, fontWeight: 600 }}>Beban penjualan</div>
                    <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.2, lineHeight: 1.1 }}>{rpShort(b.selling)}</div>
                    <div style={{ fontSize: 18, fontWeight: 600, marginTop: 4 }}>dari gross profit {rpShort(b.gp)}</div>
                  </div>
                )}
                <div style={{ position: "absolute", left: 14, right: 8, bottom: 9, color: onFill ? "#fff" : "#1a1a1a", lineHeight: 1.15 }}>
                  <div style={{ fontSize: Math.max(14.5, fs * 0.72), fontWeight: 650, overflowWrap: "anywhere" }}>{b.name}</div>
                  <div style={{ fontSize: fs, fontWeight: 800, letterSpacing: -0.4, whiteSpace: "nowrap" }}>{rpShort(only ? b.gp : b.after)}{only && b.net && b.w > 190 ? <span style={{ fontSize: Math.max(15, fs * 0.62), fontWeight: 600, marginLeft: 8 }}>{pct((b.gp / b.net) * 100, 0)}</span> : null}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {open && <GpDetail ds={ds} per={per} accent={accent} pick={pick} onClose={() => setOpen(false)} />}
    </V5Frame>
  );
}


/* ---------------------------------------------------------------- slide 3: gross profit antar tahun */

/** HENKEL EQUIPMENT digabung ke HENKEL karena lembar analisa tidak memisahkannya */
const trendBrands = (ds) => {
  const out = new Map();
  for (const b of ds.brands) { const n = b.code === "HEN-EQP" ? "HENKEL" : b.name, o = out.get(n) || { name: n, net: 0, gp: 0 }; o.net += b.net; o.gp += b.gp; out.set(n, o); }
  return out;
};

function GpTrendSlide({ all, accent, entity }) {
  const [open, setOpen] = useState(false);
  const yrs = Object.keys(all).map(Number).sort(), y0 = yrs[0], y1 = yrs[yrs.length - 1];
  const perOf = (y) => (all[y].month && all[y].month < 12 ? `Jan–${all[y].monthLabel} ${y}` : String(y));
  const A = all[y0].total, Z = all[y1].total, maxNet = Math.max(...yrs.map((y) => all[y].total.net), 1);
  const by = Object.fromEntries(yrs.map((y) => [y, trendBrands(all[y])]));
  const names = [...new Set(yrs.flatMap((y) => [...by[y].keys()]))], gpOf = (y, n) => by[y].get(n)?.gp ?? null;
  const diff = names.map((n) => ({ n, d: (gpOf(y1, n) ?? 0) - (gpOf(y0, n) ?? 0), baru: gpOf(y0, n) == null })).sort((a, b) => b.d - a.d);
  const up = diff.filter((x) => x.d > 0).slice(0, 4), down = diff.filter((x) => x.d < 0).slice(-4), dmax = Math.max(...[...up, ...down].map((x) => Math.abs(x.d)), 1);
  const gpCh = (Z.gp / A.gp - 1) * 100, netCh = Z.net - A.net, mUp = Z.margin > A.margin;
  const head = Math.abs(gpCh) < 5 && netCh < 0 && mUp
    ? `Penjualan turun, tetapi gross profit bertahan di sekitar Rp ${fmtInt(Math.round(Z.gp / 1e9))} M karena margin naik ke ${pct(Z.margin, 0)}.`
    : `Gross profit ${gpCh >= 0 ? "naik" : "turun"} ${pct(Math.abs(gpCh), 0)} sejak ${y0}; margin dari ${pct(A.margin, 0)} menjadi ${pct(Z.margin, 0)}.`;
  const H = 282, src = yrs.filter((y) => all[y].noSelling), noDist = yrs.filter((y) => (all[y].warnings || []).some((w) => /HPP distributor/i.test(w)));
  const gmax = Math.max(...names.flatMap((n) => yrs.map((y) => gpOf(y, n) ?? 0)), 1);
  const order = [...names].sort((a, b) => (gpOf(y1, b) ?? 0) - (gpOf(y1, a) ?? 0));
  return (
    <V5Frame accent={accent} sub={`Accounting · gross profit ${y0}–${y1}`} entity={entity} head={head} cols="1fr 1.05fr"
      foot={<div style={{ ...hairRow, padding: "12px 0 0", fontSize: 15, color: MUTE }}>
        {src.length ? `${src.length === yrs.length ? "Sumber:" : `${src.join(" dan ")} dari`} lembar analisa Accounting${noDist.length ? " (HPP distributor tidak diisi)" : ""}${src.length === yrs.length ? "." : `, ${yrs.filter((y) => !src.includes(y)).join(", ")} dari SAP.`}` : "Sumber: SAP."}
      </div>}>
      <PrintCss /><GpCss />
      <div style={{ ...col(0, 2), display: "flex", flexDirection: "column" }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${yrs.length}, 1fr)`, gap: 22, alignItems: "end", flex: 1, paddingTop: 8 }}>
          {yrs.map((y, i) => {
            const t = all[y].total, h = (t.net / maxNet) * H, g = h * (t.gp / t.net);
            return (
              <div key={y}>
                <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 6, whiteSpace: "nowrap" }}>{rpShort(t.net)}</div>
                <div className="gp-rise" style={{ height: h, background: "color-mix(in srgb, #94a3b8 34%, transparent)", borderRadius: 12, overflow: "hidden", display: "flex", alignItems: "flex-end", animationDelay: `${i * 0.12}s` }}>
                  <div style={{ width: "100%", height: g, background: accent, color: "#fff", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", lineHeight: 1.15 }}>
                    <span style={{ fontSize: 24, fontWeight: 850, whiteSpace: "nowrap" }}>{rpShort(t.gp)}</span><span style={{ fontSize: 17, fontWeight: 600 }}>margin {pct(t.margin, 0)}</span>
                  </div>
                </div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 8, whiteSpace: "nowrap" }}>{perOf(y)}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 22, fontSize: 16, color: MUTE, marginTop: 10 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><i style={{ width: 18, height: 13, borderRadius: 3, background: accent }} />Gross profit</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><i style={{ width: 18, height: 13, borderRadius: 3, background: "color-mix(in srgb, #94a3b8 45%, transparent)" }} />HPP</span>
          <span>Tinggi kotak = net sales</span>
        </div>
      </div>
      <div style={col(1, 2)}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ fontSize: 21, fontWeight: 800 }}>Perubahan gross profit, {y0} ke {y1}</div><InfoBtn onClick={() => setOpen(true)} color={accent} />
        </div>
        {[...up, ...down].map((x, i) => (
          <div key={x.n} style={{ display: "grid", gridTemplateColumns: "150px 1fr", alignItems: "center", height: 44, marginTop: i === up.length ? 8 : 0 }}>
            <span style={{ fontSize: 17, fontWeight: 650, ...ellipsis }}>{x.n}</span>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <i className="gp-wipe" style={{ height: 24, width: `${(Math.abs(x.d) / dmax) * 56}%`, background: x.d < 0 ? BAD : accent, borderRadius: 6, flex: "none" }} />
              <b style={{ fontSize: 19, whiteSpace: "nowrap", color: x.d < 0 ? BAD : INK }}>{x.d < 0 ? "−" : "+"}{M(Math.abs(x.d))}{x.baru ? <span style={{ fontSize: 15, fontWeight: 500, color: MUTE }}> baru</span> : null}</b>
            </span>
          </div>
        ))}
      </div>
      {open && (
        <DetailPopup title="Gross profit per brand" sub={yrs.map(perOf).join(" · ")} onClose={() => setOpen(false)}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px 34px", marginTop: 10 }}>
            {order.map((n) => (
              <div key={n} style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15.5, fontWeight: 800, marginBottom: 2, ...ellipsis }}>{n}</div>
                {yrs.map((y) => { const v = gpOf(y, n); return (
                  <div key={y} style={{ display: "grid", gridTemplateColumns: "40px 1fr 74px", gap: 8, alignItems: "center", fontSize: 14, lineHeight: "18px", color: y === y1 ? INK : MUTE, fontWeight: y === y1 ? 700 : 500 }}>
                    <span>{y}</span><span style={{ height: 8, borderRadius: 99, background: TRACK }}><i style={{ display: "block", height: "100%", width: `${Math.max(0, ((v || 0) / gmax) * 100)}%`, borderRadius: 99, background: y === y1 ? accent : `color-mix(in srgb, ${accent} 45%, transparent)` }} /></span><span style={{ textAlign: "right", whiteSpace: "nowrap" }}>{v == null ? "—" : M(v)}</span>
                  </div>); })}
              </div>
            ))}
          </div>
        </DetailPopup>
      )}
    </V5Frame>
  );
}

export function buildGpBrandSlides(data, cfg = {}) {
  const all = gpBrandAll(data);
  if (!Object.keys(all).length) return [];
  const out = [
    { id: "acct-gp-summary", label: "Accounting · GP ringkasan", node: <GpSummarySlide all={all} accent={cfg.accent} entity={cfg.entity || ""} /> },
    { id: "acct-gp-brand", label: "Accounting · GP per brand", node: <GpBrandSlide all={all} accent={cfg.accent} entity={cfg.entity || ""} /> },
  ];
  if (Object.keys(all).length >= 2) out.push({ id: "acct-gp-trend", label: "Accounting · GP antar tahun", node: <GpTrendSlide all={all} accent={cfg.accent} entity={cfg.entity || ""} /> });
  return out;
}
