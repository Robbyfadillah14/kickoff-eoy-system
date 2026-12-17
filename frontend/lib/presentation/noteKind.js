// lib/presentation/noteKind.js — baca makna kalimat isian staf: "kendala" (masalah) atau "evaluasi" (langkah / penilaian).
// Dipakai slide isian teks supaya kalimat masuk ke judul yang sesuai, apa pun kotak tempat staf mengetiknya.

const KENDALA = [
  /\bkendala\b/, /\bhambatan\b/, /\bmasalah\b/, /\bterlambat\b/, /\btelat\b/, /\bketerlambatan\b/, /\berr?or\b/, /\bgagal\b/,
  /\bkesalahan\b/, /\bsalah\b/, /\bbelum\b/, /\bkurang\b/, /tidak\s+(tercapai|sesuai|bisa|ada|lengkap)/, /hanya\s+tercapai/, /\bmelewati\b/,
  /\brevisi\b/, /\breprint\b/, /\bcancel\b/, /\bbatal\b/, /\bberubah\b/, /tiba[\s-]?tiba/, /\blambat\b/, /\brusak\b/, /\bkomplain\b/,
  /\bakibat\b/, /\bsulit\b/, /\bminim\b(?!\s+(revisi|kesalahan|error|cancel|selisih|komplain))/, /\btertunda\b/, /\bdelay\b/, /\bkenaikan\b/, /\bkosong\b/, /\bselisih\b/, /\bdeviasi\b/, /\bdeviation\b/,
];
const EVALUASI = [
  /\bmelakukan\b/, /\bdilakukan\b/, /\bperlu\b/, /\bharus\b/, /\bakan\b/, /\bperbaikan\b/, /\bmemperbaiki\b/, /\bdiperbaiki\b/, /\bkoordinasi\b/,
  /\bpengecekan\b/, /\bcek\b/, /\bmeningkatkan\b/, /\btingkatkan\b/, /\bditingkatkan\b/, /follow[\s-]?up/, /\brencana\b/, /\bsolusi\b/, /\blangkah\b/,
  /\bupaya\b/, /\bmenjaga\b/, /\bdijaga\b/, /\bprioritas\b/, /\bteliti\b/, /\bpastikan\b/, /\bmemastikan\b/, /berjalan\s+(baik|lancar)/,
  /\bmonitoring\b/, /\bmemantau\b/, /\breview\b/, /\bevaluasi\b/, /\bsudah\b/, /\btelah\b/, /\bberhasil\b/, /\bmembuat\b/, /\bmenambah\b/,
  // kalimat perbaikan / tujuan (permintaan Admin TF Surabaya: "lebih cepat dan minim revisi" itu evaluasi, bukan kendala)
  /lebih\s+(cepat|baik|lancar|rapi|akurat|tepat|teliti|efektif|efisien)/, /minim\s+(revisi|kesalahan|error|cancel|selisih|komplain)/,
  /\bmemperlancar\b/, /\bmempercepat\b/, /\bpercepatan\b/, /\bdigitalisasi\b/, /\bmenyelaraskan\b/, /\bselaraskan\b/, /\bverifikasi\b/,
  /\bsupaya\b/, /\bagar\b/, /\boptimal(kan|isasi)?\b/, /\bmengoptimalkan\b/, /\bstandarisasi\b/, /\bmembantu\b/, /\bbantu\b/,
];

const score = (s, list) => list.reduce((n, re) => n + (re.test(s) ? 1 : 0), 0);

/** "kendala" | "evaluasi" | null (tidak jelas → pakai asal kotak) */
export function noteKind(sentence) {
  const s = String(sentence || "").toLowerCase();
  const k = score(s, KENDALA), e = score(s, EVALUASI);
  if (k > e) return "kendala";
  if (e > k) return "evaluasi";
  return null;
}

/** pecah isian jadi kalimat (titik/tanda seru/tanya, baris baru, titik koma, poin "-"/"•"); koma desimal tidak dipecah */
/** teks berupa daftar bernomor ("1. … 2. … 3. …"), baik per baris maupun dalam satu baris */
export function isNumberedList(text) {
  const s = String(text || "");
  return /(?:^|\s)1[.)]\s+\S/.test(s) && /\s2[.)]\s+\S/.test(s);
}

export function splitNote(text) {
  if (isNumberedList(text)) {
    // pecah tepat di nomor urut, urutan dijaga
    // hanya nomor yang berurutan (1, 2, 3 …) yang dianggap penomoran: "(… TLDDP 13)" atau "tgl 5." di tengah kalimat tidak memotong teks
    const src = String(text), cutAt = [], re = /(^|\s)(\d{1,2})[.),]\s+(?=\S)/g;
    let want = 1, m;
    while ((m = re.exec(src))) {
      const n = Number(m[2]), comma = /,\s+$/.test(m[0]), lineStart = m.index === 0 || /\n\s*$/.test(src.slice(0, m.index + m[1].length));
      if ((n === want && (!comma || lineStart)) || (n === 1 && lineStart)) { cutAt.push([m.index, m.index + m[0].length]); want = n + 1; }
      re.lastIndex = m.index + m[0].length - 1;
    }
    const parts = [src.slice(0, cutAt[0]?.[0] ?? src.length), ...cutAt.map(([, e], i) => src.slice(e, cutAt[i + 1]?.[0] ?? src.length))];
    return parts.flatMap((x) => x.split(/\n\s*\n/)).map((x) => x.trim().replace(/[;,]$/, "").trim()).filter((x) => x.length > 2);
  }
  return String(text || "")
    .split(/(?<=[.!?])\s+(?=[A-Za-z0-9])|\n+|;\s*|\s+•\s+|\n\s*-\s+/) // " - " di tengah kalimat ("masing - masing") tidak dipecah
    .map((x) => x.replace(/^[-•*\d.)\s]+(?=\D)/, "").trim())
    .filter((x) => x.length > 2);
}

/** kelompokkan kalimat dari beberapa kotak: [{ text, from: "kendala"|"evaluasi" }] → { kendala:[], evaluasi:[] } */
export function sortNotes(sources) {
  const out = { kendala: [], evaluasi: [] };
  // daftar bernomor tetap utuh & berurutan di kotak asalnya (tidak dipindah per kalimat)
  for (const { text, from } of sources) for (const s of splitNote(text)) out[isNumberedList(text) ? from : noteKind(s) || from].push(s);
  return out;
}
