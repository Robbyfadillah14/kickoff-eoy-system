"use client";
// Sesi review direksi setelah semua plant selesai presentasi: ringkasan → tiap plant → rekap arahan
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../../lib/api";
import { asList } from "../../../lib/reportForm";
import { buildReview } from "../../../lib/presentation/review";
import { DIREKSI_NAME } from "../../../lib/direksi";
import TargetScreen, { TargetEdit, OverviewScreen } from "../../../components/presentation/TargetScreen";
import DeptDeck from "../../../components/presentation/DeptDeck";
import { Stage, EVENT_ORDER } from "../../../components/presentation/EventMode";
import { GroupScreen, PlantScreen, RecapScreen, PhoneView, Welcome } from "../../../components/presentation/ReviewBoard";

const Msg = ({ children }) => <div className="fixed inset-0 z-[60] bg-slate-950 text-slate-300 text-sm flex items-center justify-center p-6 text-center">{children}</div>;
const bar = "px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl disabled:opacity-30";

const canOpen = (u) => u?.role === "SUPER_ADMIN" || u?.role === "REVIEWER";

/** super admin membuat / mengganti PIN yang dipakai direksi di halaman login */
function PinPanel({ onClose }) {
  const [pin, setPin] = useState(""), [msg, setMsg] = useState(""), [ok, setOk] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setMsg("");
    try { await apiFetch("/api/review", { method: "POST", body: JSON.stringify({ pin }) }); setOk(true); } catch (x) { setMsg(x.message); }
  };
  return (
    <div className="fixed inset-0 z-[90] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-sm text-sm text-slate-300">
        <h3 className="font-bold text-white text-base mb-2">PIN Direksi</h3>
        {ok ? <p className="mb-4">PIN tersimpan. Di halaman login, pilih &quot;Direksi (review acara)&quot;, lalu masukkan PIN ini.</p> : (
          <>
            <p className="mb-3">Buat PIN minimal 6 karakter. PIN lama langsung tidak berlaku untuk login baru.</p>
            <input value={pin} onChange={(e) => setPin(e.target.value)} autoFocus autoComplete="off" maxLength={40} aria-label="PIN Direksi" className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-base mb-3" />
            {msg && <p className="text-rose-400 mb-3">{msg}</p>}
          </>)}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={bar}>{ok ? "Selesai" : "Batal"}</button>
          {!ok && <button disabled={pin.trim().length < 6} className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white font-bold disabled:opacity-40">Simpan PIN</button>}
        </div>
      </form>
    </div>
  );
}

export default function ReviewPage() {
  const [user, setUser] = useState(null);
  const [src, setSrc] = useState(null);
  const [notes, setNotes] = useState({});
  const [error, setError] = useState("");
  const [step, setStep] = useState(0); // 0 = semua plant, 1..n = plant, n+1 = rekap arahan, n+2 = target 2027, n+3 = overview progress
  const [dept, setDept] = useState(null);
  const [target, setTarget] = useState(null);
  const [overview, setOverview] = useState([]);
  const [editOpen, setEditOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const [hello, setHello] = useState(false); // sambutan direksi: sekali setiap login
  const incoming = useRef(() => {});
  const saved = useRef(0); // penanda simpan terakhir: hasil muat yang lebih lama tidak boleh menimpa

  useEffect(() => { const q = window.matchMedia("(max-width: 767px), (max-height: 480px)"), f = () => { if (document.activeElement?.tagName !== "TEXTAREA") setPhone(q.matches); }; /* keyboard tablet mengecilkan layar: jangan ganti tampilan saat mengetik */ f(); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);

  useEffect(() => {
    let u = null;
    try { u = JSON.parse(localStorage.getItem("user") || "null"); } catch {}
    if (!u) { window.location.href = "/login"; return; }
    setUser(u);
    if (!canOpen(u)) return;
    try { setHello(u.role === "REVIEWER" && sessionStorage.getItem("sambutan") !== "sudah"); } catch { setHello(u.role === "REVIEWER"); }
    Promise.all([apiFetch("/api/plants"), apiFetch("/api/departments"), apiFetch("/api/reports"), apiFetch("/api/review")]).then(([p, d, r, n]) => {
      const name = new Map(asList(d).map((x) => [String(x.id), x.name]));
      setSrc({ plants: asList(p), reports: asList(r).map((x) => (x.department?.name ? x : { ...x, department: { name: x.departmentName || name.get(String(x.departmentId)) || "" } })) });
      setNotes(n.notes || {});
      setTarget(n.target || null);
      setOverview(n.overview || []);
    }).catch((e) => setError(e.message || "Gagal memuat laporan"));
  }, []);

  // arahan dari HP direksi muncul sendiri di layar acara (dan sebaliknya)
  useEffect(() => {
    if (!src) return;
    let stop = false, t;
    const tick = () => { const at = saved.current; apiFetch("/api/review").then((d) => { if (!stop && at === saved.current) { incoming.current(d.notes || {}); if (d.target) setTarget((o) => (JSON.stringify(o) === JSON.stringify(d.target) ? o : d.target)); } }).catch(() => {}).finally(() => { if (!stop) t = setTimeout(tick, 3000); }); };
    t = setTimeout(tick, 3000);
    return () => { stop = true; clearTimeout(t); };
  }, [src]);

  const review = useMemo(() => (src ? buildReview(src.plants, src.reports, EVENT_ORDER) : null), [src]);
  // arahan baru dari perangkat lain: layar moderator pindah sendiri ke plant itu (kecuali sedang membuka slide, rekap, atau mengetik)
  incoming.current = (next) => {
    const id = Object.keys(next).find((k) => next[k] && next[k] !== notes[k]);
    if (Object.keys(next).some((k) => (next[k] || "") !== (notes[k] || ""))) setNotes(next);
    if (!id || !review || user?.role !== "SUPER_ADMIN" || dept || step > review.plants.length || document.activeElement?.tagName === "TEXTAREA") return;
    const i = review.plants.findIndex((p) => p.id === id);
    if (i >= 0) setStep(i + 1);
  };
  const n = review?.plants.length || 0, plant = step > 0 && step <= n ? review.plants[step - 1] : null;
  const go = useCallback((d) => { setDept(null); setStep((s) => Math.max(0, Math.min(n + 3, s + d))); }, [n]);
  const open = (id) => { setDept(null); setStep(1 + review.plants.findIndex((p) => p.id === id)); };
  const save = async (plantId, text, show) => { saved.current += 1; const r = await apiFetch("/api/review", { method: "POST", body: JSON.stringify({ plantId, text, ...(show ? { show: true } : {}) }) }); saved.current += 1; setNotes((o) => ({ ...o, [plantId]: r.text })); };
  const saveTarget = async (t) => { saved.current += 1; const r = await apiFetch("/api/review", { method: "POST", body: JSON.stringify({ target: t }) }); saved.current += 1; setTarget(r.target); };
  const onShow = user?.role === "REVIEWER" ? (id, text) => save(id, text, true) : undefined; // pop up di layar acara hanya dari akun direksi
  const start = useCallback(() => { setHello(false); try { sessionStorage.setItem("sambutan", "sudah"); } catch {} }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(review.plants.filter((p) => notes[p.id]).map((p) => `${p.name}\n${notes[p.id]}`).join("\n\n")); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {} };

  useEffect(() => {
    const key = (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape" && dept) { setDept(null); return; }
      if (dept) return; // di dalam slide divisi, tombol ditangani deck
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
      else if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [dept, go]);

  if (!user) return <Msg>Memuat…</Msg>;
  if (!canOpen(user)) return <Msg>Review direksi hanya untuk direksi dan super admin.</Msg>;
  if (error) return <Msg>{error}</Msg>;
  if (!review) return <Msg>Menyiapkan ringkasan semua plant…</Msg>;
  const isAdmin = user.role === "SUPER_ADMIN";
  const logout = () => { ["accessToken", "refreshToken", "user"].forEach((k) => localStorage.removeItem(k)); try { sessionStorage.removeItem("sambutan"); } catch {} window.location.href = "/login"; };
  const home = isAdmin ? <Link href="/dashboard" className={bar}>← Dashboard</Link> : <button className={bar} onClick={logout}>Keluar</button>;
  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 flex flex-col">
      <style>{".rv-row:hover{background:rgba(14,116,144,.07)}"}</style>
      <div className="pres-bar pres-top1 flex items-center gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900 text-xs text-slate-300">
        {home}
        {!phone && <>
        <button className={bar} onClick={() => go(-1)} disabled={step === 0}>◀</button>
        <button className={bar} onClick={() => go(1)} disabled={step === n + 3}>▶</button>
        <button className={bar} onClick={() => { setDept(null); setStep(0); }}>Semua plant</button>
        <button className={bar} onClick={() => { setDept(null); setStep(n + 1); }}>Rekap arahan</button>
        {step === n + 1 && <button className={bar} onClick={copy}>{copied ? "✓ Tersalin" : "Salin teks arahan"}</button>}
        <button className={bar} onClick={() => { setDept(null); setStep(n + 2); }}>Target 2027</button>
        <button className={bar} onClick={() => { setDept(null); setStep(n + 3); }}>Overview progress</button>
        {isAdmin && step === n + 2 && target && <button className={bar} onClick={() => setEditOpen(true)}>✏️ Ubah angka</button>}
        {isAdmin && <button className={bar} onClick={() => setPinOpen(true)}>🔑 PIN Direksi</button>}
        <span className="ml-auto">→ plant berikutnya · F = layar penuh</span>
        </>}
      </div>
      <div className="flex-1 min-h-0 relative">
        {dept && plant ? (
          <>
            <DeptDeck key={`${dept}-${plant.id}`} dept={dept} reports={plant.reports} plantId={plant.id} plantName={plant.name} mode={plant.mode} active onEdge={() => setDept(null)} />
            <button type="button" onClick={() => setDept(null)} className="absolute left-16 bottom-2 z-[70] rounded-full bg-slate-900/85 text-white text-sm font-semibold px-4 py-2 shadow-lg">← Kembali ke {plant.name}</button>
          </>
        ) : phone ? (
          <PhoneView review={review} notes={notes} plant={plant} onPlant={open} onBack={() => setStep(0)} onDept={setDept} onSave={save} onShow={onShow} />
        ) : (
          <Stage footer={step === n + 2 ? "TARGET 2027" : step === n + 3 ? "OVERVIEW PROGRESS" : "REVIEW DIREKSI"}>
            {plant ? <PlantScreen review={review} plant={plant} idx={step - 1} note={notes[plant.id] || ""} onDept={setDept} onSave={save} onShow={onShow} />
              : step === 0 ? <GroupScreen review={review} notes={notes} onPlant={open} /> : step === n + 2 && target ? <TargetScreen rows={target} /> : step === n + 3 && overview.length ? <OverviewScreen items={overview} from={DIREKSI_NAME} /> : <RecapScreen review={review} notes={notes} onPlant={open} />}
          </Stage>
        )}
      </div>
      {hello && <Welcome name={DIREKSI_NAME} review={review} onStart={start} />}
      {editOpen && target && <TargetEdit rows={target} onSave={saveTarget} onClose={() => setEditOpen(false)} />}
      {pinOpen && <PinPanel onClose={() => setPinOpen(false)} />}
    </div>
  );
}
