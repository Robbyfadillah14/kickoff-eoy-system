"use client";
import React, { useState } from "react";
import { SlideHead, Glass, IconBubble, Icon, Insight } from "./slides.jsx";
import { DetailPopup, PrintCss, InfoBtn, Block, Tbl } from "./HrSlides.jsx";
import { BRAND } from "../../lib/presentation/index.js";
import { isCikarangPlant } from "../../lib/presentation/kpi.js";

/**
 * EII Store (toko online B2B Ekasurya) di deck Digital Marketing Cikarang.
 * Isi diringkas dari PPT "EII Store menuju go-live" (November 2026); screenshot asli dari EII Store lokal (data demo) di /public/eii.
 */

const IMG = (n) => `/eii/${n}.jpg`;
const GOOD = BRAND.emerald, BAD = BRAND.bad, WARN = BRAND.warn;

const STEPS = [
  ["Buka beranda", "Pembeli datang dari Google, iklan, atau link dari sales. Ada banner promo, kategori, dan produk diskon."],
  ["Cari produk", "Ketik \"sarung tangan\", hasil langsung muncul. Bisa difilter per kategori, brand, harga, dan ready stock."],
  ["Pilih varian & jumlah", "Pilih ukuran M, isi 20 pcs. Subtotal Rp370.000 dihitung otomatis, stok terlihat."],
  ["Masuk keranjang", "Notifikasi muncul tanpa pindah halaman. Pembeli bisa lanjut belanja atau langsung checkout."],
  ["Cek keranjang", "Ubah jumlah atau hapus barang. Pembeli perusahaan bisa klik Minta Penawaran Harga."],
  ["Isi data pemesan", "Nama, email, nomor HP, NPWP (opsional). Ketik kecamatan, kota & kode pos terisi sendiri."],
  ["Pilih kurir & voucher", "Ongkir semua kurir muncul otomatis. Voucher MERDEKA2026 memotong ongkir, total Rp370.000."],
  ["Bayar", "Di laptop masih halaman simulasi. Saat produksi muncul popup Midtrans: VA bank, QRIS, GoPay, kartu, dll."],
  ["Pembayaran berhasil", "Midtrans mengirim konfirmasi ke toko, status pesanan otomatis berubah jadi Dibayar."],
  ["Invoice", "Invoice siap dicetak atau disimpan PDF, lengkap dengan kurir, voucher, dan terbilang."],
  ["Email ke pembeli", "Pembeli menerima email Pembayaran diterima. Tim sales juga dapat email order baru."],
  ["Pesanan masuk ke admin", "Order muncul di Admin dengan status Dibayar. Tim proses, input resi, pembeli otomatis dapat email pengiriman."],
];

const Shot = ({ src, alt, onClick, style }) => (
  <button type="button" onClick={onClick} title="Klik untuk memperbesar" style={{ display: "block", padding: 0, border: `1px solid ${BRAND.line}`, borderRadius: 10, overflow: "hidden", background: "#fff", cursor: onClick ? "zoom-in" : "default", width: "100%", ...style }}>
    <img src={src} alt={alt} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
  </button>
);

function Zoom({ shot, onClose }) {
  if (!shot) return null;
  return (
    <DetailPopup title={shot.title} sub={shot.sub} onClose={onClose}>
      <img src={shot.src} alt={shot.title} style={{ display: "block", width: "100%", marginTop: 14, borderRadius: 12, border: `1px solid ${BRAND.line}` }} />
      {shot.text ? <div style={{ marginTop: 12, fontSize: 16, lineHeight: 1.45 }}>{shot.text}</div> : null}
    </DetailPopup>
  );
}

const Tick = ({ ok, children, size = 15 }) => (
  <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: size, lineHeight: 1.35 }}>
    <span style={{ flex: "none", marginTop: 1 }}><Icon name={ok ? "check" : "alert"} size={size + 2} color={ok ? GOOD : WARN} /></span><span>{children}</span>
  </div>
);

/* 1 ─ ringkasan */
function EiiSummarySlide({ accent }) {
  const [shot, setShot] = useState(null);
  const stats = [
    ["±Rp625rb", "biaya tetap per bulan (paket rekomendasi): server, ongkir API, email, domain", accent],
    ["0,44%", "potongan per order Rp1 juta via virtual account, dibanding 8–12% di marketplace", GOOD],
    ["≈9 order", "Rp1 juta per bulan sudah menutup biaya tetap, dibanding jualan di Shopee", BRAND.cyan],
  ];
  return (
    <div>
      <PrintCss />
      <SlideHead color={accent} eyebrow="EII Store · toko online sendiri" title="Toko online B2B sudah jadi, tinggal disambungkan"
        sub="Fitur lengkap, tapi baru jalan di laptop (data demo). Go-live butuh ±4–6 minggu setelah dokumen PT masuk." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 16 }}>
        {stats.map(([big, txt, c]) => (
          <Glass key={big} accent={c} style={{ padding: "14px 20px" }}>
            <div style={{ fontSize: 40, fontWeight: 850, color: c, letterSpacing: -1, lineHeight: 1.05 }}>{big}</div>
            <div style={{ fontSize: 14.5, color: BRAND.muted, marginTop: 4, lineHeight: 1.35 }}>{txt}</div>
          </Glass>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 18, minHeight: 0, flex: 1 }}>
        <Shot src={IMG("beranda")} alt="Beranda EII Store" style={{ height: "100%", minHeight: 240 }} onClick={() => setShot({ src: IMG("beranda"), title: "Beranda EII Store", sub: "Lokal, data demo" })} />
        <Glass style={{ padding: "14px 20px", display: "grid", gap: 7, alignContent: "start" }}>
          <div style={{ fontSize: 13, letterSpacing: 2, fontWeight: 800, color: GOOD, textTransform: "uppercase" }}>Sudah siap</div>
          <Tick ok>Katalog, keranjang, checkout, Midtrans, ongkir API</Tick>
          <Tick ok>Fitur B2B: RFQ + PDF penawaran, invoice PPN/NPWP, voucher per akun, ambil di gudang</Tick>
          <Tick ok>3 bahasa (ID/EN/ZH), admin, laporan, backup otomatis</Tick>
          <div style={{ fontSize: 13, letterSpacing: 2, fontWeight: 800, color: WARN, textTransform: "uppercase", marginTop: 6 }}>Belum diuji</div>
          <Tick>MySQL asli, Midtrans sandbox, SMTP asli, API Komerce asli</Tick>
          <Tick>Data asli: produk, harga, kontak, harga grosir (menunggu kantor)</Tick>
        </Glass>
      </div>
      <Zoom shot={shot} onClose={() => setShot(null)} />
    </div>
  );
}

/* 2 ─ alur belanja 12 langkah */
function EiiFlowSlide({ accent }) {
  const [open, setOpen] = useState(null);
  const s = open != null ? { src: IMG(`step${String(open + 1).padStart(2, "0")}`), title: `Langkah ${open + 1}: ${STEPS[open][0]}`, sub: "Screenshot asli EII Store (lokal, data demo)", text: STEPS[open][1] } : null;
  return (
    <div>
      <PrintCss />
      <SlideHead color={accent} eyebrow="EII Store · alur belanja pelanggan" title="12 langkah dari cari produk sampai pesanan masuk admin"
        sub="Screenshot asli EII Store (lokal, data demo). Klik gambar untuk memperbesar." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gridTemplateRows: "1fr 1fr", gap: "14px 14px" }}>
        {STEPS.map(([t], i) => (
          <div key={t} style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 7 }}>
            <Shot src={IMG(`step${String(i + 1).padStart(2, "0")}`)} alt={t} style={{ aspectRatio: "16 / 9" }} onClick={() => setOpen(i)} />
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ flex: "none", width: 24, height: 24, borderRadius: 99, background: i === 7 ? BAD : accent, color: "#fff", fontSize: 12.5, fontWeight: 800, display: "grid", placeItems: "center" }}>{i + 1}</span>
              <span style={{ fontSize: 15, fontWeight: 750, lineHeight: 1.2 }}>{t}</span>
            </div>
            <div style={{ fontSize: 12.5, color: BRAND.muted, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{STEPS[i][1]}</div>
          </div>
        ))}
      </div>
      <Zoom shot={s} onClose={() => setOpen(null)} />
    </div>
  );
}

/* 3 ─ yang dibutuhkan + urutan kerja */
function EiiNeedsSlide({ accent }) {
  const cols = [
    ["box", "Server & domain", BRAND.cyan, ["VPS Linux 4 GB, lokasi Indonesia (± Rp245–270rb/bln + PPN)", "PHP 8.1+, MySQL 8, HTTPS gratis (Let's Encrypt)", "Domain .co.id atau subdomain ekasurya.co.id", "Cron & backup malam: bawaan aplikasi"]],
    ["bolt", "API & integrasi", accent, ["Midtrans: akun PT terverifikasi, rekening atas nama PT", "RajaOngkir / Komerce: API key, gudang Cikarang", "Email SMTP dengan domain terverifikasi (SPF/DKIM)", "WhatsApp sales via wa.me, Google Search Console"]],
    ["file", "Data dari tim", GOOD, ["Katalog: nama, SKU, harga, berat, stok, foto, varian", "Harga grosir (fitur ada, dimatikan sampai dikonfirmasi)", "Kontak, NPWP & status PKP, alamat gudang", "Halaman legal, banner, terjemahan EN/ZH"]],
    ["flag", "Legal & dokumen", WARN, ["Dokumen PT untuk Midtrans (akta, SK, NIB, NPWP)", "Daftar PSE Lingkup Privat (Komdigi) sebelum buka", "Domain .co.id: KTP + akta, 1–3 hari kerja", "Kebijakan privasi sesuai UU PDP 27/2022"]],
  ];
  const plan = [["Legal & akun", "Minggu 1–2", "Kumpulkan dokumen PT, daftar Midtrans, Komerce, email"], ["Server & domain", "Minggu 2", "Sewa VPS, pasang PHP + MySQL, domain, HTTPS, cron"], ["Isi data asli", "Minggu 2–4", "Produk, harga, stok, kontak, halaman legal"], ["Uji sandbox", "Minggu 4–5", "Order sampai lunas, ongkir asli, email terkirim, backup"], ["Daftar PSE & buka", "Minggu 5–6", "Daftar PSE, key production, soft launch ke pelanggan B2B"]];
  return (
    <div>
      <SlideHead color={accent} eyebrow="EII Store · menuju go-live" title="Yang dibutuhkan supaya bisa online: ±4–6 minggu"
        sub="Verifikasi Midtrans biasanya paling lama, jadi dokumen PT dikirim paling awal." />
      <div style={{ display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, flex: 1, minHeight: 0 }}>
        {cols.map(([ic, t, c, items]) => (
          <Glass key={t} accent={c} style={{ padding: "14px 18px", display: "grid", gap: 8, alignContent: "start" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><IconBubble name={ic} color={c} size={34} /><div style={{ fontSize: 17, fontWeight: 800 }}>{t}</div></div>
            {items.map((x) => <div key={x} style={{ fontSize: 14, lineHeight: 1.35, paddingLeft: 12, position: "relative" }}><span style={{ position: "absolute", left: 0, color: c }}>•</span>{x}</div>)}
          </Glass>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
        {plan.map(([t, w, d], i) => (
          <div key={t} style={{ position: "relative", padding: "12px 14px", borderRadius: 14, background: i === 4 ? `${accent}26` : BRAND.panel, border: `1px solid ${i === 4 ? accent + "66" : BRAND.line}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 24, height: 24, borderRadius: 99, background: i === 4 ? BAD : accent, color: "#fff", fontSize: 12.5, fontWeight: 800, display: "grid", placeItems: "center", flex: "none" }}>{i + 1}</span>
              <span style={{ fontSize: 15.5, fontWeight: 800 }}>{t}</span>
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.35, marginTop: 6 }}>{d}</div>
            <div style={{ fontSize: 13.5, color: i === 4 ? BAD : accent, fontWeight: 700, marginTop: 6 }}>{w}</div>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

/* 4 ─ legal & dokumen */
function EiiLegalSlide({ accent }) {
  const items = [
    ["file", "Aktivasi Midtrans", accent, "Akta terbaru, SK Kemenkumham, KTP & NPWP direktur, NPWP & NIB perusahaan. Rekening pencairan wajib atas nama PT.", "Jalur paling lama: kirim minggu pertama", "Tanpa biaya daftar; bayar per transaksi sukses"],
    ["flag", "Daftar PSE Lingkup Privat (Komdigi)", BAD, "Wajib sebelum toko dipakai publik (Permenkominfo 5/2020). Sepanjang 2026 Komdigi menyurati, menegur, dan mengancam blokir PSE yang belum daftar.", "Setelah domain & server siap, sebelum buka", "Lewat OSS, tanpa biaya (estimasi)"],
    ["layers", "Domain .co.id", BRAND.cyan, "KTP penanggung jawab + NIB / akta perusahaan. Alternatif lebih cepat: subdomain toko.ekasurya.co.id.", "Verifikasi 1–3 hari kerja", "± Rp295–300rb per tahun"],
    ["users", "Perlindungan data pribadi", GOOD, "UU 27/2022 (PDP): kebijakan privasi jelas, data pelanggan hanya untuk transaksi, akses admin dibatasi.", "Disiapkan bersama halaman legal", "Internal"],
    ["check", "Halaman legal toko", WARN, "Syarat & ketentuan, kebijakan pengembalian & garansi, kebijakan privasi. Draf sudah ada di toko, perlu ditinjau kantor.", "Minggu 2–4", "Internal"],
    ["chart", "Pajak & invoice", BRAND.cyan, "NPWP perusahaan dan status PKP (PPN 11% atau 0%). Invoice toko sudah mendukung NPWP pembeli.", "Konfirmasi Tax / Accounting", "Tidak ada biaya tambahan"],
  ];
  return (
    <div>
      <SlideHead color={accent} eyebrow="EII Store · legal & dokumen" title="Syarat legal sebelum toko dibuka"
        sub="Dokumen PT dikirim paling awal: verifikasi Midtrans dan daftar PSE menentukan kapan toko bisa buka." />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "1fr 1fr", gap: 14 }}>
        {items.map(([ic, t, c, d, w, cost]) => (
          <Glass key={t} accent={c} style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><IconBubble name={ic} color={c} size={34} /><div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>{t}</div></div>
            <div style={{ fontSize: 14, lineHeight: 1.4, flex: 1 }}>{d}</div>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "3px 10px", fontSize: 13.5, lineHeight: 1.3, borderTop: `1px solid ${BRAND.line}`, paddingTop: 7 }}>
              <span style={{ color: BRAND.muted, fontWeight: 700 }}>Waktu</span><span>{w}</span>
              <span style={{ color: BRAND.muted, fontWeight: 700 }}>Biaya</span><span style={{ fontWeight: 700, color: c }}>{cost}</span>
            </div>
          </Glass>
        ))}
      </div>
    </div>
  );
}

/* 5 ─ rincian biaya */
function EiiCostSlide({ accent }) {
  const rows = [
    ["Server VPS 4 GB (lokasi Indonesia)", "Rp271.950", "Rp299.700", "IDCloudHost Rocket VPS 4 Rp245rb · DomaiNesia Cloud VPS Lite 4GB (3 core, NVMe) Rp270rb; + PPN 11%"],
    ["Ongkir API (RajaOngkir / Komerce)", "Gratis", "Rp149.000", "Starter 100 cek/hari · Pro 25.000 cek/hari (sudah PPN)"],
    ["Email transaksional (Brevo)", "Gratis", "± Rp150.000", "Gratis 300 email/hari · Starter US$9 untuk 5.000 email/bln"],
    ["Domain .co.id", "± Rp25.000", "± Rp25.000", "± Rp300rb/tahun dibagi 12 (Rumahweb, DomaiNesia)"],
    ["SSL, cron, backup", "Gratis", "Gratis", "Let's Encrypt + bawaan aplikasi"],
  ];
  const fees = [["Virtual account", "Rp4.000"], ["QRIS", "0% s/d Rp100rb · 0,7% di atasnya"], ["GoPay / ShopeePay", "2%"], ["Kartu kredit", "2,9% + Rp2.000"]];
  const th = { fontSize: 12.5, letterSpacing: 1.2, textTransform: "uppercase", color: BRAND.muted, fontWeight: 800, padding: "0 10px 8px", textAlign: "left" };
  const td = { fontSize: 15, padding: "9px 10px", borderTop: `1px solid ${BRAND.line}`, verticalAlign: "top", lineHeight: 1.3 };
  const R = { textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
  return (
    <div>
      <SlideHead color={accent} eyebrow="EII Store · rincian biaya (estimasi Des 2026)" title="Biaya tetap ± Rp297rb sampai Rp624rb per bulan"
        sub="Harga publik penyedia per akhir 2026; bisa berubah saat checkout. Tanpa biaya pendaftaran di Midtrans." />
      <div style={{ display: "grid", gridTemplateColumns: "1.75fr 1fr", gap: 16 }}>
        <Glass style={{ padding: "14px 16px", display: "flex", flexDirection: "column" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>Komponen</th><th style={{ ...th, ...R }}>Minimal</th><th style={{ ...th, ...R, color: accent }}>Rekomendasi</th><th style={th}>Catatan</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[0]}><td style={{ ...td, fontWeight: 750 }}>{r[0]}</td><td style={{ ...td, ...R }}>{r[1]}</td><td style={{ ...td, ...R, fontWeight: 700, color: accent }}>{r[2]}</td><td style={{ ...td, fontSize: 13, color: BRAND.muted }}>{r[3]}</td></tr>
              ))}
              <tr style={{ background: BRAND.panel }}>
                <td style={{ ...td, fontWeight: 850 }}>Total per bulan</td><td style={{ ...td, ...R, fontWeight: 850 }}>± Rp297.000</td><td style={{ ...td, ...R, fontWeight: 850, color: accent }}>± Rp624.000</td><td style={{ ...td, fontSize: 13, color: BRAND.muted }}>per tahun ± Rp3,6 jt / ± Rp7,5 jt</td>
              </tr>
            </tbody>
          </table>
          <div style={{ fontSize: 12.5, color: BRAND.muted, marginTop: "auto", paddingTop: 10, lineHeight: 1.4 }}>Sumber: whtop.com (harga VPS, Mei 2026), Komerce/RajaOngkir (Nov 2026), Brevo (Nov 2026), Rumahweb & DomaiNesia (.co.id, Nov 2026), Midtrans & Bank Indonesia (MDR QRIS 1 Okt 2026). Kurs US$ ± Rp16.600.</div>
        </Glass>
        <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
          <Glass accent={accent} style={{ padding: "14px 18px", display: "grid", gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Biaya per transaksi (Midtrans)</div>
            {fees.map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14.5, borderTop: `1px solid ${BRAND.line}`, paddingTop: 6 }}><span>{k}</span><b style={{ textAlign: "right" }}>{v}</b></div>)}
            <div style={{ fontSize: 12.5, color: BRAND.muted }}>Hanya transaksi sukses yang dikenai biaya.</div>
          </Glass>
          <Glass accent={WARN} style={{ padding: "14px 18px", display: "grid", gap: 6 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Belum termasuk</div>
            {["Maintenance, backup & keamanan rutin (lihat slide berikutnya)", "Iklan & marketing untuk mendatangkan pembeli", "Foto produk & konten katalog", "Upgrade server bila trafik naik"].map((x) => <div key={x} style={{ fontSize: 14, lineHeight: 1.35, paddingLeft: 12, position: "relative" }}><span style={{ position: "absolute", left: 0, color: WARN }}>•</span>{x}</div>)}
          </Glass>
        </div>
      </div>
    </div>
  );
}

/* 6 ─ setelah buka: perawatan rutin (tanpa angka) */
function EiiCareSlide({ accent }) {
  const [open, setOpen] = useState(false);
  const items = [
    ["box", "Backup & pemulihan", BRAND.cyan, "Backup database & foto produk tiap malam, dicek berkala, dan diuji bisa dipulihkan.", "Server rusak atau terhapus = pesanan & data pelanggan hilang."],
    ["alert", "Keamanan & update", BAD, "Update PHP, server, dan library; pantau login mencurigakan; SSL & domain diperpanjang tepat waktu.", "Toko bisa dibobol, kena blokir, atau mati saat domain/SSL kedaluwarsa."],
    ["bolt", "Kendala transaksi & bug", WARN, "Pembayaran nyangkut, ongkir tidak muncul, email tidak terkirim: dicek dan diperbaiki cepat.", "Pembeli batal bayar dan pindah ke marketplace."],
    ["file", "Katalog & konten", GOOD, "Harga, stok, foto, promo, banner, dan terjemahan EN/ZH harus selalu diperbarui.", "Harga atau stok salah = komplain dan rugi margin."],
    ["calendar", "Langganan berjalan", accent, "Server, API ongkir, email, domain, dan akun Midtrans dibayar & dipantau tiap bulan / tahun.", "Satu layanan berhenti = fitur toko ikut berhenti."],
    ["rocket", "Pengembangan lanjutan", BRAND.cyan, "Permintaan fitur baru dari sales / kantor, perubahan aturan pajak atau pembayaran.", "Toko tertinggal dari kebutuhan pelanggan B2B."],
  ];
  return (
    <div>
      <PrintCss />
      <SlideHead color={accent} eyebrow="EII Store · setelah toko buka" title="Toko jalan bukan berarti pekerjaan selesai"
        sub="Seperti gudang atau kendaraan, toko online butuh perawatan rutin dan anggaran tetap setelah go-live."
        right={<InfoBtn onClick={() => setOpen(true)} color={accent} />} />
      <div style={{ display: "grid", alignContent: "start", gap: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
          {items.map(([ic, t, c, d, risk]) => (
            <Glass key={t} accent={c} style={{ padding: "13px 18px", display: "flex", flexDirection: "column", gap: 7 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><IconBubble name={ic} color={c} size={32} /><div style={{ fontSize: 17, fontWeight: 800 }}>{t}</div></div>
              <div style={{ fontSize: 14, lineHeight: 1.4, flex: 1 }}>{d}</div>
              <div style={{ fontSize: 13, lineHeight: 1.35, color: BAD, borderTop: `1px solid ${BRAND.line}`, paddingTop: 6 }}><b>Kalau dilewati:</b> {risk}</div>
            </Glass>
          ))}
        </div>
        {open && (
          <DetailPopup title="Perkiraan biaya maintenance" sub="Estimasi berdasarkan kisaran harga pasar per Desember 2026." onClose={() => setOpen(false)}>
            <Block title="1 · Biaya layanan rutin (sudah dihitung)">
              <div style={{ fontSize: 16, lineHeight: 1.5 }}>Server, ongkir API, email, dan domain: <b>± Rp297rb – Rp624rb per bulan</b> (lihat slide rincian biaya). Ditambah biaya per transaksi Midtrans.</div>
            </Block>
            <Block title="2 · Tenaga perawatan (belum dihitung)">
              <div style={{ fontSize: 16, lineHeight: 1.5 }}>Cek backup, update keamanan, perbaikan error pembayaran / ongkir / email, bantu admin, perpanjangan layanan. Perkiraan <b>8–16 jam per bulan</b> setelah toko stabil; bulan pertama setelah go-live biasanya lebih banyak.</div>
            </Block>
            <Block title="Patokan pasar tenaga perawatan">
              <Tbl align={["left", "left", "right"]} head={["Pilihan", "Patokan", "Per bulan (8–16 jam)"]} rows={[
                ["Freelancer ahli", "± Rp300rb per jam", "± Rp2,4 – 4,8 jt"],
                ["Agensi / vendor", "Paket bulanan, tergantung cakupan", "Jauh di atas freelancer"],
                ["Tim internal", "Tunjangan / kontrak / jobdesk", "Disepakati"],
              ]} />
              <div style={{ fontSize: 13, color: BRAND.muted, marginTop: 6 }}>Sumber: Hostinger, panduan biaya maintenance website 2026 (tarif freelancer US$18–20 per jam). Estimasi jam kerja berdasarkan cakupan perawatan di atas.</div>
            </Block>
            <Block title="Yang perlu disepakati">
              <div style={{ display: "grid", gap: 4, fontSize: 16, lineHeight: 1.45 }}>
                <div>• Siapa yang memegang: tim internal atau vendor.</div>
                <div>• Bentuk kompensasi / anggaran bulanan dan batas jamnya.</div>
                <div>• Dokumentasi serah terima: cara deploy, restore backup, daftar akun layanan.</div>
              </div>
            </Block>
          </DetailPopup>
        )}
        <Insight color={WARN} icon="flag" label="Perlu diputuskan sebelum go-live">Siapa yang memegang perawatan toko dan berapa anggaran bulanannya (tim internal atau vendor). Angkanya dibahas terpisah, tapi wajib ada di rencana.</Insight>
      </div>
    </div>
  );
}

/* 7 ─ dibanding marketplace */
function EiiVsSlide({ accent }) {
  const bars = [["EII Store (VA)", 4440, GOOD], ["EII Store (QRIS)", 7000, GOOD], ["Shopee", 81250, BAD], ["TikTok Shop–Tokopedia", 120000, BAD]];
  const max = 120000;
  const rows = [
    ["Komisi / biaya admin", "0%", "2,5–10% per kategori", "2,5–10% (mayoritas 9–10%)"],
    ["Biaya per order", "VA Rp4.000 · QRIS 0,7%", "Biaya proses Rp1.250", "Komisi dinamis 3–8%"],
    ["Biaya tetap", "± Rp300–625rb/bln", "Tidak ada", "Tidak ada"],
    ["Perubahan tarif", "Kita yang atur", "Sepihak", "Sepihak"],
    ["Data pelanggan", "Milik kita", "Milik platform", "Milik platform"],
    ["PPh 22 0,5%", "Tidak dipungut di muka", "Dipungut sejak 1 Okt 2026", "Dipungut sejak 1 Okt 2026"],
  ];
  const th = { fontSize: 13, color: BRAND.muted, fontWeight: 800, textAlign: "left", padding: "0 8px 8px" };
  const td = { fontSize: 14, padding: "8px", borderTop: `1px solid ${BRAND.line}`, lineHeight: 1.3, verticalAlign: "top" };
  return (
    <div>
      <SlideHead color={accent} eyebrow="EII Store · dibanding Shopee & TikTok Shop–Tokopedia" title="Order Rp1 juta: potongan marketplace 18–27× lebih besar"
        sub="Kita bayar tetap per bulan, marketplace memotong tiap order. Gratis ongkir, promo & iklan marketplace belum dihitung." />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.25fr", gap: 18 }}>
        <Glass style={{ padding: "16px 22px", display: "grid", gap: 16, alignContent: "start" }}>
          <div style={{ fontSize: 14, color: BRAND.muted, fontWeight: 700 }}>Potongan per order Rp1.000.000</div>
          {bars.map(([n, v, c]) => (
            <div key={n}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5, fontWeight: 700, marginBottom: 5 }}><span>{n}</span><span style={{ color: c }}>Rp{v.toLocaleString("id-ID")}</span></div>
              <div style={{ height: 14, background: BRAND.track, borderRadius: 99 }}><div style={{ width: `${Math.max(2, (v / max) * 100)}%`, height: "100%", background: c, borderRadius: 99 }} /></div>
            </div>
          ))}
          <div style={{ fontSize: 12.5, color: BRAND.muted, lineHeight: 1.4 }}>Asumsi: VA Rp4.000 + PPN 11%; QRIS 0,7%; Shopee admin 8% + Rp1.250; TikTok–Tokopedia komisi 9% + dinamis 3%.</div>
        </Glass>
        <Glass style={{ padding: "16px 18px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}></th><th style={{ ...th, color: GOOD }}>EII Store</th><th style={th}>Shopee</th><th style={th}>TikTok–Tokopedia</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r[0]}><td style={{ ...td, fontWeight: 750 }}>{r[0]}</td><td style={{ ...td, color: GOOD, fontWeight: 700 }}>{r[1]}</td><td style={td}>{r[2]}</td><td style={td}>{r[3]}</td></tr>
            ))}</tbody>
          </table>
          <div style={{ fontSize: 12, color: BRAND.muted, marginTop: 8 }}>Sumber: Midtrans, Katadata, Bisnis.com, DJP (2026).</div>
        </Glass>
      </div>
    </div>
  );
}

/* 8 ─ biaya & rekomendasi */
function EiiPlanSlide({ accent }) {
  const next = [["Minggu ini", "Kumpulkan dokumen PT, daftar akun Midtrans & Komerce"], ["Keputusan kantor", "Harga grosir, nomor telepon/WA/email, domain (.co.id atau subdomain)"], ["Teknis", "Sewa VPS, pasang di server, uji sandbox end-to-end"], ["Sebelum buka", "Daftar PSE Komdigi, tinjau halaman legal, isi katalog asli"]];
  return (
    <div>
      <SlideHead color={accent} eyebrow="EII Store · biaya & rekomendasi" title="Rekomendasi: jalankan dua kanal sekaligus"
        sub="Marketplace untuk ditemukan pembeli baru; EII Store untuk pelanggan perusahaan dan repeat order, tempat margin dan datanya tetap milik kita." />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>
        <Glass accent={GOOD} style={{ padding: "14px 20px" }}>
          <div style={{ fontSize: 13, color: BRAND.muted, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase" }}>Biaya tetap minimal</div>
          <div style={{ fontSize: 40, fontWeight: 850, color: GOOD, letterSpacing: -1 }}>± Rp297rb<span style={{ fontSize: 17, fontWeight: 600, color: BRAND.muted }}> /bln</span></div>
          <div style={{ fontSize: 14, color: BRAND.muted, lineHeight: 1.35 }}>VPS + domain; ongkir API & email pakai paket gratis</div>
        </Glass>
        <Glass accent={accent} style={{ padding: "14px 20px" }}>
          <div style={{ fontSize: 13, color: BRAND.muted, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase" }}>Paket rekomendasi</div>
          <div style={{ fontSize: 40, fontWeight: 850, color: accent, letterSpacing: -1 }}>± Rp624rb<span style={{ fontSize: 17, fontWeight: 600, color: BRAND.muted }}> /bln</span></div>
          <div style={{ fontSize: 14, color: BRAND.muted, lineHeight: 1.35 }}>VPS Rp300rb · Komerce Pro Rp149rb · email Rp150rb · domain Rp25rb (sudah PPN)</div>
        </Glass>
        <Glass accent={BRAND.cyan} style={{ padding: "14px 20px" }}>
          <div style={{ fontSize: 13, color: BRAND.muted, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase" }}>Titik impas</div>
          <div style={{ fontSize: 40, fontWeight: 850, color: BRAND.cyan, letterSpacing: -1 }}>≈ 9 order<span style={{ fontSize: 17, fontWeight: 600, color: BRAND.muted }}> /bln</span></div>
          <div style={{ fontSize: 14, color: BRAND.muted, lineHeight: 1.35 }}>nilai Rp1 juta via VA sudah menutup paket rekomendasi, dibanding potongan Shopee</div>
        </Glass>
      </div>
      <div style={{ display: "grid", alignContent: "start", gap: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {next.map(([t, x], i) => (
          <div key={t} style={{ padding: "12px 16px", borderRadius: 14, background: BRAND.panel, border: `1px solid ${BRAND.line}` }}>
            <div style={{ fontSize: 15.5, fontWeight: 800, color: i === 1 ? WARN : accent }}>{t}</div>
            <div style={{ fontSize: 14, lineHeight: 1.4, marginTop: 4 }}>{x}</div>
          </div>
        ))}
      </div>
      <Insight color={WARN} icon="alert" label="Catatan">Toko sendiri tidak membawa pembeli: trafik harus dibangun lewat SEO, iklan, dan sales B2B. Setelah buka, toko tetap butuh anggaran maintenance, backup, dan keamanan rutin, di luar biaya tetap di atas.</Insight>
      </div>
    </div>
  );
}

/** slide EII Store: hanya di deck Digital Marketing plant Cikarang */
export function buildEiiStoreSlides({ accent, plantName } = {}) {
  if (!isCikarangPlant(plantName)) return [];
  return [
    { id: "eii-ringkasan", label: "EII Store", node: <EiiSummarySlide accent={accent} /> },
    { id: "eii-alur", label: "EII Store · alur belanja", node: <EiiFlowSlide accent={accent} /> },
    { id: "eii-butuh", label: "EII Store · go-live", node: <EiiNeedsSlide accent={accent} /> },
    { id: "eii-legal", label: "EII Store · legal", node: <EiiLegalSlide accent={accent} /> },
    { id: "eii-biaya", label: "EII Store · biaya", node: <EiiCostSlide accent={accent} /> },
    { id: "eii-rawat", label: "EII Store · setelah buka", node: <EiiCareSlide accent={accent} /> },
    { id: "eii-vs", label: "EII Store · vs marketplace", node: <EiiVsSlide accent={accent} /> },
    { id: "eii-rekomendasi", label: "EII Store · rekomendasi", node: <EiiPlanSlide accent={accent} /> },
  ];
}
