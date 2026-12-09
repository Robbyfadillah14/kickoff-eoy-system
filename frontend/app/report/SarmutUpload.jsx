"use client";
import React, { useState } from "react";
import { matrixFrom } from "../../lib/presentation/excelImport";
import { parseLogisticsFile, fieldsOf, STORE_KEY, KIND_LABEL, sarmutStatus, tfStatus, fmtInt, fmtDec, fmtPct } from "../../lib/presentation/sarmutExcel";
import { FileSpreadsheet, Upload, Eye } from "lucide-react";

/**
 * Upload Excel SARMUT logistik / TF / monitoring kendaraan. Satu file = satu tahun = laporan tahun yang sedang dibuka.
 * Hasil disimpan di form.sarmutData / form.tfData / form.vehicleData; kolom KPI di tab Input Manual ikut terisi
 * (isian manual yang sudah ada tidak ditimpa kalau file tidak memuat angkanya).
 * Props: kinds = jenis yang boleh diunggah di form ini, mis. ["sarmut","vehicle"] atau ["tf"].
 */

const Warn = ({ list }) => (list?.length ? (
  <ul className="space-y-1">{list.map((w, i) => <li key={i} className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">⚠ {w}</li>)}</ul>
) : null);

function Row({ ds }) {
  const cls = (ok) => (ok ? "text-emerald-300" : "text-rose-300");
  if (ds.kind === "sarmut") {
    const s = sarmutStatus(ds);
    return (
      <div className="text-[11px] font-mono text-slate-300 space-y-0.5">
        <div className="text-white font-bold">{KIND_LABEL.sarmut} · {ds.year}{ds.partial ? ` (s/d ${ds.lastLabel})` : ""}</div>
        <div>Total DO <b className="text-white">{fmtInt(ds.total)}</b> · telat <b>{ds.late}</b> · error <b>{ds.error}</b></div>
        <div>On-time <b className={cls(s.onTimeOk)}>{fmtPct(ds.onTimePct, 2)}%</b> (target ≥ {ds.target.onTime}%) · error <b className={cls(s.errorOk)}>{fmtPct(ds.errorPct, 3)}%</b> (target {ds.target.error}%)</div>
      </div>
    );
  }
  if (ds.kind === "tf") {
    const s = tfStatus(ds);
    return (
      <div className="text-[11px] font-mono text-slate-300 space-y-0.5">
        <div className="text-white font-bold">{KIND_LABEL.tf} · {ds.year}{ds.partial ? ` (s/d ${ds.lastLabel})` : ""}</div>
        <div>Total invoice <b className="text-white">{fmtInt(ds.total)}</b> · telat TF <b>{fmtInt(ds.late)}</b></div>
        <div>Tepat waktu <b className={cls(s.ok)}>{fmtPct(ds.pct, 2)}%</b> (target ≥ {ds.target}%)</div>
      </div>
    );
  }
  return (
    <div className="text-[11px] font-mono text-slate-300 space-y-0.5">
      <div className="text-white font-bold">{KIND_LABEL.vehicle} · {ds.year}</div>
      <div>{ds.vehicles.length} kendaraan · total <b className="text-white">{fmtInt(ds.totalKm)} km</b> · {ds.workingDays} hari kerja{ds.growthPct != null ? ` · ${ds.growthPct >= 0 ? "+" : "−"}${fmtDec(Math.abs(ds.growthPct))}% vs ${ds.prevYear}` : ""}</div>
    </div>
  );
}

export default function SarmutUpload({ form, setForm, kinds = ["sarmut", "tf", "vehicle"] }) {
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const stored = kinds.map((k) => form[STORE_KEY[k]]).filter(Boolean);

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    const messages = [];
    let next = { ...form };
    try {
      const XLSX = await import("xlsx");
      for (const file of files) {
        try {
          const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
          const sheets = wb.SheetNames.map((name) => {
            const ws = wb.Sheets[name];
            const raw = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", range: 0 });
            const fmt = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", range: 0 });
            return { name, matrix: matrixFrom(raw, fmt) };
          });
          const found = parseLogisticsFile(sheets, { fileName: file.name });
          if (!found) messages.push({ level: "error", text: `${file.name}: format belum dikenali. Yang bisa dibaca: ${kinds.map((k) => KIND_LABEL[k]).join("; ")}.` });
          else if (!kinds.includes(found.kind)) messages.push({ level: "error", text: `${file.name}: ini file ${KIND_LABEL[found.kind]}, bukan untuk form ini.` });
          else if (found.year !== Number(form.year)) messages.push({ level: "error", text: `${file.name}: berisi data tahun ${found.year}, sedangkan laporan yang dibuka tahun ${form.year}. Tidak dimasukkan. Buka laporan tahun ${found.year}, lalu unggah lagi.` });
          else {
            next = { ...next, ...fieldsOf(found), [STORE_KEY[found.kind]]: found };
            messages.push({ level: "ok", text: `${file.name}: terbaca (${KIND_LABEL[found.kind]}, ${found.year}).` });
          }
        } catch (err) {
          console.error("Gagal membaca file:", err);
          messages.push({ level: "error", text: `${file.name}: tidak bisa dibaca (${err?.message || "format tidak valid"}).` });
        }
      }
      setForm(next);
    } finally {
      setLog(messages);
      setBusy(false);
    }
  };

  return (
    <section className="bg-slate-900 border border-teal-500/40 p-5 rounded-xl space-y-4 shadow-xl">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-teal-500/20 text-teal-400 rounded-lg border border-teal-500/30"><FileSpreadsheet size={24} /></div>
          <div>
            <h3 className="text-sm font-bold text-teal-400">Upload Excel sasaran mutu ({kinds.map((k) => KIND_LABEL[k]).join(" / ")})</h3>
            <p className="text-xs text-slate-400">Laporan yang sedang dibuka: <b className="text-slate-200">tahun {form.year}</b>. Satu file = satu tahun. Boleh pilih beberapa file sekaligus. Total dihitung ulang dari angka per bulan; bulan kosong dianggap belum diisi, bukan nol.</p>
          </div>
        </div>
        <label className={`px-4 py-2.5 ${busy ? "bg-slate-700 text-slate-400" : "bg-teal-500 hover:bg-teal-400 text-slate-950"} font-bold text-xs rounded-xl cursor-pointer transition flex items-center gap-2 shadow-lg shadow-teal-500/20`}>
          <Upload size={16} /><span>{busy ? "Membaca file…" : "Pilih & Upload File"}</span>
          <input type="file" multiple accept=".xlsx,.xls" onChange={handleFiles} disabled={busy} className="hidden" />
        </label>
      </div>

      {log.length > 0 && (
        <ul className="space-y-1.5">
          {log.map((l, i) => <li key={i} className={`text-[11px] rounded-lg px-3 py-2 border ${l.level === "ok" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-rose-500/10 border-rose-500/30 text-rose-300"}`}>{l.level === "ok" ? "✔ " : "✖ "}{l.text}</li>)}
        </ul>
      )}

      {stored.length ? (
        <div className="space-y-3 pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider"><Eye size={14} /> Hasil pembacaan</div>
          {stored.map((ds) => (
            <div key={ds.kind} className="space-y-2">
              <div className="text-[10px] text-slate-500 font-mono">{ds.file} · lembar “{ds.sheet}”</div>
              <Row ds={ds} />
              <Warn list={ds.warnings} />
            </div>
          ))}
        </div>
      ) : (
        <div className="border-2 border-dashed border-slate-800 rounded-xl p-6 text-center space-y-1 bg-slate-950/40">
          <p className="text-xs text-slate-400 font-medium">Belum ada file yang diunggah.</p>
          <p className="text-[11px] text-slate-600">Hasil bacaan muncul di sini dan kolom di Input Manual terisi otomatis.</p>
        </div>
      )}
    </section>
  );
}