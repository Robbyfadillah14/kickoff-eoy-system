"use client";
import React, { useRef, useEffect, useState } from "react";

/**
 * Form laporan TAHUN 2027 — dipakai SEMUA divisi (termasuk Sales), terpisah dari form 2024–2026.
 * Hanya kata-kata ke depan, tanpa target/capaian angka.
 * Disimpan sebagai: strategicOutlook2027 (teks), opportunities & challenges ([{title}], satu baris = satu poin).
 * Dibaca slide "Harapan & inovasi ke depan" di mode presentasi.
 */

const STARTERS = [
  "Target utama kami di 2027: ",
  "Inovasi yang direncanakan: ",
  "Yang kami butuhkan dari manajemen: ",
];

/* editor daftar: Enter = baris baru, Backspace di baris kosong = hapus, tempel banyak baris = otomatis dipecah */
function ListEditor({ items, onChange, color, placeholder, addLabel }) {
  const rows = items.length ? items : [{ title: "" }];
  const refs = useRef([]);
  const [focusIdx, setFocusIdx] = useState(null);

  useEffect(() => {
    if (focusIdx != null) { refs.current[focusIdx]?.focus(); setFocusIdx(null); }
  }, [focusIdx, rows.length]);

  const set = (i, title) => onChange(rows.map((r, k) => (k === i ? { ...r, title } : r)));
  const addAfter = (i) => { const next = [...rows]; next.splice(i + 1, 0, { title: "" }); onChange(next); setFocusIdx(i + 1); };
  const remove = (i) => { const next = rows.filter((_, k) => k !== i); onChange(next); setFocusIdx(Math.max(0, i - 1)); };
  const paste = (i, e) => {
    const lines = e.clipboardData.getData("text").split(/\r?\n/).map((s) => s.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const next = [...rows]; next.splice(i, 1, ...lines.map((title) => ({ title })));
    onChange(next);
  };

  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className={`shrink-0 w-6 h-6 rounded-full border ${color.ring} ${color.text} text-[11px] font-bold flex items-center justify-center`}>{i + 1}</span>
          <input
            ref={(el) => { refs.current[i] = el; }}
            type="text" value={r.title || ""} placeholder={i === 0 ? placeholder : "Poin berikutnya…"}
            onChange={(e) => set(i, e.target.value)}
            onPaste={(e) => paste(i, e)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); if (String(r.title || "").trim()) addAfter(i); }
              else if (e.key === "Backspace" && !r.title && rows.length > 1) { e.preventDefault(); remove(i); }
            }}
            className={`flex-1 min-w-0 bg-bg border border-line rounded-lg px-3 py-2 text-xs text-white focus:outline-none ${color.focus}`}
          />
          {rows.length > 1 && <button type="button" onClick={() => remove(i)} aria-label="Hapus poin" className="shrink-0 text-slate-500 hover:text-rose-400 text-sm cursor-pointer px-1">✕</button>}
        </div>
      ))}
      <button type="button" onClick={() => addAfter(rows.length - 1)} className={`text-[11px] font-semibold ${color.text} hover:underline cursor-pointer`}>+ {addLabel}</button>
    </div>
  );
}

const filled = (list) => (Array.isArray(list) ? list : []).filter((x) => String(x?.title ?? "").trim());

export default function FutureForm({ form, setForm, deptName }) {
  const text = String(form.strategicOutlook2027 || "");
  const opp = filled(form.opportunities), chal = filled(form.challenges);
  const done = [text.trim().length > 0, opp.length > 0, chal.length > 0].filter(Boolean).length;

  return (
    <div className="space-y-5 text-white font-sans">
      <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-3 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-amber-300">🚀 2027 — rencana ke depan{deptName ? ` · ${deptName}` : ""}</h3>
          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${done === 3 ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" : "text-amber-300 border-amber-500/40 bg-amber-500/10"}`}>{done}/3 bagian terisi</span>
        </div>
        <p className="text-xs text-slate-300 leading-relaxed">
          Untuk 2027 <b>tidak ada target atau angka capaian</b>. Cukup tulis 3 hal dengan kata-kata sendiri: <b>rencana</b>, <b>peluang</b>, dan <b>tantangan</b>. Singkat saja sudah cukup; 2–4 kalimat dan 2–5 poin per daftar enak dibaca di slide.
        </p>
        <ol className="text-[11px] text-slate-400 space-y-0.5 list-decimal pl-4">
          <li>Isi kotak <b className="text-slate-200">Harapan & Rencana</b> (boleh klik tombol pemulai kalimat).</li>
          <li>Isi <b className="text-slate-200">Peluang</b> dan <b className="text-slate-200">Tantangan</b>: ketik satu poin, tekan <b>Enter</b> untuk poin baru.</li>
          <li>Simpan laporan seperti biasa. Hasilnya muncul di slide “Harapan & inovasi ke depan”.</li>
        </ol>
      </div>

      <section className="bg-card border border-amber-500/40 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm text-amber-400">1 · Harapan & Rencana Strategis 2027</h2>
            <p className="text-xs text-sub mt-0.5">Apa yang ingin dicapai divisi ini di 2027, dan bagaimana caranya?</p>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">{text.trim().length} karakter</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {STARTERS.map((s) => (
            <button key={s} type="button" onClick={() => setForm({ ...form, strategicOutlook2027: text ? `${text.replace(/\s+$/, "")}\n${s}` : s })}
              className="text-[10px] bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 px-2.5 py-1 rounded-full cursor-pointer">+ {s.replace(/:\s*$/, "")}</button>
          ))}
        </div>
        <textarea rows={6} value={text} onChange={(e) => setForm({ ...form, strategicOutlook2027: e.target.value })}
          placeholder="Contoh: Menambah kanal penjualan online dan menaikkan leads WhatsApp 20% dengan konten video pendek."
          className="w-full bg-bg border border-line rounded-xl p-3 text-xs text-white leading-relaxed focus:outline-none focus:border-amber-500" />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-card border border-emerald-500/40 rounded-xl p-4 space-y-3">
          <div>
            <h2 className="font-semibold text-sm text-emerald-400">2 · Peluang</h2>
            <p className="text-xs text-sub mt-0.5">Hal yang bisa dimanfaatkan di 2027. Enter = poin baru.</p>
          </div>
          <ListEditor items={Array.isArray(form.opportunities) ? form.opportunities : []} onChange={(v) => setForm({ ...form, opportunities: v })}
            color={{ ring: "border-emerald-500/50", text: "text-emerald-400", focus: "focus:border-emerald-500" }}
            placeholder="Contoh: Kerja sama dengan marketplace baru" addLabel="Tambah peluang" />
        </section>
        <section className="bg-card border border-rose-500/40 rounded-xl p-4 space-y-3">
          <div>
            <h2 className="font-semibold text-sm text-rose-400">3 · Tantangan</h2>
            <p className="text-xs text-sub mt-0.5">Hal yang perlu diwaspadai di 2027. Enter = poin baru.</p>
          </div>
          <ListEditor items={Array.isArray(form.challenges) ? form.challenges : []} onChange={(v) => setForm({ ...form, challenges: v })}
            color={{ ring: "border-rose-500/50", text: "text-rose-400", focus: "focus:border-rose-500" }}
            placeholder="Contoh: Persaingan harga di marketplace" addLabel="Tambah tantangan" />
        </section>
      </div>

      <section className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pratinjau isi slide</div>
        {done === 0 ? <p className="text-xs text-slate-600">Belum ada isian.</p> : (
          <div className="space-y-2 text-xs">
            {text.trim() && <p className="text-slate-200 leading-relaxed whitespace-pre-line">{text.trim()}</p>}
            {opp.length > 0 && <div><b className="text-emerald-400">Peluang:</b> <span className="text-slate-300">{opp.map((x) => x.title.trim()).join(" · ")}</span></div>}
            {chal.length > 0 && <div><b className="text-rose-400">Tantangan:</b> <span className="text-slate-300">{chal.map((x) => x.title.trim()).join(" · ")}</span></div>}
          </div>
        )}
      </section>
    </div>
  );
}