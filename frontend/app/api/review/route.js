// Arahan direksi per plant di sesi review penutup (/presentation/review): super admin (laptop moderator) & akun Direksi (PIN).
// Disimpan di AuditLog (hanya menambah baris baru), terpisah dari laporan divisi sehingga tidak bisa menimpa isian siapa pun.
import { NextResponse } from "next/server";
import prisma from "../../../lib/prisma.js";
import { requireAuth, hashPassword } from "../../../lib/auth.js";
import { DIREKSI_NAME } from "../../../lib/direksi.js";
import { mergeTarget, OVERVIEW } from "../../../lib/target2027.js";

export const dynamic = "force-dynamic";
const ACTION = "REVIEW_DIREKSI", MAX = 600;
const POPUP = { action: "REVIEW_DIREKSI", entity: "Layar", entityId: "pesan" }; // arahan yang diminta tampil sebagai pop up di layar acara
const clean = (v) => String(v ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX);
const TARGET = { action: "REVIEW_DIREKSI", entity: "Target", entityId: "2027" }; // angka layar target 2027 yang diubah di tempat
const PIN = { action: "PIN_DIREKSI", entity: "Acara", entityId: "pin" };
const guard = (request) => {
  const { auth, error } = requireAuth(request);
  if (error) return error;
  return ["SUPER_ADMIN", "REVIEWER"].includes(auth.role) ? null : NextResponse.json({ success: false, error: "Hanya untuk direksi dan super admin" }, { status: 403 });
};

export async function GET(request) {
  const stop = guard(request);
  if (stop) return stop;
  try {
    if (new URL(request.url).searchParams.get("popup")) { // dibaca layar acara tiap beberapa detik: satu query saja
      const row = await prisma.auditLog.findFirst({ where: POPUP, orderBy: { createdAt: "desc" } });
      const at = row ? new Date(row.createdAt).getTime() : 0;
      return NextResponse.json({ success: true, popup: row ? { id: String(at), age: Math.round((Date.now() - at) / 1000), from: DIREKSI_NAME, plant: row.metadata?.plant || "", text: row.metadata?.text || "" } : null });
    }
    const plants = await prisma.plant.findMany();
    const target = await prisma.auditLog.findFirst({ where: TARGET, orderBy: { createdAt: "desc" } });
    const rows = await Promise.all(plants.map((p) => prisma.auditLog.findFirst({ where: { action: ACTION, entity: "Plant", entityId: p.id }, orderBy: { createdAt: "desc" } })));
    return NextResponse.json({ success: true, notes: Object.fromEntries(plants.map((p, i) => [p.id, rows[i]?.metadata?.text || ""])), target: mergeTarget(target?.metadata?.rows), overview: OVERVIEW });
  } catch (e) {
    console.error("review GET:", e);
    return NextResponse.json({ success: false, error: "Gagal memuat arahan" }, { status: 500 });
  }
}

export async function POST(request) {
  const stop = guard(request);
  if (stop) return stop;
  try {
    const body = await request.json();
    if (body.pin !== undefined) { // buat / ganti PIN Direksi: hanya super admin, yang disimpan hanya hash-nya
      if (requireAuth(request).auth.role !== "SUPER_ADMIN") return NextResponse.json({ success: false, error: "PIN hanya bisa dibuat super admin" }, { status: 403 });
      const pin = String(body.pin).trim();
      if (pin.length < 6 || pin.length > 40) return NextResponse.json({ success: false, error: "PIN minimal 6 karakter" }, { status: 400 });
      await prisma.auditLog.create({ data: { ...PIN, metadata: { hash: hashPassword(pin) } } });
      return NextResponse.json({ success: true });
    }
    if (body.target !== undefined) {
      if (requireAuth(request).auth.role !== "SUPER_ADMIN") return NextResponse.json({ success: false, error: "Angka target hanya bisa diubah super admin" }, { status: 403 });
      const rows = mergeTarget(body.target && typeof body.target === "object" ? body.target : {});
      await prisma.auditLog.create({ data: { ...TARGET, metadata: { rows: Object.fromEntries(rows.map((r) => [r.id, { a: r.a, t: r.t }])) } } });
      return NextResponse.json({ success: true, target: rows });
    }
    const plant = (await prisma.plant.findMany()).find((p) => p.id === body.plantId);
    if (!plant) return NextResponse.json({ success: false, error: "Plant tidak ditemukan" }, { status: 400 });
    const text = clean(body.text);
    await prisma.auditLog.create({ data: { action: ACTION, entity: "Plant", entityId: plant.id, metadata: { text } } });
    if (body.show && text) await prisma.auditLog.create({ data: { ...POPUP, metadata: { plantId: plant.id, plant: plant.name, text } } });
    return NextResponse.json({ success: true, text });
  } catch (e) {
    console.error("review POST:", e);
    return NextResponse.json({ success: false, error: "Gagal menyimpan, coba lagi" }, { status: 500 });
  }
}
