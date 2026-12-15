"use client";
import React from "react";
import { formatRupiah } from "../../lib/presentation/index.js";
import { INK, MUTE, HAIR, TRACK, GOOD, BAD, WARNC, YEARS, ellipsis, clamp, idNum, V5Frame, col, colHead, Big, hairRow } from "./V5Kit.jsx";

/**
 * Slide ringkasan gaya editorial untuk deck Financial & Operational:
 *  - DashboardV5   : skor per tahun, indikator yang perlu perhatian, bad debt / kelengkapan laporan
 *  - PanelsV5      : capaian per departemen (klaster) atau per indikator (satu divisi)
 *  - MoneyV5       : angka keuangan (Rp)
 * Semua angka berasal dari data yang sama dengan slide lama; departemen/indikator tanpa angka target tidak digambar sebagai batang 0%.
 */

const pc = (v) => (v == null ? "–" : `${idNum(String(Math.round(v * 10) / 10))}%`);
const dPt = (d) => `${d > 0 ? "naik" : "turun"} ${idNum(Math.abs(d).toFixed(1))} poin`;
const money = (v) => formatRupiah(v);

/* ------------------------------------------------------------------ dashboard */

export function DashboardV5({ title, plantName, latest, scores, cur, delta, rows, attention, badDebt, completeness, solo, filledNote, accent }) {
  const yr3 = YEARS.map((y) => scores.find((s) => s.year === y)).filter((s) => s && s.total > 0);
  const judged = rows.filter((r) => r.cell.met != null);
  const head = `${cur.ok} dari ${cur.total} indikator bertarget tercapai di ${latest}${delta == null ? "" : Math.abs(delta) < 0.05 ? `, sama seperti ${latest - 1}` : `, ${dPt(delta)} dibanding ${latest - 1}`}.`;
  const third = badDebt ? "bad" : !solo && completeness[latest] ? "comp" : null;
  const n = 2 + (third ? 1 : 0);
  const attShown = attention.slice(0, 5);
  const badTotal = badDebt ? badDebt.list.reduce((a, b) => a + (Number(String(b.amount ?? "").replace(/[^0-9.-]/g, "")) || 0), 0) : 0;
  const badTop = badDebt ? [...badDebt.list].sort((a, b) => (Number(String(b.amount ?? "").replace(/[^0-9.-]/g, "")) || 0) - (Number(String(a.amount ?? "").replace(/[^0-9.-]/g, "")) || 0)).slice(0, 4) : [];
  return (
    <V5Frame accent={accent} sub={title} entity={plantName} head={head} cols={`repeat(${n}, 1fr)`}
      foot={filledNote ? <div style={{ flex: "none", ...hairRow, marginTop: 10, paddingTop: 8, fontSize: 14, color: MUTE }}>{filledNote}</div> : null}>
      <div style={col(0, n)}>
        {colHead("Skor indikator bertarget", `${latest} · ${cur.ok} dari ${cur.total} indikator`)}
        <Big size={96} color={accent}>{pc(cur.pct)}</Big>
        <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 20px" }}>{delta == null ? "" : Math.abs(delta) < 0.05 ? `sama seperti ${latest - 1}` : `${delta > 0 ? "+" : "−"}${idNum(Math.abs(delta).toFixed(1))} poin vs ${latest - 1}`}</div>
        <div style={{ display: "grid", gridTemplateColumns: "46px minmax(0,1fr) 52px", gap: "11px 12px", alignItems: "center", fontSize: 16 }}>
          {yr3.map((s, i) => {
            const last = i === yr3.length - 1;
            return (
              <React.Fragment key={s.year}>
                <span style={{ color: last ? INK : MUTE, fontWeight: last ? 800 : 500 }}>{s.year}</span>
                <div style={{ height: last ? 22 : 16, background: TRACK, borderRadius: 2 }}><div style={{ width: `${Math.min(100, s.pct)}%`, height: "100%", background: accent, opacity: last ? 1 : 0.45, borderRadius: 2, minWidth: 3 }} /></div>
                <b style={{ textAlign: "right", fontWeight: last ? 800 : 600 }}>{pc(s.pct)}</b>
              </React.Fragment>);
          })}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "46px 1fr 1fr", gap: "0 12px", marginTop: 18, fontSize: 14 }}>
          <span /><span style={{ color: MUTE, paddingBottom: 4 }}>tercapai</span><span style={{ color: MUTE, paddingBottom: 4 }}>belum</span>
          {yr3.map((s) => (
            <React.Fragment key={s.year}>
              <span style={{ ...hairRow, padding: "5px 0", color: MUTE }}>{s.year}</span>
              <b style={{ ...hairRow, padding: "5px 0", color: GOOD }}>{s.ok}</b>
              <b style={{ ...hairRow, padding: "5px 0", color: s.bad ? BAD : MUTE }}>{s.bad}</b>
            </React.Fragment>))}
        </div>
      </div>

      <div style={col(1, n)}>
        {colHead("Perlu perhatian", `${latest} · ${judged.length} indikator dinilai`)}
        <Big size={96} color={attention.length ? BAD : GOOD}>{attention.length ? attention.length : "Semua"}</Big>
        <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 18px" }}>{attention.length ? "indikator di bawah target" : "indikator bertarget tercapai"}</div>
        <div style={{ display: "grid" }}>
          {attShown.map((a, k) => (
            <div key={k} style={{ ...hairRow, padding: "9px 0", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, alignItems: "baseline", fontSize: 16 }}>
              <span style={{ lineHeight: 1.25, ...clamp(3) }} title={a.label}>{solo ? "" : `${a.dept} · `}{a.label}</span>
              <b style={{ color: BAD, whiteSpace: "nowrap", fontSize: 15 }}>{String(a.shown).length > 14 ? "belum" : idNum(a.shown)}</b>
            </div>))}
          {attention.length > attShown.length ? <div style={{ ...hairRow, padding: "9px 0", fontSize: 14, color: MUTE }}>+{attention.length - attShown.length} indikator lain di slide departemen</div> : null}
        </div>
      </div>

      {third === "bad" ? (
        <div style={{ ...col(2, n), paddingRight: 0 }}>
          {colHead("Bad debt", `${badDebt.year} · ${badDebt.list.length} customer`)}
          <Big size={badTotal >= 1e9 ? 56 : 64} color={WARNC}>{money(badTotal)}</Big>
          <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 18px" }}>total piutang bermasalah</div>
          <div style={{ display: "grid" }}>
            {badTop.map((b, k) => (
              <div key={k} style={{ ...hairRow, padding: "9px 0", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, fontSize: 16 }}>
                <span style={ellipsis} title={b.customerName}>{b.customerName || "—"}</span><b style={{ whiteSpace: "nowrap" }}>{money(b.amount)}</b>
              </div>))}
            {badDebt.list.length > badTop.length ? <div style={{ ...hairRow, padding: "9px 0", fontSize: 14, color: MUTE }}>+{badDebt.list.length - badTop.length} customer lain</div> : null}
          </div>
        </div>
      ) : third === "comp" ? (
        <div style={{ ...col(2, n), paddingRight: 0 }}>
          {colHead("Kelengkapan laporan", `${latest} · departemen mengisi`)}
          <Big size={96} color={accent}>{`${completeness[latest].filled}/${completeness[latest].total}`}</Big>
          <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 18px" }}>departemen sudah mengisi</div>
          <div style={{ display: "grid" }}>
            {YEARS.filter((y) => completeness[y]?.total).map((y) => (
              <div key={y} style={{ ...hairRow, padding: "9px 0", display: "flex", justifyContent: "space-between", fontSize: 16 }}>
                <span style={{ color: y === latest ? INK : MUTE, fontWeight: y === latest ? 800 : 500 }}>{y}</span><b>{completeness[y].filled}/{completeness[y].total}</b>
              </div>))}
          </div>
        </div>
      ) : null}
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ per departemen / per indikator */

/** items: [{key,title,tag,sub,numeric,values,max,fmt,score,value,text}] */
export function PanelsV5({ title, eyebrow, items, accent, entity, latest, solo }) {
  const shown = items.filter((it) => (it.textCells ? it.textCells.some(Boolean) : it.numeric ? (it.values || []).some((v) => v != null) : !!it.text)).slice(0, 8);
  const num = shown.filter((it) => it.numeric && it.score != null);
  const hi = num.length > 1 ? [...num].sort((a, b) => b.score - a.score) : null;
  const head = solo
    ? `Capaian ${shown.length} indikator ${YEARS[0]} sampai ${latest ?? YEARS[2]}.`
    : hi ? `Skor tertinggi ${hi[0].title} ${pc(hi[0].score)}, terendah ${hi[hi.length - 1].title} ${pc(hi[hi.length - 1].score)} di ${latest}.`
    : `Capaian per departemen ${YEARS[0]} sampai ${latest ?? YEARS[2]}.`;
  const rowH = shown.length > 6 ? 50 : shown.length > 4 ? 60 : 72;
  const grid = "minmax(0,1.5fr) repeat(3, minmax(0,1fr)) 150px";
  return (
    <V5Frame accent={accent} sub={eyebrow || title} entity={entity} head={head} cols="1fr">
      <div style={col(0, 1)}>
        <div style={{ display: "grid", gridTemplateColumns: grid, columnGap: 18, fontSize: 14, color: MUTE, paddingBottom: 6 }}>
          <span>{solo ? "Indikator" : "Departemen"}</span>{YEARS.map((y) => <span key={y} style={{ fontWeight: y === latest ? 800 : 500, color: y === latest ? INK : MUTE }}>{y}</span>)}<span style={{ textAlign: "right" }}>{latest}</span>
        </div>
        {shown.map((it) => {
          const tv = (it.values || []);
          const lastIdx = YEARS.map((y, i) => (tv[i] != null ? i : -1)).filter((i) => i >= 0).pop();
          return (
            <div key={it.key} style={{ ...hairRow, display: "grid", gridTemplateColumns: grid, columnGap: 18, alignItems: "center", minHeight: rowH, padding: "6px 0" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: shown.length > 6 ? 17 : 19, fontWeight: 700, lineHeight: 1.2, ...clamp(2) }} title={it.title}>{it.title}</div>
                {it.tag ? <div style={{ fontSize: 13, color: MUTE }}>{it.tag}</div> : null}
              </div>
              {it.textCells ? (
                <>
                  {YEARS.map((y, i) => {
                    const c = it.textCells[i];
                    if (!c) return <span key={y} style={{ color: HAIR }}>–</span>;
                    const last = i === it.textCells.map((x, k) => (x ? k : -1)).filter((k) => k >= 0).pop();
                    return (
                      <div key={y} style={{ minWidth: 0, fontSize: shown.length > 4 ? 13.5 : 14.5, lineHeight: 1.3, color: last ? INK : MUTE, fontWeight: last ? 700 : 500, ...clamp(3) }} title={c.text}>
                        <b style={{ color: c.met == null ? MUTE : c.met ? GOOD : BAD, marginRight: 4 }}>{c.met == null ? "•" : c.met ? "✓" : "✕"}</b>{c.text}
                      </div>);
                  })}
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 30, fontWeight: 300, lineHeight: 1, letterSpacing: -1, color: accent, whiteSpace: "nowrap" }}>{idNum(it.value ?? "")}</div>
                    {it.sub ? <div style={{ fontSize: 12, color: MUTE, marginTop: 3 }}>{it.sub}</div> : null}
                  </div>
                </>
              ) : it.numeric ? (
                <>
                  {YEARS.map((y, i) => {
                    const v = tv[i];
                    if (v == null) return <span key={y} style={{ color: HAIR }}>–</span>;
                    const last = i === lastIdx;
                    return (
                      <div key={y} style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: last ? 800 : 600, color: last ? INK : MUTE }}>{idNum(it.fmt ? it.fmt(v) : String(v))}</div>
                        <div style={{ height: 7, background: TRACK, borderRadius: 2, marginTop: 4 }}><div style={{ width: `${Math.min(100, Math.max(0, (v / (it.max || 100)) * 100))}%`, height: "100%", background: accent, opacity: last ? 1 : 0.4, borderRadius: 2, minWidth: v > 0 ? 3 : 0 }} /></div>
                      </div>);
                  })}
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 30, fontWeight: 300, lineHeight: 1, letterSpacing: -1, color: accent, whiteSpace: "nowrap" }}>{idNum(it.value ?? "")}</div>
                    {it.sub ? <div style={{ fontSize: 12, color: MUTE, marginTop: 3 }}>{it.sub}</div> : null}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ gridColumn: "2 / 5", fontSize: 15, lineHeight: 1.35, color: INK, ...clamp(2) }}>{it.text}</div>
                  <div style={{ textAlign: "right", fontSize: 13, color: MUTE }}>{it.sub || "informasi"}</div>
                </>
              )}
            </div>);
        })}
      </div>
    </V5Frame>
  );
}

/* ------------------------------------------------------------------ angka keuangan (Rp) */

/** items dari moneyPanels(): {key,title,tag,label,value,series:[{values}],max,fmt,ratio,net} */
export function MoneyV5({ items, accent, entity, eyebrow }) {
  const list = items.filter((it) => (it.series || []).some((s) => (s.values || []).some((v) => v != null))).slice(0, 5);
  const n = list.length;
  const tight = n > 3;
  const ratio = list.find((it) => it.ratio);
  const yearOf = (it) => String(it.label || "").split(" ")[0];
  const head = ratio ? `Bad debt ${idNum(ratio.value)} dari total piutang di ${yearOf(ratio)}.` : list[0] ? `${list[0].title}: ${list[0].value} di ${yearOf(list[0])}.` : "Angka keuangan.";
  const one = n === 1;
  return (
    <V5Frame accent={accent} sub={eyebrow || "Angka keuangan (Rp)"} entity={entity} head={head} cols={one ? "1fr 1fr" : `repeat(${n}, 1fr)`}>
      {list.map((it, i) => {
        const legend = String(it.tag || "").split(" / ");
        const years = YEARS.filter((y, k) => it.series.some((s) => s.values[k] != null));
        return (
          <React.Fragment key={it.key}>
            <div style={col(i, one ? 2 : n)}>
              {colHead(it.title, it.tag ? `${it.tag.replace(" / ", " · ")}` : "")}
              <Big size={n > 4 ? 36 : n > 2 ? 46 : 64} color={it.ratio ? WARNC : accent}>{idNum(it.value)}</Big>
              <div style={{ fontSize: 15, color: MUTE, margin: "6px 0 20px" }}>{it.label}</div>
              <div style={{ display: "grid", gridTemplateColumns: tight ? "38px minmax(0,1fr) 66px" : "46px minmax(0,1fr) 84px", gap: tight ? "12px 8px" : "13px 12px", alignItems: "center", fontSize: tight ? 14 : 16 }}>
                {years.map((y) => {
                  const k = YEARS.indexOf(y), last = y === years[years.length - 1];
                  const a = it.series[0].values[k], b = it.series[1]?.values[k];
                  return (
                    <React.Fragment key={y}>
                      <span style={{ color: last ? INK : MUTE, fontWeight: last ? 800 : 500 }}>{y}</span>
                      <div style={{ display: "grid", gap: 4 }}>
                        {a != null ? <div style={{ height: last ? 18 : 13, background: TRACK, borderRadius: 2 }}><div style={{ width: `${Math.min(100, (a / it.max) * 100)}%`, height: "100%", background: accent, opacity: last ? 1 : 0.45, borderRadius: 2, minWidth: a > 0 ? 3 : 0 }} /></div> : <span />}
                        {b != null ? <div style={{ height: last ? 10 : 8, background: TRACK, borderRadius: 2 }}><div style={{ width: `${Math.min(100, (b / it.max) * 100)}%`, height: "100%", background: WARNC, opacity: last ? 1 : 0.5, borderRadius: 2, minWidth: b > 0 ? 3 : 0 }} /></div> : null}
                      </div>
                      <div style={{ textAlign: "right", lineHeight: 1.3 }}>
                        <b style={{ fontWeight: last ? 800 : 600 }}>{a != null ? idNum(it.fmt(a)) : "–"}</b>
                        {b != null ? <div style={{ fontSize: 13, color: WARNC, fontWeight: 700 }}>{idNum(it.fmt(b))}</div> : null}
                      </div>
                    </React.Fragment>);
                })}
              </div>
            </div>
            {one && it.series[1] ? (
              <div style={{ ...col(1, 2), paddingRight: 0 }}>
                {colHead("Per tahun", "angka penuh")}
                <div style={{ display: "grid", gridTemplateColumns: `46px repeat(${it.ratio ? 3 : 2}, minmax(0,1fr))`, fontSize: 16, gap: 0 }}>
                  <span />{legend.map((l) => <span key={l} style={{ fontSize: 13, color: MUTE, paddingBottom: 6, textAlign: "right" }}>{l}</span>)}{it.ratio ? <span style={{ fontSize: 13, color: MUTE, paddingBottom: 6, textAlign: "right" }}>rasio</span> : null}
                  {years.map((y) => {
                    const k = YEARS.indexOf(y), a = it.series[0].values[k], b = it.series[1].values[k];
                    return (
                      <React.Fragment key={y}>
                        <span style={{ ...hairRow, padding: "10px 0", fontWeight: y === years[years.length - 1] ? 800 : 500 }}>{y}</span>
                        <span style={{ ...hairRow, padding: "10px 0", textAlign: "right" }}>{a != null ? idNum(it.fmt(a)) : "–"}</span>
                        <span style={{ ...hairRow, padding: "10px 0", textAlign: "right", color: WARNC, fontWeight: 700 }}>{b != null ? idNum(it.fmt(b)) : "–"}</span>
                        {it.ratio ? <span style={{ ...hairRow, padding: "10px 0", textAlign: "right" }}>{a > 0 && b != null ? pc((b / a) * 100) : "–"}</span> : null}
                      </React.Fragment>);
                  })}
                </div>
              </div>
            ) : null}
          </React.Fragment>
        );
      })}
    </V5Frame>
  );
}