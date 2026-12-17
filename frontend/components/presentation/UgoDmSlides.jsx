"use client";
import React from "react";
import { SlideHead, Glass, IconBubble, Insight, fitSize } from "./slides.jsx";
import { BRAND } from "../../lib/presentation/index.js";
import { DM_YEARS, dmFmt } from "../../lib/presentation/dmFigures.js";
import { PrintCss } from "./HrSlides.jsx";

/**
 * Slide angka digital UGO Indonesia (website, Instagram, TikTok) — tampilan visual, hanya hasil:
 *  1) Sekilas: satu kartu besar per kanal
 *  2) Instagram: perbandingan antar tahun (posting, views, views per posting)
 *  3) Dari dilihat sampai menghubungi: funnel website & TikTok
 */
const C = { web: "#06b6d4", ig: "#f472b6", tt: "#a78bfa" };
const GOOD = BRAND.emerald, BAD = BRAND.bad;
const n0 = (v) => dmFmt(v, 0);
const pct = (a, b, d = 1) => (b > 0 ? `${dmFmt((a / b) * 100, d)}%` : "—");
const lastY = (snap, keys) => { const ys = DM_YEARS.filter((y) => keys.some((k) => snap[y][k] != null)); return ys.length ? ys[ys.length - 1] : null; };
const yearsWith = (snap, key) => DM_YEARS.filter((y) => snap[y][key] != null);
const chg = (v, p) => (v == null || !p ? null : ((v - p) / p) * 100);

function Chip({ d, vs }) {
  if (d == null) return null;
  const good = d >= 0;
  return <span style={{ fontSize: 14, fontWeight: 800, color: good ? GOOD : BAD, background: `${good ? GOOD : BAD}1f`, borderRadius: 99, padding: "3px 11px", whiteSpace: "nowrap" }}>{good ? "▲" : "▼"} {dmFmt(Math.abs(d), 0)}% vs {vs}</span>;
}

function Stat({ label, value, color }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 12, letterSpacing: 1.4, fontWeight: 800, color: BRAND.muted, textTransform: "uppercase", lineHeight: 1.2 }}>{label}</div>
      <div style={{ fontSize: 30, fontWeight: 850, letterSpacing: -0.5, color: color || BRAND.text, lineHeight: 1.15 }}>{value}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- 1. sekilas */
function OverviewSlide({ snap, accent }) {
  const cards = [];
  const yw = lastY(snap, ["dmGscClicks", "dmUgoWaChat"]);
  if (yw) { const r = snap[yw]; cards.push({ id: "web", color: C.web, icon: "chart", title: "Website", sub: `Google Search Console · ${r.periods.gsc || yw}`, big: r.dmGscClicks, bigLabel: "klik dari Google",
    stats: [r.dmGscImpr != null && ["Tayangan", n0(r.dmGscImpr)], r.dmGscCtr != null && ["CTR", `${dmFmt(r.dmGscCtr, 1)}%`], r.dmGscPos != null && ["Posisi rata-rata", dmFmt(r.dmGscPos, 1)], r.dmUgoWaChat != null && ["Chat WhatsApp", n0(r.dmUgoWaChat), C.web]].filter(Boolean) }); }
  const yi = lastY(snap, ["dmUgoIgViews", "dmUgoIgPosts"]);
  if (yi) { const r = snap[yi], py = yearsWith(snap, "dmUgoIgViews").filter((y) => y < yi).pop(); cards.push({ id: "ig", color: C.ig, icon: "bolt", title: "Instagram", sub: `@ugo.indonesia · ${yi}`, big: r.dmUgoIgViews, bigLabel: "views konten", chip: py ? <Chip d={chg(r.dmUgoIgViews, snap[py].dmUgoIgViews)} vs={py} /> : null,
    stats: [r.dmUgoIgPosts != null && ["Posting", n0(r.dmUgoIgPosts)], r.dmUgoIgPosts > 0 && r.dmUgoIgViews != null && ["Views / posting", n0(r.dmUgoIgViews / r.dmUgoIgPosts)]].filter(Boolean) }); }
  const yt = lastY(snap, ["dmUgoTtViews"]);
  if (yt) { const r = snap[yt], eng = (r.dmUgoTtLikes || 0) + (r.dmUgoTtComments || 0) + (r.dmUgoTtShares || 0); cards.push({ id: "tt", color: C.tt, icon: "star", title: "TikTok", sub: `UGO Indonesia · ${r.periods.ugott || yt}`, big: r.dmUgoTtViews, bigLabel: "video views",
    stats: [r.dmUgoTtLikes != null && ["Likes", n0(r.dmUgoTtLikes)], r.dmUgoTtShares != null && ["Shares", n0(r.dmUgoTtShares)], r.dmUgoTtComments != null && ["Comments", n0(r.dmUgoTtComments)], r.dmUgoTtViews > 0 && ["Engagement", pct(eng, r.dmUgoTtViews, 2), C.tt]].filter(Boolean) }); }
  const total = cards.filter((c) => c.id !== "web").reduce((a, c) => a + (c.big || 0), 0);
  const ys = [...new Set([yw, yi, yt].filter(Boolean))];
  return (
    <div>
      <SlideHead color={accent} eyebrow="Digital Marketing · UGO Indonesia" title={`Jejak digital UGO ${ys.length === 1 ? ys[0] : ys[ys.length - 1]}`}
        sub={total ? `${n0(total)} kali konten UGO ditonton di Instagram & TikTok${yw && snap[yw].dmUgoWaChat != null ? `, dan ${n0(snap[yw].dmUgoWaChat)} calon pembeli menghubungi lewat WhatsApp dari website.` : "."}` : "Angka utama website dan sosial media UGO."} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cards.length}, 1fr)`, gap: 16, minHeight: 0 }}>
        <PrintCss />
        {cards.map((c) => (
          <Glass key={c.id} accent={c.color} style={{ padding: "20px 24px", gap: 14, justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <IconBubble name={c.icon} color={c.color} size={42} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 20, fontWeight: 850, lineHeight: 1.15 }}>{c.title}</div>
                <div style={{ fontSize: 13, color: BRAND.muted }}>{c.sub}</div>
              </div>
            </div>
            <div>
              <div style={{ fontSize: fitSize(n0(c.big), 84, 56), fontWeight: 900, letterSpacing: -2.5, lineHeight: 1, color: c.color }}>{n0(c.big)}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: BRAND.muted }}>{c.bigLabel}</span>{c.chip}
              </div>
            </div>
            <div style={{ height: 1, background: BRAND.line }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px 16px" }}>
              {c.stats.map(([l, v, col]) => <Stat key={l} label={l} value={v} color={col} />)}
            </div>
          </Glass>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- 2. Instagram antar tahun */
function IgSlide({ snap, accent }) {
  const ys = DM_YEARS.filter((y) => snap[y].dmUgoIgViews != null || snap[y].dmUgoIgPosts != null);
  const a = ys[ys.length - 2], b = ys[ys.length - 1];
  const vpp = (y) => (snap[y].dmUgoIgPosts > 0 && snap[y].dmUgoIgViews != null ? snap[y].dmUgoIgViews / snap[y].dmUgoIgPosts : null);
  const metrics = [
    { label: "Jumlah posting", get: (y) => snap[y].dmUgoIgPosts },
    { label: "Total views konten", get: (y) => snap[y].dmUgoIgViews },
    { label: "Rata-rata views per posting", get: vpp },
  ].filter((m) => m.get(a) != null && m.get(b) != null);
  const dPost = chg(snap[b].dmUgoIgPosts, snap[a].dmUgoIgPosts), dView = chg(snap[b].dmUgoIgViews, snap[a].dmUgoIgViews);
  const title = dPost != null && dView != null
    ? `Instagram: posting ${dPost >= 0 ? "naik" : "turun"} ${dmFmt(Math.abs(dPost), 0)}%, views ${dView >= 0 ? "naik" : "turun"} ${dmFmt(Math.abs(dView), 0)}%`
    : "Instagram @ugo.indonesia";
  return (
    <div>
      <SlideHead color={accent} eyebrow="Digital Marketing · Instagram @ugo.indonesia" title={title} sub={`Perbandingan ${a} dan ${b}, views konten organik.`} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${metrics.length}, 1fr)`, gridTemplateRows: "1fr auto", gap: 16, minHeight: 0 }}>
        <PrintCss />
        {metrics.map((m) => {
          const va = m.get(a), vb = m.get(b), mx = Math.max(va, vb, 1), d = chg(vb, va);
          return (
            <Glass key={m.label} accent={C.ig} style={{ padding: "20px 24px", gap: 14, justifyContent: "space-between" }}>
              <div style={{ fontSize: 19, fontWeight: 800 }}>{m.label}</div>
              {d != null && <div style={{ fontSize: 46, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1, color: d >= 0 ? GOOD : BAD }}>{d >= 0 ? "▲" : "▼"} {dmFmt(Math.abs(d), 0)}%<div style={{ fontSize: 14, fontWeight: 700, letterSpacing: 0, color: BRAND.muted, marginTop: 4 }}>dibanding {a}</div></div>}
              <div style={{ display: "grid", gap: 16 }}>
                {[[a, va, BRAND.line, BRAND.muted], [b, vb, C.ig, BRAND.text]].map(([y, v, bar, tc]) => (
                  <div key={y}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 1.5, color: y === b ? C.ig : BRAND.muted }}>{y}</span>
                      <span style={{ fontSize: y === b ? 40 : 28, fontWeight: 850, letterSpacing: -1, color: tc }}>{n0(v)}</span>
                    </div>
                    <div style={{ height: 18, borderRadius: 99, background: `${BRAND.line}66`, overflow: "hidden" }}><div style={{ width: `${Math.max(2, (v / mx) * 100)}%`, height: "100%", borderRadius: 99, background: bar }} /></div>
                  </div>
                ))}
              </div>
            </Glass>
          );
        })}
        {vpp(a) != null && vpp(b) != null && (
          <div style={{ gridColumn: "1 / -1" }}>
            <Insight color={C.ig} label="Artinya">{`Di ${b} konten diunggah ${dPost >= 0 ? "lebih sering" : "lebih jarang"} (${n0(snap[a].dmUgoIgPosts)} → ${n0(snap[b].dmUgoIgPosts)} posting), tetapi tiap posting rata-rata ditonton ${n0(vpp(b))} kali, ${vpp(b) < vpp(a) ? "turun" : "naik"} dari ${n0(vpp(a))} kali di ${a}.`}</Insight>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- 3. funnel website & TikTok */
function Funnel({ steps, color }) {
  const mx = Math.max(...steps.map((s) => s.v), 1);
  const w = (v) => Math.max(14, Math.sqrt(v / mx) * 100); // akar: langkah kecil tetap terlihat
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", gap: 8 }}>
      {steps.map((s, i) => (
        <React.Fragment key={s.label}>
          {i > 0 && (() => { const base = steps[s.base ?? i - 1].v; return <div style={{ fontSize: 15, fontWeight: 800, color: BRAND.muted, paddingLeft: 6 }}>↓ {pct(s.v, base, s.v / base < 0.1 ? 2 : 1)} {s.conv || ""}</div>; })()}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: `${w(s.v)}%`, minWidth: 120, maxWidth: "62%", height: 62, borderRadius: 14, background: color, opacity: 1 - i * 0.18, display: "flex", alignItems: "center", paddingLeft: 16, color: "#0b1020", fontWeight: 900, fontSize: 28, letterSpacing: -0.5 }}>{n0(s.v)}</div>
            <div style={{ fontSize: 19, fontWeight: 750, lineHeight: 1.2 }}>{s.label}{s.sub && <div style={{ fontSize: 14, color: BRAND.muted, fontWeight: 600 }}>{s.sub}</div>}</div>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

function FunnelSlide({ snap, accent }) {
  const panels = [];
  const yw = lastY(snap, ["dmGscImpr", "dmGscClicks"]);
  if (yw) {
    const r = snap[yw];
    const steps = [r.dmGscImpr != null && { label: "Muncul di Google", sub: r.dmGscPos != null ? `posisi rata-rata ${dmFmt(r.dmGscPos, 1)}` : "", v: r.dmGscImpr },
      r.dmGscClicks != null && { label: "Klik ke website", v: r.dmGscClicks, conv: "yang melihat lalu klik" },
      r.dmUgoWaChat != null && { label: "Chat WhatsApp", v: r.dmUgoWaChat, conv: "dari klik jadi chat" }].filter(Boolean);
    if (steps.length >= 2) panels.push({ id: "web", title: "Website", sub: `Google Search Console · ${r.periods.gsc || yw}`, color: C.web, icon: "chart", steps });
  }
  const yt = lastY(snap, ["dmUgoTtViews"]);
  if (yt) {
    const r = snap[yt], eng = (r.dmUgoTtLikes || 0) + (r.dmUgoTtComments || 0) + (r.dmUgoTtShares || 0);
    const steps = [{ label: "Video ditonton", v: r.dmUgoTtViews },
      eng > 0 && { label: "Interaksi", sub: `${n0(r.dmUgoTtLikes || 0)} likes · ${n0(r.dmUgoTtShares || 0)} shares · ${n0(r.dmUgoTtComments || 0)} comments`, v: eng, conv: "engagement rate" },
      r.dmUgoTtProfile != null && { label: "Kunjungan profil", v: r.dmUgoTtProfile, conv: "penonton lanjut buka profil", base: 0 }].filter(Boolean);
    if (steps.length >= 2) panels.push({ id: "tt", title: "TikTok", sub: `UGO Indonesia · ${r.periods.ugott || yt}`, color: C.tt, icon: "star", steps });
  }
  if (!panels.length) return null;
  return (
    <div>
      <SlideHead color={accent} eyebrow="Digital Marketing · UGO Indonesia" title="Dari dilihat sampai menghubungi" sub="Berapa orang yang melihat, lalu lanjut berinteraksi atau menghubungi UGO." />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${panels.length}, 1fr)`, gap: 16, minHeight: 0 }}>
        <PrintCss />
        {panels.map((p) => (
          <Glass key={p.id} accent={p.color} style={{ padding: "20px 26px", gap: 12, justifyContent: "flex-start" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <IconBubble name={p.icon} color={p.color} size={40} />
              <div><div style={{ fontSize: 20, fontWeight: 850 }}>{p.title}</div><div style={{ fontSize: 13, color: BRAND.muted }}>{p.sub}</div></div>
            </div>
            <Funnel steps={p.steps} color={p.color} />
          </Glass>
        ))}
      </div>
    </div>
  );
}

/** slide digital UGO (dipanggil buildDmSlides untuk plant UGO) */
export function buildUgoDigitalSlides(snap, { accent } = {}) {
  const out = [];
  if (lastY(snap, ["dmGscClicks", "dmUgoWaChat", "dmUgoIgViews", "dmUgoIgPosts", "dmUgoTtViews"])) out.push({ id: "dm-ugo-overview", label: "Digital sekilas", node: <OverviewSlide snap={snap} accent={accent} /> });
  if (DM_YEARS.filter((y) => snap[y].dmUgoIgViews != null || snap[y].dmUgoIgPosts != null).length >= 2) out.push({ id: "dm-ugo-ig", label: "Instagram", node: <IgSlide snap={snap} accent={accent} /> });
  if (FunnelSlide({ snap, accent })) out.push({ id: "dm-ugo-funnel", label: "Dilihat → menghubungi", node: <FunnelSlide snap={snap} accent={accent} /> });
  return out;
}
