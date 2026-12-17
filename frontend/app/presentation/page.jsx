"use client";
// frontend/app/presentation/page.jsx — hub presentasi
// Akun divisi: langsung ke presentasi divisinya sendiri. Superadmin: seluruh divisi, dikelompokkan per klaster.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../lib/api";
import { CLUSTERS, DEPARTMENTS, resolveDepartment, isDirector, allowedClusterIds } from "../../lib/presentation";
import { asList, pickUserDept } from "../../lib/reportForm";
import { PHASES } from "../../components/presentation/EventMode";

const TONE = {
  COMMERCIAL: { icon: "📈", text: "text-cyan-400", border: "hover:border-cyan-500" },
  DIGITAL_MARKETING: { icon: "🎯", text: "text-blue-400", border: "hover:border-blue-500" },
  PRODUCT_DEVELOPMENT: { icon: "🚀", text: "text-cyan-300", border: "hover:border-cyan-400" },
  FINANCIAL: { icon: "💰", text: "text-emerald-400", border: "hover:border-emerald-500" },
  OPERATIONAL_HOSPITALITY: { icon: "⚙️", text: "text-blue-300", border: "hover:border-blue-400" },
};
const NOTE = {
  COMMERCIAL: "Omzet vs profit, customer, dan roadmap 2024 – 2026.",
  DIGITAL_MARKETING: "Campaign, lead generation, dan pertumbuhan digital.",
  PRODUCT_DEVELOPMENT: "Riset, launching produk baru, dan pengujian sampel.",
  FINANCIAL: "Uang: AR/AP, akuntansi, pajak, dan admin tukar faktur.",
  OPERATIONAL_HOSPITALITY: "Non-uang: pengadaan, ekspor-impor, logistik, dokumen, dan SDM.",
};

// tahun mulai dihitung per plant: Ugo Indonesia berdiri 16 Des 2024 (2024 hanya ±2 minggu), jadi dihitung mulai 2025
const PLANT_START = [[/\bugo\b/i, 2025]];
const plantStartYear = (name) => (PLANT_START.find(([re]) => re.test(String(name || ""))) || [null, 2024])[1];

export default function PresentationIndexPage() {
  const [user, setUser] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [plants, setPlants] = useState([]);
  const [reports, setReports] = useState(null); // ringkas: id, year, plantId, department
  const [pick, setPick] = useState("");

  useEffect(() => {
    let u = null;
    try { u = JSON.parse(localStorage.getItem("user") || "null"); } catch {}
    if (!u) { window.location.href = "/login"; return; }
    if (u?.group) { window.location.replace("/presentation/dept"); return; } // sesi Ekasurya Group: hanya laporan grup
    setUser(u);
    apiFetch("/api/departments").then((d) => setDepartments(asList(d))).catch(() => {}).finally(() => setLoaded(true));
    if (u.role === "SUPER_ADMIN") {
      apiFetch("/api/plants").then((d) => setPlants(asList(d))).catch(() => setPlants([]));
      apiFetch("/api/reports?lite=1").then((d) => setReports(asList(d))).catch(() => setReports([]));
    }
  }, []);

  const isSuper = user?.role === "SUPER_ADMIN";
  const own = useMemo(() => (user && !isSuper ? pickUserDept(user, departments) : null), [user, isSuper, departments]);
  const director = !!user && !isSuper && isDirector(user, own?.name);
  const seeAll = isSuper || director; // direktur: ringkasan Financial & Operational saja
  const plantQ = !isSuper && user?.plantId ? `&plantId=${user.plantId}` : "";
  const deckHref = (d) => `/presentation/dept?deptId=${d.id}${plantQ}`;

  const known = useMemo(() => departments.filter((d) => resolveDepartment(d.name)), [departments]);
  const groups = useMemo(() => (isSuper ? Object.keys(CLUSTERS) : allowedClusterIds(user, own?.name)).map((c) => ({
    id: c,
    depts: DEPARTMENTS.filter((r) => r.cluster === c).map((r) => known.find((d) => resolveDepartment(d.name)?.code === r.code)).filter(Boolean),
  })).filter((g) => g.depts.length), [known, isSuper, user, own]);

  // kesiapan tiap plant: divisi yang punya laporan; "lengkap" = ada laporan 2024, 2025 dan 2026
  const ready = useMemo(() => {
    const out = new Map();
    for (const r of reports || []) {
      const pid = String(r.plantId ?? r.plant?.id ?? "");
      const code = resolveDepartment(r.department?.name || r.departmentName || "")?.code;
      if (!pid || !code || r.filled === false) continue; // laporan kosong (belum diisi) tidak dihitung
      if (!out.has(pid)) out.set(pid, new Map());
      const m = out.get(pid);
      if (!m.has(code)) m.set(code, { code, deptId: r.departmentId ?? r.department?.id, years: new Set() });
      m.get(code).years.add(Number(r.year));
    }
    return out;
  }, [reports]);
  const plantCards = useMemo(() => plants.map((p) => {
    const m = ready.get(String(p.id)) || new Map();
    const from = plantStartYear(p.name), need = [2024, 2025, 2026].filter((y) => y >= from); // plant yang berdiri belakangan tidak dituntut tahun sebelumnya
    const divs = PHASES.flatMap((ph) => ph.codes.filter((c) => m.has(c)).map((c) => ({ ...m.get(c), phase: ph, full: need.every((y) => m.get(c).years.has(y)), missing: need.filter((y) => !m.get(c).years.has(y)) })));
    const full = divs.filter((d) => d.full).length;
    return { id: String(p.id), name: p.name, divs, full, total: divs.length, from, pct: divs.length ? Math.round((full / divs.length) * 100) : 0 };
  }), [plants, ready]);
  const chosen = plantCards.find((p) => p.id === pick) || plantCards.find((p) => p.total) || null;

  if (!user) return <div className="min-h-screen bg-slate-950 p-6 text-slate-400 text-sm">Memuat presentasi…</div>;

  if (isSuper) return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="text-center space-y-2">
        <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/30">PT Ekasurya Inout Indonesia — Presentation Mode</span>
        <h1 className="text-3xl font-black text-white tracking-wide">Pilih plant dulu</h1>
        <p className="text-sm text-slate-400">Setiap kartu menunjukkan berapa divisi yang sudah siap dipresentasikan.</p>
      </div>

      {reports === null ? <p className="text-sm text-slate-400 text-center">Memuat kesiapan plant…</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {plantCards.map((p) => {
            const on = chosen?.id === p.id, ok = p.total > 0 && p.full === p.total;
            const col = !p.total ? "text-slate-500" : ok ? "text-emerald-400" : "text-amber-400";
            const bar = ok ? "bg-emerald-500" : "bg-amber-500";
            return (
              <div key={p.id} className={`bg-slate-900/80 border rounded-2xl p-5 transition-all ${on ? "border-cyan-400 shadow-[0_0_0_1px_rgba(34,211,238,0.35)]" : "border-slate-800 hover:border-slate-600"}`}>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-bold text-white leading-tight">{p.name}</h2>
                  <span className={`text-2xl font-black ${col}`}>{p.total ? `${p.pct}%` : "—"}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{p.total ? `${p.full} dari ${p.total} divisi lengkap ${p.from}–2026` : "Belum ada laporan"}</p>
                <div className="h-2 bg-slate-800 rounded-full mt-3 overflow-hidden"><div className={`h-full rounded-full ${bar}`} style={{ width: `${p.pct}%` }} /></div>
                <div className="flex gap-2 mt-4">
                  <button type="button" onClick={() => { setPick(p.id); setTimeout(() => document.getElementById("divisi-plant")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} disabled={!p.total}
                    className="px-3 py-2 text-xs font-bold text-slate-200 bg-slate-800 border border-slate-700 hover:border-cyan-500 rounded-xl disabled:opacity-40">Lihat divisi</button>
                  {p.total > 0 && <Link href={`/presentation/acara?plantId=${p.id}`} className="px-3 py-2 text-xs font-bold text-white rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400">🎤 Mode Acara</Link>}
                </div>
              </div>);
          })}
        </div>
      )}

      {chosen && (
        <div id="divisi-plant" className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 scroll-mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white">{chosen.name} · {chosen.total} divisi</h3>
            <span className="text-xs text-slate-400">Klik untuk membuka deck. <span className="text-amber-400">●</span> = ada tahun yang belum terisi.</span>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {chosen.divs.map((d) => (
              <Link key={d.code} href={`/presentation/dept?deptId=${d.deptId}&plantId=${chosen.id}`} title={d.full ? "2024–2026 terisi" : `Belum terisi: ${d.missing.join(", ")}`}
                className="text-xs text-slate-200 px-3 py-1.5 bg-slate-950/60 hover:bg-slate-800 border rounded-xl transition inline-flex items-center gap-2" style={{ borderColor: `${d.phase.color}88` }}>
                <i className="w-2 h-2 rounded-full inline-block" style={{ background: d.phase.color }} />{resolveDepartment(d.code)?.name || d.code}{!d.full && <span className="text-amber-400" aria-label="belum lengkap">●</span>}
              </Link>))}
          </div>
          <div className="flex flex-wrap gap-4 mt-4 text-[11px] text-slate-400">{PHASES.map((ph) => <span key={ph.key} className="inline-flex items-center gap-1.5"><i className="w-2 h-2 rounded-full inline-block" style={{ background: ph.color }} />{ph.label}</span>)}</div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[85vh] flex flex-col items-center justify-center text-center space-y-6 max-w-5xl mx-auto px-4 py-8">
      <div className="space-y-2">
        <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/30">PT Ekasurya Inout Indonesia — Presentation Mode</span>
        <h1 className="text-3xl font-black text-white tracking-wide">{seeAll ? "Pilih Presentasi" : "Presentasi Divisi Kamu"}</h1>
        <p className="text-xs text-slate-400 font-mono max-w-xl mx-auto">2024 • 2025 • 2026 • 2027 — dari data yang sudah tersimpan di form.</p>
      </div>

      {!isSuper && (
        <div className="w-full bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border border-cyan-500/50 p-5 rounded-2xl text-left flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-2xl">
          {own ? (
            <>
              <div className="space-y-1">
                <span className="text-xs font-mono text-cyan-400 font-bold bg-cyan-500/20 px-2 py-0.5 rounded">Divisi Kamu</span>
                <h3 className="text-base font-bold text-white">{own.name}</h3>
                <p className="text-xs text-slate-300">Slide berisi isian divisi ini untuk 2024–2027. Bisa diunduh sebagai PDF dari dalam presentasi.</p>
              </div>
              <Link href={deckHref(own)} className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs rounded-xl transition-all whitespace-nowrap shadow-lg shadow-cyan-500/20">Buka Presentasi Divisi →</Link>
            </>
          ) : (
            <p className="text-xs text-slate-300">{loaded ? "Divisi akun ini tidak terdeteksi, jadi presentasi divisi belum bisa dibuka. Hubungi admin untuk menautkan akun ke divisi." : "Memuat divisi…"}</p>
          )}
        </div>
      )}

      {seeAll && (
        <div className="w-full space-y-4 text-left">
          {groups.map((g) => { const t = TONE[g.id]; return (
            <div key={g.id} className={`bg-slate-900/80 border border-slate-800 ${t.border} p-4 rounded-2xl transition-all shadow-xl`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-base">{t.icon}</div>
                  <div>
                    <h2 className={`text-sm font-bold ${t.text}`}>{CLUSTERS[g.id].label}</h2>
                    <p className="text-[11px] text-slate-400">{NOTE[g.id]}</p>
                  </div>
                </div>
                {g.depts.length > 1 && <Link href={`/presentation/live?cluster=${g.id}`} className="text-[11px] font-mono font-bold text-slate-300 hover:text-white px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl">Deck gabungan klaster →</Link>}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {g.depts.map((d) => <Link key={d.id} href={deckHref(d)} className="text-xs text-slate-200 px-3 py-1.5 bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 border border-slate-700 rounded-xl transition">{d.name}</Link>)}
              </div>
            </div>); })}
          {loaded && !groups.length && <p className="text-xs text-slate-400 text-center">Daftar divisi belum termuat.</p>}
        </div>
      )}
    </div>
  );
}