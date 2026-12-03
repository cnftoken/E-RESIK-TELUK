import { randomUUID } from 'node:crypto';

import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getServerSession } from '@/lib/auth-server';
import { Permission, UserRole, hasPermission } from '@/lib/domain';
import { isSameOriginRequest } from '@/lib/security/origin';
import { getCurrentPeriod } from '@/lib/wib';
import { createAuditLog } from '@/server/services/audit';
import { countReportRows, getReports } from '@/server/services/laporan';
import { createReportExportJob } from '@/server/services/laporan-export';
import { getReportAccessForUser } from '@/server/services/laporan-access';
import {
  countReportExportRows,
  generateReportExport,
} from '@/server/services/laporan-export-format';
import { consumeReportExportRateLimit } from '@/server/services/report-export-rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Tanggal tidak valid');

const inputSchema = z
  .object({
    format: z.enum(['csv', 'pdf', 'xlsx']),
    periode: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    tanggalMulai: dateSchema,
    tanggalSelesai: dateSchema,
  })
  .refine((value) => value.tanggalSelesai >= value.tanggalMulai, {
    path: ['tanggalSelesai'],
    message: 'Tanggal selesai harus sama atau setelah tanggal mulai',
  });

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function exportResponse(bytes: Uint8Array, contentType: string, filename: string) {
  return new NextResponse(toArrayBuffer(bytes), {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

async function authorizedUser() {
  const session = await getServerSession();
  if (!session?.user || !hasPermission(session.user.role as UserRole, Permission.LAPORAN_BACA)) {
    return null;
  }
  return session.user;
}

function parseInput(value: unknown) {
  return inputSchema.safeParse(value);
}

export async function GET(request: Request) {
  const user = await authorizedUser();
  if (!user) {
    return NextResponse.json({ error: 'Tidak berhak mengakses laporan' }, { status: 403 });
  }

  const params = new URL(request.url).searchParams;
  const periode = params.get('periode') ?? getCurrentPeriod();
  const lastDay = new Date(Number(periode.slice(0, 4)), Number(periode.slice(5, 7)), 0).getDate();
  const parsed = parseInput({
    format: params.get('format') ?? 'csv',
    periode,
    tanggalMulai: params.get('tanggalMulai') ?? `${periode}-01`,
    tanggalSelesai:
      params.get('tanggalSelesai') ?? `${periode}-${String(lastDay).padStart(2, '0')}`,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Rentang tanggal atau format ekspor tidak valid' },
      { status: 400 }
    );
  }

  const rateLimit = await consumeReportExportRateLimit(user.id);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: 'Batas ekspor tercapai. Coba lagi setelah 15 menit sejak permintaan terakhir.',
        retryAfterMs: rateLimit.retryAfterMs,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(rateLimit.retryAfterMs / 1000)) },
      }
    );
  }

  const filters = {
    periode: parsed.data.periode,
    tanggalMulai: parsed.data.tanggalMulai,
    tanggalSelesai: parsed.data.tanggalSelesai,
  };
  const access = await getReportAccessForUser(user.id);
  const rowCount = await countReportRows(filters, access);
  if (rowCount > 10_000) {
    return NextResponse.json(
      { error: 'Ekspor melebihi 10.000 baris. Gunakan permintaan ekspor asinkron.' },
      { status: 413 }
    );
  }

  const reports = await getReports(filters, access);
  const generated = generateReportExport(reports, parsed.data.format);
  await createAuditLog({
    userId: user.id,
    aksi: 'laporan.export.download',
    entitas: 'laporan',
    entitasId: randomUUID(),
    dataBaru: { format: parsed.data.format, rowCount: countReportExportRows(reports), ...filters },
  });
  return exportResponse(
    generated.bytes,
    generated.contentType,
    `laporan-${filters.periode}.${generated.extension}`
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'Origin permintaan tidak valid' }, { status: 403 });
  }
  const user = await authorizedUser();
  if (!user) {
    return NextResponse.json({ error: 'Tidak berhak mengakses laporan' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Isi permintaan tidak valid' }, { status: 400 });
  }
  const parsed = parseInput(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Rentang tanggal atau format ekspor tidak valid' },
      { status: 400 }
    );
  }

  const rateLimit = await consumeReportExportRateLimit(user.id);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: 'Batas ekspor tercapai. Coba lagi setelah 15 menit sejak permintaan terakhir.',
        retryAfterMs: rateLimit.retryAfterMs,
      },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(rateLimit.retryAfterMs / 1000)) },
      }
    );
  }

  const filters = {
    periode: parsed.data.periode,
    tanggalMulai: parsed.data.tanggalMulai,
    tanggalSelesai: parsed.data.tanggalSelesai,
  };
  const access = await getReportAccessForUser(user.id);
  const rowCount = await countReportRows(filters, access);
  if (rowCount > 10_000) {
    const job = await createReportExportJob({
      userId: user.id,
      format: parsed.data.format,
      filters,
      rowCount,
    });
    return NextResponse.json(
      { jobId: job.id, status: job.status, rowCount, message: 'Ekspor masuk antrean pemrosesan.' },
      { status: 202 }
    );
  }

  const reports = await getReports(filters, access);
  const generated = generateReportExport(reports, parsed.data.format);
  await createAuditLog({
    userId: user.id,
    aksi: 'laporan.export.download',
    entitas: 'laporan',
    entitasId: randomUUID(),
    dataBaru: { format: parsed.data.format, rowCount: countReportExportRows(reports), ...filters },
  });
  return exportResponse(
    generated.bytes,
    generated.contentType,
    `laporan-${filters.periode}.${generated.extension}`
  );
}
