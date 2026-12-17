/**
 * Penjualan konsinyasi UGO Safety di Mitra 10 (Sales Ekasurya Cikarang) — nilai tagih ke supplier, incl. PPN, semua toko.
 * Sumber: 2024 dari PPT kickoff lama; 2025 & 2026 dari rekap penjualan bulanan Mitra 10 (2026 = 18 toko, Jan–Nov).
 * Ditampilkan sebagai slide sendiri; TIDAK dijumlah ke total Gross Profit tim sales.
 */
export const MITRA10 = {
  years: [
    { year: 2024, value: 212861115, period: "Jan – Des 2024", pic: "Caroline" },
    { year: 2025, value: 319378855, period: "Jan – Nov 2025", pic: "Ryan" },
    { year: 2026, value: 233938571, period: "Jan – Nov 2026", pic: "Robby Fadillah (Jabodetabek)" },
  ],
  products2026: [
    ["Helm Safety HHE100", 94022942], ["Sarung Tangan P8003A", 30278204], ["Sarung Tangan CRG505", 29450964], ["Sarung Tangan CHG710", 28497594],
    ["Nitrile Gloves B899", 21742904], ["Sarung Tangan WPG200", 9501981], ["Sepatu Safety ST111", 8034735, "*"], ["Kacamata Safety", 6432718],
    ["Earplugs EC-2001C", 4337197], ["Helm Las", 1587300],
  ],
  // catatan di bawah daftar produk
  productNote2026: "* Sepatu Safety ST111 sudah tidak ada sejak Februari 2026 — terakhir terjual Januari (24 pasang).",
  sites2026: [
    ["Gatot Subroto", 25252183], ["Bypass Ngurah Rai", 22346817], ["Cibubur", 21262765], ["Telukjambe Timur", 17843057], ["Q-Big", 17193289],
    ["Kota Harapan Indah", 15835536], ["Depok", 13345036], ["Kalimalang Baru", 12399137], ["Pasar Baru", 11912183], ["Bintaro Jaya", 11821056],
    ["Iskandar Bogor", 10827141], ["Gading Serpong", 10674350], ["Kebon Sari Malang", 9401201], ["Cibarusah", 8839719], ["Ahmad Yani", 7855381],
    ["Semarang", 7367378], ["Jababeka", 6292788], ["TAV Bandung", 3469553],
  ],
};
