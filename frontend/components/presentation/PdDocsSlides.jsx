"use client";
import React from "react";
import { SlideHead, Glass } from "./slides.jsx";
import { BRAND } from "../../lib/presentation/index.js";
import { pdNum } from "../../lib/presentation/ugoExcel.js";

/**
 * Product Development: dokumen market access (isian pdDocs dari upload Excel UGO).
 * Satu slide satu pesan:
 *  1) Total dokumen per tahun (batang besar, tahun rencana diberi tanda)
 *  2) Dokumen apa saja yang terbit di tahun terakhir (peringkat, dari terbanyak)
 *  3) Rencana tahun depan (bila diisi)
 */
const YEARS = [2024, 2025, 2026, 2027];
const fmt = (v) => (v == null ? "—" : Number(v).toLocaleString("id-ID", { maximumFractionDigits: 0 }));

function collect(data) {
  const per = {};
  // upload Excel multi-tahun (pdDocsAll) boleh tersimpan di laporan tahun mana pun; laporan yang lebih baru menang
  const all = {};
  for (const y of Object.keys(data?.years || {}).map(Number).sort()) {
    const a = data.years[y]?.byDept?.PROD_DEV?.metrics?.pdDocsAll;
    if (a && typeof a === "object") Object.assign(all, a);
  }
  for (const y of YEARS) {
    const own = data?.years?.[y]?.byDept?.PROD_DEV?.metrics || {};
    const m = Array.isArray(own.pdDocs) && own.pdDocs.length ? own : all[y] ? { pdDocs: all[y].docs, pdDocsTotal: all[y].total, pdEst: all[y].estimate } : {};
    const docs = (Array.isArray(m.pdDocs) ? m.pdDocs : []).filter((d) => String(d?.name || "").trim()).map((d) => ({ ...d, name: String(d.name).trim(), v: pdNum(d.count) }));
    if (!docs.length) continue;
    const t = pdNum(m.pdDocsTotal);
    per[y] = { docs, total: t != null ? t : docs.reduce((a, d) => a + (d.v || 0), 0), plan: y >= 2027 || !!m.pdEst || docs.some((d) => d.est) };
  }
  return per;
}

/* 1 ---------------------------------------------------------------- total per tahun */
function TotalSlide({ per, accent }) {
  const ys = YEARS.filter((y) => per[y]);
  const act = ys.filter((y) => !per[y].plan);
  const last = act[act.length - 1], prev = act[act.length - 2];
  const mult = last && prev && per[prev].total > 0 ? per[last].total / per[prev].total : null;
  const mx = Math.max(...ys.map((y) => per[y].total), 1);
  const H = 220;
  const title = mult ? `Dokumen market access naik ${mult >= 2 ? `${mult.toLocaleString("id-ID", { maximumFractionDigits: 1 })}×` : `${Math.round((mult - 1) * 100)}%`} di ${last}` : `Dokumen market access ${last || ys[0]}`;
  const planY = ys.find((y) => per[y].plan);
  return (
    <div>
      <SlideHead color={accent} eyebrow="Product Development · Market Access" title={title}
        sub="Market access = dokumen yang membantu distributor bisa menjual produk: datasheet, sertifikat, dokumen tender, manual, dan sejenisnya." />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 330px", gap: 18, minHeight: 0 }}>
        <Glass style={{ padding: "22px 34px", justifyContent: "flex-end" }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", gap: 28, height: H + 120 }}>
            {ys.map((y) => {
              const t = per[y].total, plan = per[y].plan, hi = y === last;
              const col = plan ? BRAND.muted : hi ? accent : `${accent}66`;
              return (
                <div key={y} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, flex: 1, maxWidth: 170 }}>
                  <div style={{ fontSize: hi ? 52 : 38, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1, color: plan ? BRAND.muted : BRAND.text }}>{fmt(t)}</div>
                  <div style={{ fontSize: 14, color: BRAND.muted, fontWeight: 700 }}>dokumen</div>
                  <div style={{ width: "100%", height: Math.max(8, (t / mx) * H), borderRadius: "14px 14px 4px 4px", background: plan ? "transparent" : col, border: plan ? `3px dashed ${BRAND.muted}` : "none", boxSizing: "border-box" }} />
                  <div style={{ fontSize: 22, fontWeight: 850, color: hi ? accent : plan ? BRAND.muted : BRAND.text }}>{y}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: 1.4, color: BRAND.muted, height: 16 }}>{plan ? "RENCANA" : hi ? "TERBARU" : ""}</div>
                </div>
              );
            })}
          </div>
        </Glass>
        <div style={{ display: "grid", gridTemplateRows: "1fr 1fr", gap: 14, minHeight: 0 }}>
          {mult && (
            <Glass accent={BRAND.emerald} style={{ padding: "18px 22px", gap: 6 }}>
              <div style={{ fontSize: 13, letterSpacing: 1.6, fontWeight: 800, color: BRAND.muted }}>{prev} → {last}</div>
              <div style={{ fontSize: 54, fontWeight: 900, letterSpacing: -2, lineHeight: 1, color: BRAND.emerald }}>+{fmt(per[last].total - per[prev].total)}</div>
              <div style={{ fontSize: 16, lineHeight: 1.35 }}>dokumen baru lebih banyak dibanding {prev} ({fmt(per[prev].total)} → {fmt(per[last].total)}).</div>
            </Glass>
          )}
          {planY && (
            <Glass style={{ padding: "18px 22px", gap: 6 }}>
              <div style={{ fontSize: 13, letterSpacing: 1.6, fontWeight: 800, color: BRAND.muted }}>RENCANA {planY}</div>
              <div style={{ fontSize: 54, fontWeight: 900, letterSpacing: -2, lineHeight: 1 }}>±{fmt(per[planY].total)}</div>
              <div style={{ fontSize: 16, lineHeight: 1.35 }}>dokumen direncanakan terbit (estimasi).</div>
            </Glass>
          )}
        </div>
      </div>
    </div>
  );
}

/* 2 ---------------------------------------------------------------- isi tahun terakhir */
function DetailSlide({ per, y, accent }) {
  const docs = per[y].docs.filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
  const zero = per[y].docs.filter((d) => !(d.v > 0));
  const mx = Math.max(...docs.map((d) => d.v), 1);
  const top = docs[0];
  const big = docs.length > 7;
  return (
    <div>
      <SlideHead color={accent} eyebrow={`Product Development · Market Access ${y}`} title={`${fmt(per[y].total)} dokumen terbit di ${y}`}
        sub={top ? `Paling banyak: ${top.name} (${fmt(top.v)} dokumen). Diurutkan dari yang terbanyak.` : undefined} />
      <Glass style={{ padding: big ? "14px 26px" : "20px 28px", justifyContent: "space-evenly", gap: big ? 6 : 10 }}>
        {docs.map((d, i) => (
          <div key={d.name} style={{ display: "grid", gridTemplateColumns: "430px 1fr", alignItems: "center", gap: 20 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: big ? 17 : 19, fontWeight: 750, lineHeight: 1.2 }}>{d.name}</div>
              {d.note && <div style={{ fontSize: 13.5, color: BRAND.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.note}</div>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: `${Math.max(1.5, (d.v / mx) * 82)}%`, height: big ? 24 : 30, borderRadius: 8, background: i === 0 ? accent : `${accent}99` }} />
              <span style={{ fontSize: big ? 24 : 28, fontWeight: 900, letterSpacing: -0.5 }}>{fmt(d.v)}</span>
            </div>
          </div>
        ))}
        {zero.length > 0 && <div style={{ fontSize: 14, color: BRAND.muted }}>Belum ada di {y}: {zero.map((d) => d.name).join(", ")}.</div>}
      </Glass>
    </div>
  );
}

/* 3 ---------------------------------------------------------------- rencana */
function PlanSlide({ per, y, accent }) {
  const docs = per[y].docs.filter((d) => d.v > 0 || d.est);
  return (
    <div>
      <SlideHead color={accent} eyebrow={`Product Development · Rencana ${y}`} title={`Rencana ${y}: ±${fmt(per[y].total)} dokumen market access`}
        sub="Perkiraan jumlah dokumen yang akan diterbitkan, beserta kisarannya." />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${docs.length > 4 ? 3 : Math.max(docs.length, 1)}, 1fr)`, gap: 14, alignContent: "center", minHeight: 0 }}>
        {docs.map((d) => (
          <Glass key={d.name} accent={accent} style={{ padding: "18px 22px", gap: 8, justifyContent: "space-between", minHeight: 150 }}>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.25 }}>{d.name}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 46, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1, color: accent }}>{fmt(d.v)}</span>
              <span style={{ fontSize: 15, color: BRAND.muted, fontWeight: 700 }}>dokumen{d.est ? ` · kisaran ${d.est}` : ""}</span>
            </div>
          </Glass>
        ))}
      </div>
    </div>
  );
}

/** [] bila belum ada isian pdDocs. Dipanggil ClusterDeck (klaster PRODUCT_DEVELOPMENT) setelah slide indikator. */
export function buildPdDocsSlides(data, { accent } = {}) {
  const per = collect(data);
  const ys = YEARS.filter((y) => per[y]);
  if (!ys.length) return [];
  const ac = accent || BRAND.cyan;
  const act = ys.filter((y) => !per[y].plan), plan = ys.filter((y) => per[y].plan);
  const last = act[act.length - 1];
  return [
    { id: "pd-docs", label: "Dokumen market access", node: <TotalSlide per={per} accent={ac} /> },
    ...(last ? [{ id: "pd-docs-detail", label: `Dokumen ${last}`, node: <DetailSlide per={per} y={last} accent={ac} /> }] : []),
    ...(plan.length ? [{ id: "pd-docs-plan", label: `Rencana ${plan[0]}`, node: <PlanSlide per={per} y={plan[0]} accent={ac} /> }] : []),
  ];
}
