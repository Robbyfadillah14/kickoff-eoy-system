// Business review 2026 & target 2027 per perusahaan, dari catatan direksi 18 Des 2026 (dalam miliar rupiah).
// Hanya diimpor oleh API (tidak ikut ke browser tanpa login). Angka bisa diubah super admin di halaman Review Direksi.
export const TARGET_DEFAULT = [
  { id: "internusa", name: "Internusa Indonesia", sub: "Omzet", a: 18.81, t: [22] },
  { id: "surabaya", name: "Ekasurya Internusa Indonesia", sub: "Surabaya · omzet", a: 16.72, t: [20] },
  { id: "semarang", name: "Ekasurya Inout Indonesia", sub: "Semarang · omzet", a: 3.28, t: [6] },
  { id: "bali", name: "Ekasurya Asasta Mandiri", sub: "Bali · omzet", a: 9.3, t: [8] },
  { id: "cikarang", name: "Ekasurya Inout Indonesia", sub: "Cikarang · gross profit", a: 15.11, t: [18.5] },
  { id: "ugo", name: "UGO Asasta Indonesia", sub: "Omzet", a: null, t: [22, 8], parts: ["Safety & wipers", "Lifeline"] },
];
const num = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 10000 ? Math.round(v * 100) / 100 : null);
/** gabungkan angka yang diubah ({ id: { a, t: [] } }) ke daftar bawaan; nilai yang tidak sah diabaikan */
export const mergeTarget = (saved) => TARGET_DEFAULT.map((r) => {
  const s = saved?.[r.id];
  return s ? { ...r, a: num(s.a), t: r.t.map((d, i) => num(s.t?.[i]) ?? d) } : r;
});

/** lembar ke-2 catatan direksi (18 Des 2026): [judul, keterangan] */
export const OVERVIEW = [
  ["Metode baru dalam presentasi tahunan", "Sales review and operational review"],
  ["Transform", "“Right person in the right place”"],
  ["Run", "To be number one every quarter"],
  ["Products and management development", "Homework"],
  ["Yearly CSR", ""],
  ["27th EII Anniversary", ""],
  ["Kick Off Meeting 2027", ""],
];
