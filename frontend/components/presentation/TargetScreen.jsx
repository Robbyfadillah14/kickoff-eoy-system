"use client";
import React, { useState } from "react";
import { INK, MUTE, HAIR, ellipsis } from "./V5Kit.jsx";

/** Layar penutup: realisasi 2026 dan target 2027 tiap perusahaan (angka dalam miliar rupiah) */
const GREEN = "#047857", GREEN2 = "#34A37F", GRAY = "#94A3B8";
const n2 = (v) => Number(v).toLocaleString("id-ID", { maximumFractionDigits: 2 });
const rp = (v) => `Rp ${n2(v)} M`;
const sum = (t) => t.reduce((a, b) => a + b, 0);

export default function TargetScreen({ rows }) {
  const top = Math.max(...rows.map((r) => Math.max(r.a || 0, sum(r.t)))), w = (v) => `${(v / top) * 100}%`;
  const grid = "370px minmax(0,1fr) 150px 190px 105px", key = (c, t) => <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><i style={{ width: 18, height: 12, borderRadius: 3, background: c }} />{t}</span>;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, paddingBottom: 14, borderBottom: `1px solid ${HAIR}`, flex: "none" }}>
        <div><div style={{ fontSize: 17, color: MUTE }}>Kick Off Meeting 2026</div><div style={{ fontSize: 40, fontWeight: 800, letterSpacing: -0.9, lineHeight: 1.15 }}>Business review 2026, target 2027</div></div>
        <div style={{ display: "flex", gap: 22, fontSize: 17, color: MUTE, paddingBottom: 6, whiteSpace: "nowrap" }}>{key(GRAY, "2026")}{key(GREEN, "Target 2027")}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: grid, columnGap: 22, fontSize: 15, color: MUTE, padding: "10px 0 2px", flex: "none" }}>
        <span>Perusahaan</span><span /><span style={{ textAlign: "right" }}>2026</span><span style={{ textAlign: "right" }}>Target 2027</span><span style={{ textAlign: "right" }}>Perubahan</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridAutoRows: "minmax(0,1fr)" }}>
        {rows.map((r) => {
          const t = sum(r.t), g = r.a ? (t / r.a - 1) * 100 : null;
          return (
            <div key={r.id} style={{ display: "grid", gridTemplateColumns: grid, columnGap: 22, alignItems: "center", borderTop: `1px solid ${HAIR}`, minHeight: 0 }}>
              <div style={{ minWidth: 0 }}><div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.4, ...ellipsis }}>{r.name}</div><div style={{ fontSize: 15, color: MUTE }}>{r.sub}</div></div>
              <div style={{ minWidth: 0 }}>
                {r.a ? <div style={{ height: 14, width: w(r.a), background: GRAY, borderRadius: 4, marginBottom: 5 }} /> : null}
                <div style={{ display: "flex", gap: 3, height: 22, width: w(t) }}>{r.t.map((v, i) => <div key={i} style={{ flex: `${v} 1 0`, background: i ? GREEN2 : GREEN, borderRadius: 4 }} />)}</div>
                {r.parts && <div style={{ display: "flex", gap: 3, width: w(t), fontSize: 16, fontWeight: 600, marginTop: 4, whiteSpace: "nowrap" }}>{r.t.map((v, i) => <span key={i} style={{ flex: `${v} 1 0`, minWidth: 0 }}>{r.parts[i]} {rp(v)}</span>)}</div>}
              </div>
              <span style={{ fontSize: 21, fontWeight: 600, textAlign: "right", color: MUTE, whiteSpace: "nowrap" }}>{r.a ? rp(r.a) : "–"}</span>
              <span style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.9, textAlign: "right", color: GREEN, whiteSpace: "nowrap", lineHeight: 1.1 }}>{rp(t)}{r.parts && <span style={{ display: "block", fontSize: 16, fontWeight: 600, letterSpacing: 0, color: MUTE, marginTop: 3 }}>{r.t.map((v) => `${n2(v)} M`).join(" + ")}</span>}</span>
              <span style={{ fontSize: 20, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap" }}>{g == null ? "" : `${g < 0 ? "−" : "+"}${Math.round(Math.abs(g))}%`}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const bar = "px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl";
const inp = "w-20 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-right";
const parse = (s) => { const v = String(s).trim().replace(",", "."); return v === "" ? null : /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN; };

/** ubah angka target di tempat (super admin), dalam miliar rupiah */
export function TargetEdit({ rows, onSave, onClose }) {
  const [v, setV] = useState(() => Object.fromEntries(rows.map((r) => [r.id, { a: r.a == null ? "" : n2(r.a), t: r.t.map(n2) }])));
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setMsg("");
    const out = Object.fromEntries(rows.map((r) => [r.id, { a: parse(v[r.id].a), t: v[r.id].t.map(parse) }]));
    if (Object.values(out).some((x) => Number.isNaN(x.a) || x.a === 0 || x.t.some((y) => !y))) { setMsg("Isi angka saja, contoh 18,5. Target 2027 tidak boleh kosong."); return; }
    setBusy(true);
    try { await onSave(out); onClose(); } catch (x) { setMsg(x.message || "Gagal menyimpan, coba lagi"); setBusy(false); }
  };
  const set = (id, f) => setV((o) => ({ ...o, [id]: f(o[id]) }));
  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-xl max-h-full overflow-auto text-sm text-slate-300">
        <h3 className="font-bold text-white text-base mb-1">Ubah angka target 2027</h3>
        <p className="mb-3">Dalam miliar rupiah. Kolom 2026 boleh dikosongkan.</p>
        <div className="grid gap-x-3 gap-y-2 items-center" style={{ gridTemplateColumns: "minmax(0,1fr) auto auto" }}>
          <span /><span className="text-right">2026</span><span className="text-right">2027</span>
          {rows.map((r) => r.t.map((_, i) => (
            <React.Fragment key={r.id + i}>
              <span>{i ? "" : `${r.name} (${r.sub.split(" · ")[0]})`}{r.parts ? <span className="block text-slate-400">{r.parts[i]}</span> : null}</span>
              {i ? <span /> : <input className={inp} inputMode="decimal" aria-label={`2026 ${r.id}`} value={v[r.id].a} onChange={(e) => set(r.id, (o) => ({ ...o, a: e.target.value }))} />}
              <input className={inp} inputMode="decimal" aria-label={`2027 ${r.id} ${i + 1}`} value={v[r.id].t[i]} onChange={(e) => set(r.id, (o) => ({ ...o, t: o.t.map((x, k) => (k === i ? e.target.value : x)) }))} />
            </React.Fragment>)))}
        </div>
        {msg && <p className="text-rose-400 mt-3">{msg}</p>}
        <div className="flex justify-end gap-2 mt-4"><button type="button" onClick={onClose} className={bar}>Batal</button><button disabled={busy} className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white font-bold disabled:opacity-40">{busy ? "Menyimpan…" : "Simpan"}</button></div>
      </form>
    </div>
  );
}

/** Layar terakhir: poin overview progress dari direksi */
export function OverviewScreen({ items, from }) {
  return (
    <div style={{ height: "100%", display: "grid", gridTemplateColumns: "400px minmax(0,1fr)", gap: 56, color: INK }}>
      <div style={{ background: GREEN, color: "#fff", borderRadius: 24, padding: "36px 36px 32px", boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ fontSize: 19 }}>Kick Off Meeting 2026</div>
        <div style={{ fontSize: 62, fontWeight: 800, letterSpacing: -2, lineHeight: 1.02 }}>Overview progress 2026</div>
        <div style={{ fontSize: 21, fontWeight: 700 }}>{from}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
        {items.map(([t, s], i) => (
          <div key={t} style={{ flex: s ? "1.35 1 0" : "1 1 0", minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", borderTop: i ? `1px solid ${HAIR}` : "none" }}>
            <div style={{ fontSize: 31, fontWeight: 800, letterSpacing: -0.7, lineHeight: 1.15 }}>{t}</div>
            {s ? <div style={{ fontSize: 23, lineHeight: 1.3, color: GREEN, fontWeight: 600 }}>{s}</div> : null}
          </div>))}
      </div>
    </div>
  );
}
