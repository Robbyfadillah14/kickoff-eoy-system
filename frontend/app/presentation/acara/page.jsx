"use client";
// frontend/app/presentation/acara/page.jsx — Mode Acara: semua divisi operasional berurutan (rundown → jeda → deck divisi → … → selesai)
import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "../../../lib/api";
import { salesModeOf } from "../../../lib/presentation/kpi";
import { resolveDepartment, reportFilled } from "../../../lib/presentation";
import { asList } from "../../../lib/reportForm";
import DeptDeck from "../../../components/presentation/DeptDeck";
import { EVENT_ORDER, Stage, RundownScreen, JedaScreen, DoneScreen, loadSettings, saveSettings, minutesOf, scheduleOf, orderFor, DEFAULT_MIN } from "../../../components/presentation/EventMode";

function Screen({ children }) {
  return <div className="fixed inset-0 z-[60] bg-slate-950 text-slate-400 text-sm flex items-center justify-center p-6 text-center">{children}</div>;
}

// langkah: 0 = rundown; lalu tiap divisi 2 langkah (jeda, deck); terakhir = selesai
const lastOf = (n) => 1 + n * 2;
const infoOf = (s, n) => (s <= 0 ? { kind: "rundown" } : s >= lastOf(n) ? { kind: "done" } : { kind: (s - 1) % 2 === 0 ? "jeda" : "deck", idx: Math.floor((s - 1) / 2) });
const fmt = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

function SettingsPanel({ settings, onSave, onClose, withData, plantId, plantName }) {
  const [start, setStart] = useState(settings.start || "");
  const [hid, setHid] = useState(() => settings.hidden?.[plantId] || []);
  const [mins, setMins] = useState(() => Object.fromEntries(EVENT_ORDER.map((d) => [d.code, String(minutesOf(settings, d.code))])));
  const save = () => { onSave({ start: start.trim(), hidden: { ...(settings.hidden || {}), [plantId]: hid }, minutes: Object.fromEntries(Object.entries(mins).map(([k, v]) => [k, Number(v) > 0 ? Number(v) : DEFAULT_MIN])) }); onClose(); };
  return (
    <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-2xl max-h-[90vh] overflow-auto text-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-white">Pengaturan Mode Acara</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">✕</button>
        </div>
        <label className="block text-xs text-slate-400 mb-1">Jam mulai acara (contoh 09.00) — kosongkan bila belum pasti</label>
        <input value={start} onChange={(e) => setStart(e.target.value)} placeholder="09.00" className="w-40 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white mb-4" />
        <div className="text-xs text-slate-400 mb-2">Durasi per divisi (menit) · centang = ikut tampil di {plantName || "plant ini"}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
          {EVENT_ORDER.map((d) => { const has = withData.has(d.code), on = has && !hid.includes(d.code); return (
            <div key={d.code} className={`flex items-center gap-2 ${has ? "" : "opacity-40"}`} title={has ? "" : "Belum ada laporan divisi ini di plant ini"}>
              <input type="checkbox" disabled={!has} checked={on} onChange={() => setHid(on ? [...hid, d.code] : hid.filter((c) => c !== d.code))} className="accent-cyan-500" />
              <span className="w-2 h-2 rounded-full" style={{ background: d.phase.color }} />
              <span className="flex-1 text-slate-200 text-xs">{d.name}{has ? "" : " · belum ada laporan"}</span>
              <input type="number" min="1" value={mins[d.code]} onChange={(e) => setMins({ ...mins, [d.code]: e.target.value })} className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-white text-right text-xs" />
            </div>); })}
        </div>
        <p className="text-[11px] text-slate-500 mt-3">Divisi yang belum punya laporan di plant ini otomatis tidak dipanggil. Disimpan di browser ini saja (laptop yang dipakai saat acara).</p>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 text-xs">Batal</button>
          <button onClick={save} className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs">Simpan</button>
        </div>
      </div>
    </div>
  );
}

function AcaraContent() {
  const sp = useSearchParams();
  const [user, setUser] = useState(null);
  const [plants, setPlants] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [reports, setReports] = useState([]);
  const [plantId, setPlantId] = useState(sp.get("plantId") || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);
  const [settings, setSettings] = useState({ start: "", minutes: {}, hidden: {} });
  const [showSet, setShowSet] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let u = null;
    try { u = JSON.parse(localStorage.getItem("user") || "null"); } catch {}
    if (!u) { window.location.href = "/login"; return; }
    setUser(u);
    setSettings(loadSettings());
    if (u.role !== "SUPER_ADMIN" && u.plantId) setPlantId(u.plantId);
    apiFetch("/api/plants").then((d) => setPlants(asList(d))).catch(() => {});
    apiFetch("/api/departments").then((d) => setDepartments(asList(d))).catch(() => {});
  }, []);

  const isSuper = user?.role === "SUPER_ADMIN";
  useEffect(() => { if (isSuper && !plantId && plants.length) setPlantId((plants.find((p) => p.isHolding) || plants[0]).id); }, [isSuper, plantId, plants]);
  useEffect(() => {
    if (!user || !plantId) return;
    setLoading(true); setError("");
    apiFetch(`/api/reports?${new URLSearchParams({ plantId })}`)
      .then((d) => setReports(asList(d)))
      .catch((e) => setError(e.message || "Gagal memuat laporan"))
      .finally(() => setLoading(false));
  }, [user, plantId]);

  const deptById = useMemo(() => new Map(departments.map((d) => [String(d.id), d])), [departments]);
  const normalized = useMemo(() => reports.map((r) => (r.department?.name ? r : { ...r, department: { name: r.departmentName || deptById.get(String(r.departmentId))?.name || "" } })), [reports, deptById]);
  const mode = useMemo(() => {
    return salesModeOf(normalized.filter((r) => resolveDepartment(r.department)?.code === "SALES")); // tahun terbaru; kosong = Omzet
  }, [normalized]);
  const plantName = plants.find((p) => String(p.id) === String(plantId))?.name || "";
  // divisi yang punya laporan di plant ini (tahun mana pun)
  const withData = useMemo(() => new Set(normalized.filter((r) => String(r.plantId ?? r.plant?.id ?? plantId) === String(plantId) && reportFilled(r)).map((r) => resolveDepartment(r.department)?.code).filter(Boolean)), [normalized, plantId]); // hanya divisi yang benar-benar mengisi
  const order = useMemo(() => orderFor(withData, settings, plantId), [withData, settings, plantId]);
  const N = order.length, LAST = lastOf(N);

  const info = infoOf(step, N);
  useEffect(() => { if (step > LAST) setStep(LAST); }, [step, LAST]);
  const go = useCallback((d) => setStep((s) => Math.max(0, Math.min(LAST, s + d))), [LAST]);
  const jumpTo = (idx) => setStep(1 + idx * 2);

  // arahan direksi untuk layar penutup plant ini (dimuat ulang selama layar penutup terbuka)
  const [note, setNote] = useState("");
  useEffect(() => {
    setNote("");
    if (info.kind !== "done" || !plantId || !isSuper) return;
    let stop = false, t;
    const tick = () => apiFetch("/api/review").then((d) => { if (!stop) setNote(d.notes?.[plantId] || ""); }).catch(() => {}).finally(() => { if (!stop) t = setTimeout(tick, 3000); });
    tick();
    return () => { stop = true; clearTimeout(t); };
  }, [info.kind, plantId, isSuper]);

  // pop up arahan direksi terbuka: timer divisi berhenti dulu
  const [held, setHeld] = useState(false);
  useEffect(() => { const f = (e) => setHeld(!!e.detail); window.addEventListener("direksi-popup", f); return () => window.removeEventListener("direksi-popup", f); }, []);

  // timer: mulai dari 0 tiap masuk deck divisi
  useEffect(() => { setElapsed(0); setPaused(false); }, [step]);
  useEffect(() => {
    if (info.kind !== "deck" || paused || held) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [info.kind, paused, held, step]);

  // rundown / jeda / selesai: panah & clicker pindah langkah (di deck divisi, DeckShell yang menangani)
  useEffect(() => {
    if (info.kind === "deck" || showSet) return;
    const onKey = (e) => {
      const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
      else if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [info.kind, showSet, go]);

  if (!user) return <Screen>Memuat Mode Acara…</Screen>;
  if (!isSuper) return <Screen>Mode Acara hanya untuk akun super admin.</Screen>;

  const cur = info.idx != null ? order[info.idx] : null;
  const nx = info.kind === "rundown" ? order[0] : info.idx != null ? order[info.idx + 1] : null;
  const limit = cur ? minutesOf(settings, cur.code) * 60 : 0;
  const over = info.kind === "deck" && elapsed > limit;
  const near = info.kind === "deck" && !over && elapsed > limit - 60;
  const sched = scheduleOf(settings, order);

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950 text-white flex flex-col font-sans">
      <div className="flex items-center gap-3 px-3 py-2 border-b border-slate-800 bg-slate-900/90 pres-bar pres-top1">
        <Link href="/dashboard" className="px-3 py-1.5 bg-slate-800 border border-slate-700 hover:border-cyan-500/50 text-xs text-slate-300 hover:text-cyan-400 rounded-xl transition">← Dashboard</Link>
        <span className="text-[11px] font-extrabold tracking-[0.18em]" style={{ color: cur?.phase.color || "#22d3ee" }}>MODE ACARA</span>
        <span className="text-sm font-bold whitespace-nowrap">{info.kind === "rundown" ? "Rundown" : info.kind === "done" ? "Selesai" : `${String(info.idx + 1).padStart(2, "0")}/${N} · ${cur.name}`}</span>
        <div className="flex-1 flex gap-[3px] mx-2 min-w-[120px]">
          {order.map((d, k) => (
            <button key={d.code} title={`${String(k + 1).padStart(2, "0")} · ${d.name}${sched[k] ? ` · ${sched[k]}` : ""}`} onClick={() => jumpTo(k)}
              className="h-1.5 flex-1 rounded-full cursor-pointer focus:outline-none" style={{ background: info.idx != null && k <= info.idx || info.kind === "done" ? d.phase.color : "#334155", opacity: info.idx != null && k < info.idx ? 0.45 : 1 }} />
          ))}
        </div>
        {nx && <span className="text-xs text-slate-400 whitespace-nowrap hidden lg:inline">berikutnya: <b className="text-slate-200">{nx.name}</b></span>}
        {info.kind === "deck" && (
          <button onClick={() => setPaused((p) => !p)} title="Klik untuk jeda / lanjut timer"
            className={`px-3 py-1 rounded-lg font-extrabold tabular-nums text-sm ${over ? "bg-rose-600 text-white" : near ? "bg-amber-300 text-amber-950" : "bg-slate-800 text-slate-100"}`}>
            {paused ? "⏸ " : "⏱ "}{fmt(elapsed)} / {fmt(limit)}
          </button>
        )}
        <button onClick={() => go(info.kind === "deck" ? -1 : -2)} disabled={step === 0} className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs disabled:opacity-30" title="Divisi sebelumnya">◀ Divisi</button>
        <button onClick={() => setStep((s) => { const i = infoOf(s, N); return i.kind === "rundown" ? 1 : i.kind === "done" ? s : Math.min(LAST, 1 + (i.idx + 1) * 2); })} disabled={info.kind === "done"} className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs disabled:opacity-30" title="Divisi berikutnya">Divisi ▶</button>
        <button onClick={() => setShowSet(true)} className="px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs" title="Jam mulai & durasi">⚙</button>
        <select value={plantId} onChange={(e) => { setPlantId(e.target.value); setStep(0); }} className="bg-slate-800 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-cyan-400 focus:outline-none">
          {plants.map((p) => <option key={p.id} value={p.id}>{p.name || p.code}</option>)}
        </select>
      </div>

      <div className="flex-1 min-h-0">
        {error ? <Screen>{error}</Screen>
          : loading || !plantId ? <Screen>Menyiapkan Mode Acara {plantName && `· ${plantName}`}…</Screen>
          : !N ? <Screen>Belum ada laporan divisi di {plantName || "plant ini"}.</Screen>
          : info.kind === "rundown" ? <Stage><RundownScreen settings={settings} plantName={plantName} order={order} /></Stage>
          : info.kind === "done" ? <Stage><DoneScreen plantName={plantName} order={order} note={note} /></Stage>
          : info.kind === "jeda" ? <Stage><JedaScreen idx={info.idx} settings={settings} order={order} /></Stage>
          : <DeptDeck key={`${cur.code}-${plantId}`} dept={cur.code} reports={normalized} plantId={plantId} plantName={plantName} mode={mode} active={!showSet} onEdge={go} />}
      </div>
      {showSet && <SettingsPanel withData={withData} plantId={plantId} plantName={plantName} settings={settings} onSave={(s) => { setSettings(s); saveSettings(s); }} onClose={() => setShowSet(false)} />}
    </div>
  );
}

export default function AcaraPage() {
  return (
    <Suspense fallback={<Screen>Memuat Mode Acara…</Screen>}>
      <AcaraContent />
    </Suspense>
  );
}
