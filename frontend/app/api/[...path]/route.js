import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { reportFilled } from '../../../lib/presentation/numbers.js';
import { requireAuth, canAccess, canWrite } from '../../../lib/auth.js';
import { isDirector } from '../../../lib/presentation/access.js';
import { resolveDepartment, clusterOfDepartment, feedersOf } from '../../../lib/presentation/registry.js';

const globalForPrisma = global;
const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolvePlantId(plantId) {
  if (!plantId || plantId === 'ALL' || plantId === 'semua' || plantId === 'null') return null;
  if (uuidRegex.test(plantId)) return plantId;
  const match = await prisma.plant.findFirst({
    where: {
      OR: [
        { name: { contains: String(plantId), mode: 'insensitive' } },
        { code: { contains: String(plantId), mode: 'insensitive' } }
      ]
    }
  });
  return match ? match.id : plantId;
}

async function resolveDeptId(departmentId) {
  if (!departmentId || departmentId === 'ALL' || departmentId === 'semua' || departmentId === 'null') return null;
  if (uuidRegex.test(departmentId)) return departmentId;
  const match = await prisma.department.findFirst({
    where: { name: { contains: String(departmentId), mode: 'insensitive' } }
  });
  return match ? match.id : departmentId;
}

const deny = (message, status = 403) => NextResponse.json({ success: false, error: message }, { status });
const NO_ACCESS = "Anda tidak punya akses ke laporan ini.";

/** BACA laporan: aturan canAccess, ditambah divisi lain di klaster sendiri (plant sama) karena deck klaster menampilkannya */
function canRead(auth, report) {
  const name = report.department?.name;
  if (auth?.role === 'REVIEWER') return true; // Direksi: baca semua laporan, tidak bisa menulis (canWrite selalu false)
  // sesi "Ekasurya Group" hanya membuka laporan grup, bukan divisi lain di plant holding
  if (auth?.group) return String(report.plantId) === String(auth.plantId) && String(report.departmentId) === String(auth.departmentId);
  if (canAccess(auth, { plantId: report.plantId, departmentId: report.departmentId, departmentName: name })) return true;
  if (!auth?.plantId || String(report.plantId) !== String(auth.plantId)) return false;
  const own = clusterOfDepartment(auth.departmentName), code = resolveDepartment(name)?.code;
  return !!own && !!code && feedersOf(own).some((d) => d.code === code);
}

/** ringkasan seluruh grup (Direktur Operasional) hanya untuk direktur & super admin, bukan divisi lain di klaster yang sama */
function redact(auth, report) {
  if (!report?.metricsJson?.opsSummary || auth.role === 'SUPER_ADMIN' || auth.role === 'REVIEWER' || isDirector(auth)) return report;
  const { opsSummary, ...rest } = report.metricsJson;
  return { ...report, metricsJson: rest };
}

// /api/plants & /api/departments tetap terbuka: daftar namanya dipakai halaman login sebelum ada sesi.
export async function GET(request) {
  try {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const searchParams = url.searchParams;
    const segments = pathname.split('/').filter(Boolean); 
    // Contoh segments: ['api', 'plants'] atau ['api', 'reports', 'id-123']

    // 1. ENDPOINT: /api/plants
    if (segments[1] === 'plants') {
      if (segments.length >= 4 && segments[3] === 'departments') {
        const departments = await prisma.department.findMany({ orderBy: { name: 'asc' } });
        return NextResponse.json(departments);
      }
      const plants = await prisma.plant.findMany({ orderBy: { name: 'asc' } });
      return NextResponse.json(plants);
    }

    // 2. ENDPOINT: /api/departments
    if (segments[1] === 'departments') {
      const departments = await prisma.department.findMany({ orderBy: { name: 'asc' } });
      return NextResponse.json(departments);
    }

    // 3. ENDPOINT: /api/reports/:id (Detail Laporan)
    if (segments[1] === 'reports' && segments[2] && segments[2] !== 'export') {
      const { auth, error: authError } = requireAuth(request);
      if (authError) return authError;
      const reportId = segments[2];
      const report = await prisma.report.findUnique({
        where: { id: reportId },
        include: { plant: true, department: true, attachments: true, comments: true }
      });
      if (!report) return NextResponse.json({ error: "Laporan tidak ditemukan" }, { status: 404 });
      if (!canRead(auth, report)) return deny(NO_ACCESS);
      return NextResponse.json({ success: true, data: redact(auth, report) });
    }

    // 4. ENDPOINT: /api/reports (List & Filter)
    if (segments[1] === 'reports') {
      const { auth, error: authError } = requireAuth(request);
      if (authError) return authError;
      const year = searchParams.get('year');
      const plantIdQuery = searchParams.get('plantId');
      const deptIdQuery = searchParams.get('departmentId');

      const where = {};
      if (year && year !== 'ALL' && year !== 'semua' && year !== 'null') {
        where.year = Number(year);
      }

      const resolvedPlant = await resolvePlantId(plantIdQuery);
      if (resolvedPlant) where.plantId = resolvedPlant;
      if (auth.role !== 'SUPER_ADMIN' && auth.role !== 'REVIEWER') { // akun divisi selalu terkunci ke plant-nya sendiri
        if (!auth.plantId || (resolvedPlant && String(resolvedPlant) !== String(auth.plantId))) return deny(NO_ACCESS);
        where.plantId = auth.plantId;
      }

      const resolvedDept = await resolveDeptId(deptIdQuery);
      if (resolvedDept) where.departmentId = resolvedDept;

      // ?lite=1 → tanpa isi laporan (hanya tahun, plant, divisi, status) untuk ringkasan kesiapan
      const lite = searchParams.get('lite') === '1';
      let reports = await prisma.report.findMany({
        where,
        ...(lite
          ? { select: { id: true, year: true, status: true, plantId: true, departmentId: true, department: { select: { name: true } }, metricsJson: true, achievementSummary: true, challenges: true, opportunities: true, rgtRun: true, rgtGrow: true, rgtTransform: true } }
          : { include: { plant: true, department: true, attachments: true } }),
        orderBy: [{ year: 'desc' }],
      });
      reports = reports.filter((r) => canRead(auth, r)).map((r) => redact(auth, r));
      // lite: isi laporan tidak dikirim, cukup tanda "filled" (laporan benar-benar diisi)
      if (lite) reports = reports.map((r) => ({ id: r.id, year: r.year, status: r.status, plantId: r.plantId, departmentId: r.departmentId, department: r.department, filled: reportFilled(r) }));

      return NextResponse.json({
        success: true,
        data: reports,
        reports: reports,
        count: reports.length
      });
    }

    return NextResponse.json({ message: "API Catch-all active", path: pathname });
  } catch (error) {
    console.error("Catch-all GET Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const { auth, error: authError } = requireAuth(request);
  if (authError) return authError;
  try {
    const body = await request.json();
    const url = new URL(request.url);
    const pathname = url.pathname;
    const segments = pathname.split('/').filter(Boolean);

    if (segments[1] === 'reports') {
      const { id, year, plantId, departmentId, achievementSummary, metricsJson, challenges, opportunities, rgtRun, rgtGrow, rgtTransform, deadlineAt } = body;

      const resolvedPlant = await resolvePlantId(plantId);
      const resolvedDept = await resolveDeptId(departmentId);

      if (!year || !resolvedPlant || !resolvedDept) {
        return NextResponse.json({ error: "year, plantId, dan departmentId wajib diisi dan valid!" }, { status: 400 });
      }

      if (!canWrite(auth, { plantId: resolvedPlant, departmentId: resolvedDept })) return deny(NO_ACCESS);

      const yearNum = Number(year);
      const parsedDeadline = deadlineAt ? new Date(deadlineAt) : null;
      const isValidId = id && id !== "null" && id !== "undefined" && String(id).trim() !== "";

      const data = {
        year: yearNum,
        plantId: String(resolvedPlant),
        departmentId: String(resolvedDept),
        achievementSummary,
        metricsJson,
        challenges,
        opportunities,
        rgtRun,
        rgtGrow,
        rgtTransform,
        deadlineAt: parsedDeadline,
        status: "SUBMITTED"
      };

      let report;
      if (isValidId) {
        // id dikirim klien: pastikan laporan yang ditimpa memang milik plant & divisi akun ini
        const current = await prisma.report.findUnique({ where: { id: String(id) }, select: { plantId: true, departmentId: true } });
        if (!current) return deny("Laporan tidak ditemukan", 404);
        if (!canWrite(auth, current)) return deny(NO_ACCESS);
        report = await prisma.report.update({
          where: { id: String(id) },
          data,
        });
      } else {
        report = await prisma.report.upsert({
          where: { year_plantId_departmentId: { year: yearNum, plantId: String(resolvedPlant), departmentId: String(resolvedDept) } },
          update: data,
          create: data,
        });
      }

      const completeReport = await prisma.report.findUnique({
        where: { id: report.id },
        include: { plant: true, department: true, attachments: true }
      });

      return NextResponse.json({ success: true, data: completeReport, report: completeReport });
    }

    return NextResponse.json({ success: true, data: body });
  } catch (error) {
    console.error("Catch-all POST Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error: authError } = requireAuth(request);
  if (authError) return authError;
  try {
    const body = await request.json();
    return NextResponse.json({ success: true, data: body });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  const { auth, error: authError } = requireAuth(request);
  if (authError) return authError;
  try {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const segments = pathname.split('/').filter(Boolean);
    const reportId = segments[2];

    // hanya /api/reports/:id — alamat lain (mis. /api/departments/:id) tidak boleh menghapus laporan
    if (segments[1] === 'reports' && segments.length === 3 && reportId) {
      const current = await prisma.report.findUnique({ where: { id: reportId }, select: { plantId: true, departmentId: true } });
      if (!current) return deny("Laporan tidak ditemukan", 404);
      if (!canWrite(auth, current)) return deny(NO_ACCESS);
      await prisma.$transaction(async (tx) => {
        await tx.auditLog.deleteMany({ where: { entityId: reportId } }).catch(() => {});
        await tx.comment.deleteMany({ where: { reportId } }).catch(() => {});
        await tx.attachment.deleteMany({ where: { reportId } }).catch(() => {});
        await tx.report.delete({ where: { id: reportId } });
      });

      return NextResponse.json({ success: true, message: "Laporan berhasil dihapus permanen" });
    }

    return NextResponse.json({ success: false, error: "ID laporan tidak valid" }, { status: 400 });
  } catch (error) {
    console.error("Catch-all DELETE Error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}