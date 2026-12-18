"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { INK, MUTE, HAIR, TRACK, GOOD, BAD, ellipsis, clamp, idNum } from "./V5Kit.jsx";
import { rpShort, fmtDec } from "../../lib/presentation/gpBrandExcel.js";
import { MON_LABEL } from "../../lib/presentation/opsSummaryExcel.js";

/** Sesi review direksi: ringkasan semua plant → satu plant (divisi + arahan) → rekap arahan */
const ACC = "#0E7490", GREEN = "#047857";
const coName = (p) => (p === "Internusa" ? "Internusa Indonesia" : p);
const paceOf = (s) => (s?.month && s.month < 12 ? (s.month / 12) * 100 : 100);
const colorOf = (pct, pace) => (pct >= 100 ? GOOD : pct >= pace ? ACC : BAD);
const btn = { border: 0, background: "transparent", textAlign: "left", color: "inherit", font: "inherit", cursor: "pointer", padding: 0, minWidth: 0 };
const scoreColor = (ok, total) => (!total ? MUTE : ok === total ? GOOD : BAD);

const Head = ({ sub, title, right }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, paddingBottom: 14, borderBottom: `1px solid ${HAIR}`, flex: "none" }}>
    <div style={{ minWidth: 0 }}><div style={{ fontSize: 17, color: MUTE }}>{sub}</div><div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.8, lineHeight: 1.15 }}>{title}</div></div>
    {right}
  </div>
);

export function GroupScreen({ review, notes, onPlant }) {
  const { source, plants } = review, pace = paceOf(source), W = 120, w = (p) => `${(Math.min(p, W) / W) * 100}%`;
  const grid = "270px minmax(0,1fr) 130px 190px 110px", late = plants.filter((p) => p.ach && p.ach.pct < pace).length, over = plants.filter((p) => p.ach && p.ach.pct >= 100).length;
  const n = plants.reduce((a, p) => a + p.depts.length, 0);
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Head sub={`Review direksi · ${plants.length} plant, ${n} laporan divisi`} title={source ? `${over} plant melewati target, ${late} perlu dikejar.` : "Review semua plant."} />
      <div style={{ display: "grid", gridTemplateColumns: grid, columnGap: 22, fontSize: 15, color: MUTE, padding: "10px 0 2px", flex: "none" }}>
        <span>Plant</span><span>Pencapaian target{source ? `, Jan–${MON_LABEL[source.month - 1]} ${source.year}` : ""}</span><span /><span>Indikator divisi tercapai</span><span>Arahan</span>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridAutoRows: "minmax(0,1fr)" }}>
        {plants.map((p) => (
          <button type="button" key={p.id} onClick={() => onPlant(p.id)} className="rv-row" style={{ ...btn, display: "grid", gridTemplateColumns: grid, columnGap: 22, alignItems: "center", borderTop: `1px solid ${HAIR}` }}>
            <div style={{ minWidth: 0 }}><div style={{ fontSize: 22, fontWeight: 800, ...ellipsis }}>{coName(p.name)}</div><div style={{ fontSize: 15, color: MUTE }}>{p.depts.length} divisi</div></div>
            {p.ach ? (
              <div style={{ minWidth: 0 }}>
                <div style={{ position: "relative", height: 24 }}>
                  <div style={{ position: "absolute", inset: 0, width: w(100), background: TRACK, borderRadius: 6 }} />
                  <div style={{ position: "absolute", inset: 0, width: w(p.ach.pct), background: colorOf(p.ach.pct, pace), borderRadius: 6 }} />
                  {pace < 100 && <div style={{ position: "absolute", left: w(pace), top: -5, bottom: -5, borderLeft: `2px dashed ${INK}`, opacity: 0.55 }} />}
                </div>
                <div style={{ fontSize: 15, color: MUTE, marginTop: 5, ...ellipsis }}>{p.ach.basis} {rpShort(p.ach.actual)} dari {rpShort(p.ach.target)}{p.ach.gp ? ` · gross profit ${fmtDec(p.ach.gp.pct, 1)}%` : ""}</div>
              </div>
            ) : <span style={{ color: MUTE, fontSize: 16 }}>Belum ada angka target</span>}
            <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1, textAlign: "right", color: p.ach ? colorOf(p.ach.pct, pace) : MUTE }}>{p.ach ? `${fmtDec(p.ach.pct, 1)}%` : ""}</span>
            <span style={{ fontSize: 17, color: MUTE }}>{p.total ? <><b style={{ fontSize: 26, color: INK }}>{p.ok}</b> dari {p.total}</> : "Tanpa indikator"}</span>
            <span style={{ fontSize: 16, fontWeight: 700, color: notes[p.id] ? GREEN : MUTE }}>{notes[p.id] ? "✓ Ada" : "Belum"}</span>
          </button>
        ))}
      </div>
      <div style={{ borderTop: `1px solid ${HAIR}`, padding: "10px 0 6px", fontSize: 15, color: MUTE, flex: "none", display: "flex", justifyContent: "space-between", gap: 20 }}>
        <span>Hijau = melewati target{pace < 100 ? ", biru = sesuai jalur" : ""}, merah = tertinggal. Sumber: ringkasan Direktur Operasional.</span>{pace < 100 && <span>Garis putus-putus = posisi ideal akhir {MON_LABEL[source.month - 1]} ({fmtDec(pace, 0)}%)</span>}
      </div>
    </div>
  );
}

const missText = (x) => `${x.label}${x.value ? ` ${idNum(x.value)}` : ""}${x.value && x.target ? ` (target ${x.target})` : ""}`;
function DeptCard({ d, p, dense, onOpen }) {
  const main = d.missed.length ? d.missed.map(missText).join("; ") : d.total ? "Semua indikator tercapai" : d.code === "SALES" && p.ach ? `${p.ach.basis} ${rpShort(p.ach.actual)} dari ${rpShort(p.ach.target)}` : d.code === "OPS_DIR" ? "Catatan dan arahan direktur operasional" : "Tanpa indikator target, buka slide untuk isinya";
  const fs = dense ? 14 : 16, one = { ...ellipsis, flex: "none" };
  return (
    <button type="button" onClick={onOpen} className="rv-row" style={{ ...btn, borderTop: `1px solid ${HAIR}`, padding: dense ? "2px 4px" : "8px 4px", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: dense ? "center" : "flex-start" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, width: "100%", flex: "none", lineHeight: 1.15 }}>
        <span style={{ fontSize: dense ? 18 : 21, fontWeight: 800, ...ellipsis }}>{d.name}</span>
        {d.total ? <b style={{ fontSize: dense ? 17 : 21, color: scoreColor(d.ok, d.total), whiteSpace: "nowrap" }}>{d.ok}/{d.total}</b> : d.code === "SALES" && p.ach ? <b style={{ fontSize: dense ? 17 : 21, color: colorOf(p.ach.pct, p.pace) }}>{fmtDec(p.ach.pct, 1)}%</b> : null}
      </div>
      <div style={{ fontSize: fs, lineHeight: 1.3, color: d.missed.length ? BAD : MUTE, width: "100%", ...(dense || d.plan ? one : { ...clamp(3), flex: "none" }) }}>{main}</div>
      {d.plan ? <div style={{ fontSize: fs, lineHeight: 1.3, width: "100%", marginTop: dense ? 0 : 3, ...(dense ? one : { ...clamp(2), flex: "none" }) }}><b>2027</b> {d.plan}</div> : null}
    </button>
  );
}

/** kotak arahan: klik untuk mengetik, tersimpan saat klik di luar kotak atau tombol Simpan */
function NoteBox({ plantId, text, onSave, onShow }) {
  const [shown, setShown] = useState(""); // "" | kirim | ok | gagal
  const [edit, setEdit] = useState(false), [val, setVal] = useState(text), [state, setState] = useState("");
  const ref = useRef(null), view = useRef(null), busy = useRef(false), base = useRef(text); // base = isi saat mulai mengetik

  useEffect(() => { if (!edit && state !== "gagal") setVal(text); }, [text, edit, state]);
  useEffect(() => { if (edit) { const el = ref.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); } }, [edit]);
  useLayoutEffect(() => { const el = view.current; if (!el) return; let fs = 28; el.style.fontSize = `${fs}px`; while (fs > 14 && el.scrollHeight > el.clientHeight + 1) { fs -= 1; el.style.fontSize = `${fs}px`; } }, [val, edit]);
  const latest = useRef(val), wantClose = useRef(false);
  latest.current = val;
  // simpan isi terakhir; close = kotak ditutup setelah tersimpan. Gagal = tulisan tetap ada dan dicoba lagi otomatis
  const persist = async (close) => {
    if (close) wantClose.current = true;
    if (busy.current) return;
    busy.current = true;
    const changed = () => latest.current.trim() !== base.current.trim();
    try {
      if (changed()) { setState("simpan"); do { const v = latest.current; await onSave(plantId, v); base.current = v; } while (wantClose.current && changed()); setState("ok"); }
      if (wantClose.current) setEdit(false);
    } catch { setState("gagal"); } finally { busy.current = false; wantClose.current = false; }
  };
  const save = () => persist(true);
  const show = async () => {
    const v = latest.current.trim(); if (!v || shown === "kirim") return;
    setShown("kirim");
    try { await onShow(plantId, v); base.current = v; setState("ok"); setEdit(false); setShown("ok"); setTimeout(() => setShown(""), 4000); } catch { setShown("gagal"); }
  };
  // tersimpan sendiri begitu berhenti mengetik, tanpa perlu menekan Simpan
  useEffect(() => { if (!edit || val.trim() === base.current.trim()) return; const t = setTimeout(() => persist(false), 1200); return () => clearTimeout(t); }, [val, edit, state]);
  const same = val.trim() === base.current.trim();
  return (
    <div style={{ background: GREEN, color: "#fff", borderRadius: 20, padding: "22px 24px", display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flex: "none" }}>
        <span style={{ fontSize: 22, fontWeight: 800 }}>Arahan direksi</span>
        {edit && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={save} style={{ ...btn, background: "#fff", color: GREEN, borderRadius: 99, padding: "6px 16px", fontSize: 15, fontWeight: 800 }}>{state === "simpan" ? "Menyimpan…" : state === "ok" && same ? "✓ Selesai" : "Simpan"}</button>}
      </div>
      {edit ? (
        <textarea ref={ref} value={val} maxLength={600} onChange={(e) => setVal(e.target.value)} onBlur={save} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && e.ctrlKey) save(); }} aria-label="Arahan direksi" placeholder="Ketik arahan di sini. Tersimpan sendiri."
          style={{ flex: 1, minHeight: 0, marginTop: 12, resize: "none", border: 0, outline: "2px solid rgba(255,255,255,.55)", borderRadius: 12, background: "rgba(255,255,255,.12)", color: "#fff", font: "inherit", fontSize: 21, lineHeight: 1.35, padding: 14, boxSizing: "border-box", width: "100%" }} />
      ) : (
        <button type="button" onClick={() => { base.current = text; setState(""); setEdit(true); }} style={{ ...btn, flex: 1, minHeight: 0, marginTop: 12, display: "flex", width: "100%" }}>
          {val ? <div ref={view} style={{ flex: 1, height: "100%", overflow: "hidden", fontWeight: 700, lineHeight: 1.3, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{val}</div> : <span style={{ fontSize: 18, opacity: 0.9 }}>Klik di sini untuk mengetik arahan</span>}
        </button>
      )}
      {onShow && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={show} disabled={!val.trim()} style={{ ...btn, flex: "none", marginTop: 12, width: "100%", boxSizing: "border-box", textAlign: "center", background: val.trim() ? "#fff" : "rgba(255,255,255,.25)", color: val.trim() ? GREEN : "#fff", borderRadius: 99, padding: "13px 16px", fontSize: 18, fontWeight: 800 }}>{shown === "kirim" ? "Mengirim…" : shown === "ok" ? "✓ Terkirim ke layar acara" : shown === "gagal" ? "Gagal terkirim, ketuk lagi" : "Tampilkan di layar acara"}</button>}
      {state === "gagal" && <div style={{ fontSize: 15, fontWeight: 700, marginTop: 8, flex: "none" }}>Belum tersimpan, sedang dicoba lagi. Tulisan masih aman di sini.</div>}
    </div>
  );
}

export function PlantScreen({ review, plant, note, idx, onDept, onSave, onShow }) {
  const pace = paceOf(review.source), p = { ...plant, pace }, dense = p.depts.length > 8, rows = Math.ceil(p.depts.length / 2), bad = p.depts.filter((d) => d.missed.length).length;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Head sub={`Review direksi · plant ${idx + 1} dari ${review.plants.length}`} title={coName(p.name)}
        right={<div style={{ display: "flex", gap: 34, flex: "none", textAlign: "right" }}>
          {p.total > 0 && <div><div style={{ fontSize: 15, color: MUTE }}>Indikator tercapai</div><div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.8 }}>{p.ok} dari {p.total}</div></div>}
          {p.ach && <div><div style={{ fontSize: 15, color: MUTE }}>{p.ach.basis} terhadap target</div><div style={{ fontSize: 32, fontWeight: 800, letterSpacing: -0.8, color: colorOf(p.ach.pct, pace) }}>{fmtDec(p.ach.pct, 1)}%</div></div>}
        </div>} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0,1fr) 350px", gap: 30, padding: "12px 0 8px" }}>
        <div style={{ minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 15, color: MUTE, paddingBottom: 6, flex: "none" }}>{p.total ? (bad ? `${bad} dari ${p.depts.length} divisi punya indikator yang belum tercapai.` : "Semua indikator bertarget tercapai.") : ""} Klik divisi untuk membuka slide-nya.</div>
          <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: p.depts.length > 1 ? "repeat(2, minmax(0,1fr))" : "minmax(0,1fr)", gridTemplateRows: `repeat(${Math.max(rows, 4)}, minmax(0,1fr))`, gridAutoFlow: "column", columnGap: 28 }}>
            {p.depts.map((d) => <DeptCard key={d.code} d={d} p={p} dense={dense} onOpen={() => onDept(d.code)} />)}
          </div>
        </div>
        <NoteBox key={p.id} plantId={p.id} text={note} onSave={onSave} onShow={onShow} />
      </div>
    </div>
  );
}

function FitText({ text }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; let fs = 27; el.style.fontSize = `${fs}px`; while (fs > 12 && el.scrollHeight > el.clientHeight + 1) { fs -= 1; el.style.fontSize = `${fs}px`; } }, [text]);
  return <div ref={ref} style={{ flex: 1, minHeight: 0, overflow: "hidden", fontWeight: 700, lineHeight: 1.28, marginTop: 8, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{text}</div>;
}

export function RecapScreen({ review, notes, onPlant }) {
  const n = review.plants.filter((p) => notes[p.id]).length;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <Head sub="Review direksi · penutup" title="Arahan untuk setiap plant" right={<div style={{ fontSize: 18, color: MUTE, whiteSpace: "nowrap" }}><b style={{ color: GREEN, fontSize: 26 }}>{n}</b> dari {review.plants.length} plant</div>} />
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gridAutoRows: "minmax(0,1fr)", gap: 18, padding: "18px 0 10px" }}>
        {review.plants.map((p) => notes[p.id] ? (
          <button type="button" key={p.id} onClick={() => onPlant(p.id)} style={{ ...btn, background: GREEN, color: "#fff", borderRadius: 20, padding: "20px 24px", display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
            <span style={{ fontSize: 19, fontWeight: 700, opacity: 0.9, flex: "none" }}>{coName(p.name)}</span><FitText text={notes[p.id]} />
          </button>
        ) : (
          <button type="button" key={p.id} onClick={() => onPlant(p.id)} style={{ ...btn, border: `2px dashed ${HAIR}`, borderRadius: 20, padding: "20px 24px", display: "flex", flexDirection: "column", color: MUTE }}>
            <span style={{ fontSize: 19, fontWeight: 700, color: INK }}>{coName(p.name)}</span><span style={{ fontSize: 18, marginTop: 8 }}>Belum ada arahan</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** tampilan HP: daftar plant → divisi + kotak arahan, huruf besar, tanpa panggung slide */
export function PhoneView({ review, notes, plant, onPlant, onBack, onDept, onSave, onShow }) {
  const pace = paceOf(review.source);
  const wrap = { height: "100%", overflow: "auto", background: "#FBFAF8", color: "#1F1A1A", padding: "18px 18px 40px", fontFamily: "ui-sans-serif, system-ui, 'Segoe UI', sans-serif", boxSizing: "border-box" };
  if (!plant) return (
    <div style={wrap}>
      <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>Review semua plant</div>
      <div style={{ fontSize: 16, color: MUTE, margin: "4px 0 14px" }}>Ketuk plant untuk menulis arahan.</div>
      {review.plants.map((p) => (
        <button type="button" key={p.id} onClick={() => onPlant(p.id)} style={{ ...btn, width: "100%", borderTop: `1px solid ${HAIR}`, padding: "14px 0", display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, alignItems: "center" }}>
          <span style={{ minWidth: 0 }}><b style={{ display: "block", fontSize: 19 }}>{coName(p.name)}</b><span style={{ fontSize: 15, color: MUTE }}>{p.total ? `${p.ok} dari ${p.total} indikator tercapai` : `${p.depts.length} divisi`}</span>{notes[p.id] && <b style={{ display: "block", fontSize: 15, color: GREEN }}>✓ Arahan ada</b>}</span>
          <b style={{ fontSize: 24, color: p.ach ? colorOf(p.ach.pct, pace) : MUTE }}>{p.ach ? `${fmtDec(p.ach.pct, 1)}%` : "–"}</b>
        </button>))}
    </div>
  );
  const p = { ...plant, pace };
  return (
    <div style={wrap}>
      <button type="button" onClick={onBack} style={{ ...btn, fontSize: 16, color: ACC, fontWeight: 700, padding: "6px 0" }}>← Semua plant</button>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, margin: "4px 0 12px" }}><b style={{ fontSize: 25, letterSpacing: -0.5 }}>{coName(p.name)}</b>{p.ach && <b style={{ fontSize: 25, color: colorOf(p.ach.pct, pace) }}>{fmtDec(p.ach.pct, 1)}%</b>}</div>
      <div style={{ height: onShow ? 330 : 250, display: "grid" }}><NoteBox key={p.id} plantId={p.id} text={notes[p.id] || ""} onSave={onSave} onShow={onShow} /></div>
      <div style={{ fontSize: 15, color: MUTE, margin: "18px 0 6px" }}>Ketuk divisi untuk membuka slide-nya.</div>
      {p.depts.map((d) => <div key={d.code} style={{ display: "grid" }}><DeptCard d={d} p={p} onOpen={() => onDept(d.code)} /></div>)}
    </div>
  );
}

const sapa = (h) => (h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam");
const shortName = (p) => p.replace(/^Ekasurya /, "").replace(/ Indonesia$/, "");

/** layar sambutan setelah direksi login: nama + pencapaian tiap plant sebagai batang yang tumbuh */
export function Welcome({ name, review, onStart }) {
  const n = review.plants.reduce((a, p) => a + p.depts.length, 0), top = Math.max(100, ...review.plants.map((p) => p.ach?.pct || 0));
  useEffect(() => { const k = (e) => { if (e.key === "Enter" || e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); e.stopImmediatePropagation(); onStart(); } }; window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true); }, [onStart]);
  return (
    <div className="wl">
      <style>{`
.wl{position:absolute;inset:0;z-index:75;background:#064E3B;color:#fff;display:flex;flex-direction:column;justify-content:space-between;gap:24px;overflow:hidden auto;padding:clamp(28px,6vw,84px) clamp(22px,6vw,96px) 0;box-sizing:border-box;font-family:ui-sans-serif,system-ui,'Segoe UI',sans-serif}
.wl-hi{font-size:clamp(22px,2.6vw,38px);font-weight:500;color:#A7F3D0}
.wl-nm{font-size:clamp(46px,8.4vw,132px);font-weight:800;letter-spacing:-.035em;line-height:1;margin:.12em 0 .32em;text-wrap:balance}
.wl-tx{font-size:clamp(18px,1.7vw,26px);line-height:1.45;max-width:34em;margin-bottom:28px}
.wl-go{background:#fff;color:#064E3B;border:0;border-radius:99px;font-size:clamp(18px,1.5vw,22px);font-weight:800;padding:14px 30px;cursor:pointer}
.wl-go:focus-visible{outline:3px solid #A7F3D0;outline-offset:3px}
.wl-bars{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:clamp(6px,1.2vw,20px);height:clamp(150px,30vh,300px);align-items:end;flex:none}
.wl-col{display:flex;flex-direction:column;justify-content:flex-end;height:100%;min-width:0}
.wl-lb{font-size:clamp(11px,1.25vw,19px);font-weight:600;margin-bottom:8px;line-height:1.25}
.wl-lb b{display:block;font-size:clamp(14px,1.9vw,30px);font-weight:800;letter-spacing:-.02em}
.wl-bar{background:#10B981;border-radius:10px 10px 0 0;transform-origin:bottom}
@keyframes wl-up{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}
@keyframes wl-grow{from{transform:scaleY(0)}to{transform:none}}
.wl-a{animation:wl-up .7s cubic-bezier(.2,.8,.2,1) both}.wl-bar{animation:wl-grow 1.1s cubic-bezier(.2,.8,.2,1) both}
@media(prefers-reduced-motion:reduce){.wl-a,.wl-bar{animation:none}}`}</style>
      <div>
        <div className="wl-hi wl-a">{sapa(new Date().getHours())},</div>
        <div className="wl-nm wl-a" style={{ animationDelay: ".12s" }}>{name}</div>
        <div className="wl-tx wl-a" style={{ animationDelay: ".3s" }}>{review.plants.length} plant dan {n} laporan divisi siap Bapak review. Arahan Bapak bisa langsung ditampilkan di layar acara.</div>
        <button type="button" onClick={onStart} className="wl-go wl-a" style={{ animationDelay: ".45s" }}>Mulai review</button>
      </div>
      <div className="wl-bars">
        {review.plants.map((p, i) => (
          <div key={p.id} className="wl-col">
            <div className="wl-lb wl-a" style={{ animationDelay: `${0.8 + i * 0.1}s` }}><b>{p.ach ? `${fmtDec(p.ach.pct, 0)}%` : "–"}</b>{shortName(p.name)}</div>
            <div className="wl-bar" style={{ height: `${((p.ach?.pct || 0) / top) * 68}%`, animationDelay: `${0.4 + i * 0.1}s` }} />
          </div>))}
      </div>
    </div>
  );
}
