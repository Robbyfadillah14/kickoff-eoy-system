"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../../lib/api";
import { Stage } from "../../../components/presentation/EventMode";
import { INK, MUTE, HAIR } from "../../../components/presentation/V5Kit";

const GREEN = "#047857", EVERY = 3000;

/** huruf sebesar mungkin yang masih muat di kotaknya */
function Fit({ text, max, min = 14, style }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    let live = true;
    const fit = () => { if (!live) return; let fs = max; el.style.fontSize = `${fs}px`; while (fs > min && el.scrollHeight > el.clientHeight + 1) { fs -= 1; el.style.fontSize = `${fs}px`; } };
    fit();
    document.fonts?.ready?.then(fit); // hitung ulang setelah huruf selesai dimuat
    return () => { live = false; };
  }, [text, max, min]);
  return <span ref={ref} style={{ flex: 1, minHeight: 0, width: "100%", overflow: "hidden", whiteSpace: "pre-line", overflowWrap: "anywhere", ...style }}>{text}</span>;
}

/** Layar acara: satu kotak per plant, terisi sendiri begitu plant mengirim. F = layar penuh, klik kotak = perbesar */
export default function LayarHarapan() {
  const [data, setData] = useState(null);
  const [big, setBig] = useState(null);
  useEffect(() => {
    let stop = false, t;
    const tick = () => apiFetch("/api/harapan").then((d) => { if (!stop) setData(d); }).catch(() => {}).finally(() => { if (!stop) t = setTimeout(tick, EVERY); }); // gagal sesaat: isian terakhir tetap tampil
    tick();
    const key = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); }
      else if (e.key === "Escape") setBig(null);
    };
    window.addEventListener("keydown", key);
    return () => { stop = true; clearTimeout(t); window.removeEventListener("keydown", key); };
  }, []);
  const items = data?.items || [], n = items.filter((x) => x.text).length, sel = items.find((x) => x.plantId === big && x.text);
  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 flex flex-col">
      <style>{"@keyframes hp-in{0%{opacity:0;transform:scale(.94)}60%{transform:scale(1.015)}100%{opacity:1;transform:none}}.hp-in{animation:hp-in .6s cubic-bezier(.2,.8,.2,1) both}@media(prefers-reduced-motion:reduce){.hp-in{animation:none}}"}</style>
      <div className="pres-bar pres-top1 flex items-center gap-3 px-3 py-2 border-b border-slate-800 bg-slate-900 text-xs text-slate-300">
        <Link href="/dashboard" className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl">← Dashboard</Link>
        <Link href="/harapan" className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl">✏️ Isi / ganti judul</Link>
        <span className="ml-auto">F = layar penuh · klik kotak = perbesar</span>
      </div>
      <div className="flex-1 min-h-0">
        <Stage>
          <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, paddingBottom: 20 }}>
              <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>{data?.title || ""}</div>
              {data && <div style={{ fontSize: 20, color: MUTE, whiteSpace: "nowrap" }}><b style={{ color: GREEN, fontSize: 28 }}>{n}</b> dari {items.length} plant</div>}
            </div>
            {sel ? (
              <button type="button" onClick={() => setBig(null)} className="hp-in" style={{ flex: 1, minHeight: 0, overflow: "hidden", textAlign: "left", border: 0, borderRadius: 24, background: GREEN, color: "#fff", padding: "40px 56px", display: "flex", flexDirection: "column", cursor: "pointer" }}>
                <span style={{ fontSize: 30, fontWeight: 700, opacity: 0.9 }}>{sel.name}</span>
                <Fit text={sel.text} max={66} min={24} style={{ fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.8, marginTop: 14 }} />
                {sel.by && <span style={{ fontSize: 22, marginTop: 20, opacity: 0.85 }}>{sel.by}</span>}
              </button>
            ) : (
              <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: "1fr", gap: 18 }}>
                {items.map((x) => x.text ? (
                  <button type="button" key={x.plantId + x.at} onClick={() => setBig(x.plantId)} className="hp-in" style={{ minWidth: 0, minHeight: 0, overflow: "hidden", textAlign: "left", border: 0, borderRadius: 20, background: GREEN, color: "#fff", padding: "20px 24px", display: "flex", flexDirection: "column", cursor: "pointer" }}>
                    <span style={{ fontSize: 19, fontWeight: 700, opacity: 0.9 }}>{x.name}</span>
                    <Fit text={x.text} max={34} style={{ fontWeight: 700, lineHeight: 1.25, marginTop: 8 }} />
                    {x.by && <span style={{ fontSize: 16, opacity: 0.85, marginTop: 6 }}>{x.by}</span>}
                  </button>
                ) : (
                  <div key={x.plantId} style={{ borderRadius: 20, border: `2px dashed ${HAIR}`, padding: "20px 24px", color: MUTE }}>
                    <div style={{ fontSize: 19, fontWeight: 700, color: INK }}>{x.name}</div><div style={{ fontSize: 18, marginTop: 8 }}>Menunggu isian</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Stage>
      </div>
    </div>
  );
}
