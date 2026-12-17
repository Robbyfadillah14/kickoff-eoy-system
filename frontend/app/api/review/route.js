// Arahan direksi per plant di sesi review penutup (/presentation/review): super admin (laptop moderator) & akun Direksi (PIN).
// Disimpan di AuditLog (hanya menambah baris baru), terpisah dari laporan divisi sehingga tidak bisa menimpa isian siapa pun.
import { NextResponse } from "next/server";
import prisma from "../../../lib/prisma.js";
import { requireAuth, hashPassword } from "../../../lib/auth.js";

export const dynamic = "force-dynamic";
const ACTION = "REVIEW_DIREKSI", MAX = 600;
const clean = (v) => String(v ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX);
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
    const plants = await prisma.plant.findMany();
    const rows = await Promise.all(plants.map((p) => prisma.auditLog.findFirst({ where: { action: ACTION, entity: "Plant", entityId: p.id }, orderBy: { createdAt: "desc" } })));
    return NextResponse.json({ success: true, notes: Object.fromEntries(plants.map((p, i) => [p.id, rows[i]?.metadata?.text || ""])) });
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
    const plant = (await prisma.plant.findMany()).find((p) => p.id === body.plantId);
    if (!plant) return NextResponse.json({ success: false, error: "Plant tidak ditemukan" }, { status: 400 });
    const text = clean(body.text);
    await prisma.auditLog.create({ data: { action: ACTION, entity: "Plant", entityId: plant.id, metadata: { text } } });
    return NextResponse.json({ success: true, text });
  } catch (e) {
    console.error("review POST:", e);
    return NextResponse.json({ success: false, error: "Gagal menyimpan, coba lagi" }, { status: 500 });
  }
}
