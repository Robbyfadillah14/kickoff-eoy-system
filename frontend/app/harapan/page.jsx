"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../lib/api";

const MAX = 200;

/** Form singkat (nyaman di HP): satu isian per plant, langsung tampil di layar acara */
export default function HarapanPage() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [plantId, setPlantId] = useState("");
  const [text, setText] = useState("");
  const [by, setBy] = useState("");
  const [title, setTitle] = useState("");
  const [msg, setMsg] = useState(null); // { ok, t }
  const [busy, setBusy] = useState(false);
  const admin = user?.role === "SUPER_ADMIN";

  const load = (pick) => apiFetch("/api/harapan").then((d) => {
    setData(d); setTitle(d.title);
    const id = pick || d.plantId || d.items[0]?.plantId || "", cur = d.items.find((x) => x.plantId === id);
    setPlantId(id); setText(cur?.text || ""); setBy(cur?.by || "");
  }).catch((e) => setMsg({ ok: false, t: e.message }));
  useEffect(() => {
    let u = null; try { u = JSON.parse(localStorage.getItem("user") || "null"); } catch {}
    if (!u) { window.location.href = "/login"; return; }
    setUser(u); load();
  }, []);

  const send = async (body, done) => {
    setBusy(true); setMsg(null);
    try { await apiFetch("/api/harapan", { method: "POST", body: JSON.stringify(body) }); setMsg({ ok: true, t: done }); await load(plantId); }
    catch (e) { setMsg({ ok: false, t: e.message }); } finally { setBusy(false); }
  };
  const cur = data?.items.find((x) => x.plantId === plantId);
  const box = "w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500";

  return (
    <div className="max-w-xl mx-auto p-4 sm:p-6 space-y-5 text-slate-100">
      <div>
        <h1 className="text-2xl font-extrabold text-white">{data?.title || "Harapan plant"}</h1>
        <p className="text-sm text-slate-400 mt-1">Yang Anda kirim langsung tampil di layar acara. Bisa diganti kapan saja.</p>
      </div>
      {data && !data.canFill && <div className="rounded-xl bg-slate-900 border border-slate-700 p-4 text-sm text-slate-300">Isian plant diisi oleh tim Sales. Hubungi Sales plant Anda bila ada yang ingin disampaikan.</div>}
      {data?.canFill && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send({ plantId, text, by }, `Terkirim. Isian ${cur?.name || "plant"} sudah tampil di layar.`); }}>
          {admin ? (
            <label className="block text-sm text-slate-300">Plant
              <select value={plantId} onChange={(e) => load(e.target.value)} className={`${box} mt-1`}>{data.items.map((p) => <option key={p.plantId} value={p.plantId}>{p.name}{p.text ? " ✓" : ""}</option>)}</select>
            </label>
          ) : <div className="text-lg font-bold text-emerald-400">{cur?.name}</div>}
          <label className="block text-sm text-slate-300">Isian plant
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX))} rows={5} placeholder="Contoh: Omzet Rp 20 M dan piutang tertagih 98%." className={`${box} mt-1 text-lg leading-snug`} />
            <span className="block text-right text-xs text-slate-500">{text.length}/{MAX}</span>
          </label>
          <label className="block text-sm text-slate-300">Nama pengisi (boleh kosong)
            <input value={by} onChange={(e) => setBy(e.target.value.slice(0, 60))} className={`${box} mt-1`} />
          </label>
          <button disabled={busy || (!text.trim() && !admin)} className="w-full py-3.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-lg disabled:opacity-40">{busy ? "Mengirim…" : cur?.text ? "Perbarui di layar" : "Kirim ke layar"}</button>
        </form>
      )}
      {msg && <div role="status" className={`rounded-xl px-4 py-3 text-sm font-semibold ${msg.ok ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>{msg.t}</div>}
      {admin && data && (
        <div className="border-t border-slate-800 pt-5 space-y-3">
          <label className="block text-sm text-slate-300">Judul di layar
            <div className="flex gap-2 mt-1"><input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 90))} className={box} /><button type="button" disabled={busy || !title.trim()} onClick={() => send({ title }, "Judul di layar sudah diganti.")} className="px-4 rounded-xl bg-slate-800 border border-slate-700 text-sm font-bold">Ganti</button></div>
          </label>
          <Link href="/harapan/layar" className="block text-center py-3 rounded-xl bg-slate-800 border border-slate-700 font-bold text-emerald-400">Buka layar acara</Link>
        </div>
      )}
    </div>
  );
}
