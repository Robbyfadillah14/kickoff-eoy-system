"use client";
import React from "react";
import { Icon } from "./slides.jsx";
import { formatRupiah } from "../../lib/presentation/numbers.js";
import { MONTH_LABEL, STATUS_LABEL, STATUS_ORDER, ugoSalesSummary } from "../../lib/presentation/ugoSalesExcel.js";

/**
 * Slide Sales UGO dari upload laporan bulanan (metricsJson.ugoSales):
 *  1) Pipeline Project: nilai PENAWARAN per status + project berjalan terbesar
 *  2) Aktivitas Sales: kunjungan customer per bulan + customer paling sering dikunjungi
 * Nilai penawaran tidak dijumlah ke target / aktual. Header = SlideHeader milik SalesDeck (tema ikut plant).
 */
const INK = "#111111", MUTED = "#64748b", LINE = "#e2e8f0", SOFT = "#f1f5f9";
const COLOR = { win: "#2F7A45", progress: "#3B5F85", lost: "#BE123C", none: "#94a3b8" };
const card = { background: "#fff", borderRadius: 16, border: `1px solid ${LINE}`, boxShadow: "0 6px 16px -8px rgba(15,23,42,.25)", boxSizing: "border-box" };
const cut = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const Cap = ({ children }) => <div style={{ fontSize: 15, fontWeight: 900, letterSpacing: 1.2, textTransform: "uppercase", color: MUTED, flex: "none" }}>{children}</div>;
const Page = ({ children }) => <div style={{ display: "flex", flexDirection: "column", gap: 14, height: "100%" }}>{children}</div>;

function Pipeline({ d, s, year, Header }) {
  const total = STATUS_ORDER.reduce((a, k) => a + s.by[k].value, 0);
  const shown = STATUS_ORDER.filter((k) => s.by[k].count);
  const open = s.by.progress, top = open.list.filter((p) => p.value).slice(0, 10), mx = top[0]?.value || 1;
  const restN = open.count - open.noValue - top.length;
  return (
    <Page>
      <Header icon={<Icon name="flag" size={22} color="#93B4D6" />} title={`Pipeline Project Lifeline ${year}`} subtitle="Nilai penawaran incl. PPN, terpisah dari angka target dan aktual penjualan" />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1.45fr", gap: 16 }}>
        <div style={{ ...card, padding: "20px 26px", display: "flex", flexDirection: "column", gap: 14, minHeight: 0 }}>
          <Cap>Status {s.count} project</Cap>
          {total > 0 && (
            <div style={{ display: "flex", gap: 3, height: 20, flex: "none" }}>
              {shown.filter((k) => s.by[k].value).map((k) => <div key={k} style={{ flexGrow: s.by[k].value, flexBasis: 0, minWidth: 6, borderRadius: 5, background: COLOR[k] }} />)}
            </div>
          )}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", minHeight: 0 }}>
            {shown.map((k) => {
              const b = s.by[k];
              const names = k === "win" ? b.list.map((p) => p.name).join(", ") : "";
              return (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "84px 1fr", gap: 14, alignItems: "center" }}>
                  <div style={{ fontSize: 50, fontWeight: 900, lineHeight: 1, letterSpacing: -1.5, color: COLOR[k] === COLOR.none ? MUTED : COLOR[k], textAlign: "right" }}>{b.count}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                      <span style={{ fontSize: 20, fontWeight: 900, color: INK }}>{STATUS_LABEL[k]}</span>
                      <span style={{ fontSize: 22, fontWeight: 900, color: INK, whiteSpace: "nowrap" }}>{b.value ? formatRupiah(b.value) : "-"}</span>
                    </div>
                    {names && <div style={{ fontSize: 14.5, color: MUTED, lineHeight: 1.35 }}>{names}</div>}
                    {b.noValue > 0 && <div style={{ fontSize: 14.5, color: MUTED }}>{b.noValue} belum ada nilai penawaran</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ ...card, padding: "20px 26px", display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
          <Cap>Penawaran terbesar yang masih berjalan</Cap>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", minHeight: 0 }}>
            {top.map((p, i) => (
              <div key={`${p.name}-${i}`} style={{ display: "grid", gridTemplateColumns: "330px 1fr 112px", gap: 14, alignItems: "center" }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...cut, fontSize: 16.5, fontWeight: 800, color: INK }}>{p.name}</div>
                  <div style={{ ...cut, fontSize: 13.5, color: MUTED }}>{[p.area, p.pic].filter(Boolean).join(" · ")}</div>
                </div>
                <div style={{ height: 14, borderRadius: 99, background: SOFT }}><div style={{ width: `${(p.value / mx) * 100}%`, height: "100%", borderRadius: 99, background: COLOR.progress }} /></div>
                <div style={{ fontSize: 17, fontWeight: 900, color: INK, textAlign: "right", whiteSpace: "nowrap" }}>{formatRupiah(p.value)}</div>
              </div>
            ))}
            {!top.length && <div style={{ fontSize: 18, color: MUTED }}>Belum ada project berjalan yang punya nilai penawaran.</div>}
          </div>
          {restN > 0 && <div style={{ fontSize: 14.5, color: MUTED, flex: "none" }}>{top.length} teratas dari {open.count - open.noValue} project berjalan yang sudah punya nilai</div>}
        </div>
      </div>
    </Page>
  );
}

function Activity({ d, s, year, Header }) {
  const ms = d.months.filter((m) => m.visits > 0), mx = Math.max(...ms.map((m) => m.visits), 1);
  const top = (d.customers || []).filter((c) => c.count > 1).slice(0, 8), cm = top[0]?.count || 1;
  const span = ms.length > 1 ? `${MONTH_LABEL[ms[0].month - 1]} – ${MONTH_LABEL[ms[ms.length - 1].month - 1]} ${year}` : `${MONTH_LABEL[ms[0].month - 1]} ${year}`;
  return (
    <Page>
      <Header icon={<Icon name="users" size={22} color="#93B4D6" />} title={`Aktivitas Sales ${year}`} subtitle={`Kunjungan & meeting customer, ${span}${d.rep ? ` · laporan ${d.rep}` : ""}`} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: top.length ? "1.45fr 1fr" : "1fr", gap: 16 }}>
        <div style={{ ...card, padding: "20px 28px", display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
            <span style={{ fontSize: 64, fontWeight: 900, letterSpacing: -2, lineHeight: 1, color: INK }}>{s.visits}</span>
            <span style={{ fontSize: 20, fontWeight: 700, color: MUTED }}>kunjungan customer, rata-rata {Math.round(s.visits / ms.length)} per bulan</span>
          </div>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", justifyContent: "space-around", gap: 24 }}>
            {ms.map((m) => (
              <div key={m.month} style={{ flex: 1, maxWidth: 130, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ fontSize: 28, fontWeight: 900, color: INK }}>{m.visits}</div>
                <div style={{ width: "100%", height: Math.max(8, (m.visits / mx) * 320), borderRadius: "12px 12px 4px 4px", background: COLOR.progress }} />
                <div style={{ fontSize: 17, fontWeight: 800, color: MUTED }}>{MONTH_LABEL[m.month - 1]}</div>
              </div>
            ))}
          </div>
        </div>
        {top.length > 0 && (
          <div style={{ ...card, padding: "20px 26px", display: "flex", flexDirection: "column", gap: 10, minHeight: 0 }}>
            <Cap>Paling sering dikunjungi</Cap>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", minHeight: 0 }}>
              {top.map((c) => (
                <div key={c.name}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ ...cut, fontSize: 17, fontWeight: 800, color: INK }}>{c.name}</span>
                    <span style={{ fontSize: 17, fontWeight: 900, color: INK, whiteSpace: "nowrap" }}>{c.count}×</span>
                  </div>
                  <div style={{ height: 10, borderRadius: 99, background: SOFT, marginTop: 4 }}><div style={{ width: `${(c.count / cm) * 100}%`, height: "100%", borderRadius: 99, background: COLOR.progress }} /></div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}

/** slide tambahan deck Sales UGO; [] bila laporan bulanan belum diunggah */
export function buildUgoSalesSlides(d, { year, Header }) {
  const s = ugoSalesSummary(d);
  if (!s) return [];
  return [
    ...(s.count ? [{ id: "ugo-pipeline", label: "Pipeline Project", node: <Pipeline d={d} s={s} year={year} Header={Header} /> }] : []),
    ...(s.visits ? [{ id: "ugo-activity", label: "Aktivitas Sales", node: <Activity d={d} s={s} year={year} Header={Header} /> }] : []),
  ];
}
