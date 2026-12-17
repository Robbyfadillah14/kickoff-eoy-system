// Harapan tiap plant saat acara: diisi dari HP / laptop, tampil langsung di /harapan/layar.
// Disimpan di AuditLog (hanya menambah baris baru), terpisah dari laporan divisi sehingga tidak bisa menimpa isian siapa pun.
import { NextResponse } from "next/server";
import prisma from "../../../lib/prisma.js";
import { requireAuth } from "../../../lib/auth.js";
import { resolveDepartment } from "../../../lib/presentation/registry.js";

export const dynamic = "force-dynamic";
const ACTION = "HARAPAN_ACARA", MAX = 200;
const DEFAULT_TITLE = "Harapan dan target kami di 2027";
/** yang boleh mengisi: super admin (semua plant) dan Sales (plant-nya sendiri) */
const canFill = (auth) => auth.role === "SUPER_ADMIN" || (!auth.group && resolveDepartment(auth.departmentName)?.code === "SALES");
const clean = (v, n) => String(v ?? "").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim().slice(0, n);
const latest = (entity, entityId) => prisma.auditLog.findFirst({ where: { action: ACTION, entity, entityId }, orderBy: { createdAt: "desc" } });

export async function GET(request) {
  const { auth, error } = requireAuth(request);
  if (error) return error;
  try {
    const plants = await prisma.plant.findMany({ orderBy: { name: "asc" } });
    const [title, ...rows] = await Promise.all([latest("Acara", "judul"), ...plants.map((p) => latest("Plant", p.id))]);
    const items = plants.map((p, i) => ({ plantId: p.id, name: p.name, text: rows[i]?.metadata?.text || "", by: rows[i]?.metadata?.by || "", at: rows[i]?.createdAt || null }));
    return NextResponse.json({ success: true, title: title?.metadata?.text || DEFAULT_TITLE, items, plantId: auth.role === "SUPER_ADMIN" ? null : auth.plantId, canFill: canFill(auth) });
  } catch (e) {
    console.error("harapan GET:", e);
    return NextResponse.json({ success: false, error: "Gagal memuat isian" }, { status: 500 });
  }
}

export async function POST(request) {
  const { auth, error } = requireAuth(request);
  if (error) return error;
  try {
    const body = await request.json(), admin = auth.role === "SUPER_ADMIN";
    if (body.title !== undefined) {
      if (!admin) return NextResponse.json({ success: false, error: "Judul hanya bisa diubah super admin" }, { status: 403 });
      await prisma.auditLog.create({ data: { action: ACTION, entity: "Acara", entityId: "judul", metadata: { text: clean(body.title, 90) } } });
      return NextResponse.json({ success: true });
    }
    if (!canFill(auth)) return NextResponse.json({ success: false, error: "Isian plant hanya bisa diisi oleh Sales plant masing-masing" }, { status: 403 });
    const plantId = admin ? body.plantId : auth.plantId; // akun divisi selalu mengisi plant-nya sendiri
    const plant = (await prisma.plant.findMany()).find((p) => p.id === plantId);
    if (!plant) return NextResponse.json({ success: false, error: "Pilih plant dulu" }, { status: 400 });
    const text = clean(body.text, MAX);
    if (!text && !admin) return NextResponse.json({ success: false, error: "Isiannya masih kosong" }, { status: 400 });
    await prisma.auditLog.create({ data: { action: ACTION, entity: "Plant", entityId: plant.id, metadata: { text, by: clean(body.by, 60) } } });
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("harapan POST:", e);
    return NextResponse.json({ success: false, error: "Gagal menyimpan, coba lagi" }, { status: 500 });
  }
}
