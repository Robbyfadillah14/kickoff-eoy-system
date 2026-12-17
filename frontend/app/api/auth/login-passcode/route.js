import { NextResponse } from "next/server";
import { clientKey, isBlocked, recordFail, clearFails, tooMany } from "../../../../lib/rateLimit.js";
import { PrismaClient } from "@prisma/client";
import { resolveDepartment } from "../../../../lib/presentation/registry.js";
import { signToken, verifyPassword, ACCESS_TTL, REFRESH_TTL } from "../../../../lib/auth.js";

// Inisialisasi Prisma Client secara aman agar tidak error di serverless/Vercel
const globalForPrisma = global;
const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIREKSI_NAME = "Pak Martin Chandra"; // sapaan di layar sambutan Direksi
const fail = () => NextResponse.json({ success: false, error: "Passcode salah atau kombinasi tidak valid" }, { status: 401 });

export async function POST(request) {
  const rlKey = clientKey(request);
  if (isBlocked(rlKey)) return tooMany();
  try {
    const body = await request.json();
    const { accessCode } = body;
    let { plantId, departmentId } = body;

    // Direksi: PIN dibuat super admin di halaman Review (tersimpan sebagai hash). Hanya baca laporan + isi arahan
    if (body.direksi === true) {
      const row = await prisma.auditLog.findFirst({ where: { action: "PIN_DIREKSI", entity: "Acara", entityId: "pin" }, orderBy: { createdAt: "desc" } });
      const hash = row?.metadata?.hash;
      if (!hash || !accessCode || !verifyPassword(String(accessCode).trim(), hash).ok) { recordFail(rlKey); return fail(); }
      clearFails(rlKey);
      const claims = { sub: "direksi", role: "REVIEWER" };
      return NextResponse.json({ success: true, accessToken: signToken({ ...claims, typ: "access" }, ACCESS_TTL), refreshToken: signToken({ sub: "direksi", typ: "refresh" }, REFRESH_TTL), user: { id: "direksi", name: DIREKSI_NAME, role: "REVIEWER" } });
    }

    // "Ekasurya Group": laporan Direktur Operasional seluruh grup, tersimpan di plant holding
    const group = body.group === true;
    if (group) {
      const [plants, departments] = await Promise.all([prisma.plant.findMany(), prisma.department.findMany()]);
      plantId = plants.find((p) => p.isHolding)?.id;
      departmentId = departments.find((d) => resolveDepartment(d.name)?.code === "OPS_DIR")?.id;
    }

    if (!plantId || !departmentId || !accessCode) {
      return NextResponse.json({ success: false, error: "Plant, Divisi, dan Passcode wajib diisi" }, { status: 400 });
    }

    // Smart Resolution: nama/kode -> UUID
    let resolvedPlantId = plantId;
    if (!uuidRegex.test(plantId)) {
      const m = await prisma.plant.findFirst({
        where: { OR: [{ name: { contains: String(plantId), mode: "insensitive" } }, { code: { contains: String(plantId), mode: "insensitive" } }] },
      });
      if (m) resolvedPlantId = m.id;
    }
    let resolvedDepartmentId = departmentId;
    if (!uuidRegex.test(departmentId)) {
      const m = await prisma.department.findFirst({ where: { name: { contains: String(departmentId), mode: "insensitive" } } });
      if (m) resolvedDepartmentId = m.id;
    }

    const accessRecord = await prisma.plantDepartmentAccess.findFirst({
      where: { plantId: resolvedPlantId, departmentId: resolvedDepartmentId, accessCode: String(accessCode).trim() },
      include: { plant: true, department: true },
    });
    if (!accessRecord) { recordFail(rlKey); return fail(); }
    clearFails(rlKey);

    const { department } = accessRecord;
    const plant = group ? { ...accessRecord.plant, name: "Ekasurya Group" } : accessRecord.plant;
    // token bertanda tangan (bukan lagi "mock-jwt-token"): membawa plant, divisi, dan nama divisi
    const claims = { sub: accessRecord.id, role: "DEPARTMENT", plantId: plant.id, departmentId: department.id, departmentName: department.name, ...(group ? { group: true } : {}) };

    return NextResponse.json({
      success: true,
      accessToken: signToken({ ...claims, typ: "access" }, ACCESS_TTL),
      refreshToken: signToken({ sub: accessRecord.id, typ: "refresh" }, REFRESH_TTL),
      user: {
        id: department.id,
        name: department.name,
        role: "DEPARTMENT",
        ...(group ? { group: true } : {}),
        plantId: plant.id,
        plantName: plant.name,
        departmentId: department.id,
        departmentName: department.name,
        plant,
        department,
      },
    });
  } catch (error) {
    console.error("Error login passcode:", error);
    // konfigurasi server belum lengkap (mis. AUTH_SECRET kosong): beri petunjuk jelas, tanpa membuka nilai rahasia
    if (String(error?.message || "").includes("AUTH_SECRET")) {
      return NextResponse.json({ success: false, error: "Konfigurasi server belum lengkap: AUTH_SECRET belum diatur di Vercel." }, { status: 500 });
    }
    return NextResponse.json({ success: false, error: "Terjadi kesalahan pada server" }, { status: 500 });
  }
}